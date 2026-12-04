import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { getAuthenticatedMysqlUser } from "@/lib/mysql-session";
import { hashPassword } from "@/lib/password";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

export const dynamic = "force-dynamic";

const allowedRoles = [
  "superadmin",
  "admin",
  "staff",
  "teacher",
  "accountant",
  "receptionist",
];

const allowedStatuses = ["active", "inactive"];

interface UserRow extends RowDataPacket {
  id: number;
  institute_id: number;
  full_name: string;
  email: string;
  role: string;
  status: string;
  created_at: string;
}

async function authorizeAdmin() {
  const user = await getAuthenticatedMysqlUser();
  if (!user) {
    return {
      response: NextResponse.json(
        { error: "Your session has expired. Please log in again." },
        { status: 401 }
      ),
    };
  }
  if (!["admin", "superadmin"].includes(String(user.role).toLowerCase())) {
    return {
      response: NextResponse.json(
        { error: "Only active admins can manage users." },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function GET() {
  try {
    await ensureMysqlSchema();
    const auth = await authorizeAdmin();
    if ("response" in auth) return auth.response;

    const users = await dbQuery<UserRow[]>(
      `SELECT id, institute_id, full_name, email, role, status, created_at
       FROM users
       WHERE institute_id = ?
       ORDER BY id DESC`,
      [auth.user.institute_id || 1]
    );

    return NextResponse.json({ users });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server error." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await authorizeAdmin();
    if ("response" in auth) return auth.response;

    const body = await request.json();
    const fullName = String(body.full_name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const role = String(body.role ?? "staff");

    if (!fullName || !email || !password) {
      return NextResponse.json(
        { error: "Name, email and password are required." },
        { status: 400 }
      );
    }

    if (password.length < 4) {
      return NextResponse.json(
        { error: "Password must be at least 4 characters." },
        { status: 400 }
      );
    }

    if (!allowedRoles.includes(role)) {
      return NextResponse.json(
        { error: "Invalid role selected." },
        { status: 400 }
      );
    }

    const existing = await dbQuery<UserRow[]>(
      "SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1",
      [email]
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const hashedPassword = hashPassword(password);
    const res = await dbQuery<ResultSetHeader>(
      `INSERT INTO users (institute_id, email, password_hash, full_name, role, status)
       VALUES (?, ?, ?, ?, ?, 'active')`,
      [auth.user.institute_id || 1, email, hashedPassword, fullName, role]
    );

    return NextResponse.json(
      { message: "User created successfully.", userId: res.insertId },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server error." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await authorizeAdmin();
    if ("response" in auth) return auth.response;

    const body = await request.json();
    const userId = Number(body.id);

    if (!userId) {
      return NextResponse.json(
        { error: "User ID is required." },
        { status: 400 }
      );
    }

    if (userId === auth.user.id) {
      return NextResponse.json(
        { error: "You cannot edit your own account from this page." },
        { status: 400 }
      );
    }

    const sets: string[] = [];
    const params: unknown[] = [];

    if (body.full_name !== undefined) {
      const name = String(body.full_name).trim();
      if (!name) {
        return NextResponse.json(
          { error: "Name cannot be empty." },
          { status: 400 }
        );
      }
      sets.push("full_name = ?");
      params.push(name);
    }

    if (body.role !== undefined) {
      const role = String(body.role);
      if (!allowedRoles.includes(role)) {
        return NextResponse.json(
          { error: "Invalid role selected." },
          { status: 400 }
        );
      }
      sets.push("role = ?");
      params.push(role);
    }

    if (body.status !== undefined) {
      const status = String(body.status);
      if (!allowedStatuses.includes(status)) {
        return NextResponse.json(
          { error: "Status must be active or inactive." },
          { status: 400 }
        );
      }
      sets.push("status = ?");
      params.push(status);
    }

    if (sets.length === 0) {
      return NextResponse.json(
        { error: "No changes were provided." },
        { status: 400 }
      );
    }

    params.push(userId, auth.user.institute_id || 1);
    const updateRes = await dbQuery<ResultSetHeader>(
      `UPDATE users SET ${sets.join(", ")} WHERE id = ? AND institute_id = ?`,
      params
    );

    if (updateRes.affectedRows === 0) {
      return NextResponse.json(
        { error: "User not found in your institute." },
        { status: 404 }
      );
    }

    const updated = await dbQuery<UserRow[]>(
      "SELECT id, institute_id, full_name, email, role, status FROM users WHERE id = ? LIMIT 1",
      [userId]
    );

    return NextResponse.json({
      message: "User updated successfully.",
      user: updated[0] || null,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server error." },
      { status: 500 }
    );
  }
}
