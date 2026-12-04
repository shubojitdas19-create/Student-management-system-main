import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import {
  AUTH_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth-crypto";
import type { RowDataPacket } from "mysql2/promise";

export interface MysqlSessionUser {
  id: number;
  email: string;
  full_name: string;
  role: string;
  institute_id: number;
  phone?: string | null;
  avatar_url?: string | null;
  status?: string;
  created_at?: string;
  staff_id?: number;
  admission_no?: string;
}

interface UserDbRow extends RowDataPacket {
  id: number;
  institute_id: number;
  email: string;
  full_name: string;
  role: string;
  phone: string | null;
  avatar_url: string | null;
  status: string;
  created_at: string;
}

interface StaffDbRow extends RowDataPacket {
  id: number;
  institute_id: number;
  email: string | null;
  name: string;
  login_id: string | null;
  portal_enabled: number;
  status: string;
}

const CONSOLE_ROLES = new Set([
  "superadmin",
  "admin",
  "staff",
  "teacher",
  "accountant",
  "receptionist",
]);

const ADMIN_ONLY_ROLES = new Set(["superadmin", "admin"]);

export async function getSessionUserFromCookie(): Promise<MysqlSessionUser | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    if (!raw) return null;
    const parsed = await verifySessionToken(raw);
    if (!parsed) return null;
    return {
      id: parsed.id,
      email: parsed.email,
      full_name: parsed.full_name,
      role: parsed.role,
      institute_id: parsed.institute_id || 1,
      staff_id: parsed.staff_id,
      admission_no: parsed.admission_no,
    };
  } catch {
    return null;
  }
}

export async function getAuthenticatedMysqlUser(): Promise<MysqlSessionUser | null> {
  const session = await getSessionUserFromCookie();
  if (!session) return null;

  const roleLower = String(session.role || "").toLowerCase();

  if (session.staff_id) {
    const staffRows = await dbQuery<StaffDbRow[]>(
      `SELECT id, institute_id, email, name, login_id, portal_enabled, status
       FROM staff
       WHERE id = ? AND institute_id = ?
       LIMIT 1`,
      [session.staff_id, session.institute_id || 1]
    );
    const st = staffRows[0];
    if (
      !st ||
      !st.portal_enabled ||
      String(st.status || "").toLowerCase() !== "active"
    ) {
      return null;
    }
    return {
      id: st.id,
      institute_id: st.institute_id,
      email: st.email || st.login_id || st.name,
      full_name: st.name,
      role: "staff",
      status: st.status,
      staff_id: st.id,
    };
  }

  if (CONSOLE_ROLES.has(roleLower)) {
    const rows = await dbQuery<UserDbRow[]>(
      `SELECT id, institute_id, email, full_name, role, phone, avatar_url, status, created_at
       FROM users
       WHERE id = ? AND institute_id = ?
       LIMIT 1`,
      [session.id, session.institute_id || 1]
    );
    if (rows.length > 0 && String(rows[0].status || "").toLowerCase() === "active") {
      return {
        id: rows[0].id,
        institute_id: rows[0].institute_id,
        email: rows[0].email,
        full_name: rows[0].full_name,
        role: rows[0].role,
        phone: rows[0].phone,
        avatar_url: rows[0].avatar_url,
        status: rows[0].status,
        created_at: rows[0].created_at,
      };
    }
    return null;
  }

  return session;
}

export async function requireAdminApiSession(options?: {
  adminOnly?: boolean;
  allowStaffPortal?: boolean;
}): Promise<
  | { user: MysqlSessionUser; instituteId: number }
  | { response: NextResponse }
> {
  const user = await getAuthenticatedMysqlUser();
  if (!user) {
    return {
      response: NextResponse.json(
        { error: "Authentication required. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  const roleLower = String(user.role || "").toLowerCase();

  if (user.staff_id && !options?.allowStaffPortal) {
    return {
      response: NextResponse.json(
        { error: "Administrator console access is required." },
        { status: 403 }
      ),
    };
  }

  if (options?.adminOnly) {
    if (!ADMIN_ONLY_ROLES.has(roleLower)) {
      return {
        response: NextResponse.json(
          { error: "Only institute administrators can perform this action." },
          { status: 403 }
        ),
      };
    }
  } else if (!CONSOLE_ROLES.has(roleLower)) {
    return {
      response: NextResponse.json(
        { error: "You do not have permission to access this resource." },
        { status: 403 }
      ),
    };
  }

  return {
    user,
    instituteId: user.institute_id || 1,
  };
}

export async function getInstituteIdOrDefault(): Promise<number> {
  const session = await getSessionUserFromCookie();
  return session?.institute_id || 1;
}
