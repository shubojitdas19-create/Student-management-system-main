import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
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
}

export async function GET() {
  try {
    const rows = await dbQuery<InstituteRow[]>(
      "SELECT * FROM institutes WHERE status = 'active' ORDER BY id ASC LIMIT 1"
    );

    if (!rows || rows.length === 0) {
      return NextResponse.json({
        institute: {
          id: 1,
          name: "Apex Coaching Academy",
          tagline: "Empowering Minds, Shaping Futures",
          primary_color: "#4f46e5",
          secondary_color: "#06b6d4",
          accent_color: "#10b981",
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
    const body = await request.json();
    const {
      name,
      tagline,
      logo_url,
      primary_color,
      secondary_color,
      accent_color,
      phone,
      email,
      address,
      city,
      state,
      pincode,
      principal_name,
      principal_signature_url,
      receipt_header,
      receipt_footer,
    } = body;

    await dbQuery<ResultSetHeader>(
      `UPDATE institutes SET 
        name = COALESCE(?, name),
        tagline = COALESCE(?, tagline),
        logo_url = COALESCE(?, logo_url),
        primary_color = COALESCE(?, primary_color),
        secondary_color = COALESCE(?, secondary_color),
        accent_color = COALESCE(?, accent_color),
        phone = COALESCE(?, phone),
        email = COALESCE(?, email),
        address = COALESCE(?, address),
        city = COALESCE(?, city),
        state = COALESCE(?, state),
        pincode = COALESCE(?, pincode),
        principal_name = COALESCE(?, principal_name),
        principal_signature_url = COALESCE(?, principal_signature_url),
        receipt_header = COALESCE(?, receipt_header),
        receipt_footer = COALESCE(?, receipt_footer)
      WHERE id = 1`,
      [
        name,
        tagline,
        logo_url,
        primary_color,
        secondary_color,
        accent_color,
        phone,
        email,
        address,
        city,
        state,
        pincode,
        principal_name,
        principal_signature_url,
        receipt_header,
        receipt_footer,
      ]
    );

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
