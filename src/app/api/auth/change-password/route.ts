import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { getAuthenticatedMysqlUser } from "@/lib/mysql-session";
import { hashPassword, verifyPassword } from "@/lib/password";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

interface UserPasswordRow extends RowDataPacket {
  id: number;
  password_hash: string;
}

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();
    const user = await getAuthenticatedMysqlUser();
    if (!user || user.staff_id || user.role === "student") {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const currentPassword = String(body?.currentPassword || "");
    const newPassword = String(body?.newPassword || "");

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "Current password and new password are required." },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const rows = await dbQuery<UserPasswordRow[]>(
      "SELECT id, password_hash FROM users WHERE id = ? AND institute_id = ? LIMIT 1",
      [user.id, user.institute_id || 1]
    );
    if (!rows.length) {
      return NextResponse.json(
        { error: "Account not found." },
        { status: 404 }
      );
    }

    const check = verifyPassword(
      currentPassword,
      String(rows[0].password_hash || "")
    );
    if (!check.valid) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 401 }
      );
    }

    await dbQuery<ResultSetHeader>(
      "UPDATE users SET password_hash = ? WHERE id = ? AND institute_id = ?",
      [hashPassword(newPassword), user.id, user.institute_id || 1]
    );

    return NextResponse.json({
      success: true,
      message: "Password updated successfully.",
    });
  } catch (error) {
    console.error("Error changing password:", error);
    return NextResponse.json(
      { error: "Failed to update password." },
      { status: 500 }
    );
  }
}
