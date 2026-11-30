import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface StudentRow extends RowDataPacket {
  id: number;
  admission_no: string;
  full_name: string;
  roll_no: string | null;
  gender: string | null;
  batch_id: number | null;
  batch_name: string | null;
  phone: string | null;
  email: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  photo_url: string | null;
  pending_fees: number;
  status: string;
  created_at: string;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const batchId = searchParams.get("batch_id");
    const status = searchParams.get("status");

    let sql = "SELECT * FROM students WHERE institute_id = 1";
    const params: unknown[] = [];

    if (batchId) {
      sql += " AND batch_id = ?";
      params.push(Number(batchId));
    }
    if (status) {
      sql += " AND status = ?";
      params.push(status);
    }

    sql += " ORDER BY id DESC";

    const students = await dbQuery<StudentRow[]>(sql, params);
    return NextResponse.json({ success: true, students });
  } catch (error) {
    console.error("Error fetching students:", error);
    return NextResponse.json(
      { error: "Failed to fetch students from database" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      admission_no,
      full_name,
      roll_no,
      gender,
      dob,
      batch_id,
      batch_name,
      phone,
      email,
      guardian_name,
      guardian_phone,
      address,
      photo_url,
      pending_fees,
      status,
    } = body;

    if (!admission_no || !full_name) {
      return NextResponse.json(
        { error: "Admission No and Full Name are required" },
        { status: 400 }
      );
    }

    const result = await dbQuery<ResultSetHeader>(
      `INSERT INTO students (
        institute_id, admission_no, full_name, roll_no, gender, dob,
        batch_id, batch_name, phone, email, guardian_name, guardian_phone,
        address, photo_url, pending_fees, status, admission_date
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE())`,
      [
        admission_no,
        full_name,
        roll_no || null,
        gender || "Male",
        dob || null,
        batch_id || null,
        batch_name || null,
        phone || null,
        email || null,
        guardian_name || null,
        guardian_phone || null,
        address || null,
        photo_url || null,
        pending_fees || 0.0,
        status || "Active",
      ]
    );

    return NextResponse.json({
      success: true,
      studentId: result.insertId,
      message: "Student added successfully",
    });
  } catch (error: any) {
    console.error("Error adding student:", error);
    if (error.code === "ER_DUP_ENTRY") {
      return NextResponse.json(
        { error: "A student with this admission number already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to save student record" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      id,
      admission_no,
      full_name,
      roll_no,
      batch_id,
      batch_name,
      phone,
      email,
      guardian_name,
      guardian_phone,
      photo_url,
      pending_fees,
      status,
    } = body;

    const numericId = id ? Number(String(id).replace("STU-", "")) : null;
    if (!numericId && !admission_no) {
      return NextResponse.json({ error: "Student ID or Admission No required" }, { status: 400 });
    }

    const updates: string[] = [];
    const params: unknown[] = [];

    if (full_name !== undefined) { updates.push("full_name = ?"); params.push(full_name); }
    if (roll_no !== undefined) { updates.push("roll_no = ?"); params.push(roll_no); }
    if (batch_id !== undefined) { updates.push("batch_id = ?"); params.push(batch_id); }
    if (batch_name !== undefined) { updates.push("batch_name = ?"); params.push(batch_name); }
    if (phone !== undefined) { updates.push("phone = ?"); params.push(phone); }
    if (email !== undefined) { updates.push("email = ?"); params.push(email); }
    if (guardian_name !== undefined) { updates.push("guardian_name = ?"); params.push(guardian_name); }
    if (guardian_phone !== undefined) { updates.push("guardian_phone = ?"); params.push(guardian_phone); }
    if (photo_url !== undefined) { updates.push("photo_url = ?"); params.push(photo_url || null); }
    if (pending_fees !== undefined) { updates.push("pending_fees = ?"); params.push(Number(pending_fees)); }
    if (status !== undefined) { updates.push("status = ?"); params.push(status); }

    if (updates.length > 0) {
      params.push(numericId || -1, admission_no || "");
      await dbQuery<ResultSetHeader>(
        `UPDATE students SET ${updates.join(", ")} WHERE (id = ? OR admission_no = ?) AND institute_id = 1`,
        params
      );
    }

    return NextResponse.json({ success: true, message: "Student updated successfully" });
  } catch (error) {
    console.error("Error updating student:", error);
    return NextResponse.json(
      { error: "Failed to update student" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Student ID required" }, { status: 400 });
    }

    await dbQuery<ResultSetHeader>(
      "DELETE FROM students WHERE id = ? AND institute_id = 1",
      [Number(id)]
    );

    return NextResponse.json({ success: true, message: "Student deleted" });
  } catch (error) {
    console.error("Error deleting student:", error);
    return NextResponse.json(
      { error: "Failed to delete student" },
      { status: 500 }
    );
  }
}
