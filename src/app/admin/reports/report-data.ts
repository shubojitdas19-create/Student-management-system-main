"use client";

import { createClient } from "@/lib/supabase/client";
import { getValidSupabaseUser } from "@/lib/supabase/valid-user";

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

function localRows(key: string): ReportRow[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? (value as ReportRow[]) : [];
  } catch {
    return [];
  }
}

function asText(value: unknown, fallback = ""): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

function loadLocalModules(): Omit<ReportsData, "students" | "attendance" | "fees"> & {
  localFees: ReportRow[];
  localStudents: ReportRow[];
  localAttendance: ReportRow[];
} {
  const localStudents = localRows("studentflow:students").map((s) => ({
    id: asText(s.id),
    admissionNo: asText(s.admissionNo ?? s.admission_number ?? s.loginId),
    name:
      asText(s.name ?? s.studentName ?? s.fullName) ||
      [s.first_name, s.middle_name, s.last_name].map((p) => asText(p)).filter(Boolean).join(" ") ||
      "Unnamed student",
    mobile: asText(s.mobile ?? s.phone ?? s.guardianPhone),
    guardian: asText(s.guardian ?? s.fatherName ?? s.parentName),
    email: asText(s.email),
    batch: asText(s.batch ?? s.batchName, "Unassigned"),
    status: asText(s.status, "Active"),
    createdAt: asText(s.createdAt ?? s.admissionDate ?? s.created_at),
  }));

  const localAttendance = localRows("studentflow:attendance").map((a) => ({
    id: asText(a.id),
    studentId: asText(a.studentId ?? a.student_id),
    student: asText(a.student ?? a.studentName, "Unknown"),
    batchId: asText(a.batchId ?? a.batch_id),
    batch: asText(a.batch ?? a.batchName),
    date: asText(a.date ?? a.attendance_date),
    status: asText(a.status, "Present"),
    remarks: asText(a.remarks),
  }));

  const localFees = localRows("study_arena_finance_fees_v1").map((f) => {
    const amount = Number(f.totalAmount ?? f.amount ?? 0);
    const paidAmount = Number(f.paidAmount ?? f.paid ?? 0);
    return {
      ...f,
      id: asText(f.id),
      source: "Finance & Accounting",
      amount,
      paidAmount,
      pendingAmount: Math.max(0, amount - paidAmount),
    };
  });

  const legacyTransactions = localRows("studentflow:income-expense");
  const financeTransactions = localRows("study_arena_finance_transactions_v1");
  const transactions = [...financeTransactions, ...legacyTransactions].map((t) => ({
    ...t,
    type: asText(t.type).toLowerCase(),
    amount: Number(t.amount ?? 0),
    date: asText(t.date ?? t.createdAt),
  }));

  const staffLocal = localRows("studentflow:staff");
  const staffHr = localRows("study_arena_staff_hr_staff_v1");
  const staff = staffLocal.length ? staffLocal : staffHr;
  const staffAttendance = localRows("study_arena_staff_hr_attendance_v1");
  const payroll = localRows("study_arena_staff_hr_payroll_v1");

  const legacyExams = localRows("studentflow:exams");
  const moduleExams = localRows("study_arena_examinations_v1");
  const exams = [...moduleExams, ...legacyExams].filter(
    (row, index, all) =>
      all.findIndex((item) => String(item.id) === String(row.id)) === index
  );
  const results = localRows("study_arena_exam_results_v1");

  return {
    localStudents,
    localAttendance,
    localFees,
    transactions,
    staff,
    staffAttendance,
    payroll,
    exams,
    results,
  };
}

export async function loadReportsData(): Promise<ReportsData> {
  const local = loadLocalModules();

  try {
    const supabase = createClient();
    const user = await getValidSupabaseUser(supabase);
    if (!user) {
      return {
        students: local.localStudents,
        attendance: local.localAttendance,
        fees: local.localFees,
        transactions: local.transactions,
        staff: local.staff,
        staffAttendance: local.staffAttendance,
        payroll: local.payroll,
        exams: local.exams,
        results: local.results,
      };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("institute_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile?.institute_id) {
      return {
        students: local.localStudents,
        attendance: local.localAttendance,
        fees: local.localFees,
        transactions: local.transactions,
        staff: local.staff,
        staffAttendance: local.staffAttendance,
        payroll: local.payroll,
        exams: local.exams,
        results: local.results,
      };
    }

    const instituteId = profile.institute_id;

    const [studentResult, attendanceResult, feeResult] = await Promise.all([
      supabase
        .from("students")
        .select(
          `
          id, admission_number, first_name, middle_name, last_name,
          phone, status, created_at, updated_at,
          families(family_name, father_name, mother_name, guardian_name, phone, email),
          batches(name)
        `
        )
        .eq("institute_id", instituteId)
        .order("created_at", { ascending: false }),

      supabase
        .from("attendance")
        .select("id,student_id,batch_id,attendance_date,status,remarks,created_at")
        .eq("institute_id", instituteId)
        .order("attendance_date", { ascending: false }),

      supabase
        .from("tuition_fees")
        .select("id,amount,paid_amount,discount")
        .eq("institute_id", instituteId),
    ]);

    if (studentResult.error) throw new Error(`Students: ${studentResult.error.message}`);
    if (attendanceResult.error) {
      throw new Error(`Attendance: ${attendanceResult.error.message}`);
    }
    if (feeResult.error) throw new Error(`Fees: ${feeResult.error.message}`);

    const students: ReportRow[] = (studentResult.data || []).map((raw) => {
      const s = raw as Record<string, unknown>;
      const rawFamilies = s.families;
      const family = (
        Array.isArray(rawFamilies) ? rawFamilies[0] : rawFamilies
      ) as Record<string, unknown> | null | undefined;
      const rawBatches = s.batches;
      const batch = (
        Array.isArray(rawBatches) ? rawBatches[0] : rawBatches
      ) as Record<string, unknown> | null | undefined;

      return {
        id: s.id,
        admissionNo: asText(s.admission_number),
        name: [s.first_name, s.middle_name, s.last_name]
          .map((p) => asText(p))
          .filter(Boolean)
          .join(" "),
        mobile: asText(s.phone) || asText(family?.phone),
        guardian:
          asText(family?.guardian_name) ||
          asText(family?.father_name) ||
          asText(family?.mother_name),
        email: asText(family?.email),
        batch: asText(batch?.name, "Unassigned"),
        status: asText(s.status, "active"),
        createdAt: asText(s.created_at),
      };
    });

    const studentMap = new Map(students.map((s) => [String(s.id), s]));

    const attendance: ReportRow[] = (attendanceResult.data || []).map((raw) => {
      const a = raw as Record<string, unknown>;
      const matched = studentMap.get(String(a.student_id));
      return {
        id: a.id,
        studentId: a.student_id,
        student: asText(matched?.name) || asText(a.student_id, "Unknown"),
        batchId: a.batch_id,
        batch: asText(matched?.batch),
        date: asText(a.attendance_date),
        status: asText(a.status, "Present"),
        remarks: asText(a.remarks),
      };
    });

    const supabaseFees: ReportRow[] = (feeResult.data || []).map((raw) => {
      const f = raw as Record<string, unknown>;
      const amount = Number(f.amount || 0);
      const paidAmount = Number(f.paid_amount || 0);
      const discount = Number(f.discount || 0);
      return {
        id: String(f.id),
        source: "Supabase tuition_fees",
        amount,
        paidAmount,
        discount,
        pendingAmount: Math.max(0, amount - paidAmount - discount),
      };
    });

    const fees = [...supabaseFees, ...local.localFees];

    return {
      students: students.length ? students : local.localStudents,
      attendance: attendance.length ? attendance : local.localAttendance,
      fees,
      transactions: local.transactions,
      staff: local.staff,
      staffAttendance: local.staffAttendance,
      payroll: local.payroll,
      exams: local.exams,
      results: local.results,
    };
  } catch {
    return {
      students: local.localStudents,
      attendance: local.localAttendance,
      fees: local.localFees,
      transactions: local.transactions,
      staff: local.staff,
      staffAttendance: local.staffAttendance,
      payroll: local.payroll,
      exams: local.exams,
      results: local.results,
    };
  }
}

export function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}
