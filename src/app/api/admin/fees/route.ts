import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface PaymentRow extends RowDataPacket {
  id: number;
  receipt_no: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  batch_name: string;
  amount: number;
  payment_method: string;
  payment_date: string;
  collected_by: string;
  notes: string | null;
}

interface InvoiceRow extends RowDataPacket {
  id: number;
  invoice_no: string;
  student_id: number;
  student_name: string;
  admission_no: string;
  title: string;
  amount: number;
  paid_amount: number;
  due_date: string | null;
  status: string;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const view = searchParams.get("view"); // 'payments' or 'invoices'

    if (view === "invoices") {
      const invoices = await dbQuery<InvoiceRow[]>(
        `SELECT fi.*, s.full_name as student_name, s.admission_no, s.batch_name
         FROM fee_invoices fi
         JOIN students s ON s.id = fi.student_id
         WHERE fi.institute_id = 1
         ORDER BY fi.id DESC`
      );
      return NextResponse.json({ success: true, invoices });
    }

    // Default: fetch payment receipts
    const payments = await dbQuery<PaymentRow[]>(
      `SELECT fp.*, s.full_name as student_name, s.admission_no, s.batch_name
       FROM fee_payments fp
       JOIN students s ON s.id = fp.student_id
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
    const body = await request.json();
    const {
      student_id,
      amount,
      payment_method,
      payment_date,
      notes,
      collected_by,
      invoice_id,
    } = body;

    const parsedAmount = Number(amount);
    if (!student_id || !parsedAmount || parsedAmount <= 0) {
      return NextResponse.json(
        { error: "Valid student and payment amount are required" },
        { status: 400 }
      );
    }

    // Generate unique receipt number: RCPT-YYYYMMDD-XXXX
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const receipt_no = `RCPT-${dateStr}-${randomSuffix}`;
    const pDate = payment_date || new Date().toISOString().slice(0, 10);

    const paymentResult = await dbQuery<ResultSetHeader>(
      `INSERT INTO fee_payments (
        institute_id, invoice_id, student_id, receipt_no, amount,
        payment_method, payment_date, collected_by, notes
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        invoice_id || null,
        student_id,
        receipt_no,
        parsedAmount,
        payment_method || "Cash",
        pDate,
        collected_by || "Admin Office",
        notes || null,
      ]
    );

    // Update pending fees on student record
    await dbQuery<ResultSetHeader>(
      `UPDATE students 
       SET pending_fees = GREATEST(0, pending_fees - ?) 
       WHERE id = ? AND institute_id = 1`,
      [parsedAmount, student_id]
    );

    // Fetch full receipt details to return for printable view
    const [receipt] = await dbQuery<PaymentRow[]>(
      `SELECT fp.*, s.full_name as student_name, s.admission_no, s.batch_name, s.guardian_name, s.guardian_phone
       FROM fee_payments fp
       JOIN students s ON s.id = fp.student_id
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
    console.error("Error recording fee payment:", error);
    return NextResponse.json(
      { error: "Failed to record fee payment" },
      { status: 500 }
    );
  }
}
