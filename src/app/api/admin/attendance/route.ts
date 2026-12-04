import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface AttendanceRecord extends RowDataPacket {
  id: number;
  student_id: number;
  admission_no: string;
  student_name: string;
  roll_no: string | null;
  batch_id: number | null;
  batch_name: string | null;
  date: string;
  status: string;
  remarks: string | null;
  marked_by?: string | null;
  attendance_id?: number | null;
}

function parseNumericId(val: unknown, prefix: string): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(String(val).replace(prefix, "").trim());
  return Number.isFinite(num) && num > 0 ? num : null;
}

export async function GET(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const all = searchParams.get("all");
    const date = searchParams.get("date") || new Date().toISOString().slice(0, 10);
    const batchId = parseNumericId(searchParams.get("batch_id"), "BAT-");

    if (all === "1" || searchParams.get("raw") === "1") {
      let rawSql = `
        SELECT
          a.id,
          a.student_id,
          s.admission_no,
          s.full_name AS student_name,
          s.roll_no,
          a.batch_id,
          COALESCE(b.name, s.batch_name) AS batch_name,
          DATE_FORMAT(a.date, '%Y-%m-%d') AS date,
          a.status,
          a.remarks,
          a.marked_by,
          a.id AS attendance_id
        FROM attendance a
        LEFT JOIN students s ON s.id = a.student_id
        LEFT JOIN batches b ON b.id = a.batch_id
        WHERE a.institute_id = 1
      `;
      const rawParams: unknown[] = [];
      if (batchId) {
        rawSql += " AND a.batch_id = ?";
        rawParams.push(batchId);
      }
      rawSql += " ORDER BY a.date DESC, a.id DESC";
      const records = await dbQuery<AttendanceRecord[]>(rawSql, rawParams);
      return NextResponse.json({ success: true, records });
    }

    let sql = `
      SELECT 
        s.id AS student_id,
        s.admission_no,
        s.full_name AS student_name,
        s.roll_no,
        s.batch_id,
        s.batch_name,
        ? AS date,
        COALESCE(a.status, 'Present') AS status,
        a.remarks,
        a.id AS attendance_id
      FROM students s
      LEFT JOIN attendance a 
        ON a.student_id = s.id 
        AND a.date = ? 
        AND a.institute_id = 1
      WHERE s.institute_id = 1 AND LOWER(s.status) = 'active'
    `;

    const params: unknown[] = [date, date];

    if (batchId) {
      sql += " AND s.batch_id = ?";
      params.push(batchId);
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
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const body = await request.json();
    const { date, batch_id, batchId } = body;
    const list = body.attendances || body.entries || body.records;

    if (!date || !Array.isArray(list) || list.length === 0) {
      return NextResponse.json(
        { error: "Date and attendance entries are required" },
        { status: 400 }
      );
    }

    const numericBatchId = parseNumericId(batch_id ?? batchId, "BAT-");

    for (const item of list) {
      const studentNum = parseNumericId(item.student_id ?? item.studentId, "STU-");
      if (!studentNum) continue;
      const itemBatchId =
        numericBatchId ?? parseNumericId(item.batch_id ?? item.batchId, "BAT-");

      await dbQuery<ResultSetHeader>(
        `INSERT INTO attendance (institute_id, student_id, batch_id, date, status, remarks, marked_by)
         VALUES (1, ?, ?, ?, ?, ?, 'Admin')
         ON DUPLICATE KEY UPDATE 
          batch_id = VALUES(batch_id),
          status = VALUES(status),
          remarks = VALUES(remarks)`,
        [
          studentNum,
          itemBatchId,
          String(date).slice(0, 10),
          item.status || "Present",
          item.remarks || null,
        ]
      );
    }

    return NextResponse.json({
      success: true,
      message: `Marked attendance for ${list.length} students.`,
    });
  } catch (error) {
    console.error("Error saving attendance:", error);
    return NextResponse.json(
      { error: "Failed to save attendance" },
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
    const id = parseNumericId(searchParams.get("id"), "ATT-");
    if (!id) {
      return NextResponse.json({ error: "Attendance ID required" }, { status: 400 });
    }
    await dbQuery<ResultSetHeader>(
      "DELETE FROM attendance WHERE id = ? AND institute_id = 1",
      [id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting attendance record:", error);
    return NextResponse.json(
      { error: "Failed to delete attendance record" },
      { status: 500 }
    );
  }
}
