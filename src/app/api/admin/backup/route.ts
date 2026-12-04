import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

const BACKUP_TABLES = [
  "institutes",
  "families",
  "batches",
  "students",
  "attendance",
  "enquiries",
  "fee_invoices",
  "fee_payments",
  "finance_transactions",
  "finance_accounts",
  "staff",
  "staff_attendance",
  "staff_leaves",
  "staff_payroll",
  "exams",
  "exam_results",
  "learning_records",
  "notices",
  "calendar_events",
  "notifications",
  "ops_schedules",
  "ops_tasks",
  "ops_resources",
  "resources_inventory",
  "resources_assets",
  "module_records",
] as const;

export async function GET() {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession({ adminOnly: true });
    if ("response" in auth) return auth.response;
    const rows = await dbQuery<RowDataPacket[]>(
      "SELECT id, name, size_bytes, payload_json, created_at FROM system_backups WHERE institute_id = 1 ORDER BY id DESC"
    );
    return NextResponse.json({
      success: true,
      backups: rows.map((r) => ({
        id: String(r.id),
        name: r.name,
        size: Number(r.size_bytes || 0),
        payload: r.payload_json,
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    console.error("Error listing database backups:", error);
    return NextResponse.json(
      { error: "Failed to load database backups." },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession({ adminOnly: true });
    if ("response" in auth) return auth.response;
    const tablesData: Record<string, unknown[]> = {};
    for (const table of BACKUP_TABLES) {
      const col = table === "institutes" ? "id" : "institute_id";
      const rows = await dbQuery<RowDataPacket[]>(
        `SELECT * FROM \`${table}\` WHERE \`${col}\` = 1`
      );
      tablesData[table] = rows;
    }

    const createdAt = new Date().toISOString();
    const payloadObj = {
      product: "STUDY ARENA",
      type: "mysql-database-backup",
      version: 2,
      createdAt,
      tables: tablesData,
    };
    const payload = JSON.stringify(payloadObj, null, 2);
    const name = `Study-Arena-DB-Backup-${createdAt.slice(0, 10)}.json`;
    const size = Buffer.byteLength(payload, "utf8");

    const res = await dbQuery<ResultSetHeader>(
      `INSERT INTO system_backups (institute_id, name, size_bytes, payload_json)
       VALUES (1, ?, ?, ?)`,
      [name, size, payload]
    );

    return NextResponse.json({
      success: true,
      backup: {
        id: String(res.insertId),
        name,
        size,
        payload,
        createdAt,
      },
      tableCount: BACKUP_TABLES.length,
    });
  } catch (error) {
    console.error("Error creating MySQL backup:", error);
    return NextResponse.json(
      { error: "Failed to create database backup." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession({ adminOnly: true });
    if ("response" in auth) return auth.response;
    const body = await request.json();
    const rawPayload = body.payload;
    if (typeof rawPayload !== "string" || !rawPayload.trim()) {
      return NextResponse.json({ error: "Backup payload required." }, { status: 400 });
    }
    const parsed = JSON.parse(rawPayload) as {
      product?: string;
      type?: string;
      tables?: Record<string, Record<string, unknown>[]>;
    };
    if (
      parsed.product !== "STUDY ARENA" ||
      parsed.type !== "mysql-database-backup" ||
      !parsed.tables ||
      typeof parsed.tables !== "object"
    ) {
      return NextResponse.json(
        { error: "Unsupported or invalid database backup format." },
        { status: 400 }
      );
    }

    let restoredRows = 0;
    for (const table of BACKUP_TABLES) {
      const tableRows = parsed.tables[table];
      if (!Array.isArray(tableRows) || tableRows.length === 0) continue;

      const colMeta = await dbQuery<RowDataPacket[]>(
        `SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
        [table]
      );
      const colTypes = new Map(
        colMeta.map((c) => [String(c.COLUMN_NAME), String(c.DATA_TYPE).toLowerCase()])
      );

      for (const row of tableRows) {
        if (!row || typeof row !== "object") continue;
        const keys = Object.keys(row).filter((k) => colTypes.has(k));
        if (keys.length === 0) continue;

        const sanitizeVal = (key: string, val: unknown): unknown => {
          if (val === null || val === undefined) return null;
          const dtype = colTypes.get(key);
          if (typeof val === "object") return JSON.stringify(val);
          const str = String(val);
          if (dtype === "date" && /^\d{4}-\d{2}-\d{2}/.test(str)) {
            return str.slice(0, 10);
          }
          if ((dtype === "datetime" || dtype === "timestamp") && /^\d{4}-\d{2}-\d{2}T/.test(str)) {
            return str.slice(0, 19).replace("T", " ");
          }
          return val;
        };

        if (table === "institutes" && Number(row.id) === 1) {
          const updateKeys = keys.filter((k) => k !== "id" && k !== "created_at" && k !== "updated_at");
          if (updateKeys.length > 0) {
            const setSql = updateKeys.map((k) => `\`${k}\` = ?`).join(", ");
            await dbQuery<ResultSetHeader>(
              `UPDATE \`institutes\` SET ${setSql} WHERE id = 1`,
              updateKeys.map((k) => sanitizeVal(k, row[k]))
            );
            restoredRows++;
          }
          continue;
        }

        const insertCols = keys.map((k) => `\`${k}\``).join(", ");
        const placeholders = keys.map(() => "?").join(", ");
        const res = await dbQuery<ResultSetHeader>(
          `INSERT IGNORE INTO \`${table}\` (${insertCols}) VALUES (${placeholders})`,
          keys.map((k) => sanitizeVal(k, row[k]))
        );
        restoredRows += res.affectedRows || 0;
      }
    }

    return NextResponse.json({ success: true, restoredRows });
  } catch (error) {
    console.error("Error restoring MySQL backup:", error);
    return NextResponse.json(
      { error: "Failed to restore database backup." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession({ adminOnly: true });
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "Backup ID required." }, { status: 400 });
    }
    await dbQuery<ResultSetHeader>(
      "DELETE FROM system_backups WHERE id = ? AND institute_id = 1",
      [id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting backup:", error);
    return NextResponse.json(
      { error: "Failed to delete backup." },
      { status: 500 }
    );
  }
}
