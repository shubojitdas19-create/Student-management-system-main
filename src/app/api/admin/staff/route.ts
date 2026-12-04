import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

interface StaffRow extends RowDataPacket {
  id: number;
  employee_no: string | null;
  name: string;
  role: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  joining_date: string | null;
  qualification: string | null;
  salary: number | null;
  status: string;
  batches_json: string | null;
  login_id: string | null;
  portal_password: string | null;
  portal_enabled: number;
  created_at: string;
}

export async function GET() {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const [staffRows, attRows, leaveRows, payrollRows] = await Promise.all([
      dbQuery<StaffRow[]>(
        "SELECT * FROM staff WHERE institute_id = 1 ORDER BY id DESC"
      ),
      dbQuery<RowDataPacket[]>(
        "SELECT * FROM staff_attendance WHERE institute_id = 1 ORDER BY att_date DESC, id DESC"
      ),
      dbQuery<RowDataPacket[]>(
        "SELECT * FROM staff_leaves WHERE institute_id = 1 ORDER BY id DESC"
      ),
      dbQuery<RowDataPacket[]>(
        "SELECT * FROM staff_payroll WHERE institute_id = 1 ORDER BY id DESC"
      ),
    ]);

    const staff = staffRows.map((s) => {
      let batches: { batchName: string; monthlyAmount: number }[] = [];
      if (s.batches_json) {
        try {
          batches = JSON.parse(s.batches_json);
        } catch {
          batches = [];
        }
      }
      return {
        id: String(s.id),
        dbId: s.id,
        employeeNo: s.employee_no || "",
        name: s.name,
        role: s.role || "Teacher",
        phone: s.phone || "",
        email: s.email || "",
        address: s.address || "",
        joiningDate: s.joining_date ? String(s.joining_date).slice(0, 10) : "",
        qualification: s.qualification || "",
        status: s.status === "Inactive" ? "Inactive" : "Active",
        batches,
        loginId: s.login_id || "",
        loginPassword: s.portal_password || "",
        portalEnabled: Boolean(s.portal_enabled ?? 1),
        createdAt: s.created_at,
      };
    });

    const attendance = attRows.map((a) => ({
      id: String(a.id),
      staffId: String(a.staff_id),
      date: String(a.att_date),
      status: a.status === "Absent" ? "Absent" : "Present",
    }));

    const leaves = leaveRows.map((l) => ({
      id: String(l.id),
      staffId: String(l.staff_id),
      from: String(l.from_date),
      to: String(l.to_date),
      days: Number(l.days || 1),
      batchName: String(l.batch_name || ""),
      reason: String(l.reason || ""),
      status: String(l.status || "Pending"),
    }));

    const payroll = payrollRows.map((p) => ({
      id: String(p.id),
      staffId: String(p.staff_id),
      month: String(p.month),
      batchName: String(p.batch_name || ""),
      payable: Number(p.payable || 0),
      paid: Number(p.paid || 0),
      paidDate: String(p.paid_date || ""),
      note: String(p.note || ""),
    }));

    return NextResponse.json({
      success: true,
      staff,
      attendance,
      leaves,
      payroll,
    });
  } catch (error) {
    console.error("Error loading staff HR:", error);
    return NextResponse.json(
      { error: "Failed to load Staff & HR data." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const body = await request.json();
    const kind = String(body.kind || "staff");

    if (kind === "attendance") {
      const staffId = Number(body.staffId);
      const date = String(body.date || "").slice(0, 10);
      const status = body.status === "Absent" ? "Absent" : "Present";
      if (!staffId || !date) {
        return NextResponse.json(
          { error: "Staff ID and date required." },
          { status: 400 }
        );
      }
      await dbQuery<ResultSetHeader>(
        `INSERT INTO staff_attendance (institute_id, staff_id, att_date, status)
         VALUES (1, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status)`,
        [staffId, date, status]
      );
      return NextResponse.json({ success: true });
    }

    if (kind === "leave") {
      const staffId = Number(body.staffId);
      const from = String(body.from || "").slice(0, 10);
      const to = String(body.to || "").slice(0, 10);
      if (!staffId || !from || !to) {
        return NextResponse.json(
          { error: "Staff member and leave dates required." },
          { status: 400 }
        );
      }
      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO staff_leaves (institute_id, staff_id, from_date, to_date, days, batch_name, reason, status)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
        [
          staffId,
          from,
          to,
          Number(body.days || 1),
          body.batchName || "",
          body.reason || "",
          body.status || "Pending",
        ]
      );
      return NextResponse.json({ success: true, id: String(res.insertId) });
    }

    if (kind === "payroll") {
      const staffId = Number(body.staffId);
      const month = String(body.month || "");
      const batchName = String(body.batchName || "").trim();
      if (!staffId || !month || !batchName) {
        return NextResponse.json(
          { error: "Staff, month, and batch name required." },
          { status: 400 }
        );
      }
      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO staff_payroll (institute_id, staff_id, month, batch_name, payable, paid, paid_date, note)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
        [
          staffId,
          month,
          batchName,
          Number(body.payable || 0),
          Number(body.paid || 0),
          body.paidDate || null,
          body.note || "",
        ]
      );
      return NextResponse.json({ success: true, id: String(res.insertId) });
    }

    // Staff CRUD create
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Staff name is required." }, { status: 400 });
    }

    const totalMonthly = Array.isArray(body.batches)
      ? body.batches.reduce(
          (sum: number, b: { monthlyAmount?: number }) =>
            sum + (Number(b.monthlyAmount) || 0),
          0
        )
      : 0;

    const res = await dbQuery<ResultSetHeader>(
      `INSERT INTO staff (
        institute_id, employee_no, name, role, phone, email, address,
        joining_date, qualification, salary, status, batches_json,
        login_id, portal_password, portal_enabled
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        body.loginId || `EMP-${Date.now().toString().slice(-6)}`,
        name,
        body.role || "Teacher",
        body.phone || null,
        body.email || null,
        body.address || null,
        body.joiningDate || null,
        body.qualification || null,
        totalMonthly,
        body.status || "Active",
        JSON.stringify(Array.isArray(body.batches) ? body.batches : []),
        body.loginId || null,
        body.loginPassword || null,
        body.portalEnabled === false ? 0 : 1,
      ]
    );

    return NextResponse.json({ success: true, id: String(res.insertId) });
  } catch (error) {
    console.error("Error in staff POST:", error);
    return NextResponse.json(
      { error: "Failed to save Staff & HR record." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const body = await request.json();
    const kind = String(body.kind || "staff");
    const id = Number(body.id);

    if (!id) {
      return NextResponse.json({ error: "Record ID is required." }, { status: 400 });
    }

    if (kind === "leave") {
      await dbQuery<ResultSetHeader>(
        "UPDATE staff_leaves SET status = ? WHERE id = ? AND institute_id = 1",
        [body.status || "Pending", id]
      );
      return NextResponse.json({ success: true });
    }

    if (kind === "payroll") {
      await dbQuery<ResultSetHeader>(
        `UPDATE staff_payroll SET
          staff_id = ?, month = ?, batch_name = ?, payable = ?, paid = ?, paid_date = ?, note = ?
         WHERE id = ? AND institute_id = 1`,
        [
          Number(body.staffId),
          String(body.month || ""),
          String(body.batchName || ""),
          Number(body.payable || 0),
          Number(body.paid || 0),
          body.paidDate || null,
          body.note || "",
          id,
        ]
      );
      return NextResponse.json({ success: true });
    }

    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Staff name is required." }, { status: 400 });
    }

    const totalMonthly = Array.isArray(body.batches)
      ? body.batches.reduce(
          (sum: number, b: { monthlyAmount?: number }) =>
            sum + (Number(b.monthlyAmount) || 0),
          0
        )
      : 0;

    await dbQuery<ResultSetHeader>(
      `UPDATE staff SET
        name = ?, role = ?, phone = ?, email = ?, address = ?,
        joining_date = ?, qualification = ?, salary = ?, status = ?,
        batches_json = ?, login_id = ?, portal_password = ?, portal_enabled = ?
       WHERE id = ? AND institute_id = 1`,
      [
        name,
        body.role || "Teacher",
        body.phone || null,
        body.email || null,
        body.address || null,
        body.joiningDate || null,
        body.qualification || null,
        totalMonthly,
        body.status || "Active",
        JSON.stringify(Array.isArray(body.batches) ? body.batches : []),
        body.loginId || null,
        body.loginPassword || null,
        body.portalEnabled === false ? 0 : 1,
        id,
      ]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error in staff PUT:", error);
    return NextResponse.json(
      { error: "Failed to update Staff & HR record." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get("kind") || "staff";
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "Record ID required." }, { status: 400 });
    }

    if (kind === "leave") {
      await dbQuery<ResultSetHeader>(
        "DELETE FROM staff_leaves WHERE id = ? AND institute_id = 1",
        [id]
      );
    } else if (kind === "payroll") {
      await dbQuery<ResultSetHeader>(
        "DELETE FROM staff_payroll WHERE id = ? AND institute_id = 1",
        [id]
      );
    } else {
      await dbQuery<ResultSetHeader>(
        "DELETE FROM staff_attendance WHERE staff_id = ? AND institute_id = 1",
        [id]
      );
      await dbQuery<ResultSetHeader>(
        "DELETE FROM staff_leaves WHERE staff_id = ? AND institute_id = 1",
        [id]
      );
      await dbQuery<ResultSetHeader>(
        "DELETE FROM staff_payroll WHERE staff_id = ? AND institute_id = 1",
        [id]
      );
      await dbQuery<ResultSetHeader>(
        "DELETE FROM staff WHERE id = ? AND institute_id = 1",
        [id]
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting staff HR item:", error);
    return NextResponse.json(
      { error: "Failed to delete Staff & HR record." },
      { status: 500 }
    );
  }
}
