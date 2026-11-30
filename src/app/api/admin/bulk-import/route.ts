
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TABLES = new Set([
  "students",
  "staff",
  "batches",
  "families",
  "attendance",
  "tuition_fees",
  "exams",
  "enquiries",
  "income",
  "expenses",
  "study_material",
  "staff_attendance",
  "homework",
  "timetable_entries",
  "payroll",
  "library_books",
  "inventory_items",
  "calendar_events",
  "communications",
  "online_exams",
  "leaves",
  "notices",
  "student_performance",
  "id_cards",
]);

const UNIQUE_KEYS: Record<string, string[]> = {
  students: ["admission_number"],
  staff: ["employee_id"],
  batches: ["name"],
  families: ["phone"],
  attendance: ["student_id", "attendance_date"],
  staff_attendance: ["staff_id", "attendance_date"],
  library_books: ["isbn"],
  inventory_items: ["name"],
};

const json = (
  body: Record<string, unknown>,
  status = 200
) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, private" },
  });

type ImportRow = Record<string, unknown>;

function isImportRow(value: unknown): value is ImportRow {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

export async function POST(request: Request) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const service = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !anon || !service) {
      return json(
        { error: "Supabase server configuration is incomplete." },
        500
      );
    }

    const cookieStore = await cookies();

    const authClient = createServerClient(url, anon, {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (values) => {
          try {
            values.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Cookie writes may be unavailable in this context.
          }
        },
      },
    });

    const { data: auth, error: authError } =
      await authClient.auth.getUser();

    if (authError || !auth.user?.email) {
      return json(
        { error: "Please sign in again before importing." },
        401
      );
    }

    const body: { table?: unknown; rows?: unknown } =
      await request.json();

    const table =
      typeof body.table === "string" ? body.table : "";

    if (!TABLES.has(table)) {
      return json(
        { error: "This data section does not support bulk import." },
        400
      );
    }

    if (
      !Array.isArray(body.rows) ||
      body.rows.length < 1 ||
      body.rows.length > 5000
    ) {
      return json(
        { error: "Upload between 1 and 5,000 records per import." },
        400
      );
    }

    if (!body.rows.every(isImportRow)) {
      return json(
        { error: "The import file contains invalid row data." },
        400
      );
    }

    const inputRows = body.rows as ImportRow[];

    const admin = createClient(url, service, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("institute_id")
      .eq("id", auth.user.id)
      .single();

    if (profileError || !profile?.institute_id) {
      return json(
        { error: "Could not identify the institute for this account." },
        403
      );
    }

    const rows: ImportRow[] = inputRows.map((row) => {
      const clean: ImportRow = {
        ...row,
        institute_id: profile.institute_id,
      };

      delete clean.id;
      delete clean.created_at;
      delete clean.updated_at;

      if ("created_by" in clean) {
        clean.created_by = auth.user.id;
      }

      if ("marked_by" in clean) {
        clean.marked_by = auth.user.id;
      }

      return clean;
    });

    const keys = UNIQUE_KEYS[table] || [];

    if (keys.length > 0) {
      const keyIsPresent = (row: ImportRow) =>
        keys.every(
          (key) =>
            row[key] !== undefined &&
            row[key] !== null &&
            row[key] !== ""
        );

      const composite = (row: ImportRow) =>
        keys
          .map((key) =>
            String(row[key] ?? "").trim().toLowerCase()
          )
          .join("::");

      const keyedRows = rows.filter(keyIsPresent);
      const fileKeys = new Set<string>();

      for (const row of keyedRows) {
        const key = composite(row);

        if (fileKeys.has(key)) {
          return json(
            {
              error: `Duplicate ${keys.join(
                " + "
              )} found inside the uploaded file.`,
            },
            409
          );
        }

        fileKeys.add(key);
      }

      if (keyedRows.length > 0) {
        // Use a typed result to avoid the GenericStringError
        // inference produced by dynamic Supabase table names.
        const { data: existing, error: duplicateError } =
          await admin
            .from(table)
            .select(keys.join(","))
            .eq("institute_id", profile.institute_id);

        if (duplicateError) {
          return json(
            {
              error: `Unable to safely check duplicates for ${table}.`,
            },
            500
          );
        }

        const existingRows: ImportRow[] = Array.isArray(existing)
          ? (existing as unknown as ImportRow[])
          : [];

        const existingKeys = new Set<string>(
          existingRows.map((row) => composite(row))
        );

        if (
          keyedRows.some((row) =>
            existingKeys.has(composite(row))
          )
        ) {
          return json(
            {
              error: `Duplicate ${keys.join(
                " + "
              )} already exists for this institute. Nothing was imported.`,
            },
            409
          );
        }
      }
    }

    const { error: insertError } = await admin
      .from(table)
      .insert(rows);

    if (insertError) {
      console.error("Bulk import insert failed", {
        table,
        code: insertError.code,
        message: insertError.message,
      });

      return json(
        {
          error: `Database rejected the ${table} import: ${insertError.message}`,
        },
        400
      );
    }

    return json({
      ok: true,
      imported: rows.length,
      table,
    });
  } catch (error) {
    console.error(
      "Bulk import API failed",
      error instanceof Error ? error.message : "Unexpected error"
    );

    return json(
      {
        error:
          "Unexpected import error. Review the file and try again.",
      },
      500
    );
  }
}
