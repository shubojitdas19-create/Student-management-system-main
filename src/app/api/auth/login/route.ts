import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import {
  AUTH_COOKIE_NAME,
  SESSION_DURATION_SECONDS,
  signSessionToken,
} from "@/lib/auth-crypto";
import { hashPassword, verifyPassword } from "@/lib/password";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

interface UserRow extends RowDataPacket {
  id: number;
  institute_id: number;
  email: string;
  password_hash: string;
  full_name: string;
  role: string;
  status: string;
}

interface StudentAuthRow extends RowDataPacket {
  id: number;
  institute_id: number;
  admission_no: string;
  full_name: string;
  email: string | null;
  portal_login_id: string | null;
  portal_password: string | null;
  status: string;
}

interface StaffAuthRow extends RowDataPacket {
  id: number;
  institute_id: number;
  employee_no: string | null;
  name: string;
  role: string | null;
  email: string | null;
  login_id: string | null;
  portal_password: string | null;
  portal_enabled: number;
  status: string;
}

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();

    const body = await request.json();
    const { email, password, portal } = body;

    const trimmedIdentifier = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "").trim();

    if (!trimmedIdentifier || !cleanPassword) {
      return NextResponse.json(
        { error: "Please enter your credentials and password." },
        { status: 400 }
      );
    }

    let authenticatedUser: {
      id: number;
      email: string;
      full_name: string;
      role: string;
      institute_id: number;
      admission_no?: string;
      staff_id?: number;
    } | null = null;

    if (portal === "student") {
      const studentRows = await dbQuery<StudentAuthRow[]>(
        `SELECT id, institute_id, admission_no, full_name, email, portal_login_id, portal_password, status
         FROM students
         WHERE institute_id = 1 AND (
           LOWER(COALESCE(portal_login_id, '')) = ?
           OR LOWER(admission_no) = ?
           OR LOWER(CONCAT('sa-', admission_no)) = ?
           OR LOWER(COALESCE(email, '')) = ?
         )
         LIMIT 1`,
        [trimmedIdentifier, trimmedIdentifier, trimmedIdentifier, trimmedIdentifier]
      );

      if (studentRows.length > 0) {
        const s = studentRows[0];
        const passCheck = verifyPassword(
          cleanPassword,
          String(s.portal_password || "")
        );
        if (!passCheck.valid) {
          return NextResponse.json(
            { error: "Incorrect student password. Please try again." },
            { status: 401 }
          );
        }
        if (String(s.status || "").toLowerCase() === "inactive") {
          return NextResponse.json(
            { error: "Your student account is currently inactive." },
            { status: 403 }
          );
        }
        authenticatedUser = {
          id: s.id,
          email: s.email || s.admission_no,
          full_name: s.full_name,
          role: "student",
          institute_id: s.institute_id,
          admission_no: s.admission_no,
        };
      }
    } else if (portal === "staff") {
      const staffRows = await dbQuery<StaffAuthRow[]>(
        `SELECT id, institute_id, employee_no, name, role, email, login_id, portal_password, portal_enabled, status
         FROM staff
         WHERE institute_id = 1 AND (
           LOWER(COALESCE(login_id, '')) = ?
           OR LOWER(COALESCE(employee_no, '')) = ?
           OR LOWER(COALESCE(email, '')) = ?
         )
         LIMIT 1`,
        [trimmedIdentifier, trimmedIdentifier, trimmedIdentifier]
      );

      if (staffRows.length > 0) {
        const st = staffRows[0];
        const passCheck = verifyPassword(
          cleanPassword,
          String(st.portal_password || "")
        );
        if (!passCheck.valid) {
          return NextResponse.json(
            { error: "Incorrect staff password. Please try again." },
            { status: 401 }
          );
        }
        if (!st.portal_enabled || String(st.status || "").toLowerCase() !== "active") {
          return NextResponse.json(
            { error: "Your Staff Portal access is disabled." },
            { status: 403 }
          );
        }
        authenticatedUser = {
          id: st.id,
          email: st.email || st.login_id || st.name,
          full_name: st.name,
          role: "staff",
          institute_id: st.institute_id,
          staff_id: st.id,
        };
      }
    }

    // Standard admin / console user login via MySQL users table
    if (!authenticatedUser) {
      const users = await dbQuery<UserRow[]>(
        "SELECT id, institute_id, email, password_hash, full_name, role, status FROM users WHERE (LOWER(email) = ? OR LOWER(full_name) = ?) LIMIT 1",
        [trimmedIdentifier, trimmedIdentifier]
      );

      if (users.length > 0) {
        const user = users[0];
        if (user.status && user.status !== "active") {
          return NextResponse.json(
            { error: "This account has been deactivated." },
            { status: 403 }
          );
        }
        const passCheck = verifyPassword(
          cleanPassword,
          String(user.password_hash || "")
        );
        if (passCheck.valid) {
          if (passCheck.needsRehash) {
            await dbQuery<ResultSetHeader>(
              "UPDATE users SET password_hash = ? WHERE id = ?",
              [hashPassword(cleanPassword), user.id]
            );
          }
          authenticatedUser = {
            id: user.id,
            email: user.email,
            full_name: user.full_name,
            role: user.role,
            institute_id: user.institute_id,
          };
        } else {
          return NextResponse.json(
            { error: "Incorrect password. Please try again." },
            { status: 401 }
          );
        }
      } else {
        return NextResponse.json(
          { error: "No account found with these credentials. Please check and try again." },
          { status: 404 }
        );
      }
    }

    const isHttps =
      request.url.startsWith("https://") ||
      request.headers.get("x-forwarded-proto") === "https";
    const signedToken = await signSessionToken(authenticatedUser);
    const cookieStore = await cookies();
    cookieStore.set(AUTH_COOKIE_NAME, signedToken, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DURATION_SECONDS,
    });

    const redirectTo =
      authenticatedUser.role === "student"
        ? "/student/dashboard"
        : portal === "staff"
          ? "/staff/dashboard"
          : "/admin";

    return NextResponse.json({
      success: true,
      user: authenticatedUser,
      redirectTo,
    });
  } catch (error) {
    console.error("Login authentication error:", error);
    return NextResponse.json(
      { error: "Authentication service unavailable. Please try again." },
      { status: 500 }
    );
  }
}
