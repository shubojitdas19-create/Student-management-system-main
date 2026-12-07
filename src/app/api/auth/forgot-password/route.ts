import crypto from "crypto";
import { NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import {
  ensureAdminResetTable,
  hashResetOtp,
  isSmtpConfigured,
  sendAdminResetOtpEmail,
} from "@/lib/admin-password-reset";

interface AdminUserRow extends RowDataPacket {
  id: number;
  email: string;
  full_name: string;
  role: string;
  status: string;
}

interface RecentOtpRow extends RowDataPacket {
  id: number;
}

const GENERIC_RESPONSE = {
  success: true,
  message:
    "If an administrator account exists for that email, a 6-digit verification code has been sent.",
};

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();
    await ensureAdminResetTable();

    const body = await request.json().catch(() => null);
    const email = String(body?.email || "").trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid administrator email address." },
        { status: 400 }
      );
    }

    if (!isSmtpConfigured()) {
      return NextResponse.json(
        {
          error:
            "Email verification is not configured on the server yet (missing SMTP credentials).",
        },
        { status: 503 }
      );
    }

    const recoveryEmail = (
      process.env.ADMIN_RECOVERY_EMAIL || "bhuimalisiddhartha5@gmail.com"
    )
      .trim()
      .toLowerCase();

    let users = await dbQuery<AdminUserRow[]>(
      `SELECT id, email, full_name, role, status
       FROM users
       WHERE LOWER(email) = ?
         AND institute_id = 1
         AND LOWER(COALESCE(role, '')) != 'student'
       LIMIT 1`,
      [email]
    );

    let deliveryEmail = email;

    if (!users.length && recoveryEmail && email === recoveryEmail) {
      users = await dbQuery<AdminUserRow[]>(
        `SELECT id, email, full_name, role, status
         FROM users
         WHERE institute_id = 1
           AND LOWER(COALESCE(role, '')) = 'admin'
         ORDER BY id ASC
         LIMIT 1`
      );
      deliveryEmail = recoveryEmail;
    }

    if (!users.length) {
      return NextResponse.json(GENERIC_RESPONSE);
    }

    const admin = users[0];
    if (String(admin.status || "active").toLowerCase() === "inactive") {
      return NextResponse.json(GENERIC_RESPONSE);
    }

    // Cooldown: prevent spamming OTP requests within 45 seconds
    const recent = await dbQuery<RecentOtpRow[]>(
      `SELECT id
       FROM admin_password_resets
       WHERE user_id = ?
         AND used_at IS NULL
         AND created_at >= DATE_SUB(NOW(), INTERVAL 45 SECOND)
       LIMIT 1`,
      [admin.id]
    );
    if (recent.length > 0) {
      return NextResponse.json(
        { error: "Please wait 45 seconds before requesting another code." },
        { status: 429 }
      );
    }

    // Invalidate any earlier unused OTPs for this admin
    await dbQuery<ResultSetHeader>(
      "UPDATE admin_password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL",
      [admin.id]
    );

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashResetOtp(admin.id, otp);

    await dbQuery<ResultSetHeader>(
      `INSERT INTO admin_password_resets (user_id, email, otp_hash, attempts, expires_at)
       VALUES (?, ?, ?, 0, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
      [admin.id, deliveryEmail, otpHash]
    );

    await sendAdminResetOtpEmail(deliveryEmail, admin.full_name, otp);

    return NextResponse.json(GENERIC_RESPONSE);
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { error: "Unable to send verification code right now. Please try again." },
      { status: 500 }
    );
  }
}
