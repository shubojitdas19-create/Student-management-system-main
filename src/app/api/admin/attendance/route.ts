import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface AttendanceRecord extends RowDataPacket {
  id: number;
  student_id: number;
  admission_no: string;
  student_name: string;
  roll_no: string | null;
  batch_id: number;
  batch_name: string;
  date: string;
  status: "Present" | "Absent" | "Late" | "Leave";
  remarks: string | null;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") || new Date().toISOString().slice(0, 10);
    const batchId = searchParams.get("batch_id");

    let sql = `
      SELECT 
        s.id as student_id,
        s.admission_no,
        s.full_name as student_name,
        s.roll_no,
        s.batch_id,
        s.batch_name,
        ? as date,
        COALESCE(a.status, 'Present') as status,
        a.remarks,
        a.id as attendance_id
      FROM students s
      LEFT JOIN attendance a 
        ON a.student_id = s.id 
        AND a.date = ? 
        AND a.institute_id = 1
      WHERE s.institute_id = 1 AND s.status = 'Active'
    `;

    const params: unknown[] = [date, date];

    if (batchId) {
      sql += " AND s.batch_id = ?";
      params.push(Number(batchId));
    }

    sql += " ORDER BY s.roll_no ASC, s.full_name ASC";

    const records = await dbQuery<AttendanceRecord[]>(sql, params);
    return NextResponse.json({ success: true, date, records });
  } catch (error) {
    console.error("Error fetching attendance:", error);
    return NextResponse.json(
      { error: "Failed to load attendance records" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { date, batch_id, attendances } = body;

    if (!date || !Array.isArray(attendances) || attendances.length === 0) {
      return NextResponse.json(
        { error: "Date and attendance entries are required" },
        { status: 400 }
      );
    }

    // Insert or update attendance records in batch
    for (const item of attendances) {
      await dbQuery<ResultSetHeader>(
        `INSERT INTO attendance (institute_id, student_id, batch_id, date, status, remarks, marked_by)
         VALUES (1, ?, ?, ?, ?, ?, 'Admin')
         ON DUPLICATE KEY UPDATE 
          status = VALUES(status),
          remarks = VALUES(remarks)`,
        [
          item.student_id,
          batch_id || item.batch_id || null,
          date,
          item.status || "Present",
          item.remarks || null,
        ]
      );
    }

    return NextResponse.json({
      success: true,
      message: `Marked attendance for ${attendances.length} students.`,
    });
  } catch (error) {
    console.error("Error saving attendance:", error);
    return NextResponse.json(
      { error: "Failed to save attendance" },
      { status: 500 }
    );
  }
}
