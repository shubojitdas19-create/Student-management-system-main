"use client";

export type ReportRow = Record<string, unknown>;
export type ReportsData = {
  students: ReportRow[];
  attendance: ReportRow[];
  fees: ReportRow[];
  transactions: ReportRow[];
  staff: ReportRow[];
  staffAttendance: ReportRow[];
  payroll: ReportRow[];
  exams: ReportRow[];
  results: ReportRow[];
};

function asText(value: unknown, fallback = ""): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

export async function loadReportsData(): Promise<ReportsData> {
  const empty: ReportsData = {
    students: [],
    attendance: [],
    fees: [],
    transactions: [],
    staff: [],
    staffAttendance: [],
    payroll: [],
    exams: [],
    results: [],
  };

  try {
    const [stuRes, attRes, feeRes, staffRes, examRes] = await Promise.all([
      fetch("/api/admin/students", { cache: "no-store" }),
      fetch("/api/admin/attendance?all=1", { cache: "no-store" }),
      fetch("/api/admin/fees?all=1", { cache: "no-store" }),
      fetch("/api/admin/staff", { cache: "no-store" }),
      fetch("/api/admin/exams", { cache: "no-store" }),
    ]);

    const [stuJson, attJson, feeJson, staffJson, examJson] = await Promise.all([
      stuRes.ok ? stuRes.json() : { students: [] },
      attRes.ok ? attRes.json() : { records: [] },
      feeRes.ok ? feeRes.json() : { fees: [], transactions: [] },
      staffRes.ok ? staffRes.json() : { staff: [], attendance: [], payroll: [] },
      examRes.ok ? examRes.json() : { exams: [], results: [] },
    ]);

    const students: ReportRow[] = (
      (stuJson.students || []) as Record<string, unknown>[]
    ).map((s) => ({
      id: asText(s.id),
      admissionNo: asText(s.admission_no ?? s.admissionNo),
      name:
        asText(s.full_name ?? s.name) ||
        [s.first_name, s.middle_name, s.last_name]
          .map((p) => asText(p))
          .filter(Boolean)
          .join(" ") ||
        "Unnamed student",
      mobile: asText(s.phone ?? s.effective_guardian_phone ?? s.guardian_phone),
      guardian: asText(
        s.effective_guardian_name ??
          s.effective_father_name ??
          s.guardian_name ??
          s.father_name
      ),
      email: asText(s.email ?? s.effective_guardian_email ?? s.guardian_email),
      batch: asText(s.batch_name ?? s.batchName, "Unassigned"),
      status: asText(s.status, "Active"),
      createdAt: asText(s.created_at ?? s.admission_date),
    }));

    const attendance: ReportRow[] = (
      (attJson.records || []) as Record<string, unknown>[]
    ).map((a) => ({
      id: asText(a.id),
      studentId: asText(a.student_id),
      student: asText(a.student_name ?? a.student, "Unknown"),
      batchId: asText(a.batch_id),
      batch: asText(a.batch_name ?? a.batch),
      date: asText(a.date),
      status: asText(a.status, "Present"),
      remarks: asText(a.remarks),
    }));

    const fees: ReportRow[] = (
      (feeJson.fees || []) as Record<string, unknown>[]
    ).map((f) => {
      const amount = Number(f.amount || 0);
      const paidAmount = Number(f.paid_amount || 0);
      return {
        ...f,
        id: asText(f.id),
        source: "MySQL fee_invoices",
        amount,
        paidAmount,
        pendingAmount: Math.max(0, amount - paidAmount),
      };
    });

    const transactions: ReportRow[] = (
      (feeJson.transactions || []) as Record<string, unknown>[]
    ).map((t) => ({
      ...t,
      type: asText(t.tx_type ?? t.type).toLowerCase(),
      amount: Number(t.amount || 0),
      date: asText(t.tx_date ?? t.date ?? t.created_at),
    }));

    return {
      students,
      attendance,
      fees,
      transactions,
      staff: (staffJson.staff || []) as ReportRow[],
      staffAttendance: (staffJson.attendance || []) as ReportRow[],
      payroll: (staffJson.payroll || []) as ReportRow[],
      exams: (examJson.exams || []) as ReportRow[],
      results: (examJson.results || []) as ReportRow[],
    };
  } catch {
    return empty;
  }
}

export function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}
