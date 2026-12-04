import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

interface LearningRow extends RowDataPacket {
  id: number;
  section: string;
  title: string;
  status: string;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  file_data: string | null;
  payload_json: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const fileId = searchParams.get("fileId");
    const section = searchParams.get("section");

    if (fileId) {
      const id = Number(fileId);
      const rows = await dbQuery<LearningRow[]>(
        "SELECT id, file_name, file_type, file_data FROM learning_records WHERE id = ? AND institute_id = 1 LIMIT 1",
        [id]
      );
      const row = rows[0];
      if (!row || !row.file_data) {
        return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        fileName: row.file_name || "download",
        fileType: row.file_type || "application/octet-stream",
        fileData: row.file_data,
      });
    }

    let sql = `
      SELECT id, section, title, status, file_name, file_type, file_size,
        (file_data IS NOT NULL AND LENGTH(file_data) > 0) AS has_file,
        payload_json, created_at, updated_at
      FROM learning_records
      WHERE institute_id = 1
    `;
    const params: unknown[] = [];
    if (section) {
      sql += " AND section = ?";
      params.push(section);
    }
    sql += " ORDER BY id DESC";

    const rows = await dbQuery<LearningRow[]>(sql, params);
    const records = rows.map((r) => {
      let extra: Record<string, unknown> = {};
      if (r.payload_json) {
        try {
          extra = JSON.parse(r.payload_json) as Record<string, unknown>;
        } catch {
          extra = {};
        }
      }
      return {
        ...extra,
        id: String(r.id),
        section: r.section,
        title: r.title,
        status: r.status,
        fileId: r.has_file ? String(r.id) : "",
        fileName: r.file_name || "",
        fileType: r.file_type || "",
        fileSize: Number(r.file_size || 0),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    });

    return NextResponse.json({ success: true, records });
  } catch (error) {
    console.error("Error loading learning records:", error);
    return NextResponse.json(
      { error: "Failed to load learning records." },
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
    const section = String(body.section || "courses").trim();
    const title = String(body.title || "").trim();

    if (!title) {
      return NextResponse.json({ error: "Title is required." }, { status: 400 });
    }

    const { fileData, ...rest } = body;
    const result = await dbQuery<ResultSetHeader>(
      `INSERT INTO learning_records (
        institute_id, section, title, status, file_name, file_type, file_size, file_data, payload_json
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        section,
        title,
        body.status || "Published",
        body.fileName || null,
        body.fileType || null,
        Number(body.fileSize || 0),
        fileData || null,
        JSON.stringify(rest),
      ]
    );

    if (section === "homework") {
      await dbQuery<ResultSetHeader>(
        `INSERT INTO homework (institute_id, subject, title, description, due_date, status)
         VALUES (1, ?, ?, ?, ?, 'Published')`,
        [
          body.subject || "General",
          title,
          body.description || body.instructions || "",
          body.dueDate || null,
        ]
      ).catch(() => undefined);
    }

    return NextResponse.json({ success: true, id: String(result.insertId) });
  } catch (error) {
    console.error("Error saving learning record:", error);
    return NextResponse.json(
      { error: "Failed to save learning record." },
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
      return NextResponse.json({ error: "Record ID required." }, { status: 400 });
    }
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Title is required." }, { status: 400 });
    }

    const { fileData, ...rest } = body;
    if (fileData !== undefined) {
      await dbQuery<ResultSetHeader>(
        `UPDATE learning_records SET
          title = ?, status = ?, file_name = ?, file_type = ?, file_size = ?, file_data = ?, payload_json = ?
         WHERE id = ? AND institute_id = 1`,
        [
          title,
          body.status || "Published",
          body.fileName || null,
          body.fileType || null,
          Number(body.fileSize || 0),
          fileData || null,
          JSON.stringify(rest),
          id,
        ]
      );
    } else {
      await dbQuery<ResultSetHeader>(
        `UPDATE learning_records SET
          title = ?, status = ?, payload_json = ?
         WHERE id = ? AND institute_id = 1`,
        [title, body.status || "Published", JSON.stringify(rest), id]
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating learning record:", error);
    return NextResponse.json(
      { error: "Failed to update learning record." },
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
      return NextResponse.json({ error: "Record ID required." }, { status: 400 });
    }
    await dbQuery<ResultSetHeader>(
      "DELETE FROM learning_records WHERE id = ? AND institute_id = 1",
      [id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting learning record:", error);
    return NextResponse.json(
      { error: "Failed to delete learning record." },
      { status: 500 }
    );
  }
}
