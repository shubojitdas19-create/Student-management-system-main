import crypto from "crypto";
import nodemailer from "nodemailer";
import { dbQuery } from "@/lib/mysql";

let resetTableReady = false;

export async function ensureAdminResetTable(): Promise<void> {
  if (resetTableReady) return;
  await dbQuery(
    `CREATE TABLE IF NOT EXISTS admin_password_resets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      email VARCHAR(191) NOT NULL,
      otp_hash VARCHAR(128) NOT NULL,
      attempts INT NOT NULL DEFAULT 0,
      expires_at DATETIME NOT NULL,
      used_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_admin_reset_email (email),
      INDEX idx_admin_reset_user (user_id)
    )`
  );
  resetTableReady = true;
}

function getResetSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.DB_PASSWORD ||
    "siddhartha-institute-admin-reset"
  );
}

export function hashResetOtp(userId: number, otp: string): string {
  return crypto
    .createHmac("sha256", getResetSecret())
    .update(`${userId}:${otp.trim()}`)
    .digest("hex");
}

export function verifyResetOtp(
  userId: number,
  otp: string,
  storedHash: string
): boolean {
  const candidate = hashResetOtp(userId, otp);
  const a = Buffer.from(candidate, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export function isSmtpConfigured(): boolean {
  return (
    isResendConfigured() ||
    Boolean(
      process.env.SMTP_HOST &&
        process.env.SMTP_USER &&
        process.env.SMTP_PASS
    )
  );
}

export async function sendAdminResetOtpEmail(
  toEmail: string,
  fullName: string,
  otp: string
): Promise<void> {
  const safeName = fullName || "Administrator";
  const subject = "Admin Password Reset Verification Code";
  const text = `Hello ${safeName},\n\nYour 6-digit password reset verification code is: ${otp}\n\nThis code expires in 10 minutes. If you did not request this reset, please ignore this email.\n\n— Siddhartha Institute for English`;
  const html = `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
        <h2 style="margin: 0 0 12px; color: #0f2b5b; font-size: 20px;">Admin Password Reset</h2>
        <p style="margin: 0 0 16px; color: #334155; font-size: 14px; line-height: 1.6;">
          Hello ${safeName},<br/>
          Use the 6-digit verification code below to reset your administrator password for the Siddhartha Institute Portal:
        </p>
        <div style="margin: 20px 0; padding: 16px; text-align: center; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 10px;">
          <span style="font-size: 28px; font-weight: 700; letter-spacing: 8px; color: #0f2b5b;">${otp}</span>
        </div>
        <p style="margin: 0; color: #64748b; font-size: 12px; line-height: 1.5;">
          This code expires in <strong>10 minutes</strong> and can only be used once. If you did not request a password reset, you can safely ignore this email.
        </p>
      </div>
    `;

  if (isResendConfigured()) {
    const fromEmail =
      process.env.RESEND_FROM_EMAIL ||
      "Siddhartha Institute Portal <noreply@siddharth-institute.in>";

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject,
        text,
        html,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`Resend API error (${res.status}): ${errBody}`);
    }
    return;
  }

  const host = process.env.SMTP_HOST!;
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER!;
  const pass = process.env.SMTP_PASS!;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"Siddhartha Institute Portal" <${user}>`,
    to: toEmail,
    subject,
    text,
    html,
  });
}
