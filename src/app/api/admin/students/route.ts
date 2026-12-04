import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import { generateStudentPortalPassword } from "@/lib/portal-credentials";
import {
  allocateRegistrationNumber,
  commitRegistrationSequence,
} from "@/lib/registration-number-server";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface StudentRow extends RowDataPacket {
  id: number;
  admission_no: string;
  full_name: string;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  roll_no: string | null;
  gender: string | null;
  dob: string | null;
  batch_id: number | null;
  batch_name: string | null;
  phone: string | null;
  email: string | null;
  guardian_name: string | null;
  father_name: string | null;
  mother_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  address: string | null;
  photo_url: string | null;
  portal_login_id: string | null;
  portal_password: string | null;
  family_id: number | null;
  pending_fees: number;
  status: string;
  admission_date: string | null;
  created_at: string;
}

function parseNumericId(value: unknown, prefix: string): number | null {
  if (value === null || value === undefined || value === "") return null;
  const cleaned = String(value).replace(prefix, "").trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function normalizeStudentStatus(value: unknown): string {
  const s = String(value || "Active").trim().toLowerCase();
  if (s === "inactive" || s === "suspended") return "Inactive";
  if (s === "examinee") return "Examinee";
  if (s === "graduated") return "Graduated";
  return "Active";
}

export async function GET(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const batchId = parseNumericId(searchParams.get("batch_id"), "BAT-");
    const status = searchParams.get("status");

    let sql = `
      SELECT s.*,
        f.family_name AS rel_family_name,
        COALESCE(NULLIF(s.father_name, ''), f.father_name) AS effective_father_name,
        COALESCE(NULLIF(s.mother_name, ''), f.mother_name) AS effective_mother_name,
        COALESCE(NULLIF(s.guardian_name, ''), f.guardian_name) AS effective_guardian_name,
        COALESCE(NULLIF(s.guardian_phone, ''), f.phone) AS effective_guardian_phone,
        COALESCE(NULLIF(s.guardian_email, ''), f.email) AS effective_guardian_email
      FROM students s
      LEFT JOIN families f ON f.id = s.family_id
      WHERE s.institute_id = 1
    `;
    const params: unknown[] = [];

    if (batchId) {
      sql += " AND s.batch_id = ?";
      params.push(batchId);
    }
    if (status) {
      sql += " AND LOWER(s.status) = LOWER(?)";
      params.push(status);
    }

    sql += " ORDER BY s.id DESC";

    const rows = await dbQuery<StudentRow[]>(sql, params);
    const students = rows.map((row) => ({
      ...row,
      father_name: row.effective_father_name ?? row.father_name ?? null,
      mother_name: row.effective_mother_name ?? row.mother_name ?? null,
      guardian_name: row.effective_guardian_name ?? row.guardian_name ?? null,
      guardian_phone: row.effective_guardian_phone ?? row.guardian_phone ?? null,
      guardian_email: row.effective_guardian_email ?? row.guardian_email ?? null,
    }));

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
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const body = await request.json();

    const requestedRegNo = String(
      body.registration_no ??
        body.registrationNumber ??
        body.admission_no ??
        body.admissionNo ??
        ""
    ).trim();
    const fullName = String(
      body.full_name ||
        body.name ||
        [body.first_name || body.firstName, body.middle_name || body.middleName, body.last_name || body.lastName]
          .filter(Boolean)
          .join(" ")
    ).trim();

    if (!fullName) {
      return NextResponse.json(
        { error: "Student Full Name is required" },
        { status: 400 }
      );
    }

    const { registrationNo, usedAutoSequence } = await allocateRegistrationNumber({
      manualNumber: requestedRegNo,
      autoGenerate: body.autoGenerateRegNo === true || !requestedRegNo,
    });

    const batchId = parseNumericId(body.batch_id ?? body.batchId, "BAT-");
    const familyId = parseNumericId(body.family_id ?? body.familyId, "FAM-");
    const portalLoginId =
      String(body.portal_login_id || body.loginId || "").trim() || registrationNo;
    const portalPassword =
      String(body.portal_password || body.loginPassword || "").trim() ||
      generateStudentPortalPassword();

    const result = await dbQuery<ResultSetHeader>(
      `INSERT INTO students (
        institute_id, admission_no, full_name, first_name, middle_name, last_name,
        roll_no, gender, dob, batch_id, batch_name, phone, email,
        guardian_name, father_name, mother_name, guardian_phone, guardian_email,
        address, photo_url, portal_login_id, portal_password, family_id,
        pending_fees, status, admission_date
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURDATE()))`,
      [
        registrationNo,
        fullName,
        body.first_name ?? body.firstName ?? null,
        body.middle_name ?? body.middleName ?? null,
        body.last_name ?? body.lastName ?? null,
        body.roll_no ?? body.rollNo ?? null,
        body.gender || "Male",
        body.dob || null,
        batchId,
        body.batch_name ?? body.classBatch ?? null,
        body.phone ?? null,
        body.email ?? body.parentEmail ?? null,
        body.guardian_name ?? body.guardianName ?? null,
        body.father_name ?? body.fatherName ?? null,
        body.mother_name ?? body.motherName ?? null,
        body.guardian_phone ?? body.parentPhone ?? null,
        body.guardian_email ?? body.parentEmail ?? null,
        body.address ?? null,
        body.photo_url ?? body.photoUrl ?? null,
        portalLoginId || null,
        portalPassword || null,
        familyId,
        Number(body.pending_fees || 0),
        normalizeStudentStatus(body.status),
        body.admission_date ? String(body.admission_date).slice(0, 10) : null,
      ]
    );

    await commitRegistrationSequence(usedAutoSequence);

    const createdRows = await dbQuery<StudentRow[]>(
      "SELECT * FROM students WHERE id = ? LIMIT 1",
      [result.insertId]
    );

    return NextResponse.json({
      success: true,
      studentId: result.insertId,
      registrationNumber: registrationNo,
      loginId: portalLoginId,
      portalPassword,
      student: createdRows[0] || null,
      message: "Student added successfully",
    });
  } catch (error: unknown) {
    const err = error as { code?: string };
    console.error("Error adding student:", error);
    if (err.code === "ER_DUP_ENTRY") {
      return NextResponse.json(
        { error: "A student with this Registration Number already exists." },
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
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const body = await request.json();

    const numericId = parseNumericId(body.id, "STU-");
    const admissionNo =
      body.registration_no ??
      body.registrationNumber ??
      body.admission_no ??
      body.admissionNo;

    if (!numericId && !admissionNo) {
      return NextResponse.json(
        { error: "Student ID or Registration Number required" },
        { status: 400 }
      );
    }

    const updates: string[] = [];
    const params: unknown[] = [];

    const assign = (col: string, val: unknown) => {
      if (val !== undefined) {
        updates.push(`\`${col}\` = ?`);
        params.push(val);
      }
    };

    assign("admission_no", admissionNo);
    assign("full_name", body.full_name ?? body.name);
    assign("first_name", body.first_name ?? body.firstName);
    assign("middle_name", body.middle_name ?? body.middleName);
    assign("last_name", body.last_name ?? body.lastName);
    assign("roll_no", body.roll_no ?? body.rollNo);
    assign("gender", body.gender);
    assign("dob", body.dob);
    if (body.batch_id !== undefined || body.batchId !== undefined) {
      assign("batch_id", parseNumericId(body.batch_id ?? body.batchId, "BAT-"));
    }
    assign("batch_name", body.batch_name ?? body.classBatch);
    assign("phone", body.phone);
    assign("email", body.email ?? body.parentEmail);
    assign("guardian_name", body.guardian_name ?? body.guardianName);
    assign("father_name", body.father_name ?? body.fatherName);
    assign("mother_name", body.mother_name ?? body.motherName);
    assign("guardian_phone", body.guardian_phone ?? body.parentPhone);
    assign("guardian_email", body.guardian_email ?? body.parentEmail);
    assign("address", body.address);
    if (body.photo_url !== undefined || body.photoUrl !== undefined) {
      assign("photo_url", (body.photo_url ?? body.photoUrl) || null);
    }
    assign(
      "portal_login_id",
      body.portal_login_id ?? body.loginId ?? (admissionNo !== undefined ? admissionNo : undefined)
    );
    if (body.portal_password || body.loginPassword) {
      assign("portal_password", body.portal_password ?? body.loginPassword);
    }
    if (body.family_id !== undefined || body.familyId !== undefined) {
      assign("family_id", parseNumericId(body.family_id ?? body.familyId, "FAM-"));
    }
    if (body.pending_fees !== undefined) {
      assign("pending_fees", Number(body.pending_fees || 0));
    }
    if (body.status !== undefined) {
      assign("status", normalizeStudentStatus(body.status));
    }

    if (updates.length > 0) {
      if (numericId) {
        params.push(numericId);
        await dbQuery<ResultSetHeader>(
          `UPDATE students SET ${updates.join(", ")} WHERE id = ? AND institute_id = 1`,
          params
        );
      } else {
        params.push(String(admissionNo));
        await dbQuery<ResultSetHeader>(
          `UPDATE students SET ${updates.join(", ")} WHERE admission_no = ? AND institute_id = 1`,
          params
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "Student updated successfully",
    });
  } catch (error: unknown) {
    const err = error as { code?: string };
    console.error("Error updating student:", error);
    if (err.code === "ER_DUP_ENTRY") {
      return NextResponse.json(
        { error: "A student with this Registration Number already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to update student" },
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
    const id = parseNumericId(searchParams.get("id"), "STU-");

    if (!id) {
      return NextResponse.json({ error: "Student ID required" }, { status: 400 });
    }

    await dbQuery<ResultSetHeader>(
      "DELETE FROM attendance WHERE student_id = ? AND institute_id = 1",
      [id]
    );
    await dbQuery<ResultSetHeader>(
      "DELETE FROM students WHERE id = ? AND institute_id = 1",
      [id]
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
