import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { getAuthenticatedMysqlUser } from "@/lib/mysql-session";
import { MODULES } from "@/lib/permissions/modules";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

export const dynamic = "force-dynamic";

interface RoleRow extends RowDataPacket {
  id: number;
  institute_id: number;
  role_key: string;
  role_name: string;
  description: string | null;
  is_system: number;
  created_at: string;
}

interface PermRow extends RowDataPacket {
  id: number;
  role_id: number;
  module_key: string;
  can_view: number;
  can_add: number;
  can_edit: number;
  can_delete: number;
}

async function getAdmin() {
  const user = await getAuthenticatedMysqlUser();
  if (!user) {
    return {
      response: NextResponse.json({ error: "Please log in." }, { status: 401 }),
    };
  }
  if (!["admin", "superadmin"].includes(String(user.role).toLowerCase())) {
    return {
      response: NextResponse.json(
        { error: "Only institute admins can manage roles." },
        { status: 403 }
      ),
    };
  }
  return { instituteId: user.institute_id || 1 };
}

export async function GET() {
  try {
    await ensureMysqlSchema();
    const auth = await getAdmin();
    if ("response" in auth) return auth.response;

    const roles = await dbQuery<RoleRow[]>(
      `SELECT id, role_key, role_name, description, is_system, created_at
       FROM app_roles
       WHERE institute_id = ?
       ORDER BY role_name ASC`,
      [auth.instituteId]
    );

    const permissions = await dbQuery<PermRow[]>(
      `SELECT id, role_id, module_key, can_view, can_add, can_edit, can_delete
       FROM app_role_permissions
       WHERE institute_id = ?`,
      [auth.instituteId]
    );

    return NextResponse.json({
      roles: roles.map((r) => ({
        ...r,
        id: String(r.id),
        is_system: Boolean(r.is_system),
      })),
      permissions: permissions.map((p) => ({
        ...p,
        id: String(p.id),
        role_id: String(p.role_id),
        can_view: Boolean(p.can_view),
        can_add: Boolean(p.can_add),
        can_edit: Boolean(p.can_edit),
        can_delete: Boolean(p.can_delete),
      })),
      modules: MODULES,
    });
  } catch (error) {
    console.error("Error loading roles:", error);
    return NextResponse.json(
      { error: "Unexpected server error." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await getAdmin();
    if ("response" in auth) return auth.response;

    const body = await request.json();
    const roleName = String(body.role_name ?? "").trim();
    const description = String(body.description ?? "").trim();
    const permissions = body.permissions;

    if (!roleName || roleName.length > 60) {
      return NextResponse.json(
        { error: "Valid role name (1-60 chars) is required." },
        { status: 400 }
      );
    }
    if (!Array.isArray(permissions)) {
      return NextResponse.json(
        { error: "Permissions must be an array." },
        { status: 400 }
      );
    }

    const roleKey = roleName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!roleKey) {
      return NextResponse.json(
        { error: "Enter a valid role name." },
        { status: 400 }
      );
    }

    const validModuleKeys = new Set<string>(MODULES.map((m) => m.key));
    for (const item of permissions) {
      if (
        !item ||
        typeof item.module_key !== "string" ||
        !validModuleKeys.has(item.module_key)
      ) {
        return NextResponse.json(
          { error: "Invalid module permission." },
          { status: 400 }
        );
      }
    }

    const roleRes = await dbQuery<ResultSetHeader>(
      `INSERT INTO app_roles (institute_id, role_key, role_name, description, is_system)
       VALUES (?, ?, ?, ?, 0)`,
      [auth.instituteId, roleKey, roleName, description || null]
    );

    const roleId = roleRes.insertId;
    for (const item of permissions) {
      await dbQuery<ResultSetHeader>(
        `INSERT INTO app_role_permissions (institute_id, role_id, module_key, can_view, can_add, can_edit, can_delete)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          auth.instituteId,
          roleId,
          item.module_key,
          item.can_view ? 1 : 0,
          item.can_add ? 1 : 0,
          item.can_edit ? 1 : 0,
          item.can_delete ? 1 : 0,
        ]
      );
    }

    return NextResponse.json(
      {
        message: "Role created successfully.",
        role: {
          id: String(roleId),
          role_key: roleKey,
          role_name: roleName,
          description: description || null,
          is_system: false,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating role:", error);
    return NextResponse.json(
      { error: "Could not create role." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await getAdmin();
    if ("response" in auth) return auth.response;

    const body = await request.json();
    const roleId = Number(body.role_id);
    const permissions = body.permissions;

    if (!roleId || !Array.isArray(permissions)) {
      return NextResponse.json(
        { error: "Role and permissions are required." },
        { status: 400 }
      );
    }

    const roleRows = await dbQuery<RoleRow[]>(
      "SELECT id FROM app_roles WHERE id = ? AND institute_id = ? LIMIT 1",
      [roleId, auth.instituteId]
    );
    if (!roleRows.length) {
      return NextResponse.json(
        { error: "Role not found in your institute." },
        { status: 404 }
      );
    }

    await dbQuery<ResultSetHeader>(
      "DELETE FROM app_role_permissions WHERE institute_id = ? AND role_id = ?",
      [auth.instituteId, roleId]
    );

    const validModuleKeys = new Set<string>(MODULES.map((m) => m.key));
    for (const item of permissions) {
      if (!item || !validModuleKeys.has(item.module_key)) continue;
      await dbQuery<ResultSetHeader>(
        `INSERT INTO app_role_permissions (institute_id, role_id, module_key, can_view, can_add, can_edit, can_delete)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          auth.instituteId,
          roleId,
          item.module_key,
          item.can_view ? 1 : 0,
          item.can_add ? 1 : 0,
          item.can_edit ? 1 : 0,
          item.can_delete ? 1 : 0,
        ]
      );
    }

    return NextResponse.json({ message: "Permissions updated successfully." });
  } catch (error) {
    console.error("Error updating permissions:", error);
    return NextResponse.json(
      { error: "Unexpected server error." },
      { status: 500 }
    );
  }
}
