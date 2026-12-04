import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { cookies } from "next/headers";

interface UserRow extends RowDataPacket {
  id: number;
}

export async function POST(request: Request) {
  try {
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

    if (cleanPassword.length < 4) {
      return NextResponse.json(
        { error: "Password must be at least 4 characters." },
        { status: 400 }
      );
    }

    // Check if user already exists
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

    // Insert new administrator
    const insertResult = await dbQuery<ResultSetHeader>(
      "INSERT INTO users (institute_id, email, password_hash, full_name, role, status) VALUES (1, ?, ?, ?, 'admin', 'active')",
      [trimmedEmail, cleanPassword, trimmedName]
    );

    // If an institute name was provided, update institute branding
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

    // Set auth cookie
    const isHttps =
      request.url.startsWith("https://") ||
      request.headers.get("x-forwarded-proto") === "https";
    const cookieStore = await cookies();
    cookieStore.set("auth_session", JSON.stringify(newUser), {
      httpOnly: false,
      secure: isHttps,
      sameSite: isHttps ? "none" : "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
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
