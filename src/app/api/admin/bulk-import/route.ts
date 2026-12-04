import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { getInstituteIdOrDefault, requireAdminApiSession } from "@/lib/mysql-session";
import { generateStudentPortalPassword } from "@/lib/portal-credentials";
import {
  allocateRegistrationNumber,
  commitRegistrationSequence,
} from "@/lib/registration-number-server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

export const dynamic = "force-dynamic";

const ALLOWED_TABLES = new Set([
  "students",
  "staff",
  "batches",
  "families",
  "attendance",
  "tuition_fees",
  "exams",
  "enquiries",
  "homework",
  "study_material",
  "library_books",
  "inventory_items",
  "staff_attendance",
  "income",
  "expenses",
  "notices",
  "calendar_events",
]);

function parseNumericId(val: unknown, prefix: string): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(String(val).replace(prefix, "").trim());
  return Number.isFinite(num) && num > 0 ? num : null;
}

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const instituteId = await getInstituteIdOrDefault();
    const body = (await request.json().catch(() => null)) as {
      table?: string;
      rows?: Record<string, unknown>[];
    } | null;

    const table = String(body?.table || "").trim();
    const rows = Array.isArray(body?.rows) ? body.rows : [];

    if (!ALLOWED_TABLES.has(table) || rows.length === 0) {
      return NextResponse.json(
        { error: "Invalid import target or empty rows." },
        { status: 400 }
      );
    }

    let imported = 0;

    if (table === "students") {
      for (const r of rows) {
        const requestedReg = String(
          r.registration_number ||
            r.registration_no ||
            r.admission_number ||
            r.admission_no ||
            ""
        ).trim();
        const fullName = [r.first_name, r.middle_name, r.last_name]
          .map((v) => String(v || "").trim())
          .filter(Boolean)
          .join(" ") || String(r.full_name || r.name || "").trim();
        if (!fullName) continue;

        const { registrationNo, usedAutoSequence } = await allocateRegistrationNumber({
          manualNumber: requestedReg,
          autoGenerate: !requestedReg,
          instituteId,
        });

        const portalPassword =
          String(r.portal_password || r.password || "").trim() ||
          generateStudentPortalPassword();

        await dbQuery<ResultSetHeader>(
          `INSERT INTO students (
            institute_id, admission_no, full_name, first_name, middle_name, last_name,
            phone, email, gender, dob, address, batch_id, family_id, portal_login_id, portal_password, status, admission_date
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE())
          ON DUPLICATE KEY UPDATE
            full_name = VALUES(full_name),
            phone = COALESCE(VALUES(phone), phone),
            email = COALESCE(VALUES(email), email),
            portal_login_id = COALESCE(NULLIF(portal_login_id, ''), VALUES(portal_login_id)),
            portal_password = COALESCE(portal_password, VALUES(portal_password))`,
          [
            instituteId,
            registrationNo,
            fullName,
            r.first_name || null,
            r.middle_name || null,
            r.last_name || null,
            r.phone || null,
            r.email || null,
            r.gender || "Male",
            r.date_of_birth || r.dob || null,
            r.address || null,
            parseNumericId(r.batch_id, "BAT-"),
            parseNumericId(r.family_id, "FAM-"),
            registrationNo,
            portalPassword,
            String(r.status || "Active").toLowerCase() === "inactive" ? "Inactive" : "Active",
          ]
        );
        await commitRegistrationSequence(usedAutoSequence, instituteId);
        imported++;
      }
    } else if (table === "batches") {
      for (const r of rows) {
        const name = String(r.name || "").trim();
        if (!name) continue;
        await dbQuery<ResultSetHeader>(
          `INSERT INTO batches (
            institute_id, name, course, subject, teacher_id, room,
            start_date, end_date, schedule_timing, capacity, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            instituteId,
            name,
            r.course_name || r.course || null,
            r.subject || null,
            r.teacher_id || null,
            r.room || null,
            r.start_date || null,
            r.end_date || null,
            [r.start_time, r.end_time].filter(Boolean).join(" - ") || null,
            Number(r.capacity || 40),
            String(r.status || "Active"),
          ]
        );
        imported++;
      }
    } else if (table === "families") {
      for (const r of rows) {
        const familyName = String(
          r.family_name || r.guardian_name || r.father_name || r.mother_name || ""
        ).trim();
        if (!familyName) continue;
        await dbQuery<ResultSetHeader>(
          `INSERT INTO families (
            institute_id, family_name, father_name, mother_name, guardian_name,
            phone, alternate_phone, email, address, city, state, pincode
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            instituteId,
            familyName,
            r.father_name || null,
            r.mother_name || null,
            r.guardian_name || null,
            r.phone || null,
            r.alternate_phone || null,
            r.email || null,
            r.address || null,
            r.city || null,
            r.state || null,
            r.pincode || null,
          ]
        );
        imported++;
      }
    } else if (table === "staff") {
      for (const r of rows) {
        const name = [r.first_name, r.last_name]
          .map((v) => String(v || "").trim())
          .filter(Boolean)
          .join(" ") || String(r.name || "").trim();
        if (!name) continue;
        await dbQuery<ResultSetHeader>(
          `INSERT INTO staff (
            institute_id, employee_no, name, role, phone, email, joining_date, salary, address, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            instituteId,
            r.employee_id || null,
            name,
            r.designation || r.role || "Teacher",
            r.phone || null,
            r.email || null,
            r.joining_date || null,
            Number(r.salary || 0),
            r.address || null,
            String(r.status || "Active").toLowerCase() === "inactive" ? "Inactive" : "Active",
          ]
        );
        imported++;
      }
    } else if (table === "enquiries") {
      for (const r of rows) {
        const studentName = String(r.name || r.student_name || "").trim();
        if (!studentName) continue;
        await dbQuery<ResultSetHeader>(
          `INSERT INTO enquiries (
            institute_id, student_name, phone, interested_course, source, status, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            instituteId,
            studentName,
            r.phone || null,
            r.course || null,
            r.source || "Bulk Import",
            r.status || "New",
            r.notes || null,
          ]
        );
        imported++;
      }
    } else if (table === "attendance") {
      for (const r of rows) {
        const sid = parseNumericId(r.student_id, "STU-");
        const date = String(r.attendance_date || r.date || "").slice(0, 10);
        if (!sid || !date) continue;
        const rawStatus = String(r.status || "Present").toLowerCase();
        const status =
          rawStatus === "absent"
            ? "Absent"
            : rawStatus === "late"
              ? "Late"
              : rawStatus === "leave"
                ? "Leave"
                : "Present";
        await dbQuery<ResultSetHeader>(
          `INSERT INTO attendance (institute_id, student_id, batch_id, date, status, remarks, marked_by)
           VALUES (?, ?, ?, ?, ?, ?, 'Bulk Import')
           ON DUPLICATE KEY UPDATE status = VALUES(status), remarks = VALUES(remarks)`,
          [instituteId, sid, parseNumericId(r.batch_id, "BAT-"), date, status, r.remarks || null]
        );
        imported++;
      }
    } else if (table === "tuition_fees") {
      for (const r of rows) {
        const sid = parseNumericId(r.student_id, "STU-");
        const amount = Number(r.amount || 0);
        const paid = Number(r.paid_amount || 0);
        if (!sid || amount <= 0) continue;
        const invNo = `INV-${Date.now().toString(36).toUpperCase()}-${imported + 1}`;
        const [stu] = await dbQuery<RowDataPacket[]>(
          "SELECT full_name, admission_no, batch_name FROM students WHERE id = ? LIMIT 1",
          [sid]
        );
        await dbQuery<ResultSetHeader>(
          `INSERT INTO fee_invoices (
            institute_id, student_id, student_name, admission_no, batch_name,
            invoice_no, title, amount, paid_amount, due_date, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            instituteId,
            sid,
            stu?.full_name || "Student",
            stu?.admission_no || "",
            stu?.batch_name || "",
            invNo,
            r.fee_name || "Tuition Fee",
            amount,
            paid,
            r.due_date || null,
            paid >= amount ? "Paid" : paid > 0 ? "Partial" : "Pending",
          ]
        );
        const due = Math.max(0, amount - paid);
        if (due > 0) {
          await dbQuery<ResultSetHeader>(
            "UPDATE students SET pending_fees = pending_fees + ? WHERE id = ? AND institute_id = 1",
            [due, sid]
          );
        }
        imported++;
      }
    } else if (table === "exams") {
      for (const r of rows) {
        const name = String(r.name || "").trim();
        if (!name) continue;
        await dbQuery<ResultSetHeader>(
          `INSERT INTO exams (
            institute_id, batch_name, name, subject, exam_date, max_marks, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            instituteId,
            r.class_name || null,
            name,
            r.class_name || "General",
            r.exam_date || new Date().toISOString().slice(0, 10),
            Number(r.max_marks || 100),
            r.status || "Scheduled",
          ]
        );
        imported++;
      }
    } else if (table === "homework" || table === "study_material" || table === "library_books") {
      const section =
        table === "homework"
          ? "homework"
          : table === "study_material"
            ? "materials"
            : "library";
      for (const r of rows) {
        const title = String(r.title || r.name || "").trim();
        if (!title) continue;
        await dbQuery<ResultSetHeader>(
          `INSERT INTO learning_records (institute_id, section, title, status, payload_json)
           VALUES (?, ?, ?, ?, ?)`,
          [instituteId, section, title, String(r.status || "Published"), JSON.stringify(r)]
        );
        imported++;
      }
    } else if (table === "income" || table === "expenses") {
      for (const r of rows) {
        const amount = Number(r.amount || 0);
        const desc = String(r.title || r.description || "").trim();
        if (!desc || amount <= 0) continue;
        await dbQuery<ResultSetHeader>(
          `INSERT INTO finance_transactions (
            institute_id, type, category, description, amount, tx_date, method, reference, source
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'import')`,
          [
            instituteId,
            table === "expenses" ? "expense" : "income",
            r.category || (table === "expenses" ? "Expense" : "Income"),
            desc,
            amount,
            r.income_date || r.expense_date || new Date().toISOString().slice(0, 10),
            r.payment_method || "Cash",
            r.reference_number || null,
          ]
        );
        imported++;
      }
    } else if (table === "notices") {
      for (const r of rows) {
        const title = String(r.title || "").trim();
        if (!title) continue;
        await dbQuery<ResultSetHeader>(
          `INSERT INTO notices (institute_id, title, content, target_audience, status, publish_date)
           VALUES (?, ?, ?, ?, ?, CURDATE())`,
          [
            instituteId,
            title,
            r.content || r.description || title,
            r.audience || "All",
            r.status || "Published",
          ]
        );
        imported++;
      }
    } else if (table === "inventory_items") {
      for (const r of rows) {
        const name = String(r.name || "").trim();
        if (!name) continue;
        await dbQuery<ResultSetHeader>(
          `INSERT INTO resources_inventory (institute_id, name, category, quantity, unit, purchase_price, supplier, location)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            instituteId,
            name,
            r.category || "General",
            Number(r.quantity || 0),
            r.unit || "pcs",
            Number(r.purchase_price || 0),
            r.supplier || null,
            r.location || null,
          ]
        );
        imported++;
      }
    }

    return NextResponse.json({ ok: true, imported });
  } catch (error) {
    console.error("Bulk import error:", error);
    return NextResponse.json(
      { error: "Failed to import records to database." },
      { status: 500 }
    );
  }
}
