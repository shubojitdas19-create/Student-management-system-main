import { NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import {
  ensureAdminResetTable,
  verifyResetOtp,
} from "@/lib/admin-password-reset";
import { hashPassword } from "@/lib/password";

interface ResetTokenRow extends RowDataPacket {
  id: number;
  user_id: number;
  email: string;
  otp_hash: string;
  attempts: number;
}

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();
    await ensureAdminResetTable();

    const body = await request.json().catch(() => null);
    const email = String(body?.email || "").trim().toLowerCase();
    const otp = String(body?.otp || "").trim();
    const newPassword = String(body?.newPassword || "");

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid administrator email." },
        { status: 400 }
      );
    }

    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { error: "Please enter the 6-digit verification code sent to your email." },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const tokens = await dbQuery<ResetTokenRow[]>(
      `SELECT id, user_id, email, otp_hash, attempts
       FROM admin_password_resets
       WHERE LOWER(email) = ?
         AND used_at IS NULL
         AND expires_at > NOW()
       ORDER BY id DESC
       LIMIT 1`,
      [email]
    );

    if (!tokens.length) {
      return NextResponse.json(
        {
          error:
            "Verification code is invalid or expired. Please request a new code.",
        },
        { status: 400 }
      );
    }

    const token = tokens[0];

    if (token.attempts >= 5) {
      await dbQuery<ResultSetHeader>(
        "UPDATE admin_password_resets SET used_at = NOW() WHERE id = ?",
        [token.id]
      );
      return NextResponse.json(
        {
          error:
            "Too many incorrect attempts. Please request a new verification code.",
        },
        { status: 429 }
      );
    }

    const validOtp = verifyResetOtp(token.user_id, otp, token.otp_hash);

    if (!validOtp) {
      await dbQuery<ResultSetHeader>(
        "UPDATE admin_password_resets SET attempts = attempts + 1 WHERE id = ?",
        [token.id]
      );
      const remaining = Math.max(0, 4 - token.attempts);
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Incorrect verification code. ${remaining} attempt(s) remaining.`
              : "Too many incorrect attempts. Please request a new verification code.",
        },
        { status: 400 }
      );
    }

    await dbQuery<ResultSetHeader>(
      "UPDATE users SET password_hash = ? WHERE id = ? AND institute_id = 1",
      [hashPassword(newPassword), token.user_id]
    );

    await dbQuery<ResultSetHeader>(
      "UPDATE admin_password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL",
      [token.user_id]
    );

    const userRows = await dbQuery<RowDataPacket[]>(
      "SELECT email FROM users WHERE id = ? AND institute_id = 1 LIMIT 1",
      [token.user_id]
    );

    return NextResponse.json({
      success: true,
      loginEmail: userRows[0]?.email ? String(userRows[0].email) : email,
      message: "Password reset successful. You can now sign in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json(
      { error: "Unable to reset password right now. Please try again." },
      { status: 500 }
    );
  }
}
