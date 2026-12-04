import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface PaymentRow extends RowDataPacket {
  id: number;
  receipt_no: string;
  invoice_id: number | null;
  student_id: number | null;
  student_name: string | null;
  admission_no: string | null;
  batch_name: string | null;
  amount: number;
  payment_method: string;
  payment_date: string;
  collected_by: string;
  notes: string | null;
}

interface InvoiceRow extends RowDataPacket {
  id: number;
  invoice_no: string;
  student_id: number | null;
  student_name: string | null;
  admission_no: string | null;
  batch_name: string | null;
  title: string;
  amount: number;
  paid_amount: number;
  due_date: string | null;
  fine_per_day: number;
  grace_days: number;
  status: string;
  created_at: string;
}

interface StudentLookupRow extends RowDataPacket {
  id: number;
  full_name: string;
  admission_no: string;
  batch_name: string | null;
}

async function resolveStudentId(
  rawStudentId: unknown,
  admissionNo?: unknown,
  studentName?: unknown
): Promise<StudentLookupRow | null> {
  const num = Number(String(rawStudentId || "").replace("STU-", "")) || 0;
  if (num > 0) {
    const rows = await dbQuery<StudentLookupRow[]>(
      "SELECT id, full_name, admission_no, batch_name FROM students WHERE id = ? AND institute_id = 1 LIMIT 1",
      [num]
    );
    if (rows[0]) return rows[0];
  }
  const adm = String(admissionNo || "").trim();
  if (adm) {
    const rows = await dbQuery<StudentLookupRow[]>(
      "SELECT id, full_name, admission_no, batch_name FROM students WHERE LOWER(admission_no) = LOWER(?) AND institute_id = 1 LIMIT 1",
      [adm]
    );
    if (rows[0]) return rows[0];
  }
  const sName = String(studentName || "").trim();
  if (sName) {
    const rows = await dbQuery<StudentLookupRow[]>(
      "SELECT id, full_name, admission_no, batch_name FROM students WHERE LOWER(full_name) = LOWER(?) AND institute_id = 1 LIMIT 1",
      [sName]
    );
    if (rows[0]) return rows[0];
  }
  return null;
}

export async function GET(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const view = searchParams.get("view");
    const all = searchParams.get("all");

    if (all === "1") {
      const [fees, payments, transactions, accounts] = await Promise.all([
        dbQuery<InvoiceRow[]>(
          `SELECT fi.*,
            COALESCE(fi.student_name, s.full_name) AS resolved_student_name,
            COALESCE(fi.admission_no, s.admission_no) AS resolved_admission_no,
            COALESCE(fi.batch_name, s.batch_name) AS resolved_batch_name
           FROM fee_invoices fi
           LEFT JOIN students s ON s.id = fi.student_id
           WHERE fi.institute_id = 1
           ORDER BY fi.id DESC`
        ),
        dbQuery<PaymentRow[]>(
          `SELECT fp.*, s.full_name AS student_name, s.admission_no, s.batch_name
           FROM fee_payments fp
           LEFT JOIN students s ON s.id = fp.student_id
           WHERE fp.institute_id = 1
           ORDER BY fp.id DESC`
        ),
        dbQuery<RowDataPacket[]>(
          "SELECT * FROM finance_transactions WHERE institute_id = 1 ORDER BY id DESC"
        ),
        dbQuery<RowDataPacket[]>(
          "SELECT * FROM finance_accounts WHERE institute_id = 1 ORDER BY id DESC"
        ),
      ]);

      return NextResponse.json({
        success: true,
        fees: fees.map((f) => ({
          ...f,
          student_name: f.resolved_student_name || f.student_name || "Student",
          admission_no: f.resolved_admission_no || f.admission_no || "",
          batch_name: f.resolved_batch_name || f.batch_name || "",
        })),
        payments,
        transactions,
        accounts,
      });
    }

    if (view === "invoices") {
      const invoices = await dbQuery<InvoiceRow[]>(
        `SELECT fi.*,
          COALESCE(fi.student_name, s.full_name) AS student_name,
          COALESCE(fi.admission_no, s.admission_no) AS admission_no,
          COALESCE(fi.batch_name, s.batch_name) AS batch_name
         FROM fee_invoices fi
         LEFT JOIN students s ON s.id = fi.student_id
         WHERE fi.institute_id = 1
         ORDER BY fi.id DESC`
      );
      return NextResponse.json({ success: true, invoices });
    }

    const payments = await dbQuery<PaymentRow[]>(
      `SELECT fp.*, s.full_name AS student_name, s.admission_no, s.batch_name
       FROM fee_payments fp
       LEFT JOIN students s ON s.id = fp.student_id
       WHERE fp.institute_id = 1
       ORDER BY fp.id DESC`
    );

    return NextResponse.json({ success: true, payments });
  } catch (error) {
    console.error("Error fetching fee records:", error);
    return NextResponse.json(
      { error: "Failed to load fee records" },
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
    const kind = String(body.kind || "payment");

    if (kind === "fee") {
      const studentName = String(body.studentName || body.student_name || "").trim();
      const batchName = String(body.batch || body.batch_name || "").trim();
      const amount = Number(body.totalAmount ?? body.amount ?? 0);

      if (!studentName || !batchName || amount <= 0) {
        return NextResponse.json(
          { error: "Valid student, batch, and positive fee amount are required." },
          { status: 400 }
        );
      }

      const matched = await resolveStudentId(
        body.student_id,
        body.admissionNo || body.admission_no,
        studentName
      );
      const invoiceNo = `INV-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO fee_invoices (
          institute_id, student_id, student_name, admission_no, batch_name,
          invoice_no, title, amount, paid_amount, due_date, fine_per_day, grace_days, status
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'Pending')`,
        [
          matched?.id || null,
          studentName,
          String(body.admissionNo || body.admission_no || matched?.admission_no || "").trim(),
          batchName,
          invoiceNo,
          String(body.feeTitle || body.title || "Monthly Tuition Fee").trim(),
          amount,
          body.dueDate || body.due_date || new Date().toISOString().slice(0, 10),
          Number(body.finePerDay ?? body.fine_per_day ?? 0),
          Number(body.graceDays ?? body.grace_days ?? 0),
        ]
      );

      if (matched?.id) {
        await dbQuery<ResultSetHeader>(
          "UPDATE students SET pending_fees = pending_fees + ? WHERE id = ? AND institute_id = 1",
          [amount, matched.id]
        );
      }

      const rows = await dbQuery<InvoiceRow[]>(
        "SELECT * FROM fee_invoices WHERE id = ? LIMIT 1",
        [res.insertId]
      );

      return NextResponse.json({ success: true, fee: rows[0] || null });
    }

    if (kind === "transaction") {
      const amount = Number(body.amount || 0);
      const description = String(body.description || "").trim();
      if (!description || amount <= 0) {
        return NextResponse.json(
          { error: "Description and positive amount are required." },
          { status: 400 }
        );
      }
      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO finance_transactions (
          institute_id, type, category, description, amount, tx_date, method, reference, source
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, 'manual')`,
        [
          body.type === "income" ? "income" : "expense",
          String(body.category || "Office Expense").trim(),
          description,
          amount,
          String(body.date || body.tx_date || new Date().toISOString().slice(0, 10)).slice(0, 10),
          String(body.method || "Cash"),
          body.reference || null,
        ]
      );
      const rows = await dbQuery<RowDataPacket[]>(
        "SELECT * FROM finance_transactions WHERE id = ? LIMIT 1",
        [res.insertId]
      );
      return NextResponse.json({ success: true, transaction: rows[0] || null });
    }

    if (kind === "account") {
      const amount = Number(body.amount || 0);
      const description = String(body.description || "").trim();
      if (!description || amount <= 0) {
        return NextResponse.json(
          { error: "Description and positive amount are required." },
          { status: 400 }
        );
      }
      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO finance_accounts (
          institute_id, entry_date, account_name, description, entry_type, amount, reference
        ) VALUES (1, ?, ?, ?, ?, ?, ?)`,
        [
          String(body.date || body.entry_date || new Date().toISOString().slice(0, 10)).slice(0, 10),
          String(body.account || body.account_name || "Cash"),
          description,
          body.type === "credit" || body.entry_type === "credit" ? "credit" : "debit",
          amount,
          body.reference || null,
        ]
      );
      const rows = await dbQuery<RowDataPacket[]>(
        "SELECT * FROM finance_accounts WHERE id = ? LIMIT 1",
        [res.insertId]
      );
      return NextResponse.json({ success: true, account: rows[0] || null });
    }

    // Fee Payment collection
    const parsedAmount = Number(body.amount);
    const matchedStudent = await resolveStudentId(
      body.student_id,
      body.admissionNo || body.admission_no,
      body.studentName || body.student_name
    );

    const invoiceId = Number(body.invoice_id || 0) || null;
    if ((!matchedStudent?.id && !invoiceId) || !parsedAmount || parsedAmount <= 0) {
      return NextResponse.json(
        { error: "Valid student and payment amount are required" },
        { status: 400 }
      );
    }

    let targetStudentId = matchedStudent?.id || null;
    let studentLabel = matchedStudent?.full_name || String(body.studentName || "Student");
    let feeTitle = String(body.feeTitle || "Tuition Fees");

    if (invoiceId) {
      const invRows = await dbQuery<InvoiceRow[]>(
        "SELECT * FROM fee_invoices WHERE id = ? AND institute_id = 1 LIMIT 1",
        [invoiceId]
      );
      const inv = invRows[0];
      if (!inv) {
        return NextResponse.json({ error: "Fee invoice not found." }, { status: 404 });
      }
      if (!targetStudentId && inv.student_id) targetStudentId = inv.student_id;
      studentLabel = inv.student_name || studentLabel;
      feeTitle = inv.title || feeTitle;

      const nextPaid = Math.min(Number(inv.amount), Number(inv.paid_amount) + parsedAmount);
      const nextStatus =
        nextPaid >= Number(inv.amount) ? "Paid" : nextPaid > 0 ? "Partial" : "Pending";
      await dbQuery<ResultSetHeader>(
        "UPDATE fee_invoices SET paid_amount = ?, status = ? WHERE id = ? AND institute_id = 1",
        [nextPaid, nextStatus, invoiceId]
      );
    }

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const receipt_no = String(body.reference || "").trim() || `RCPT-${dateStr}-${randomSuffix}`;
    const pDate = String(body.payment_date || body.date || new Date().toISOString().slice(0, 10)).slice(0, 10);

    const paymentResult = await dbQuery<ResultSetHeader>(
      `INSERT INTO fee_payments (
        institute_id, invoice_id, student_id, receipt_no, amount,
        payment_method, payment_date, collected_by, notes
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        invoiceId,
        targetStudentId,
        receipt_no,
        parsedAmount,
        body.payment_method || body.method || "Cash",
        pDate,
        body.collected_by || "Admin Office",
        body.notes || null,
      ]
    );

    if (targetStudentId) {
      await dbQuery<ResultSetHeader>(
        `UPDATE students 
         SET pending_fees = GREATEST(0, pending_fees - ?) 
         WHERE id = ? AND institute_id = 1`,
        [parsedAmount, targetStudentId]
      );
    }

    // Record automatic income transaction
    await dbQuery<ResultSetHeader>(
      `INSERT INTO finance_transactions (
        institute_id, type, category, description, amount, tx_date, method, reference, source, payment_id
      ) VALUES (1, 'income', 'Tuition Fees', ?, ?, ?, ?, ?, 'fee', ?)`,
      [
        `Fee payment - ${studentLabel} - ${feeTitle}`,
        parsedAmount,
        pDate,
        body.payment_method || body.method || "Cash",
        receipt_no,
        paymentResult.insertId,
      ]
    );

    const [receipt] = await dbQuery<PaymentRow[]>(
      `SELECT fp.*, s.full_name AS student_name, s.admission_no, s.batch_name, s.guardian_name, s.guardian_phone
       FROM fee_payments fp
       LEFT JOIN students s ON s.id = fp.student_id
       WHERE fp.id = ?`,
      [paymentResult.insertId]
    );

    return NextResponse.json({
      success: true,
      receiptNo: receipt_no,
      receipt,
      message: `Payment of ₹${parsedAmount} recorded successfully.`,
    });
  } catch (error) {
    console.error("Error in fees POST:", error);
    return NextResponse.json(
      { error: "Failed to record fee operation" },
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
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "Fee ID is required." }, { status: 400 });
    }

    const studentName = String(body.studentName || body.student_name || "").trim();
    const batchName = String(body.batch || body.batch_name || "").trim();
    const amount = Number(body.totalAmount ?? body.amount ?? 0);
    if (!studentName || !batchName || amount <= 0) {
      return NextResponse.json(
        { error: "Valid student, batch, and fee amount are required." },
        { status: 400 }
      );
    }

    const existingRows = await dbQuery<InvoiceRow[]>(
      "SELECT * FROM fee_invoices WHERE id = ? AND institute_id = 1 LIMIT 1",
      [id]
    );
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json({ error: "Fee record not found." }, { status: 404 });
    }

    const paidAmt = Number(existing.paid_amount || 0);
    const nextStatus = paidAmt >= amount ? "Paid" : paidAmt > 0 ? "Partial" : "Pending";

    await dbQuery<ResultSetHeader>(
      `UPDATE fee_invoices SET
        student_name = ?,
        admission_no = ?,
        batch_name = ?,
        title = ?,
        amount = ?,
        due_date = ?,
        fine_per_day = ?,
        grace_days = ?,
        status = ?
      WHERE id = ? AND institute_id = 1`,
      [
        studentName,
        String(body.admissionNo || body.admission_no || "").trim(),
        batchName,
        String(body.feeTitle || body.title || "Monthly Tuition Fee").trim(),
        amount,
        body.dueDate || body.due_date || existing.due_date,
        Number(body.finePerDay ?? body.fine_per_day ?? 0),
        Number(body.graceDays ?? body.grace_days ?? 0),
        nextStatus,
        id,
      ]
    );

    if (existing.student_id) {
      const diff = amount - Number(existing.amount || 0);
      if (diff !== 0) {
        await dbQuery<ResultSetHeader>(
          "UPDATE students SET pending_fees = GREATEST(0, pending_fees + ?) WHERE id = ? AND institute_id = 1",
          [diff, existing.student_id]
        );
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating fee invoice:", error);
    return NextResponse.json(
      { error: "Failed to update fee record" },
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
    const kind = searchParams.get("kind") || "fee";
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "Record ID is required." }, { status: 400 });
    }

    if (kind === "transaction") {
      const rows = await dbQuery<RowDataPacket[]>(
        "SELECT source FROM finance_transactions WHERE id = ? AND institute_id = 1 LIMIT 1",
        [id]
      );
      if (rows[0]?.source === "fee") {
        return NextResponse.json(
          { error: "Fee payment transactions are managed under Tuition Fees." },
          { status: 400 }
        );
      }
      await dbQuery<ResultSetHeader>(
        "DELETE FROM finance_transactions WHERE id = ? AND institute_id = 1",
        [id]
      );
      return NextResponse.json({ success: true });
    }

    if (kind === "account") {
      await dbQuery<ResultSetHeader>(
        "DELETE FROM finance_accounts WHERE id = ? AND institute_id = 1",
        [id]
      );
      return NextResponse.json({ success: true });
    }

    const invRows = await dbQuery<InvoiceRow[]>(
      "SELECT * FROM fee_invoices WHERE id = ? AND institute_id = 1 LIMIT 1",
      [id]
    );
    const inv = invRows[0];
    if (!inv) {
      return NextResponse.json({ error: "Fee record not found." }, { status: 404 });
    }
    if (Number(inv.paid_amount || 0) > 0) {
      return NextResponse.json(
        { error: "A fee record with recorded payments cannot be deleted." },
        { status: 400 }
      );
    }

    if (inv.student_id) {
      await dbQuery<ResultSetHeader>(
        "UPDATE students SET pending_fees = GREATEST(0, pending_fees - ?) WHERE id = ? AND institute_id = 1",
        [Number(inv.amount || 0), inv.student_id]
      );
    }
    await dbQuery<ResultSetHeader>(
      "DELETE FROM fee_invoices WHERE id = ? AND institute_id = 1",
      [id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting fee item:", error);
    return NextResponse.json(
      { error: "Failed to delete finance record" },
      { status: 500 }
    );
  }
}
