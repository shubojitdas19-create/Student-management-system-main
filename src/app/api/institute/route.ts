import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import {
  DEFAULT_INSTITUTE_LOGO,
  DEFAULT_INSTITUTE_NAME,
  DEFAULT_INSTITUTE_TAGLINE,
} from "@/lib/brand-settings";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface InstituteRow extends RowDataPacket {
  id: number;
  code: string;
  name: string;
  tagline: string | null;
  logo_url: string | null;
  favicon_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  accent_color: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  principal_name: string | null;
  principal_signature_url: string | null;
  receipt_header: string | null;
  receipt_footer: string | null;
  registration_number: string | null;
  website: string | null;
  country: string | null;
  academic_year: string | null;
  timezone: string | null;
  currency: string | null;
  attendance_mode: string | null;
  theme: string | null;
  reg_prefix: string | null;
  reg_suffix: string | null;
  reg_separator: string | null;
  reg_year_format: string | null;
  reg_digits: number | null;
  reg_next_number: number | null;
}

export async function GET() {
  try {
    await ensureMysqlSchema();
    const rows = await dbQuery<InstituteRow[]>(
      "SELECT * FROM institutes WHERE status = 'active' ORDER BY id ASC LIMIT 1"
    );

    if (!rows || rows.length === 0) {
      return NextResponse.json({
        institute: {
          id: 1,
          name: DEFAULT_INSTITUTE_NAME,
          tagline: DEFAULT_INSTITUTE_TAGLINE,
          logo_url: DEFAULT_INSTITUTE_LOGO,
          primary_color: "#4f46e5",
          secondary_color: "#06b6d4",
          accent_color: "#10b981",
          reg_prefix: "SIE",
          reg_suffix: "",
          reg_separator: "-",
          reg_year_format: "YYYY",
          reg_digits: 4,
          reg_next_number: 1,
        },
      });
    }

    return NextResponse.json({ institute: rows[0] });
  } catch (error) {
    console.error("Failed to fetch institute:", error);
    return NextResponse.json(
      { error: "Could not load institute settings" },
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
    const fieldMap: [string, unknown][] = [
      ["name", body.name],
      ["tagline", body.tagline],
      ["logo_url", body.logo_url],
      ["primary_color", body.primary_color],
      ["secondary_color", body.secondary_color],
      ["accent_color", body.accent_color],
      ["phone", body.phone],
      ["email", body.email],
      ["address", body.address],
      ["city", body.city],
      ["state", body.state],
      ["pincode", body.pincode],
      ["principal_name", body.principal_name],
      ["principal_signature_url", body.principal_signature_url],
      ["receipt_header", body.receipt_header],
      ["receipt_footer", body.receipt_footer],
      ["registration_number", body.registration_number],
      ["website", body.website],
      ["country", body.country],
      ["academic_year", body.academic_year],
      ["timezone", body.timezone],
      ["currency", body.currency],
      ["attendance_mode", body.attendance_mode],
      ["theme", body.theme],
      ["reg_prefix", body.reg_prefix],
      ["reg_suffix", body.reg_suffix],
      ["reg_separator", body.reg_separator],
      ["reg_year_format", body.reg_year_format],
      ["reg_digits", body.reg_digits],
      ["reg_next_number", body.reg_next_number],
    ];

    const allowEmptyString = new Set(["reg_prefix", "reg_suffix", "reg_separator"]);
    const sets: string[] = [];
    const params: unknown[] = [];

    for (const [col, val] of fieldMap) {
      if (val !== undefined) {
        sets.push(`\`${col}\` = ?`);
        if (col === "reg_digits") {
          const digits = Number(val);
          params.push(Number.isFinite(digits) ? Math.min(8, Math.max(1, Math.round(digits))) : 4);
        } else if (col === "reg_next_number") {
          const nextNum = Number(val);
          params.push(Number.isFinite(nextNum) ? Math.max(1, Math.floor(nextNum)) : 1);
        } else if (allowEmptyString.has(col)) {
          params.push(val === null ? "" : String(val).trim());
        } else {
          params.push(val === "" ? null : val);
        }
      }
    }

    if (sets.length > 0) {
      await dbQuery<ResultSetHeader>(
        `UPDATE institutes SET ${sets.join(", ")} WHERE id = 1`,
        params
      );
    }

    const updated = await dbQuery<InstituteRow[]>(
      "SELECT * FROM institutes WHERE id = 1 LIMIT 1"
    );

    return NextResponse.json({ success: true, institute: updated[0] });
  } catch (error) {
    console.error("Failed to update institute:", error);
    return NextResponse.json(
      { error: "Could not update institute branding" },
      { status: 500 }
    );
  }
}
