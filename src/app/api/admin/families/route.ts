import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

interface FamilyRow extends RowDataPacket {
  id: number;
  institute_id: number;
  family_name: string;
  father_name: string | null;
  mother_name: string | null;
  guardian_name: string | null;
  phone: string | null;
  alternate_phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const families = await dbQuery<FamilyRow[]>(
      "SELECT * FROM families WHERE institute_id = 1 ORDER BY id DESC"
    );
    return NextResponse.json({ success: true, families });
  } catch (error) {
    console.error("Error loading families:", error);
    return NextResponse.json(
      { error: "Failed to load families from database." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const body = await request.json();
    const familyName = String(
      body.family_name || body.familyName || body.guardian_name || body.guardianName || body.father_name || body.fatherName || ""
    ).trim();

    if (!familyName) {
      return NextResponse.json(
        { error: "Family or guardian name is required." },
        { status: 400 }
      );
    }

    const result = await dbQuery<ResultSetHeader>(
      `INSERT INTO families (
        institute_id, family_name, father_name, mother_name, guardian_name,
        phone, alternate_phone, email, address, city, state, pincode
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        familyName,
        body.father_name ?? body.fatherName ?? null,
        body.mother_name ?? body.motherName ?? null,
        body.guardian_name ?? body.guardianName ?? null,
        body.phone ?? body.mobile ?? null,
        body.alternate_phone ?? body.alternatePhone ?? null,
        body.email ?? null,
        body.address ?? null,
        body.city ?? null,
        body.state ?? null,
        body.pincode ?? null,
      ]
    );

    const rows = await dbQuery<FamilyRow[]>(
      "SELECT * FROM families WHERE id = ? LIMIT 1",
      [result.insertId]
    );

    return NextResponse.json({
      success: true,
      familyId: result.insertId,
      family: rows[0] || null,
    });
  } catch (error) {
    console.error("Error creating family:", error);
    return NextResponse.json(
      { error: "Failed to save family record." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const body = await request.json();
    const numericId = Number(String(body.id || "").replace("FAM-", "")) || 0;
    if (!numericId) {
      return NextResponse.json({ error: "Family ID required." }, { status: 400 });
    }

    await dbQuery<ResultSetHeader>(
      `UPDATE families SET
        family_name = COALESCE(?, family_name),
        father_name = ?,
        mother_name = ?,
        guardian_name = ?,
        phone = ?,
        alternate_phone = ?,
        email = ?,
        address = ?,
        city = ?,
        state = ?,
        pincode = ?
      WHERE id = ? AND institute_id = 1`,
      [
        body.family_name ?? body.familyName ?? null,
        body.father_name ?? body.fatherName ?? null,
        body.mother_name ?? body.motherName ?? null,
        body.guardian_name ?? body.guardianName ?? null,
        body.phone ?? body.mobile ?? null,
        body.alternate_phone ?? body.alternatePhone ?? null,
        body.email ?? null,
        body.address ?? null,
        body.city ?? null,
        body.state ?? null,
        body.pincode ?? null,
        numericId,
      ]
    );

    const rows = await dbQuery<FamilyRow[]>(
      "SELECT * FROM families WHERE id = ? LIMIT 1",
      [numericId]
    );

    return NextResponse.json({ success: true, family: rows[0] || null });
  } catch (error) {
    console.error("Error updating family:", error);
    return NextResponse.json(
      { error: "Failed to update family record." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = Number(String(searchParams.get("id") || "").replace("FAM-", "")) || 0;
    if (!id) {
      return NextResponse.json({ error: "Family ID required." }, { status: 400 });
    }

    await dbQuery<ResultSetHeader>(
      "DELETE FROM families WHERE id = ? AND institute_id = 1",
      [id]
    );
    return NextResponse.json({ success: true, message: "Family deleted" });
  } catch (error) {
    console.error("Error deleting family:", error);
    return NextResponse.json(
      { error: "Failed to delete family record." },
      { status: 500 }
    );
  }
}
