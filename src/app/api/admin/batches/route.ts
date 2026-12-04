import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface BatchRow extends RowDataPacket {
  id: number;
  name: string;
  code: string | null;
  course: string | null;
  class_name: string | null;
  subject: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  room: string | null;
  capacity: number;
  schedule_timing: string | null;
  days: string | null;
  weekly_schedule: string | null;
  fee: number;
  admission_fee: number;
  late_fee_type: string | null;
  late_fee_amount: number;
  grace_days: number;
  due_day: number;
  start_date: string | null;
  end_date: string | null;
  academic_year: string | null;
  status: string;
  created_at: string;
}

interface EnrolledStudentRow extends RowDataPacket {
  id: number;
  batch_id: number;
}

function parseNumericId(val: unknown, prefix: string): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(String(val).replace(prefix, "").trim());
  return Number.isFinite(num) && num > 0 ? num : null;
}

export async function GET() {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const [batches, studentLinks] = await Promise.all([
      dbQuery<BatchRow[]>(
        "SELECT * FROM batches WHERE institute_id = 1 ORDER BY id DESC"
      ),
      dbQuery<EnrolledStudentRow[]>(
        "SELECT id, batch_id FROM students WHERE institute_id = 1 AND batch_id IS NOT NULL"
      ),
    ]);

    const studentsByBatch = new Map<number, string[]>();
    for (const s of studentLinks) {
      const list = studentsByBatch.get(s.batch_id) || [];
      list.push(`STU-${s.id}`);
      studentsByBatch.set(s.batch_id, list);
    }

    const enriched = batches.map((b) => {
      let weeklySchedule: Record<string, unknown> = {};
      if (b.weekly_schedule) {
        try {
          weeklySchedule = JSON.parse(b.weekly_schedule) as Record<string, unknown>;
        } catch {
          weeklySchedule = {};
        }
      }
      const studentIds = studentsByBatch.get(b.id) || [];
      return {
        ...b,
        weekly_schedule_obj: weeklySchedule,
        student_ids: studentIds,
        student_count: studentIds.length,
      };
    });

    return NextResponse.json({ success: true, batches: enriched });
  } catch (error) {
    console.error("Error fetching batches:", error);
    return NextResponse.json(
      { error: "Failed to fetch batches from database" },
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
    const name = String(body.name ?? body.batchName ?? "").trim();

    if (!name) {
      return NextResponse.json(
        { error: "Batch name is required" },
        { status: 400 }
      );
    }

    const weeklyRaw = body.weekly_schedule ?? body.weeklySchedule;
    const weeklyScheduleStr =
      typeof weeklyRaw === "string"
        ? weeklyRaw
        : weeklyRaw && typeof weeklyRaw === "object"
          ? JSON.stringify(weeklyRaw)
          : null;

    const daysStr = body.days ?? body.schedule_timing ?? body.schedule ?? null;
    const timingStr =
      body.schedule_timing ?? body.timing ?? body.days ?? body.schedule ?? null;

    const result = await dbQuery<ResultSetHeader>(
      `INSERT INTO batches (
        institute_id, name, code, course, class_name, subject,
        teacher_id, teacher_name, room, capacity, schedule_timing, days,
        weekly_schedule, fee, admission_fee, late_fee_type, late_fee_amount,
        grace_days, due_day, start_date, end_date, academic_year, status
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        body.code ?? body.batchCode ?? null,
        body.course ?? null,
        body.class_name ?? body.className ?? null,
        body.subject ?? null,
        body.teacher_id ?? body.teacherId ?? null,
        body.teacher_name ?? body.teacherName ?? body.teacher ?? null,
        body.room ?? body.classroom ?? null,
        Number(body.capacity ?? 40),
        timingStr,
        daysStr,
        weeklyScheduleStr,
        Number(body.fee ?? 0),
        Number(body.admission_fee ?? body.admissionFee ?? 0),
        body.late_fee_type ?? body.lateFeeType ?? "fixed",
        Number(body.late_fee_amount ?? body.lateFeeAmount ?? 0),
        Number(body.grace_days ?? body.graceDays ?? 0),
        Number(body.due_day ?? body.dueDay ?? 10),
        body.start_date ?? body.startDate ?? null,
        body.end_date ?? body.endDate ?? null,
        body.academic_year ?? body.academicYear ?? null,
        body.status || "Active",
      ]
    );

    return NextResponse.json({
      success: true,
      batchId: result.insertId,
      message: "Batch created successfully",
    });
  } catch (error) {
    console.error("Error creating batch:", error);
    return NextResponse.json(
      { error: "Failed to create batch" },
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
    const numericId = parseNumericId(body.id, "BAT-");

    if (!numericId) {
      return NextResponse.json({ error: "Batch ID required" }, { status: 400 });
    }

    // Handle student enrollment actions directly in MySQL
    if (body.action === "assign_students" && Array.isArray(body.studentIds)) {
      const batchRows = await dbQuery<BatchRow[]>(
        "SELECT id, name FROM batches WHERE id = ? AND institute_id = 1 LIMIT 1",
        [numericId]
      );
      if (!batchRows.length) {
        return NextResponse.json({ error: "Batch not found" }, { status: 404 });
      }
      const batchTitle = batchRows[0].name;
      for (const sid of body.studentIds) {
        const stuNum = parseNumericId(sid, "STU-");
        if (stuNum) {
          await dbQuery<ResultSetHeader>(
            "UPDATE students SET batch_id = ?, batch_name = ? WHERE id = ? AND institute_id = 1",
            [numericId, batchTitle, stuNum]
          );
        }
      }
      return NextResponse.json({ success: true, message: "Students assigned to batch" });
    }

    if (body.action === "remove_student" && body.studentId) {
      const stuNum = parseNumericId(body.studentId, "STU-");
      if (stuNum) {
        await dbQuery<ResultSetHeader>(
          "UPDATE students SET batch_id = NULL, batch_name = '' WHERE id = ? AND batch_id = ? AND institute_id = 1",
          [stuNum, numericId]
        );
      }
      return NextResponse.json({ success: true, message: "Student removed from batch" });
    }

    const name = body.name ?? body.batchName;
    const weeklyRaw = body.weekly_schedule ?? body.weeklySchedule;
    const weeklyScheduleStr =
      weeklyRaw === undefined
        ? undefined
        : typeof weeklyRaw === "string"
          ? weeklyRaw
          : JSON.stringify(weeklyRaw);

    const fields: [string, unknown][] = [
      ["name", name],
      ["code", body.code ?? body.batchCode],
      ["course", body.course],
      ["class_name", body.class_name ?? body.className],
      ["subject", body.subject],
      ["teacher_id", body.teacher_id ?? body.teacherId],
      ["teacher_name", body.teacher_name ?? body.teacherName ?? body.teacher],
      ["room", body.room ?? body.classroom],
      ["capacity", body.capacity !== undefined ? Number(body.capacity) : undefined],
      ["schedule_timing", body.schedule_timing ?? body.timing ?? body.days ?? body.schedule],
      ["days", body.days],
      ["weekly_schedule", weeklyScheduleStr],
      ["fee", body.fee !== undefined ? Number(body.fee) : undefined],
      ["admission_fee", (body.admission_fee ?? body.admissionFee) !== undefined ? Number(body.admission_fee ?? body.admissionFee) : undefined],
      ["late_fee_type", body.late_fee_type ?? body.lateFeeType],
      ["late_fee_amount", (body.late_fee_amount ?? body.lateFeeAmount) !== undefined ? Number(body.late_fee_amount ?? body.lateFeeAmount) : undefined],
      ["grace_days", (body.grace_days ?? body.graceDays) !== undefined ? Number(body.grace_days ?? body.graceDays) : undefined],
      ["due_day", (body.due_day ?? body.dueDay) !== undefined ? Number(body.due_day ?? body.dueDay) : undefined],
      ["start_date", body.start_date ?? body.startDate],
      ["end_date", body.end_date ?? body.endDate],
      ["academic_year", body.academic_year ?? body.academicYear],
      ["status", body.status],
    ];

    const sets: string[] = [];
    const params: unknown[] = [];
    for (const [col, val] of fields) {
      if (val !== undefined) {
        sets.push(`\`${col}\` = ?`);
        params.push(val);
      }
    }

    if (sets.length > 0) {
      params.push(numericId);
      await dbQuery<ResultSetHeader>(
        `UPDATE batches SET ${sets.join(", ")} WHERE id = ? AND institute_id = 1`,
        params
      );
      if (name) {
        await dbQuery<ResultSetHeader>(
          "UPDATE students SET batch_name = ? WHERE batch_id = ? AND institute_id = 1",
          [String(name), numericId]
        );
      }
    }

    return NextResponse.json({ success: true, message: "Batch updated" });
  } catch (error) {
    console.error("Error updating batch:", error);
    return NextResponse.json(
      { error: "Failed to update batch" },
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
    const numericId = parseNumericId(searchParams.get("id"), "BAT-");

    if (!numericId) {
      return NextResponse.json({ error: "Batch ID required" }, { status: 400 });
    }

    await dbQuery<ResultSetHeader>(
      "UPDATE students SET batch_id = NULL, batch_name = '' WHERE batch_id = ? AND institute_id = 1",
      [numericId]
    );
    await dbQuery<ResultSetHeader>(
      "DELETE FROM batches WHERE id = ? AND institute_id = 1",
      [numericId]
    );

    return NextResponse.json({ success: true, message: "Batch deleted" });
  } catch (error) {
    console.error("Error deleting batch:", error);
    return NextResponse.json(
      { error: "Failed to delete batch" },
      { status: 500 }
    );
  }
}
