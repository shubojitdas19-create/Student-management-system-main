"use client";

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, react-hooks/exhaustive-deps */



import {useEffect,useMemo,useState} from "react";
import type { ReactNode, Dispatch, SetStateAction } from "react";
import Link from "next/link";
import { DEFAULT_INSTITUTE_NAME } from "@/lib/brand-settings";
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Compass,
  Copy,
  Database,
  Download,
  Eye,
  Filter,
  FolderOpen,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";

import {moduleMap,modules} from "../lib/admin";
import type { Field } from "../lib/admin";
import AdmissionsPage from "@/components/AdmissionsPage";
import NoticeBoardModule from "@/components/admin/NoticeBoardModule";
import NotificationsModule from "@/components/admin/NotificationsModule";
import DocumentsAchievementsModule from "@/components/admin/DocumentsAchievementsModule";
import { ExecutiveDashboardView } from "@/components/admin/ExecutiveDashboardView";
import {
  ActionButton,
  ActionLink,
  AdaptiveSheet,
  AdminWorkspace,
  EmptyState,
  FilterBar,
  KpiStrip,
  PageToolbar,
  SegmentedTabs,
  StatusIndicator,
  UnderlineTabs,
} from "@/components/admin/ui/AdminPrimitives";
import { AdminTabPanel } from "@/components/admin/ui/AdminMotion";
import { useAdminConfirm, useAdminToast } from "@/components/admin/ui/AdminFeedback";

import {exportCsv,money} from "../lib/store";
import type { DataRecord } from "../lib/store";

function inferStatusTone(statusValue: string): "success" | "warning" | "danger" | "info" | "neutral" {
  const s = statusValue.toLowerCase();
  if (/(active|paid|approved|present|completed|published|confirmed|resolved|good|verified)/.test(s)) return "success";
  if (/(pending|partial|draft|follow|scheduled|progress|open|waiting|review)/.test(s)) return "warning";
  if (/(inactive|overdue|rejected|absent|cancel|expired|damaged|closed|failed|blocked)/.test(s)) return "danger";
  if (/(new|info|enrolled|assigned)/.test(s)) return "info";
  return "neutral";
}

function isMoneyField(key: string): boolean {
  const k = key.toLowerCase();
  return k.includes("amount") || k.includes("fees") || k === "paid" || k === "salary";
}








function displayValue(value: unknown, fallback = "—"): string {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return fallback;
}

function today(){return new Date().toISOString().slice(0,10)}

const ADMIN_WORKSPACES: Record<string, { title: string; description: string; items: { key: string; label: string }[] }> = {
  "academic-management": { title: "Academic Management", description: "Manage admissions, student records and family relationships in one academic workspace.", items: [{ key: "admissions", label: "Admissions" }, { key: "students", label: "Students" }, { key: "families", label: "Families & Parents" }] },
  "enquiry-manager": { title: "Enquiry Manager", description: "Capture enquiries, manage follow-ups and move prospective learners through the admission pipeline.", items: [{ key: "enquiries", label: "Enquiries & Follow-ups" }] },
  "courses-learning": { title: "Courses & Learning Management", description: "Manage course catalogues, learning content, homework and library resources.", items: [{ key: "courses", label: "Courses" }, { key: "study-material", label: "Study Material" }, { key: "lms", label: "LMS" }, { key: "homework", label: "Homework" }, { key: "library", label: "Library" }] },
  "batches-classrooms": { title: "Batches & Classroom Management", description: "Coordinate batches, class sessions, attendance, timetable, rooms and fee setup.", items: [{ key: "batches", label: "Batches" }, { key: "classes", label: "Classes" }, { key: "attendance", label: "Attendance" }, { key: "timetable", label: "Timetable" }, { key: "classrooms", label: "Classrooms" }, { key: "tuition-fees", label: "Batch-wise Fees" }] },
  "examination-results": { title: "Examination & Results", description: "Manage examinations, online assessments, question banks, results and performance.", items: [{ key: "exams", label: "Examinations" }, { key: "online-exams", label: "Online Exams" }, { key: "question-bank", label: "Question Bank" }, { key: "results", label: "Results & Report Cards" }, { key: "performance", label: "Performance" }] },
  "finance-accounting": { title: "Finance & Accounting", description: "Manage tuition, fines, receipts, refunds, income, expenses and accounting records.", items: [{ key: "tuition-fees", label: "Tuition Fees" }, { key: "late-fine", label: "Late Fine" }, { key: "receipts", label: "Fee Receipts" }, { key: "refunds", label: "Refunds" }, { key: "income-expense", label: "Income / Expense" }, { key: "expenses", label: "Expense Management" }, { key: "accounting", label: "Accounting" }] },
  "staff-hr": { title: "Staff & HR Management", description: "Manage employee records, attendance, leave requests and payroll.", items: [{ key: "staff", label: "Staff" }, { key: "staff-attendance", label: "Staff Attendance" }, { key: "leave-manager", label: "Leave Manager" }, { key: "payroll", label: "Payroll" }] },
  "resources-assets": { title: "Resources & Assets", description: "Track institute inventory, equipment, allocation and asset condition.", items: [{ key: "inventory", label: "Inventory" }, { key: "assets", label: "Assets" }] },
  "documents-achievements": { title: "Documents & Achievements", description: "Manage identity cards, certificates, institutional gallery and achievements.", items: [{ key: "id-cards", label: "ID Cards" }, { key: "certificates", label: "Certificates" }, { key: "gallery", label: "Gallery & Achievements" }] },
  "communication": { title: "Communication", description: "Publish common and targeted student notices, and manage institute events in one place.", items: [{ key: "notice-board", label: "Notice Board" }, { key: "events", label: "Events Calendar" }] },
  "schedule-operations": { title: "Schedule & Operations", description: "Manage calendar, leads, institution details, branches and website content.", items: [{ key: "calendar", label: "Calendar" }, { key: "crm", label: "CRM & Leads" }, { key: "academy-profile", label: "Academy Profile" }, { key: "multi-branch", label: "Multi-Branch" }, { key: "website-builder", label: "Website Builder" }] },
  "advanced-tools": { title: "Advanced Tools", description: "Configure operational automation rules and workflow triggers.", items: [{ key: "automation", label: "Automation" }] },
  "system-administration": { title: "System Administration", description: "Manage users, role permissions, application settings and audit history.", items: [{ key: "users", label: "Users" }, { key: "roles-permissions", label: "Roles & Permissions" }, { key: "settings", label: "Settings" }, { key: "audit-logs", label: "Audit Logs" }] },
};



function seed(key:string){
  return [];
}







export function AdminRouter({routeKey="dashboard",initialSearch="",initialTab,initialAction}:{routeKey?:string;initialSearch?:string;initialTab?:string;initialAction?:"add"}){



 const key=routeKey||"dashboard";

 if (ADMIN_WORKSPACES[key]) return <AdminGroupWorkspace routeKey={key} initialTab={initialTab} initialAction={initialAction} />;



 if(key==='dashboard') return <Dashboard/>;

 if(key==='admissions') return <AdmissionsPage/>;



 if(key==='reports') return <Reports/>;



 if(key==='academy-profile') return <AcademyProfile/>;



 if(key==='settings') return <Settings/>;



 if(key==='notifications') return <Notifications/>;



 const def=moduleMap[key];



 if(!def) return <NotFound/>;



 return <CrudModule def={def} initialSearch={initialSearch}/>;



}













function Dashboard() {
  const [students, setStudents] = useState<DataRecord[]>([]);
  const [batches, setBatches] = useState<DataRecord[]>([]);
  const [families, setFamilies] = useState<DataRecord[]>([]);
  const [attendance, setAttendance] = useState<DataRecord[]>([]);
  const [fees, setFees] = useState<DataRecord[]>([]);
  const [feePayments, setFeePayments] = useState<DataRecord[]>([]);
  const [enquiries, setEnquiries] = useState<DataRecord[]>([]);
  const [staff, setStaff] = useState<DataRecord[]>([]);
  const [tx, setTx] = useState<DataRecord[]>([]);
  const [tick, setTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [accountName, setAccountName] = useState("Administrator");

  useEffect(() => {
    let cancelled = false;

    const loadDashboard = async () => {
      setLoading(true);
      const results = await Promise.allSettled([
        loadMysqlModule("students"),
        loadMysqlModule("batches"),
        loadMysqlModule("families"),
        loadMysqlModule("attendance"),
        loadMysqlFinance(),
        fetch("/api/admin/enquiries", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/staff", { cache: "no-store" }).then((r) => r.json()),
      ]);

      if (cancelled) return;

      if (results[0].status === "fulfilled") setStudents(results[0].value);
      if (results[1].status === "fulfilled") setBatches(results[1].value);
      if (results[2].status === "fulfilled") setFamilies(results[2].value);
      if (results[3].status === "fulfilled") setAttendance(results[3].value);

      if (results[4].status === "fulfilled") {
        setFees(results[4].value.fees);
        setFeePayments(results[4].value.payments);
        setTx(results[4].value.transactions);
      } else {
        setFees([]);
        setFeePayments([]);
        setTx([]);
      }

      if (results[5].status === "fulfilled") {
        setEnquiries((results[5].value?.enquiries || []) as DataRecord[]);
      }
      if (results[6].status === "fulfilled") {
        setStaff((results[6].value?.staff || []) as DataRecord[]);
      }

      setTick((v) => v + 1);
      setLoading(false);
    };

    void loadDashboard();

    const onDataChange = () => {
      void loadDashboard();
    };

    window.addEventListener("studentflow-data", onDataChange);
    window.addEventListener("focus", onDataChange);

    return () => {
      cancelled = true;
      window.removeEventListener("studentflow-data", onDataChange);
      window.removeEventListener("focus", onDataChange);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadAccountName = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        if (cancelled) return;
        const name = String(json?.user?.full_name || json?.user?.name || "").trim();
        const emailPrefix = String(json?.user?.email || "")
          .split("@")[0]
          .replace(/[._-]+/g, " ")
          .trim();
        setAccountName(name || emailPrefix || "Administrator");
      } catch {
        if (!cancelled) setAccountName("Administrator");
      }
    };

    void loadAccountName();
    return () => { cancelled = true; };
  }, []);

  const present = attendance.filter((r) =>
    ["present", "late"].includes(String(r.status || "").toLowerCase())
  ).length;
  const absent = attendance.filter(
    (r) => String(r.status || "").toLowerCase() === "absent"
  ).length;
  const onLeave = attendance.filter(
    (r) => String(r.status || "").toLowerCase() === "leave"
  ).length;

  const pending = fees.reduce(
    (sum, row) =>
      sum +
      Math.max(
        0,
        Number(row.amount || 0) -
          Number(row.discount || 0) -
          Number(row.paid_amount || 0)
      ),
    0
  );

  const totalCollection = fees.reduce(
    (sum, row) => sum + Number(row.paid_amount || row.paid || 0),
    0
  );
  const totalIncome = tx
    .filter((r) => String(r.tx_type || r.type || "").toLowerCase() === "income")
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const totalExpense = tx
    .filter((r) => String(r.tx_type || r.type || "").toLowerCase() === "expense")
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  const activeStaff = staff.filter(
    (r) => String(r.status || "").toLowerCase() === "active"
  ).length;
  const totalEnquiries = enquiries.length;
  const activeStudents = students.filter(
    (r) => String(r.status || "").toLowerCase() === "active"
  ).length;
  const inactiveStudents = students.filter(
    (r) => String(r.status || "").toLowerCase() === "inactive"
  ).length;
  const activeBatches = batches.filter(
    (r) => String(r.status || "").toLowerCase() === "active"
  ).length;
  const attendanceRate = attendance.length
    ? Math.round((present / attendance.length) * 100)
    : 0;

  const recentStudents = students.slice(0, 5);
  void families;
  void feePayments;
  void tick;

  const pendingFeeCount = fees.filter(
    (r) =>
      Number(r.amount || 0) -
        Number(r.discount || 0) -
        Number(r.paid_amount || 0) >
      0
  ).length;

  const dateLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <ExecutiveDashboardView
      accountName={accountName}
      dateLabel={dateLabel}
      loading={loading}
      students={students}
      batches={batches}
      recentStudents={recentStudents}
      activeStudents={activeStudents}
      inactiveStudents={inactiveStudents}
      activeBatches={activeBatches}
      totalCollection={totalCollection}
      pending={pending}
      pendingFeeCount={pendingFeeCount}
      totalIncome={totalIncome}
      totalExpense={totalExpense}
      present={present}
      absent={absent}
      onLeave={onLeave}
      attendanceTotal={attendance.length}
      attendanceRate={attendanceRate}
      activeStaff={activeStaff}
      totalEnquiries={totalEnquiries}
    />
  );
}

function Kpi({icon,label,value,sub,tone,href}:{icon:string;label:string;value:ReactNode;sub:string;tone:string;href:string}){return <a href={href} className={`kpi ${tone}`}><div className="kpi-icon">{icon}</div><span>{label}</span><strong>{value}</strong><small>{sub}</small><b>↗</b></a>}



function Empty({text,action,href}:{text:string;action:string;href:string}){return <div className="empty"><div>⌂</div><strong>{text}</strong><span>Get started by creating your first record.</span><a href={href}>{action}</a></div>}









async function loadMysqlFinance(): Promise<{
  fees: DataRecord[];
  payments: DataRecord[];
  transactions: DataRecord[];
}> {
  try {
    const res = await fetch("/api/admin/fees?all=1", { cache: "no-store" });
    if (!res.ok) return { fees: [], payments: [], transactions: [] };
    const json = await res.json();
    const fees: DataRecord[] = ((json.fees || []) as any[]).map((row) => ({
      id: String(row.id),
      createdAt: String(row.created_at || ""),
      updatedAt: String(row.updated_at || row.created_at || ""),
      amount: Number(row.amount || 0),
      paid_amount: Number(row.paid_amount || 0),
      discount: 0,
      student: String(row.student_name || ""),
      admissionNo: String(row.admission_no || ""),
      title: String(row.title || "Tuition Fee"),
      status: String(row.status || "Pending"),
    }));
    const payments: DataRecord[] = ((json.payments || []) as any[]).map((p) => ({
      id: String(p.id),
      createdAt: String(p.payment_date || p.created_at || ""),
      updatedAt: String(p.payment_date || p.created_at || ""),
      receiptNo: String(p.receipt_no || ""),
      amount: Number(p.amount || 0),
      student: String(p.student_name || ""),
      method: String(p.payment_method || ""),
    }));
    const transactions: DataRecord[] = ((json.transactions || []) as any[]).map((t) => ({
      id: String(t.id),
      createdAt: String(t.tx_date || t.created_at || ""),
      updatedAt: String(t.created_at || ""),
      type: String(t.tx_type || t.type || "income"),
      tx_type: String(t.tx_type || t.type || "income"),
      category: String(t.category || ""),
      amount: Number(t.amount || 0),
      date: String(t.tx_date || ""),
      notes: String(t.notes || ""),
    }));
    return { fees, payments, transactions };
  } catch {
    return { fees: [], payments: [], transactions: [] };
  }
}

async function loadMysqlStudents(): Promise<DataRecord[]> {
  const res = await fetch("/api/admin/students", { cache: "no-store" });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error || "Failed to load students.");
  return ((json.students || []) as any[]).map((s) => ({
    id: String(s.id),
    dbId: s.id,
    createdAt: String(s.created_at || ""),
    updatedAt: String(s.updated_at || s.created_at || ""),
    admissionNo: String(s.admission_no || ""),
    name:
      String(s.full_name || "").trim() ||
      [s.first_name, s.middle_name, s.last_name].filter(Boolean).join(" "),
    guardian: String(s.effective_guardian_name || s.guardian_name || s.effective_father_name || ""),
    fatherName: String(s.effective_father_name || s.father_name || ""),
    motherName: String(s.effective_mother_name || s.mother_name || ""),
    mobile: String(s.phone || s.effective_guardian_phone || ""),
    email: String(s.email || s.effective_guardian_email || ""),
    classBatch: String(s.batch_name || ""),
    photoUrl: String(s.photo_url || ""),
    pendingFees: Number(s.pending_fees || 0),
    status: String(s.status || "Active"),
  }));
}

async function loadMysqlModule(key: string): Promise<DataRecord[]> {
  try {
    if (key === "students") {
      return await loadMysqlStudents();
    }

    if (key === "batches") {
      const res = await fetch("/api/admin/batches", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed to load batches.");
      return ((json.batches || []) as any[]).map((row) => ({
        id: String(row.id),
        createdAt: String(row.created_at || ""),
        updatedAt: String(row.updated_at || row.created_at || ""),
        name: String(row.name || ""),
        teacher: String(row.teacher_name || ""),
        schedule: String(row.schedule_timing || ""),
        room: String(row.room || ""),
        capacity: Number(row.capacity || 0),
        status: String(row.status || "Active"),
      }));
    }

    if (key === "families") {
      const [famRes, stuRes] = await Promise.all([
        fetch("/api/admin/families", { cache: "no-store" }),
        fetch("/api/admin/students", { cache: "no-store" }),
      ]);
      const famJson = await famRes.json();
      if (!famRes.ok) throw new Error(famJson?.error || "Failed to load families.");
      const stuJson = stuRes.ok ? await stuRes.json() : { students: [] };

      const studentCount = new Map<string, number>();
      ((stuJson.students || []) as any[]).forEach((student) => {
        if (!student.family_id) return;
        const fid = String(student.family_id);
        studentCount.set(fid, (studentCount.get(fid) || 0) + 1);
      });

      return ((famJson.families || []) as any[]).map((row) => ({
        id: String(row.id),
        createdAt: String(row.created_at || ""),
        updatedAt: String(row.updated_at || row.created_at || ""),
        name:
          row.family_name ||
          row.guardian_name ||
          row.father_name ||
          row.mother_name ||
          "Family",
        familyName: row.family_name || "",
        fatherName: row.father_name || "",
        motherName: row.mother_name || "",
        guardianName: row.guardian_name || "",
        mobile: row.phone || "",
        alternatePhone: row.alternate_phone || "",
        email: row.email || "",
        address: row.address || "",
        city: row.city || "",
        state: row.state || "",
        pincode: row.pincode || "",
        students: String(studentCount.get(String(row.id)) || 0),
      }));
    }

    if (key === "attendance") {
      const res = await fetch("/api/admin/attendance?all=1", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed to load attendance.");
      return ((json.records || []) as any[]).map((row) => ({
        id: String(row.id),
        createdAt: String(row.date || ""),
        updatedAt: String(row.date || ""),
        student: String(row.student_name || ""),
        admissionNo: String(row.admission_no || ""),
        batch: String(row.batch_name || ""),
        date: String(row.date || ""),
        status: String(row.status || "Present"),
        remarks: String(row.remarks || ""),
      }));
    }

    const res = await fetch(
      `/api/admin/module-records?module=${encodeURIComponent(key)}`,
      { cache: "no-store" }
    );
    const json = await res.json();
    if (!res.ok) return [];
    return (json.records || []) as DataRecord[];
  } catch {
    return [];
  }
}

async function saveMysqlModule(
  key: string,
  form: Record<string, any>,
  editingId?: string
): Promise<{ error?: { message: string } }> {
  try {
    if (key === "batches") {
      const batchName = String(form.name || "").trim();
      if (!batchName) return { error: { message: "Batch name is required." } };
      const res = await fetch("/api/admin/batches", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId,
          name: batchName,
          teacher_name: String(form.teacher || "").trim(),
          schedule_timing: String(form.schedule || "").trim(),
          room: String(form.room || "").trim(),
          capacity: Number(form.capacity || 40),
          status: String(form.status || "Active"),
        }),
      });
      const json = await res.json();
      if (!res.ok) return { error: { message: json?.error || "Failed to save batch." } };
      return {};
    }

    if (key === "families") {
      const res = await fetch("/api/admin/families", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId,
          family_name: String(form.familyName || form.name || "").trim() || "Family",
          father_name: String(form.fatherName || "").trim() || null,
          mother_name: String(form.motherName || "").trim() || null,
          guardian_name: String(form.guardianName || form.name || "").trim() || null,
          phone: String(form.mobile || "").trim() || null,
          alternate_phone: String(form.alternatePhone || "").trim() || null,
          email: String(form.email || "").trim() || null,
          address: String(form.address || "").trim() || null,
          city: String(form.city || "").trim() || null,
          state: String(form.state || "").trim() || null,
          pincode: String(form.pincode || "").trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) return { error: { message: json?.error || "Failed to save family." } };
      return {};
    }

    if (key === "attendance") {
      const studentValue = String(form.student || "").trim();
      const batchValue = String(form.batch || "").trim();
      if (!studentValue) return { error: { message: "Student is required." } };

      const [stuRes, batRes] = await Promise.all([
        fetch("/api/admin/students", { cache: "no-store" }),
        fetch("/api/admin/batches", { cache: "no-store" }),
      ]);
      const stuJson = await stuRes.json();
      const batJson = await batRes.json();

      const student = ((stuJson.students || []) as any[]).find((s) => {
        const fullName = String(s.full_name || "").trim().toLowerCase();
        const adm = String(s.admission_no || "").trim().toLowerCase();
        return fullName === studentValue.toLowerCase() || adm === studentValue.toLowerCase();
      });
      if (!student) {
        return {
          error: {
            message: "Student not found. Enter the student's full name or admission number.",
          },
        };
      }

      const batch = batchValue
        ? ((batJson.batches || []) as any[]).find(
            (b) => String(b.name || "").trim().toLowerCase() === batchValue.toLowerCase()
          )
        : null;

      const res = await fetch("/api/admin/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: String(form.date || today()),
          batch_id: batch?.id ?? student.batch_id ?? null,
          entries: [
            {
              student_id: student.id,
              batch_id: batch?.id ?? student.batch_id ?? null,
              status: String(form.status || "Present"),
              remarks: String(form.remarks || "").trim() || null,
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) return { error: { message: json?.error || "Failed to save attendance." } };
      return {};
    }

    if (key === "students") {
      const fullName = String(form.name || "").trim();
      const admissionNumber = String(form.admissionNo || "").trim();
      if (!fullName || !admissionNumber) {
        return { error: { message: "Student name and admission number are required." } };
      }

      const batchName = String(form.classBatch || "").trim();
      let batchId: number | null = null;
      if (batchName) {
        const batRes = await fetch("/api/admin/batches", { cache: "no-store" });
        const batJson = await batRes.json();
        const matched = ((batJson.batches || []) as any[]).find(
          (b) => String(b.name || "").trim().toLowerCase() === batchName.toLowerCase()
        );
        if (matched) batchId = matched.id;
      }

      const parts = fullName.split(/\s+/).filter(Boolean);
      const res = await fetch("/api/admin/students", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId,
          admission_no: admissionNumber,
          full_name: fullName,
          first_name: parts[0] || "",
          middle_name: parts.length > 2 ? parts.slice(1, -1).join(" ") : null,
          last_name: parts.length > 1 ? parts[parts.length - 1] : null,
          phone: String(form.mobile || "").trim() || null,
          email: String(form.email || "").trim() || null,
          guardian_name: String(form.guardian || "").trim() || null,
          father_name: String(form.fatherName || "").trim() || null,
          mother_name: String(form.motherName || "").trim() || null,
          batch_id: batchId,
          batch_name: batchName || null,
          status: String(form.status || "Active"),
        }),
      });
      const json = await res.json();
      if (!res.ok) return { error: { message: json?.error || "Failed to save student." } };
      return {};
    }

    const res = await fetch("/api/admin/module-records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        module_key: key,
        record_id: editingId || "",
        title: String(form.name || form.title || form.receiptNo || form.assetCode || key),
        status: String(form.status || "Active"),
        payload: { ...form, id: editingId || undefined },
      }),
    });
    const json = await res.json();
    if (!res.ok) return { error: { message: json?.error || "Failed to save record." } };
    return {};
  } catch (error) {
    return {
      error: {
        message: error instanceof Error ? error.message : "Database request failed.",
      },
    };
  }
}

async function deleteMysqlModule(
  key: string,
  id: string
): Promise<{ error?: { message: string } }> {
  try {
    const endpoint =
      key === "students" || key === "batches" || key === "families" || key === "attendance"
        ? `/api/admin/${key}?id=${encodeURIComponent(id)}`
        : `/api/admin/module-records?module=${encodeURIComponent(key)}&recordId=${encodeURIComponent(id)}`;
    const res = await fetch(endpoint, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) return { error: { message: json?.error || "Failed to delete record." } };
    return {};
  } catch (error) {
    return {
      error: {
        message: error instanceof Error ? error.message : "Delete failed.",
      },
    };
  }
}

function AdminGroupWorkspace({ routeKey, initialTab, initialAction }: { routeKey: string; initialTab?: string; initialAction?: "add" }) {
  const workspace = ADMIN_WORKSPACES[routeKey];
  const requestedTab = initialTab || "";
  const [activeKey, setActiveKey] = useState(() => workspace.items.some((item) => item.key === requestedTab) ? requestedTab : (workspace.items[0]?.key ?? ""));
  const activeItem = workspace.items.find((item) => item.key === activeKey) ?? workspace.items[0];
  let content: ReactNode = <NotFound />;
  if (activeKey === "admissions") content = <AdmissionsPage />;
  else if (activeKey === "notice-board") content = <NoticeBoardModule />;
  else if (activeKey === "events") content = <NoticeBoardModule view="events" />;
  else if (["id-cards", "certificates", "gallery"].includes(activeKey)) content = <DocumentsAchievementsModule moduleKey={activeKey} />;
  else if (activeKey === "academy-profile") content = <AcademyProfile />;
  else if (activeKey === "settings") content = <Settings />;
  else {
    const definition = moduleMap[activeKey];
    if (definition) content = <CrudModule def={definition} initialSearch="" initialAction={activeKey === initialTab ? initialAction : undefined} />;
  }
  // Communication has its own internal Notice Board / Events Calendar navigation.
  // Render it directly so the generic workspace header and tabs are not duplicated.
  if (routeKey === "communication") {
    return <NoticeBoardModule />;
  }

  return (
    <AdminWorkspace>
      <PageToolbar
        title={workspace.title}
        subtitle={workspace.description}
        actions={
          <span className="sa-num text-[12px] font-medium text-[var(--sa-text-muted)]">
            {workspace.items.length} work area{workspace.items.length === 1 ? "" : "s"}
          </span>
        }
      />
      {workspace.items.length > 1 && (
        <UnderlineTabs
          layoutId={`sa-workspace-${routeKey}`}
          tabs={workspace.items.map((item) => ({ id: item.key, label: item.label }))}
          active={activeItem?.key ?? ""}
          onChange={setActiveKey}
        />
      )}
      <AdminTabPanel tabKey={activeItem?.key ?? "default"} className="flex-1">
        {content}
      </AdminTabPanel>
    </AdminWorkspace>
  );
}

type AdminModuleDefinition = {
  key: string;
  title: string;
  description?: string;
  icon?: string;
  addLabel: string;
  fields: Field[];
};

function CrudModule({def,initialSearch,initialAction}:{def:AdminModuleDefinition;initialSearch:string;initialAction?:"add"}){
  const coreSqlKeys = ["students","batches","families","attendance"];
  const toast = useAdminToast();
  const confirm = useAdminConfirm();

  const [rows,setRows]=useState<DataRecord[]>([]);
  const [q,setQ]=useState(initialSearch);
  const [status,setStatus]=useState("All");
  const [modal,setModal]=useState(false);
  const [editing,setEditing]=useState<DataRecord|null>(null);
  const [viewing,setViewing]=useState<DataRecord|null>(null);
  const [form,setForm]=useState<Record<string,unknown>>({});
  const [pageSize,setPageSize]=useState(10);
  const [page,setPage]=useState(1);
  const [sort,setSort]=useState<"asc"|"desc">("asc");
  const [sortKey,setSortKey]=useState(def.fields[0]?.key ?? "id");
  const [loadError,setLoadError]=useState("");

  const load=async()=>{
    setLoadError("");
    try{
      const r=await loadMysqlModule(def.key);
      setRows(r);
    }catch(error){
      setLoadError(error instanceof Error ? error.message : `Unable to load ${def.title}`);
      setRows([]);
    }
  };

  useEffect(()=>{
    void load();

    const f=()=>void load();
    window.addEventListener("studentflow-data",f);

    return()=>window.removeEventListener("studentflow-data",f);
  },[def.key]);

  const statusField=def.fields.find((f:Field)=>f.key==="status");

  const filtered=useMemo(
    ()=>rows.filter(r=>{
      const hay=JSON.stringify(r).toLowerCase();
      return (
        (!q||hay.includes(q.toLowerCase())) &&
        (!statusField||status==="All"||r.status===status)
      );
    }),
    [rows,q,status,statusField]
  );

  const sortedRows=[...filtered].sort(
    (a,b)=>String(a[sortKey] ?? a.id).localeCompare(
      String(b[sortKey] ?? b.id),
      undefined,
      { numeric: true, sensitivity: "base" }
    )*(sort==="asc"?1:-1)
  );
  const pageCount=Math.max(1,Math.ceil(filtered.length/pageSize));
  const shown=sortedRows.slice((page-1)*pageSize,page*pageSize);
  useEffect(()=>{ if(page>pageCount) setPage(pageCount); },[page,pageCount]);

  const openAdd=()=>{
    const init:Record<string, unknown>={};

    def.fields.forEach((f:Field)=>{
      if(f.type === "date" || f.key.toLowerCase().includes("date")){
        init[f.key]=today();
      }else if(f.key==="status"){
        init[f.key]=f.options?.[0]||"";
      }else{
        init[f.key]="";
      }
    });

    setForm(init);
    setEditing(null);
    setModal(true);
  };

  useEffect(() => {
    if (initialAction === "add") openAdd();
  }, [initialAction, def.key]);

  const openEdit=(r:DataRecord)=>{
    setForm({...r});
    setEditing(r);
    setModal(true);
  };

  const save=async()=>{
    for(const f of def.fields){
      if(f.required&&!String(form[f.key]??"").trim()){
        toast.error("Missing required field", `${f.label} is required.`);
        return;
      }
    }

    const result = await saveMysqlModule(def.key, form, editing?.id);
    if (result.error) {
      toast.error("Save failed", result.error.message);
      return;
    }

    setModal(false);
    setEditing(null);
    await load();
    window.dispatchEvent(new Event("studentflow-data"));
    toast.success(editing ? "Record updated" : "Record saved", `${def.title} updated.`);
  };

  const deleteRow=async(id:string)=>{
    const ok = await confirm({
      title: `Delete ${def.title} record?`,
      description: "This action removes the selected record from MySQL and cannot be undone.",
      confirmLabel: "Delete record",
      tone: "danger",
    });
    if(!ok) return;

    const result = await deleteMysqlModule(def.key, id);
    if (result.error) {
      toast.error("Delete failed", result.error.message);
      return;
    }

    await load();
    window.dispatchEvent(new Event("studentflow-data"));
    toast.success("Record deleted");
  };

  const duplicate=async(r:DataRecord)=>{
    if(coreSqlKeys.includes(def.key)){
      const {
        id:_id,
        createdAt:_createdAt,
        updatedAt:_updatedAt,
        ...copy
      }=r;

      const duplicateField = def.fields.find((field) =>
        ["name", "title", "familyName", "receiptNo", "assetCode"].includes(field.key)
      ) ?? def.fields[0];
      const duplicateValue = duplicateField ? copy[duplicateField.key] : "";
      setForm({
        ...copy,
        ...(duplicateField ? {
          [duplicateField.key]: duplicateValue ? `${String(duplicateValue)} Copy` : "Copy",
        } : {}),
      });
      setEditing(null);
      setModal(true);
      return;
    }

    const {
      id:_id,
      createdAt:_createdAt,
      updatedAt:_updatedAt,
      ...x
    }=r;

    const duplicateField = def.fields.find((field) =>
      ["name", "title", "familyName", "receiptNo", "assetCode"].includes(field.key)
    ) ?? def.fields[0];
    const duplicateValue = duplicateField ? x[duplicateField.key] : "";
    const result = await saveMysqlModule(def.key, {
      ...x,
      ...(duplicateField ? {
        [duplicateField.key]: duplicateValue ? `${String(duplicateValue)} Copy` : "Copy",
      } : {}),
    });

    if (result.error) {
      toast.error("Duplicate failed", result.error.message);
      return;
    }

    await load();
    toast.success("Record duplicated");
  };

  const latestUpdatedAt = rows.reduce((latest, row) => {
    const value = String(row.updatedAt || row.createdAt || "");
    return value > latest ? value : latest;
  }, "");

  const metric=
    def.key==="tuition-fees"
      ?money(
          rows.reduce(
            (s,r)=>
              s+
              Math.max(
                0,
                Number(r.amount||0)-Number(r.discount||0)-Number(r.paid_amount ?? r.paid ?? 0)
              ),
            0
          )
        )
      :rows.length;

  const visibleFields = def.fields.slice(0, 6);
  const statusOptions = statusField?.options
    ? [
        { id: "All", label: "All", count: rows.length },
        ...statusField.options.map((s) => ({
          id: s,
          label: s,
          count: rows.filter((r) => r.status === s).length,
        })),
      ]
    : [];

  const handleSort = (fieldKey: string) => {
    if (sortKey === fieldKey) setSort((v) => (v === "asc" ? "desc" : "asc"));
    else {
      setSortKey(fieldKey);
      setSort("asc");
    }
    setPage(1);
  };

  return (
    <AdminWorkspace>
      <PageToolbar
        title={def.title}
        subtitle={def.description}
        actions={
          <>
            <ActionButton
              type="button"
              variant="secondary"
              icon={<Printer className="h-3.5 w-3.5" />}
              onClick={() => window.print()}
            >
              Print
            </ActionButton>
            <ActionButton
              type="button"
              variant="primary"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={openAdd}
            >
              {def.addLabel}
            </ActionButton>
          </>
        }
      />

      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-2 border-b border-[var(--sa-danger)]/30 bg-[var(--sa-danger-soft)] px-4 py-2.5 text-[13px] text-[var(--sa-danger)] md:px-5"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      <KpiStrip
        columns={4}
        items={[
          {
            id: "total",
            label: "Total Records",
            value: rows.length,
            hint: "All records",
            icon: <Database className="h-4 w-4" />,
            tone: "accent",
          },
          {
            id: "filtered",
            label: "Filtered",
            value: filtered.length,
            hint: "Current view",
            icon: <Filter className="h-4 w-4" />,
            tone: "default",
          },
          {
            id: "active",
            label: def.key === "tuition-fees" ? "Outstanding" : "Active / Open",
            value: metric,
            hint: "Live calculation",
            icon: <Activity className="h-4 w-4" />,
            tone: def.key === "tuition-fees" ? "warning" : "success",
          },
          {
            id: "updated",
            label: "Last Update",
            value: latestUpdatedAt
              ? new Date(latestUpdatedAt).toLocaleDateString("en-IN")
              : "—",
            hint: "Synced with MySQL",
            icon: <Clock className="h-4 w-4" />,
            tone: "default",
          },
        ]}
      />

      <ContextActions keyName={def.key} openAdd={openAdd} />

      <FilterBar
        search={q}
        onSearchChange={(val) => {
          setQ(val);
          setPage(1);
        }}
        searchPlaceholder={`Search ${def.title.toLowerCase()}...`}
        filters={
          statusOptions.length > 0 ? (
            <SegmentedTabs
              layoutId={`sa-crud-status-${def.key}`}
              options={statusOptions}
              value={status}
              onChange={(next) => {
                setStatus(next);
                setPage(1);
              }}
            />
          ) : undefined
        }
        rightSlot={
          <>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-[36px] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 text-[12.5px] font-medium text-[var(--sa-text)] outline-none focus:border-[var(--sa-accent)]"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
            <ActionButton
              type="button"
              variant="secondary"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={() => exportCsv(`${def.key}.csv`, filtered)}
            >
              Export CSV
            </ActionButton>
          </>
        }
      />

      {/* Desktop Full-Width Hairline Data Table */}
      <div className="sa-scroll hidden flex-1 overflow-x-auto bg-[var(--sa-surface)] md:block">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70">
              <th className="sa-num w-12 px-4 py-2.5 text-[11.5px] font-semibold text-[var(--sa-text-muted)]">
                #
              </th>
              {visibleFields.map((f: Field) => {
                const isSorted = sortKey === f.key;
                return (
                  <th key={f.key} className="px-4 py-2.5 text-[11.5px] font-semibold text-[var(--sa-text-secondary)]">
                    <button
                      type="button"
                      onClick={() => handleSort(f.key)}
                      className="inline-flex items-center gap-1.5 border-0 bg-transparent p-0 text-[11.5px] font-semibold text-inherit transition-colors hover:text-[var(--sa-text)]"
                    >
                      <span>{f.label}</span>
                      {isSorted ? (
                        sort === "asc" ? (
                          <ArrowUp className="h-3 w-3 text-[var(--sa-accent)]" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-[var(--sa-accent)]" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-45" />
                      )}
                    </button>
                  </th>
                );
              })}
              <th className="px-4 py-2.5 text-right text-[11.5px] font-semibold text-[var(--sa-text-secondary)]">
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--sa-border-subtle)]">
            {shown.map((r, i) => (
              <tr key={r.id} className="hover:bg-[var(--sa-surface-hover)]">
                <td className="sa-num px-4 py-3 text-[12px] text-[var(--sa-text-muted)]">
                  {(page - 1) * pageSize + i + 1}
                </td>
                {visibleFields.map((f: Field) => {
                  const raw = r[f.key];
                  return (
                    <td
                      key={f.key}
                      className={`max-w-[240px] truncate px-4 py-3 text-[13px] ${
                        isMoneyField(f.key)
                          ? "sa-num font-medium text-[var(--sa-text)]"
                          : "text-[var(--sa-text)]"
                      }`}
                    >
                      {f.key === "status" ? (
                        <StatusIndicator
                          label={displayValue(raw)}
                          tone={inferStatusTone(displayValue(raw, ""))}
                        />
                      ) : isMoneyField(f.key) ? (
                        money(Number(raw ?? 0))
                      ) : (
                        displayValue(raw)
                      )}
                    </td>
                  );
                })}
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setViewing(r)}
                      title="View details"
                      aria-label="View details"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-text)]"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      title="Edit record"
                      aria-label="Edit record"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-accent)]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicate(r)}
                      title="Duplicate record"
                      aria-label="Duplicate record"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-text)]"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteRow(r.id)}
                      title="Delete record"
                      aria-label="Delete record"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {!shown.length && (
              <tr>
                <td colSpan={visibleFields.length + 2}>
                  <EmptyState
                    icon={<FolderOpen className="h-5 w-5" />}
                    title={
                      loadError
                        ? "Unable to load records"
                        : `No ${def.title.toLowerCase()} found`
                    }
                    description="Create a new entry or adjust your active filters."
                    action={
                      <ActionButton
                        type="button"
                        variant="primary"
                        icon={<Plus className="h-3.5 w-3.5" />}
                        onClick={openAdd}
                      >
                        {def.addLabel}
                      </ActionButton>
                    }
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Full-Bleed Stacked Record Cards */}
      <div className="divide-y divide-[var(--sa-border)] bg-[var(--sa-surface)] md:hidden">
        {shown.map((r) => {
          const titleField = visibleFields[0];
          const primaryTitle = displayValue(
            r.name ?? r.title ?? r.student ?? r.staff ?? (titleField ? r[titleField.key] : r.id)
          );
          const detailFields = visibleFields.filter(
            (f) => f.key !== "status" && f.key !== titleField?.key
          ).slice(0, 4);

          return (
            <article
              key={r.id}
              className="sa-card-interactive px-4 py-3.5 active:bg-[var(--sa-surface-hover)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                    {primaryTitle}
                  </h3>
                  {statusField && (
                    <div className="mt-1">
                      <StatusIndicator
                        label={displayValue(r.status)}
                        tone={inferStatusTone(displayValue(r.status, ""))}
                      />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setViewing(r)}
                  aria-label="Inspect record"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-text-secondary)] active:scale-95"
                >
                  <Eye className="h-4 w-4" />
                </button>
              </div>

              {detailFields.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[var(--sa-border-subtle)] pt-2.5">
                  {detailFields.map((f) => (
                    <div key={f.key} className="min-w-0">
                      <div className="text-[11px] font-medium text-[var(--sa-text-muted)]">
                        {f.label}
                      </div>
                      <div
                        className={`mt-0.5 truncate text-[12.5px] font-medium text-[var(--sa-text)] ${
                          isMoneyField(f.key) ? "sa-num" : ""
                        }`}
                      >
                        {isMoneyField(f.key)
                          ? money(Number(r[f.key] ?? 0))
                          : displayValue(r[f.key])}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 flex items-center gap-2 border-t border-[var(--sa-border-subtle)] pt-2.5">
                <ActionButton
                  type="button"
                  variant="secondary"
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => openEdit(r)}
                  className="flex-1"
                >
                  Edit
                </ActionButton>
                <ActionButton
                  type="button"
                  variant="ghost"
                  icon={<Copy className="h-3.5 w-3.5" />}
                  onClick={() => duplicate(r)}
                >
                  Copy
                </ActionButton>
                <button
                  type="button"
                  onClick={() => void deleteRow(r.id)}
                  aria-label="Delete record"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-danger)] active:scale-95"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          );
        })}

        {!shown.length && (
          <EmptyState
            icon={<FolderOpen className="h-5 w-5" />}
            title={
              loadError
                ? "Unable to load records"
                : `No ${def.title.toLowerCase()} found`
            }
            description="Create a new entry or adjust your active filters."
            action={
              <ActionButton
                type="button"
                variant="primary"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={openAdd}
              >
                {def.addLabel}
              </ActionButton>
            }
          />
        )}
      </div>

      {/* Pagination Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-2.5 md:px-5">
        <span className="sa-num text-[12px] text-[var(--sa-text-muted)]">
          Showing {filtered.length ? (page - 1) * pageSize + 1 : 0}–
          {Math.min(page * pageSize, filtered.length)} of {filtered.length} records
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPage(1)}
            disabled={page <= 1}
            aria-label="First page"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronsLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            disabled={page <= 1}
            aria-label="Previous page"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="sa-num px-2.5 text-[12.5px] font-semibold text-[var(--sa-text)]">
            {page} / {pageCount}
          </span>
          <button
            type="button"
            onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
            disabled={page >= pageCount}
            aria-label="Next page"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setPage(pageCount)}
            disabled={page >= pageCount}
            aria-label="Last page"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronsRight className="h-4 w-4" />
          </button>
        </div>
      </footer>

      <Modal
        open={modal}
        title={editing ? `Edit ${def.title}` : def.addLabel}
        fields={def.fields}
        form={form}
        setForm={setForm}
        onClose={() => {
          setModal(false);
          setEditing(null);
        }}
        onSave={save}
      />

      <ViewModal
        row={viewing}
        fields={def.fields}
        onClose={() => setViewing(null)}
      />
    </AdminWorkspace>
  );
}

function ContextActions({keyName,openAdd}:{keyName:string;openAdd:()=>void}){
  const sets:Record<string,[string,string][]>={
    staff:[["Mark Attendance","/admin/staff-attendance"],["Attendance Report","/admin/reports"],["Salary Report","/admin/payroll"]],
    performance:[["Bulk Rating","/admin/performance"],["Individual Rating","/admin/performance"],["By Batch","/admin/performance"]],
    "study-material":[["New Folder","/admin/study-material"],["Add Material","/admin/study-material"]],
    "online-exams":[["Create Exam","/admin/online-exams"],["Publish","/admin/online-exams"]],
    "income-expense":[["Add Income","/admin/income-expense"],["Add Expense","/admin/income-expense"],["Full Report","/admin/reports"]],
    families:[["Multi-Student Families","/admin/families"],["Single-Student Families","/admin/families"]],
    attendance:[["Daily Report","/admin/reports"],["Monthly Summary","/admin/reports"],["Absentee List","/admin/reports"]],
    exams:[["Result Entry","/admin/exams"],["Schedule Exam","/admin/exams"]],
    homework:[["Create Homework","/admin/homework"],["Track Completion","/admin/homework"]],
    "leave-manager":[["Pending Requests","/admin/leave-manager"],["Approved","/admin/leave-manager"]],
  };
  const actions=sets[keyName];
  if(!actions) return null;
  return (
    <div className="sa-no-scrollbar flex w-full items-center gap-2 overflow-x-auto border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/50 px-4 py-2 md:px-5">
      <span className="shrink-0 text-[11.5px] font-medium text-[var(--sa-text-muted)]">
        Quick links
      </span>
      {actions.map(([label,href])=>(
        <Link
          href={href}
          key={label}
          onClick={(e)=>{
            if(label.startsWith("Add ")||label.startsWith("Create ")||label==="New Folder"||label==="Mark Attendance"){
              if(href===`/admin/${keyName}`){
                e.preventDefault();
                openAdd();
              }
            }
          }}
          className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-2.5 text-[12px] font-medium text-[var(--sa-text-secondary)] no-underline transition-colors hover:border-[var(--sa-border-strong)] hover:text-[var(--sa-text)] active:scale-[0.98]"
        >
          <span>{label}</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
        </Link>
      ))}
    </div>
  );
}

function Modal({open,title,fields,form,setForm,onClose,onSave}:{open:boolean;title:string;fields:Field[];form:Record<string,unknown>;setForm:Dispatch<SetStateAction<Record<string,unknown>>>;onClose:()=>void;onSave:()=>void}){
  const inputCls = "h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 text-[13.5px] text-[var(--sa-text)] outline-none transition-all focus:border-[var(--sa-accent)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";
  return (
    <AdaptiveSheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle="Complete the fields below and save to update records."
      width="md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <ActionButton type="button" variant="secondary" onClick={onClose}>
            Cancel
          </ActionButton>
          <ActionButton
            type="button"
            variant="primary"
            icon={<Save className="h-3.5 w-3.5" />}
            onClick={onSave}
          >
            Save Record
          </ActionButton>
        </div>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
      >
        {fields.map((f) => (
          <label
            key={f.key}
            className={`flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)] ${
              f.type === "textarea" ? "sm:col-span-2" : ""
            }`}
          >
            <span>
              {f.label}
              {f.required && <span className="ml-0.5 text-[var(--sa-danger)]">*</span>}
            </span>
            {f.type === "select" ? (
              <select
                required={f.required}
                value={displayValue(form[f.key], "")}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                className={inputCls}
              >
                <option value="">Select</option>
                {f.options?.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            ) : f.type === "textarea" ? (
              <textarea
                required={f.required}
                rows={4}
                value={displayValue(form[f.key], "")}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                className="w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] p-3 text-[13.5px] text-[var(--sa-text)] outline-none transition-all focus:border-[var(--sa-accent)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]"
              />
            ) : (
              <input
                required={f.required}
                type={f.type || "text"}
                value={displayValue(form[f.key], "")}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                className={inputCls}
              />
            )}
          </label>
        ))}
      </form>
    </AdaptiveSheet>
  );
}

function ViewModal({row,fields,onClose}:{row:DataRecord|null;fields:Field[];onClose:()=>void}){
  return (
    <AdaptiveSheet
      open={Boolean(row)}
      onClose={onClose}
      title={row ? displayValue(row.name ?? row.title ?? row.student ?? row.staff ?? row.id) : "Record Details"}
      subtitle="Full field breakdown for this record"
      width="md"
      footer={
        <div className="flex justify-end">
          <ActionButton type="button" variant="primary" onClick={onClose}>
            Close
          </ActionButton>
        </div>
      }
    >
      {row && (
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {fields.map((f) => (
            <div
              key={f.key}
              className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3.5 py-2.5"
            >
              <dt className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                {f.label}
              </dt>
              <dd
                className={`mt-1 text-[13.5px] font-semibold text-[var(--sa-text)] ${
                  isMoneyField(f.key) ? "sa-num" : ""
                }`}
              >
                {f.key === "status" ? (
                  <StatusIndicator
                    label={displayValue(row[f.key])}
                    tone={inferStatusTone(displayValue(row[f.key], ""))}
                  />
                ) : isMoneyField(f.key) ? (
                  money(row[f.key])
                ) : (
                  displayValue(row[f.key])
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </AdaptiveSheet>
  );
}

function Reports() {
  const [students, setStudents] = useState<DataRecord[]>([]);
  const [attendance, setAttendance] = useState<DataRecord[]>([]);
  const [fees, setFees] = useState<DataRecord[]>([]);
  const [transactions, setTransactions] = useState<DataRecord[]>([]);
  const [staff, setStaff] = useState<DataRecord[]>([]);
  const [exams, setExams] = useState<DataRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = async () => {
    setLoading(true);
    setError("");
    const [studentResult, attendanceResult, financeResult, staffResult, examResult] =
      await Promise.allSettled([
        loadMysqlModule("students"),
        loadMysqlModule("attendance"),
        loadMysqlFinance(),
        fetch("/api/admin/staff", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/exams", { cache: "no-store" }).then((r) => r.json()),
      ]);

    const failures: string[] = [];
    if (studentResult.status === "fulfilled") setStudents(studentResult.value);
    else failures.push("Students: " + (studentResult.reason instanceof Error ? studentResult.reason.message : "Unable to load"));
    if (attendanceResult.status === "fulfilled") setAttendance(attendanceResult.value);
    else failures.push("Attendance: " + (attendanceResult.reason instanceof Error ? attendanceResult.reason.message : "Unable to load"));
    if (financeResult.status === "fulfilled") {
      setFees(financeResult.value.fees);
      setTransactions(financeResult.value.transactions);
    } else {
      failures.push("Fees: " + (financeResult.reason instanceof Error ? financeResult.reason.message : "Unable to load"));
    }
    if (staffResult.status === "fulfilled") setStaff((staffResult.value?.staff || []) as DataRecord[]);
    if (examResult.status === "fulfilled") setExams((examResult.value?.exams || []) as DataRecord[]);

    setError(failures.join(" · "));
    setLoading(false);
  };

  useEffect(() => {
    void refresh();
    const onData = () => {
      void refresh();
    };
    window.addEventListener("studentflow-data", onData);
    return () => window.removeEventListener("studentflow-data", onData);
  }, []);

  const cards = [
    { title: "Student Reports", description: "Student data, strength and demographics", href: "/admin/students", links: ["Student List", "Active Students", "Inactive Students"], data: students, file: "student-report.csv" },
    { title: "Attendance Reports", description: "Daily, monthly and batch-wise attendance", href: "/admin/attendance", links: ["Daily Report", "Monthly Summary", "Absentee List"], data: attendance, file: "attendance-report.csv" },
    { title: "Fees Reports", description: "Collection, pending fees and payment analysis", href: "/admin/tuition-fees", links: ["Collection Report", "Pending Fees", "Daily Collection"], data: fees, file: "fees-report.csv" },
    { title: "Finance Reports", description: "Income, expense and transaction analysis", href: "/admin/income-expense", links: ["Financial Summary", "Income Report", "Daily Transactions"], data: transactions, file: "finance-report.csv" },
    { title: "Exam Reports", description: "Examination results and subject analysis", href: "/admin/exams", links: ["Exam Results", "Subject Analysis", "All Exams"], data: exams, file: "exam-report.csv" },
    { title: "Staff Reports", description: "Staff directory, attendance and salary", href: "/admin/staff", links: ["Staff List", "Attendance Report", "Salary Report"], data: staff, file: "staff-report.csv" },
  ];

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Reports & Analytics"
        subtitle="Review institute records and export the data used in each report."
        actions={
          <>
            <ActionButton
              type="button"
              variant="secondary"
              disabled={loading}
              icon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />}
              onClick={() => void refresh()}
            >
              Refresh
            </ActionButton>
            <ActionButton
              type="button"
              variant="primary"
              icon={<Printer className="h-3.5 w-3.5" />}
              onClick={() => window.print()}
            >
              Print Reports
            </ActionButton>
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 border-b border-[var(--sa-warning)]/30 bg-[var(--sa-warning-soft)] px-4 py-2.5 text-[12.5px] text-[var(--sa-warning)] md:px-5"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Some live reports could not load: {error}</span>
        </div>
      )}

      <KpiStrip
        columns={5}
        items={[
          { id: "students", label: "Students", value: loading ? "—" : students.length, tone: "accent" },
          { id: "attendance", label: "Attendance", value: loading ? "—" : attendance.length, tone: "success" },
          { id: "fees", label: "Fee Records", value: loading ? "—" : fees.length, tone: "warning" },
          { id: "transactions", label: "Transactions", value: transactions.length, tone: "default" },
          { id: "staff", label: "Staff Records", value: staff.length, tone: "default" },
        ]}
      />

      <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2 md:p-5 xl:grid-cols-3">
        {cards.map((card) => (
          <section
            key={card.title}
            className="sa-card-interactive flex flex-col justify-between rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-[var(--sa-text)]">{card.title}</h3>
                <span className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                  {loading ? "Syncing..." : `${card.data.length} rows`}
                </span>
              </div>
              <p className="mt-1 text-[12.5px] text-[var(--sa-text-muted)]">{card.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {card.links.map((label) => (
                  <Link
                    href={card.href}
                    key={label}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 py-1 text-[12px] font-medium text-[var(--sa-text-secondary)] no-underline transition-colors hover:border-[var(--sa-border-strong)] hover:text-[var(--sa-text)]"
                  >
                    <span>{label}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                ))}
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--sa-border-subtle)] pt-3">
              <ActionLink href={card.href} variant="ghost">
                Open module
              </ActionLink>
              <ActionButton
                type="button"
                variant="secondary"
                icon={<Download className="h-3.5 w-3.5" />}
                onClick={() => exportCsv(card.file, card.data)}
                disabled={!card.data.length}
              >
                Export CSV
              </ActionButton>
            </div>
          </section>
        ))}
      </div>
    </AdminWorkspace>
  );
}

function AcademyProfile(){
  const toast = useAdminToast();
  const [saved,setSaved]=useState(false);
  const [form,setForm]=useState<Record<string,string>>({
    name:DEFAULT_INSTITUTE_NAME,director:"",email:"",mobile:"",address:"",academicYear:"2026-27",
  });

  useEffect(()=>{
    fetch("/api/institute",{cache:"no-store"})
      .then((r)=>r.json())
      .then((json)=>{
        const inst=json?.institute;
        if(!inst) return;
        setForm({
          name:String(inst.name || DEFAULT_INSTITUTE_NAME),
          director:String(inst.principal_name || ""),
          email:String(inst.email || ""),
          mobile:String(inst.phone || ""),
          address:String(inst.address || ""),
          academicYear:String(inst.academic_year || "2026-27"),
        });
      })
      .catch(()=>undefined);
  },[]);

  const save=async()=>{
    try{
      const res=await fetch("/api/institute",{
        method:"PUT",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          name:form.name,
          principal_name:form.director,
          email:form.email,
          phone:form.mobile,
          address:form.address,
          academic_year:form.academicYear,
        }),
      });
      const json=await res.json();
      if(!res.ok) throw new Error(json?.error || "Failed to save academy profile.");
      setSaved(true);
      window.dispatchEvent(new Event("studentflow-data"));
      toast.success("Academy profile saved");
      setTimeout(()=>setSaved(false),1800);
    }catch(error){
      toast.error("Save failed", error instanceof Error ? error.message : "Failed to save academy profile.");
    }
  };
  const inputCls = "h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Academy Profile"
        subtitle="Update your institution identity, director details, and academic session."
        leading={
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--sa-accent-soft)] text-[var(--sa-accent)]">
            <Building2 className="h-4 w-4" />
          </span>
        }
        actions={
          <ActionButton
            type="button"
            variant="primary"
            icon={saved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
            onClick={() => void save()}
          >
            {saved ? "Saved" : "Save Changes"}
          </ActionButton>
        }
      />

      <KpiStrip
        columns={3}
        items={[
          { id: "workspace", label: "Workspace", value: "Ready", tone: "success" },
          { id: "year", label: "Academic Year", value: form.academicYear || "2026-27", tone: "accent" },
          { id: "storage", label: "Data Storage", value: "MySQL", tone: "default" },
        ]}
      />

      <section className="p-4 md:p-5">
        <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-5">
          <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">Institute information</h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--sa-text-muted)]">
            Shown across receipts, reports, and administrative documents.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["name","Academy name"],
              ["director","Director name"],
              ["email","Email"],
              ["mobile","Mobile"],
              ["address","Address"],
              ["academicYear","Academic year"],
            ].map(([k,l])=>(
              <label key={k} className="flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)]">
                <span>{l}</span>
                <input
                  value={form[k] ?? ""}
                  onChange={(e)=>setForm({...form,[k]:e.target.value})}
                  className={inputCls}
                />
              </label>
            ))}
          </div>
        </div>
      </section>
    </AdminWorkspace>
  );
}

function Settings(){
  const toast = useAdminToast();
  const [form,setForm]=useState<Record<string,string>>({
    theme:"Dark",timezone:"Asia/Kolkata",academicYear:"2026-27",currency:"INR",attendanceMode:"Daily",
  });

  useEffect(()=>{
    fetch("/api/institute",{cache:"no-store"})
      .then((r)=>r.json())
      .then((json)=>{
        const inst=json?.institute;
        if(!inst) return;
        setForm({
          theme:String(inst.theme || "Dark"),
          timezone:String(inst.timezone || "Asia/Kolkata"),
          academicYear:String(inst.academic_year || "2026-27"),
          currency:String(inst.currency || "INR"),
          attendanceMode:String(inst.attendance_mode || "Daily"),
        });
      })
      .catch(()=>undefined);
  },[]);

  const save=async()=>{
    try{
      const res=await fetch("/api/institute",{
        method:"PUT",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          theme:form.theme,
          timezone:form.timezone,
          academic_year:form.academicYear,
          currency:form.currency,
          attendance_mode:form.attendanceMode,
        }),
      });
      const json=await res.json();
      if(!res.ok) throw new Error(json?.error || "Failed to save settings.");
      window.dispatchEvent(new Event("studentflow-data"));
      toast.success("Settings saved");
    }catch(error){
      toast.error("Save failed", error instanceof Error ? error.message : "Failed to save settings.");
    }
  };
  const inputCls = "h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Settings"
        subtitle="Configure institute defaults, locale, currency, and attendance mode."
        leading={
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--sa-accent-soft)] text-[var(--sa-accent)]">
            <SlidersHorizontal className="h-4 w-4" />
          </span>
        }
        actions={
          <ActionButton
            type="button"
            variant="primary"
            icon={<Save className="h-3.5 w-3.5" />}
            onClick={() => void save()}
          >
            Save Settings
          </ActionButton>
        }
      />

      <section className="p-4 md:p-5">
        <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-5">
          <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">System configuration</h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--sa-text-muted)]">
            Changes apply immediately to local workspace preferences.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)]">
              <span>Theme</span>
              <select value={form.theme ?? "Dark"} onChange={(e)=>setForm({...form,theme:e.target.value})} className={inputCls}>
                <option value="Dark">Dark</option>
                <option value="Light">Light</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)]">
              <span>Timezone</span>
              <input value={form.timezone ?? "Asia/Kolkata"} onChange={(e)=>setForm({...form,timezone:e.target.value})} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)]">
              <span>Academic year</span>
              <input value={form.academicYear ?? "2026-27"} onChange={(e)=>setForm({...form,academicYear:e.target.value})} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)]">
              <span>Currency</span>
              <select value={form.currency ?? "INR"} onChange={(e)=>setForm({...form,currency:e.target.value})} className={inputCls}>
                <option value="INR">INR</option>
                <option value="USD">USD</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)]">
              <span>Attendance mode</span>
              <select value={form.attendanceMode ?? "Daily"} onChange={(e)=>setForm({...form,attendanceMode:e.target.value})} className={inputCls}>
                <option value="Daily">Daily</option>
                <option value="Period-wise">Period-wise</option>
              </select>
            </label>
          </div>
        </div>
      </section>
    </AdminWorkspace>
  );
}

function Notifications(){return <NotificationsModule />}

function NotFound(){
  return (
    <AdminWorkspace className="items-center justify-center py-12">
      <EmptyState
        icon={<Compass className="h-5 w-5" />}
        title="Module not found"
        description="This workspace route does not exist. Use the navigation rail to open an active module."
        action={
          <ActionLink href="/admin" variant="primary">
            Back to Dashboard
          </ActionLink>
        }
      />
    </AdminWorkspace>
  );
}
