"use client";

import { createClient } from "@/lib/supabase/client";
import { getValidSupabaseUser } from "@/lib/supabase/valid-user";

export type ReportRow = Record<string, any>;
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
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export async function loadReportsData(): Promise<ReportsData> {
  const supabase = createClient();
  const user = await getValidSupabaseUser(supabase);
  if (!user) throw new Error("Login session expired. Please sign in again.");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("institute_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) throw new Error(profileError.message);
  if (!profile?.institute_id) throw new Error("Your account is not linked to an institute.");

  const instituteId = profile.institute_id;

  const [
    studentResult,
    attendanceResult,
    feeResult,
  ] = await Promise.all([
    supabase
      .from("students")
      .select(`
        id, admission_number, first_name, middle_name, last_name,
        phone, status, created_at, updated_at,
        families(family_name, father_name, mother_name, guardian_name, phone, email),
        batches(name)
      `)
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
  if (attendanceResult.error) throw new Error(`Attendance: ${attendanceResult.error.message}`);
  if (feeResult.error) throw new Error(`Fees: ${feeResult.error.message}`);

  const students = (studentResult.data || []).map((s: any) => {
    const family = Array.isArray(s.families) ? s.families[0] : s.families;
    const batch = Array.isArray(s.batches) ? s.batches[0] : s.batches;
    return {
      id: s.id,
      admissionNo: s.admission_number || "",
      name: [s.first_name, s.middle_name, s.last_name].filter(Boolean).join(" "),
      mobile: s.phone || family?.phone || "",
      guardian: family?.guardian_name || family?.father_name || family?.mother_name || "",
      email: family?.email || "",
      batch: batch?.name || "Unassigned",
      status: String(s.status || "active"),
      createdAt: s.created_at || "",
    };
  });

  const studentMap = new Map(students.map((s: any) => [String(s.id), s]));
  const attendance = (attendanceResult.data || []).map((a: any) => ({
    id: a.id,
    studentId: a.student_id,
    student: studentMap.get(String(a.student_id))?.name || a.student_id || "Unknown",
    batchId: a.batch_id,
    batch: studentMap.get(String(a.student_id))?.batch || "",
    date: a.attendance_date || "",
    status: a.status || "Present",
    remarks: a.remarks || "",
  }));

  const supabaseFees = (feeResult.data || []).map((f: any) => ({
    id: String(f.id),
    source: "Supabase tuition_fees",
    amount: Number(f.amount || 0),
    paidAmount: Number(f.paid_amount || 0),
    discount: Number(f.discount || 0),
    pendingAmount: Math.max(0, Number(f.amount || 0) - Number(f.paid_amount || 0) - Number(f.discount || 0)),
  }));
  const localFees = localRows("study_arena_finance_fees_v1").map((f) => ({
    ...f,
    source: "Finance & Accounting",
    amount: Number(f.totalAmount || f.amount || 0),
    paidAmount: Number(f.paidAmount || f.paid || 0),
    pendingAmount: Math.max(0, Number(f.totalAmount || f.amount || 0) - Number(f.paidAmount || f.paid || 0)),
  }));
  const fees = [...supabaseFees, ...localFees];

  const legacyTransactions = localRows("studentflow:income-expense");
  const financeTransactions = localRows("study_arena_finance_transactions_v1");
  const transactions = [...financeTransactions, ...legacyTransactions].map((t) => ({
    ...t,
    type: String(t.type || "").toLowerCase(),
    amount: Number(t.amount || 0),
    date: String(t.date || t.createdAt || ""),
  }));

  const staffLocal = localRows("studentflow:staff");
  const staffHr = localRows("study_arena_staff_hr_staff_v1");
  const staff = staffLocal.length ? staffLocal : staffHr;
  const staffAttendance = localRows("study_arena_staff_hr_attendance_v1");
  const payroll = localRows("study_arena_staff_hr_payroll_v1");

  const legacyExams = localRows("studentflow:exams");
  const moduleExams = localRows("study_arena_examinations_v1");
  const exams = [...moduleExams, ...legacyExams].filter((row, index, all) =>
    all.findIndex((item) => String(item.id) === String(row.id)) === index
  );
  const results = localRows("study_arena_exam_results_v1");

  return { students, attendance, fees, transactions, staff, staffAttendance, payroll, exams, results };
}

export function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}
