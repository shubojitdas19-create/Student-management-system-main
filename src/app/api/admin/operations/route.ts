import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

export async function GET() {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const [schedRows, taskRows, resRows] = await Promise.all([
      dbQuery<RowDataPacket[]>(
        "SELECT * FROM ops_schedules WHERE institute_id = 1 ORDER BY id DESC"
      ),
      dbQuery<RowDataPacket[]>(
        "SELECT * FROM ops_tasks WHERE institute_id = 1 ORDER BY id DESC"
      ),
      dbQuery<RowDataPacket[]>(
        "SELECT * FROM ops_resources WHERE institute_id = 1 ORDER BY id DESC"
      ),
    ]);

    return NextResponse.json({
      success: true,
      schedules: schedRows.map((s) => ({
        id: String(s.id),
        title: s.title,
        category: s.category,
        date: s.schedule_date,
        start: s.start_time || "",
        end: s.end_time || "",
        room: s.room || "",
        assigned: s.assigned || "",
        status: s.status || "Scheduled",
        notes: s.notes || "",
      })),
      tasks: taskRows.map((t) => ({
        id: String(t.id),
        title: t.title,
        department: t.department || "",
        due: t.due_date || "",
        priority: t.priority || "Medium",
        assigned: t.assigned || "",
        status: t.status || "Pending",
      })),
      resources: resRows.map((r) => ({
        id: String(r.id),
        name: r.name,
        type: r.type || "Classroom",
        capacity: Number(r.capacity || 0),
        location: r.location || "",
        status: r.status || "Available",
        className: r.class_name || "",
        batchId: r.batch_id || "",
        batchName: r.batch_name || "",
      })),
    });
  } catch (error) {
    console.error("Error loading operations:", error);
    return NextResponse.json(
      { error: "Failed to load schedule & operations." },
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
    const kind = String(body.kind || "schedule");

    if (kind === "task") {
      const title = String(body.title || "").trim();
      if (!title) return NextResponse.json({ error: "Task title required." }, { status: 400 });
      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO ops_tasks (institute_id, title, department, due_date, priority, assigned, status)
         VALUES (1, ?, ?, ?, ?, ?, ?)`,
        [
          title,
          body.department || "",
          body.due || "",
          body.priority || "Medium",
          body.assigned || "",
          body.status || "Pending",
        ]
      );
      return NextResponse.json({ success: true, id: String(res.insertId) });
    }

    if (kind === "resource") {
      const name = String(body.name || "").trim();
      if (!name) return NextResponse.json({ error: "Resource name required." }, { status: 400 });
      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO ops_resources (institute_id, name, type, capacity, location, status, class_name, batch_id, batch_name)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          name,
          body.type || "Classroom",
          Number(body.capacity || 0),
          body.location || "",
          body.status || "Available",
          body.className || "",
          body.batchId || "",
          body.batchName || "",
        ]
      );
      return NextResponse.json({ success: true, id: String(res.insertId) });
    }

    const title = String(body.title || "").trim();
    if (!title) return NextResponse.json({ error: "Schedule title required." }, { status: 400 });
    const res = await dbQuery<ResultSetHeader>(
      `INSERT INTO ops_schedules (institute_id, title, category, schedule_date, start_time, end_time, room, assigned, status, notes)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        body.category || "Class",
        body.date || new Date().toISOString().slice(0, 10),
        body.start || "",
        body.end || "",
        body.room || "",
        body.assigned || "",
        body.status || "Scheduled",
        body.notes || "",
      ]
    );
    return NextResponse.json({ success: true, id: String(res.insertId) });
  } catch (error) {
    console.error("Error saving operations record:", error);
    return NextResponse.json(
      { error: "Failed to save operations item." },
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
    const kind = String(body.kind || "schedule");
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });

    if (kind === "task") {
      await dbQuery<ResultSetHeader>(
        `UPDATE ops_tasks SET
          title = COALESCE(?, title), department = COALESCE(?, department),
          due_date = COALESCE(?, due_date), priority = COALESCE(?, priority),
          assigned = COALESCE(?, assigned), status = COALESCE(?, status)
         WHERE id = ? AND institute_id = 1`,
        [
          body.title,
          body.department,
          body.due,
          body.priority,
          body.assigned,
          body.status,
          id,
        ]
      );
      return NextResponse.json({ success: true });
    }

    if (kind === "resource") {
      await dbQuery<ResultSetHeader>(
        `UPDATE ops_resources SET
          name = COALESCE(?, name), type = COALESCE(?, type),
          capacity = COALESCE(?, capacity), location = COALESCE(?, location),
          status = COALESCE(?, status), class_name = COALESCE(?, class_name),
          batch_id = COALESCE(?, batch_id), batch_name = COALESCE(?, batch_name)
         WHERE id = ? AND institute_id = 1`,
        [
          body.name,
          body.type,
          body.capacity !== undefined ? Number(body.capacity) : undefined,
          body.location,
          body.status,
          body.className,
          body.batchId,
          body.batchName,
          id,
        ]
      );
      return NextResponse.json({ success: true });
    }

    await dbQuery<ResultSetHeader>(
      `UPDATE ops_schedules SET
        title = COALESCE(?, title), category = COALESCE(?, category),
        schedule_date = COALESCE(?, schedule_date), start_time = COALESCE(?, start_time),
        end_time = COALESCE(?, end_time), room = COALESCE(?, room),
        assigned = COALESCE(?, assigned), status = COALESCE(?, status), notes = COALESCE(?, notes)
       WHERE id = ? AND institute_id = 1`,
      [
        body.title,
        body.category,
        body.date,
        body.start,
        body.end,
        body.room,
        body.assigned,
        body.status,
        body.notes,
        id,
      ]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating operations record:", error);
    return NextResponse.json(
      { error: "Failed to update operations item." },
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
    const kind = searchParams.get("kind") || "schedule";
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });

    const table =
      kind === "task"
        ? "ops_tasks"
        : kind === "resource"
          ? "ops_resources"
          : "ops_schedules";
    await dbQuery<ResultSetHeader>(
      `DELETE FROM ${table} WHERE id = ? AND institute_id = 1`,
      [id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting operations item:", error);
    return NextResponse.json(
      { error: "Failed to delete operations item." },
      { status: 500 }
    );
  }
}
