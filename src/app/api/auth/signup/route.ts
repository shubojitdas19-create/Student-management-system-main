import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import {
  AUTH_COOKIE_NAME,
  SESSION_DURATION_SECONDS,
  signSessionToken,
} from "@/lib/auth-crypto";
import { hashPassword } from "@/lib/password";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

interface UserRow extends RowDataPacket {
  id: number;
}

export async function POST(request: Request) {
  try {
    if (process.env.ALLOW_PUBLIC_SIGNUP !== "true") {
      return NextResponse.json(
        {
          error:
            "Self-service administrator registration is disabled. Please ask your institute administrator to create your account.",
        },
        { status: 403 }
      );
    }

    await ensureMysqlSchema();
    const body = await request.json();
    const { name, email, password, institute_name } = body;

    const trimmedName = String(name || "").trim();
    const trimmedEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "").trim();
    const trimmedInstitute = String(institute_name || "").trim();

    if (!trimmedName || !trimmedEmail || !cleanPassword) {
      return NextResponse.json(
        { error: "Name, email, and password are required." },
        { status: 400 }
      );
    }

    if (cleanPassword.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const existing = await dbQuery<UserRow[]>(
      "SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1",
      [trimmedEmail]
    );

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in." },
        { status: 409 }
      );
    }

    const hashedPassword = hashPassword(cleanPassword);
    const insertResult = await dbQuery<ResultSetHeader>(
      "INSERT INTO users (institute_id, email, password_hash, full_name, role, status) VALUES (1, ?, ?, ?, 'admin', 'active')",
      [trimmedEmail, hashedPassword, trimmedName]
    );

    if (trimmedInstitute) {
      await dbQuery<ResultSetHeader>(
        "UPDATE institutes SET name = ? WHERE id = 1",
        [trimmedInstitute]
      );
    }

    const newUser = {
      id: insertResult.insertId,
      email: trimmedEmail,
      full_name: trimmedName,
      role: "admin",
      institute_id: 1,
    };

    const isHttps =
      request.url.startsWith("https://") ||
      request.headers.get("x-forwarded-proto") === "https";
    const signedToken = await signSessionToken(newUser);
    const cookieStore = await cookies();
    cookieStore.set(AUTH_COOKIE_NAME, signedToken, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DURATION_SECONDS,
    });

    return NextResponse.json({
      success: true,
      message: "Account created successfully.",
      user: newUser,
      redirectTo: "/admin",
    });
  } catch (error) {
    console.error("Error creating account:", error);
    return NextResponse.json(
      { error: "Failed to create account. Please try again." },
      { status: 500 }
    );
  }
}
