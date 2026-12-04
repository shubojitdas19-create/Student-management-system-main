import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { RowDataPacket } from "mysql2/promise";

interface VerifyStudentRow extends RowDataPacket {
  id: number;
  institute_id: number;
  admission_no: string;
  full_name: string;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  gender: string | null;
  dob: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  photo_url: string | null;
  admission_date: string | null;
  status: string;
  batch_id: number | null;
  batch_name: string | null;
  father_name: string | null;
  mother_name: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  fam_father_name: string | null;
  fam_mother_name: string | null;
  fam_guardian_name: string | null;
  fam_phone: string | null;
  fam_email: string | null;
  fam_address: string | null;
  bat_name: string | null;
  bat_code: string | null;
  bat_course: string | null;
  bat_academic_year: string | null;
  bat_status: string | null;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ studentId: string }> }
) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession({ allowStaffPortal: true });
    if ("response" in auth) return auth.response;

    const { studentId } = await context.params;
    const decodedId = decodeURIComponent(String(studentId || "")).trim();
    if (!decodedId) {
      return NextResponse.json({ error: "Student ID is required." }, { status: 400 });
    }

    const cleanedNumeric = Number(decodedId.replace(/^STU-/i, "").trim());
    const hasNumeric = Number.isFinite(cleanedNumeric) && cleanedNumeric > 0;

    const rows = await dbQuery<VerifyStudentRow[]>(
      `SELECT
        s.id, s.institute_id, s.admission_no, s.full_name,
        s.first_name, s.middle_name, s.last_name, s.gender, s.dob,
        s.phone, s.email, s.address, s.photo_url, s.admission_date, s.status,
        s.batch_id, s.batch_name,
        s.father_name, s.mother_name, s.guardian_name, s.guardian_phone, s.guardian_email,
        f.father_name AS fam_father_name, f.mother_name AS fam_mother_name,
        f.guardian_name AS fam_guardian_name, f.phone AS fam_phone,
        f.email AS fam_email, f.address AS fam_address,
        b.name AS bat_name, b.code AS bat_code, b.course AS bat_course,
        b.academic_year AS bat_academic_year, b.status AS bat_status
      FROM students s
      LEFT JOIN families f ON f.id = s.family_id
      LEFT JOIN batches b ON b.id = s.batch_id
      WHERE s.institute_id = ?
        AND (${hasNumeric ? "s.id = ? OR " : ""}LOWER(s.admission_no) = LOWER(?))
      LIMIT 1`,
      hasNumeric
        ? [auth.instituteId, cleanedNumeric, decodedId]
        : [auth.instituteId, decodedId]
    );

    const row = rows[0];
    if (!row) {
      return NextResponse.json({ error: "Student record not found." }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      student: {
        id: row.id,
        admission_number: row.admission_no,
        full_name: row.full_name,
        first_name: row.first_name,
        middle_name: row.middle_name,
        last_name: row.last_name,
        dob: row.dob,
        gender: row.gender,
        phone: row.phone,
        email: row.email,
        address: row.address,
        photo_url: row.photo_url,
        admission_date: row.admission_date,
        status: row.status,
      },
      family: {
        father_name: row.father_name || row.fam_father_name,
        father_phone: row.guardian_phone || row.fam_phone,
        father_email: row.guardian_email || row.fam_email,
        mother_name: row.mother_name || row.fam_mother_name,
        guardian_name: row.guardian_name || row.fam_guardian_name,
        guardian_phone: row.guardian_phone || row.fam_phone,
        address: row.fam_address || row.address,
      },
      batch: {
        name: row.bat_name || row.batch_name,
        code: row.bat_code,
        course_name: row.bat_course,
        academic_year: row.bat_academic_year,
        status: row.bat_status,
      },
    });
  } catch (error) {
    console.error("Error verifying student:", error);
    return NextResponse.json(
      { error: "Unable to verify this student record." },
      { status: 500 }
    );
  }
}
