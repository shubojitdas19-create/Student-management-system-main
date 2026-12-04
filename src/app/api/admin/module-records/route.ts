import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

export async function GET(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const moduleKey = searchParams.get("module");

    let sql = "SELECT * FROM module_records WHERE institute_id = 1";
    const params: unknown[] = [];
    if (moduleKey) {
      sql += " AND module_key = ?";
      params.push(moduleKey);
    }
    sql += " ORDER BY id DESC";

    const rows = await dbQuery<RowDataPacket[]>(sql, params);
    const records = rows.map((r) => {
      let extra: Record<string, unknown> = {};
      try {
        extra = JSON.parse(String(r.payload_json || "{}")) as Record<string, unknown>;
      } catch {
        extra = {};
      }
      return {
        ...extra,
        id: String(extra.id || r.id),
        dbId: r.id,
        moduleKey: r.module_key,
        createdAt: String(extra.createdAt || r.created_at),
        updatedAt: String(extra.updatedAt || r.updated_at),
      };
    });

    return NextResponse.json({ success: true, records });
  } catch (error) {
    console.error("Error loading module records:", error);
    return NextResponse.json(
      { error: "Failed to load module records." },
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
    const moduleKey = String(body.module_key || "").trim();
    const recordId = String(body.record_id || "").trim();
    const payload = body.payload || body;

    if (!moduleKey) {
      return NextResponse.json(
        { error: "Module key is required." },
        { status: 400 }
      );
    }

    const numericRecordId = Number(recordId) || 0;
    const existing = recordId
      ? await dbQuery<RowDataPacket[]>(
          `SELECT id FROM module_records
           WHERE institute_id = 1 AND module_key = ?
             AND (id = ? OR JSON_UNQUOTE(JSON_EXTRACT(payload_json, '$.id')) = ?)
           LIMIT 1`,
          [moduleKey, numericRecordId, recordId]
        ).catch(() => [])
      : [];

    if (existing[0]) {
      await dbQuery<ResultSetHeader>(
        `UPDATE module_records SET title = ?, status = ?, payload_json = ?
         WHERE id = ? AND institute_id = 1`,
        [
          String(body.title || moduleKey),
          String(body.status || "Active"),
          JSON.stringify(payload),
          existing[0].id,
        ]
      );
      return NextResponse.json({ success: true, id: existing[0].id });
    }

    const res = await dbQuery<ResultSetHeader>(
      `INSERT INTO module_records (institute_id, module_key, title, status, payload_json)
       VALUES (1, ?, ?, ?, ?)`,
      [
        moduleKey,
        String(body.title || moduleKey),
        String(body.status || "Active"),
        JSON.stringify(payload),
      ]
    );

    return NextResponse.json({ success: true, id: res.insertId });
  } catch (error) {
    console.error("Error saving module record:", error);
    return NextResponse.json(
      { error: "Failed to save module record." },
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
    const moduleKey = searchParams.get("module");
    const recordId = searchParams.get("recordId");
    const id = Number(searchParams.get("id"));

    if (id > 0) {
      await dbQuery<ResultSetHeader>(
        "DELETE FROM module_records WHERE id = ? AND institute_id = 1",
        [id]
      );
      return NextResponse.json({ success: true });
    }

    if (moduleKey && recordId) {
      const numericRecordId = Number(recordId) || 0;
      await dbQuery<ResultSetHeader>(
        `DELETE FROM module_records
         WHERE institute_id = 1 AND module_key = ?
           AND (id = ? OR JSON_UNQUOTE(JSON_EXTRACT(payload_json, '$.id')) = ?)`,
        [moduleKey, numericRecordId, recordId]
      );
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "ID or recordId required." }, { status: 400 });
  } catch (error) {
    console.error("Error deleting module record:", error);
    return NextResponse.json(
      { error: "Failed to delete module record." },
      { status: 500 }
    );
  }
}
