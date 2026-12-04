import { cookies } from "next/headers";
import { dbQuery } from "@/lib/mysql";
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

export async function getSessionUserFromCookie(): Promise<MysqlSessionUser | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get("auth_session")?.value;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MysqlSessionUser>;
    if (!parsed || typeof parsed.id !== "number") return null;
    return {
      id: parsed.id,
      email: String(parsed.email || ""),
      full_name: String(parsed.full_name || "Administrator"),
      role: String(parsed.role || "admin"),
      institute_id: Number(parsed.institute_id || 1),
    };
  } catch {
    return null;
  }
}

export async function getAuthenticatedMysqlUser(): Promise<MysqlSessionUser | null> {
  const session = await getSessionUserFromCookie();
  if (!session) return null;

  if (session.role === "admin" || session.role === "superadmin" || session.role === "teacher" || session.role === "staff") {
    const rows = await dbQuery<UserDbRow[]>(
      `SELECT id, institute_id, email, full_name, role, phone, avatar_url, status, created_at
       FROM users
       WHERE id = ? AND institute_id = ?
       LIMIT 1`,
      [session.id, session.institute_id || 1]
    );
    if (rows.length > 0 && rows[0].status === "active") {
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
  }

  return session;
}

export async function getInstituteIdOrDefault(): Promise<number> {
  const session = await getSessionUserFromCookie();
  return session?.institute_id || 1;
}
