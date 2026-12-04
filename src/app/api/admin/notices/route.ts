import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface NoticeRow extends RowDataPacket {
  id: number;
  institute_id: number;
  title: string;
  content: string;
  target_audience: string;
  audience_data: string | null;
  priority: string;
  status: string | null;
  publish_date: string | null;
  publish_at: string | null;
  created_at: string;
}

interface EventDbRow extends RowDataPacket {
  id: number;
  institute_id: number;
  title: string;
  description: string | null;
  event_type: string;
  start_at: string;
  end_at: string;
  all_day: number;
  location: string | null;
  audience_type: string;
  audience_id: string | null;
  status: string;
}

export async function GET() {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const [noticeRows, eventRows] = await Promise.all([
      dbQuery<NoticeRow[]>(
        "SELECT * FROM notices WHERE institute_id = 1 ORDER BY id DESC"
      ),
      dbQuery<EventDbRow[]>(
        "SELECT * FROM calendar_events WHERE institute_id = 1 ORDER BY start_at ASC"
      ),
    ]);

    const notices = noticeRows.map((n) => ({
      ...n,
      id: String(n.id),
      audience: n.audience_data || n.target_audience || "All",
      status: n.status || "Published",
      publish_at: n.publish_at || n.publish_date || n.created_at,
    }));

    const events = eventRows.map((e) => ({
      ...e,
      id: String(e.id),
      all_day: Boolean(e.all_day),
    }));

    return NextResponse.json({ success: true, notices, events });
  } catch (error) {
    console.error("Error fetching notices & events:", error);
    return NextResponse.json(
      { error: "Failed to load notices and events" },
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

    if (body.type === "event") {
      const title = String(body.title || "").trim();
      const startAt = String(body.start_at || "").trim();
      if (!title || !startAt) {
        return NextResponse.json(
          { error: "Event title and date are required" },
          { status: 400 }
        );
      }
      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO calendar_events (
          institute_id, title, description, event_type, start_at, end_at,
          all_day, location, audience_type, audience_id, status
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          title,
          body.description || null,
          body.event_type || "Event",
          startAt,
          body.end_at || startAt,
          body.all_day === false ? 0 : 1,
          body.location || null,
          body.audience_type || "All",
          body.audience_id || null,
          body.status || "Active",
        ]
      );
      return NextResponse.json({
        success: true,
        eventId: res.insertId,
        message: "Event published successfully",
      });
    }

    const { title, content, target_audience, audience, priority, status, publish_at } = body;
    if (!title || !content) {
      return NextResponse.json(
        { error: "Notice title and content are required" },
        { status: 400 }
      );
    }

    const audienceStr = String(audience || target_audience || "All");
    const targetKind = audienceStr.split("::")[0] || "All";
    const mappedAudienceEnum = ["All", "Students", "Teachers", "Batch"].includes(targetKind)
      ? targetKind
      : "All";

    const result = await dbQuery<ResultSetHeader>(
      `INSERT INTO notices (
        institute_id, title, content, target_audience, audience_data, priority, status, publish_date, publish_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, COALESCE(?, CURDATE()), ?)`,
      [
        title,
        content,
        mappedAudienceEnum,
        audienceStr,
        priority || "Normal",
        status || "Published",
        publish_at ? String(publish_at).slice(0, 10) : null,
        publish_at || new Date().toISOString(),
      ]
    );

    return NextResponse.json({
      success: true,
      noticeId: result.insertId,
      message: "Notice published successfully",
    });
  } catch (error) {
    console.error("Error creating notice/event:", error);
    return NextResponse.json(
      { error: "Failed to publish notice" },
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
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    if (body.type === "event") {
      const title = String(body.title || "").trim();
      const startAt = String(body.start_at || "").trim();
      if (!title || !startAt) {
        return NextResponse.json(
          { error: "Event title and date are required" },
          { status: 400 }
        );
      }
      await dbQuery<ResultSetHeader>(
        `UPDATE calendar_events SET
          title = ?, description = ?, event_type = ?, start_at = ?, end_at = ?,
          all_day = ?, location = ?, audience_type = ?, audience_id = ?, status = ?
         WHERE id = ? AND institute_id = 1`,
        [
          title,
          body.description || null,
          body.event_type || "Event",
          startAt,
          body.end_at || startAt,
          body.all_day === false ? 0 : 1,
          body.location || null,
          body.audience_type || "All",
          body.audience_id || null,
          body.status || "Active",
          id,
        ]
      );
      return NextResponse.json({ success: true });
    }

    const title = String(body.title || "").trim();
    const content = String(body.content || "").trim();
    if (!title || !content) {
      return NextResponse.json(
        { error: "Notice title and content are required" },
        { status: 400 }
      );
    }

    const audienceStr = String(body.audience || body.target_audience || "All");
    const targetKind = audienceStr.split("::")[0] || "All";
    const mappedAudienceEnum = ["All", "Students", "Teachers", "Batch"].includes(targetKind)
      ? targetKind
      : "All";

    await dbQuery<ResultSetHeader>(
      `UPDATE notices SET
        title = ?, content = ?, target_audience = ?, audience_data = ?, status = ?, publish_at = ?
       WHERE id = ? AND institute_id = 1`,
      [
        title,
        content,
        mappedAudienceEnum,
        audienceStr,
        body.status || "Published",
        body.publish_at || new Date().toISOString(),
        id,
      ]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating notice/event:", error);
    return NextResponse.json(
      { error: "Failed to update record" },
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
    const type = searchParams.get("type") || "notice";
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }

    if (type === "event") {
      await dbQuery<ResultSetHeader>(
        "DELETE FROM calendar_events WHERE id = ? AND institute_id = 1",
        [id]
      );
    } else {
      await dbQuery<ResultSetHeader>(
        "DELETE FROM notices WHERE id = ? AND institute_id = 1",
        [id]
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting notice/event:", error);
    return NextResponse.json(
      { error: "Failed to delete record" },
      { status: 500 }
    );
  }
}
