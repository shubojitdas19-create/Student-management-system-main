import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

interface PublicBatchRow extends RowDataPacket {
  id: number;
  name: string;
  course: string | null;
  status: string;
}

export async function GET() {
  try {
    await ensureMysqlSchema();
    const batches = await dbQuery<PublicBatchRow[]>(
      `SELECT id, name, course, status
       FROM batches
       WHERE institute_id = 1
         AND LOWER(COALESCE(status, 'active')) NOT IN ('inactive', 'archived', 'deleted', 'suspended')
       ORDER BY id DESC`
    );
    return NextResponse.json({ success: true, batches });
  } catch (error) {
    console.error("Error loading public batches:", error);
    return NextResponse.json(
      { error: "Unable to load available batches." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();
    const body = await request.json().catch(() => null);

    const studentName = String(body?.student_name || "").trim().slice(0, 120);
    const phone = String(body?.phone || "").replace(/\s+/g, "").trim().slice(0, 20);
    const email = body?.email ? String(body.email).trim().slice(0, 160) : null;
    const interestedCourse = String(body?.interested_course || "").trim().slice(0, 150);
    const notes = body?.notes ? String(body.notes).trim().slice(0, 1200) : null;

    if (!studentName || !phone || !interestedCourse) {
      return NextResponse.json(
        { error: "Student name, phone number, and interested course are required." },
        { status: 400 }
      );
    }

    if (!/^[+0-9()-]{8,20}$/.test(phone)) {
      return NextResponse.json(
        { error: "Please enter a valid phone number." },
        { status: 400 }
      );
    }

    const result = await dbQuery<ResultSetHeader>(
      `INSERT INTO enquiries (
        institute_id, student_name, phone, email, interested_course,
        source, status, notes
      ) VALUES (1, ?, ?, ?, ?, 'Admission Link', 'New', ?)`,
      [studentName, phone, email, interestedCourse, notes]
    );

    return NextResponse.json({
      success: true,
      enquiryId: result.insertId,
    });
  } catch (error) {
    console.error("Error submitting admission enquiry:", error);
    return NextResponse.json(
      { error: "Unable to submit your enquiry. Please try again." },
      { status: 500 }
    );
  }
}
