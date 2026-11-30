import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface BatchRow extends RowDataPacket {
  id: number;
  name: string;
  code: string | null;
  teacher_name: string | null;
  room: string | null;
  capacity: number;
  schedule_timing: string | null;
  status: string;
  student_count?: number;
}

export async function GET() {
  try {
    const batches = await dbQuery<BatchRow[]>(
      `SELECT b.*, 
        (SELECT COUNT(*) FROM students s WHERE s.batch_id = b.id AND s.status = 'Active') as student_count
       FROM batches b 
       WHERE b.institute_id = 1 
       ORDER BY b.id DESC`
    );

    return NextResponse.json({ success: true, batches });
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
    const body = await request.json();
    const { name, code, teacher_name, room, capacity, schedule_timing, status } =
      body;

    if (!name) {
      return NextResponse.json(
        { error: "Batch name is required" },
        { status: 400 }
      );
    }

    const result = await dbQuery<ResultSetHeader>(
      `INSERT INTO batches (
        institute_id, name, code, teacher_name, room, capacity, schedule_timing, status
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        code || null,
        teacher_name || null,
        room || null,
        capacity || 40,
        schedule_timing || null,
        status || "Active",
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
    const body = await request.json();
    const { id, name, code, teacher_name, room, capacity, schedule_timing, status } =
      body;

    if (!id) {
      return NextResponse.json({ error: "Batch ID required" }, { status: 400 });
    }

    await dbQuery<ResultSetHeader>(
      `UPDATE batches SET
        name = COALESCE(?, name),
        code = COALESCE(?, code),
        teacher_name = COALESCE(?, teacher_name),
        room = COALESCE(?, room),
        capacity = COALESCE(?, capacity),
        schedule_timing = COALESCE(?, schedule_timing),
        status = COALESCE(?, status)
      WHERE id = ? AND institute_id = 1`,
      [name, code, teacher_name, room, capacity, schedule_timing, status, id]
    );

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
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Batch ID required" }, { status: 400 });
    }

    await dbQuery<ResultSetHeader>(
      "DELETE FROM batches WHERE id = ? AND institute_id = 1",
      [Number(id)]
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
