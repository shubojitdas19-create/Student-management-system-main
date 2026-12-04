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
    const notifications = await dbQuery<RowDataPacket[]>(
      "SELECT * FROM notifications WHERE institute_id = 1 ORDER BY id DESC"
    );
    const unreadCount = notifications.filter(
      (n) => String(n.status || "Unread") !== "Read"
    ).length;

    return NextResponse.json({
      success: true,
      notifications: notifications.map((n) => ({
        ...n,
        id: String(n.id),
        createdAt: n.created_at,
        updatedAt: n.created_at,
      })),
      unreadCount,
      totalCount: notifications.length,
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return NextResponse.json(
      { error: "Failed to load notifications" },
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
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json(
        { error: "Notification title is required" },
        { status: 400 }
      );
    }
    const res = await dbQuery<ResultSetHeader>(
      `INSERT INTO notifications (institute_id, title, message, category, status)
       VALUES (1, ?, ?, ?, ?)`,
      [
        title,
        body.message || body.details || "",
        body.category || "System",
        body.status || "Unread",
      ]
    );
    return NextResponse.json({ success: true, id: String(res.insertId) });
  } catch (error) {
    console.error("Error creating notification:", error);
    return NextResponse.json(
      { error: "Failed to create notification" },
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
    if (body.action === "mark_all_read") {
      await dbQuery<ResultSetHeader>(
        "UPDATE notifications SET status = 'Read' WHERE institute_id = 1"
      );
      return NextResponse.json({ success: true });
    }
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }
    await dbQuery<ResultSetHeader>(
      "UPDATE notifications SET status = ? WHERE id = ? AND institute_id = 1",
      [body.status || "Read", id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating notification:", error);
    return NextResponse.json(
      { error: "Failed to update notification" },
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
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }
    await dbQuery<ResultSetHeader>(
      "DELETE FROM notifications WHERE id = ? AND institute_id = 1",
      [id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting notification:", error);
    return NextResponse.json(
      { error: "Failed to delete notification" },
      { status: 500 }
    );
  }
}
