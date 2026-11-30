"use client";

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, react-hooks/exhaustive-deps */



import {useEffect,useMemo,useState} from "react";
import type { ReactNode, Dispatch, SetStateAction } from "react";
import Link from "next/link";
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

import {createClient} from "@/lib/supabase/client";
import { getValidSupabaseUser } from "@/lib/supabase/valid-user";

import {exportCsv,money,readRecords,removeRecord,upsertRecord,writeRecords} from "../lib/store";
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



 const now=new Date().toISOString();



 const samples:Record<string,DataRecord[]>={



  students:[],



  batches:[{id:'BAT-001',createdAt:now,updatedAt:now,name:'10th Class Morning',teacher:'Animesh Debnath',schedule:'Mon-Fri 5:00 PM',room:'Room 1',capacity:30,status:'Active'}],



  staff:[{id:'STF-001',createdAt:now,updatedAt:now,employeeNo:'STF-001',name:'Animesh Debnath',role:'Admin',phone:'+91 79865 79501',email:'admin@studentflow.local',joiningDate:today(),salary:25000,status:'Active'}]



 };



 return samples[key]||[];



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
        loadSupabaseModule("students"),
        loadSupabaseModule("batches"),
        loadSupabaseModule("families"),
        loadSupabaseModule("attendance"),
        loadSupabaseFinance(),
      ]);

      if (cancelled) return;

      if (results[0].status === "fulfilled") setStudents(results[0].value);
      else console.error("Dashboard students load failed:", results[0].reason);

      if (results[1].status === "fulfilled") setBatches(results[1].value);
      else console.error("Dashboard batches load failed:", results[1].reason);

      if (results[2].status === "fulfilled") setFamilies(results[2].value);
      else console.error("Dashboard families load failed:", results[2].reason);

      if (results[3].status === "fulfilled") setAttendance(results[3].value);
      else console.error("Dashboard attendance load failed:", results[3].reason);

      if (results[4].status === "fulfilled") {
        setFees(results[4].value.fees);
        setFeePayments(results[4].value.payments);
      } else {
        setFees([]);
        setFeePayments([]);
        console.error("Dashboard fee collection load failed:", results[4].reason);
      }

      setEnquiries(readRecords("enquiries"));
      setStaff(readRecords("staff"));
      setTx(readRecords("income-expense"));
      setTick((v) => v + 1);
      setLoading(false);
    };

    void loadDashboard();

    const onLocalChange = () => {
      setEnquiries(readRecords("enquiries"));
      setStaff(readRecords("staff"));
      setTx(readRecords("income-expense"));
      void loadDashboard();
    };

    const onFocus = () => void loadDashboard();

    window.addEventListener("studentflow-data", onLocalChange);
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      window.removeEventListener("studentflow-data", onLocalChange);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadAccountName = async () => {
      try {
        const supabase = createClient();
        const user = await getValidSupabaseUser(supabase);
        if (cancelled) return;
        const metadataName = String(
          user?.user_metadata?.name || user?.user_metadata?.full_name || ""
        ).trim();
        const fallbackName = String(user?.email || "")
          .split("@")[0]
          .replace(/[._-]+/g, " ")
          .trim();
        setAccountName(metadataName || fallbackName || "Administrator");
      } catch (error) {
        console.error("Dashboard account profile load failed:", error);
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
    .filter((r) => String(r.type || "").toLowerCase() === "income")
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const totalExpense = tx
    .filter((r) => String(r.type || "").toLowerCase() === "expense")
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









async function loadSupabaseFinance(): Promise<{ fees: DataRecord[]; payments: DataRecord[] }> {
  try {
    const { supabase, instituteId } = await getSupabaseContext();

    const { data, error } = await supabase
      .from("tuition_fees")
      .select("id,amount,paid_amount,discount")
      .eq("institute_id", instituteId);

    if (error) throw new Error(`Tuition fees: ${error.message}`);

    const fees: DataRecord[] = (data || []).map((row: any) => ({
      id: String(row.id),
      createdAt: "",
      updatedAt: "",
      amount: Number(row.amount || 0),
      paid_amount: Number(row.paid_amount || 0),
      discount: Number(row.discount || 0),
    }));

    return { fees, payments: [] };
  } catch {
    const localFees = readRecords("tuition-fees");
    return { fees: localFees, payments: localFees };
  }
}


async function loadSupabaseStudents(): Promise<DataRecord[]> {

  const supabase = createClient();



  const user = await getValidSupabaseUser(supabase);
  if (!user) {
    throw new Error("Your login session has expired. Please sign in again.");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("institute_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Student profile query failed:", {
      code: profileError.code,
      message: profileError.message,
      details: profileError.details,
    });
    throw new Error(`Unable to load institute profile: ${profileError.message}`);
  }

  if (!profile?.institute_id) {
    throw new Error("Your account is not linked to an institute.");
  }



  const { data, error } = await supabase

    .from("students")

    .select(`

      id,

      admission_number,

      first_name,

      middle_name,

      last_name,

      phone,

      status,

      created_at,

      updated_at,

      families (

        family_name,

        father_name,

        mother_name,

        guardian_name,

        phone,

        email

      ),

      batches (

        name

      )

    `)

    .eq("institute_id", profile.institute_id)

    .order("created_at", { ascending: false });



  if (error) throw new Error(error.message);



  return (data || []).map((student: any) => {

    const family = Array.isArray(student.families)

      ? student.families[0]

      : student.families;



    const batch = Array.isArray(student.batches)

      ? student.batches[0]

      : student.batches;



    const name = [

      student.first_name,

      student.middle_name,

      student.last_name,

    ].filter(Boolean).join(" ");



    return {

      id: student.id,

      createdAt: student.created_at,

      updatedAt: student.updated_at || student.created_at,

      admissionNo: student.admission_number,

      name,

      guardian:

        family?.guardian_name ||

        family?.father_name ||

        family?.mother_name ||

        "",

      mobile: student.phone || family?.phone || "",

      email: family?.email || "",

      classBatch: batch?.name || "",

      pendingFees: 0,

      status:

        String(student.status || "active").charAt(0).toUpperCase() +

        String(student.status || "active").slice(1),

    };

  });

}




async function getSupabaseContext() {
  const supabase = createClient();
  const user = await getValidSupabaseUser(supabase);

  if (!user) {
    throw new Error("Your login session has expired. Please sign in again.");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("institute_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Institute profile loading failed:", {
      code: profileError.code,
      message: profileError.message,
      details: profileError.details,
    });
    throw new Error(`Unable to load institute profile: ${profileError.message}`);
  }

  if (!profile?.institute_id) {
    throw new Error("Your account is not linked to an institute. Please contact your administrator.");
  }

  return { supabase, instituteId: profile.institute_id as string };
}

async function loadSupabaseModule(key: string): Promise<DataRecord[]> {
  try {
    const { supabase, instituteId } = await getSupabaseContext();

  if (key === "students") {
    return loadSupabaseStudents();
  }

  if (key === "batches") {
    // Use the real database columns instead of requesting UI-only fields
    // such as teacher, room or capacity that may not exist in this schema.
    const { data, error } = await supabase
      .from("batches")
      .select("*")
      .eq("institute_id", instituteId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    return (data || []).map((row: any) => {
      const startTime = String(row.start_time || "").slice(0, 5);
      const endTime = String(row.end_time || "").slice(0, 5);
      const schedule = row.schedule || [startTime, endTime].filter(Boolean).join(" - ");

      return {
        id: row.id,
        createdAt: row.created_at || "",
        updatedAt: row.updated_at || row.created_at || "",
        name: row.name || "",
        teacher: row.teacher || row.teacher_name || "",
        schedule,
        room: row.room || row.room_name || "",
        capacity: row.capacity ?? row.max_students ?? 0,
        status: row.status || "Active",
      };
    });
  }

  if (key === "families") {
    const [{ data: families, error: familyError }, { data: students, error: studentError }] =
      await Promise.all([
        supabase
          .from("families")
          .select(
            "id,family_name,father_name,mother_name,guardian_name,phone,alternate_phone,email,address,city,state,pincode,created_at,updated_at"
          )
          .eq("institute_id", instituteId)
          .order("created_at", { ascending: false }),
        supabase
          .from("students")
          .select("id,family_id")
          .eq("institute_id", instituteId),
      ]);

    if (familyError) throw new Error(familyError.message);
    if (studentError) throw new Error(studentError.message);

    const studentCount = new Map<string, number>();
    (students || []).forEach((student: any) => {
      if (!student.family_id) return;
      studentCount.set(
        student.family_id,
        (studentCount.get(student.family_id) || 0) + 1
      );
    });

    return (families || []).map((row: any) => ({
      id: row.id,
      createdAt: row.created_at,
      updatedAt: row.updated_at || row.created_at,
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
      students: String(studentCount.get(row.id) || 0),
    }));
  }

  if (key === "attendance") {
    const [
      { data: attendance, error: attendanceError },
      { data: students, error: studentError },
      { data: batches, error: batchError },
    ] = await Promise.all([
      supabase
        .from("attendance")
        .select("id,student_id,batch_id,attendance_date,status,remarks,marked_by,created_at")
        .eq("institute_id", instituteId)
        .order("attendance_date", { ascending: false }),
      supabase
        .from("students")
        .select("id,first_name,middle_name,last_name,admission_number")
        .eq("institute_id", instituteId),
      supabase
        .from("batches")
        .select("id,name")
        .eq("institute_id", instituteId),
    ]);

    if (attendanceError) throw new Error(attendanceError.message);
    if (studentError) throw new Error(studentError.message);
    if (batchError) throw new Error(batchError.message);

    const studentMap = new Map<string, any>();
    (students || []).forEach((student: any) => {
      const name = [
        student.first_name,
        student.middle_name,
        student.last_name,
      ]
        .filter(Boolean)
        .join(" ");

      studentMap.set(student.id, {
        name,
        admissionNumber: student.admission_number || "",
      });
    });

    const batchMap = new Map<string, string>();
    (batches || []).forEach((batch: any) => {
      batchMap.set(batch.id, batch.name || "");
    });

    return (attendance || []).map((row: any) => {
      const student = studentMap.get(row.student_id);

      return {
        id: row.id,
        createdAt: row.created_at,
        updatedAt: row.created_at,
        student: student?.name || row.student_id || "",
        admissionNo: student?.admissionNumber || "",
        batch: batchMap.get(row.batch_id) || "",
        date: row.attendance_date || "",
        status: row.status || "Present",
        remarks: row.remarks || "",
      };
    });
  }

    return readRecords(key);
  } catch {
    return readRecords(key);
  }
}

async function saveSupabaseModule(
  key: string,
  form: Record<string, any>,
  editingId?: string
) {
  const { supabase, instituteId } = await getSupabaseContext();

  if (key === "batches") {
    const scheduleText = String(form.schedule || "").trim();
    const timeMatches = scheduleText.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/g) || [];
    const startTime = String(form.start_time || timeMatches[0] || "09:00").slice(0, 5);
    const endTime = String(form.end_time || timeMatches[1] || "10:00").slice(0, 5);
    const batchName = String(form.name || "").trim();

    if (!batchName) {
      return { error: { message: "Batch name is required." } };
    }

    // These are the confirmed core batch columns. Do not send UI-only fields
    // (teacher/room/capacity/status) as database columns unless schema confirms them.
    const payload = {
      institute_id: instituteId,
      name: batchName,
      start_time: startTime,
      end_time: endTime,
    };

    return editingId
      ? supabase.from("batches").update(payload).eq("id", editingId).eq("institute_id", instituteId)
      : supabase.from("batches").insert(payload);
  }

  if (key === "families") {
    const payload = {
      institute_id: instituteId,
      family_name:
        String(
          form.familyName || form.name || ""
        ).trim() || "Family",
      father_name: String(
        form.fatherName || ""
      ).trim() || null,
      mother_name: String(
        form.motherName || ""
      ).trim() || null,
      guardian_name: String(
        form.guardianName || form.name || ""
      ).trim() || null,
      phone: String(
        form.mobile || ""
      ).trim() || null,
      alternate_phone: String(
        form.alternatePhone || ""
      ).trim() || null,
      email: String(
        form.email || ""
      ).trim() || null,
      address: String(
        form.address || ""
      ).trim() || null,
      city: String(
        form.city || ""
      ).trim() || null,
      state: String(
        form.state || ""
      ).trim() || null,
      pincode: String(
        form.pincode || ""
      ).trim() || null,
    };

    return editingId
      ? supabase
          .from("families")
          .update(payload)
          .eq("id", editingId)
          .eq("institute_id", instituteId)
      : supabase
          .from("families")
          .insert(payload);
  }

  if (key === "attendance") {
    const studentValue = String(form.student || "").trim();
    const batchValue = String(form.batch || "").trim();

    if (!studentValue) {
      return { error: { message: "Student is required." } };
    }

    const { data: students, error: studentError } = await supabase
      .from("students")
      .select("id,first_name,middle_name,last_name,admission_number")
      .eq("institute_id", instituteId);

    if (studentError) return { error: studentError };

    const student = (students || []).find((item: any) => {
      const name = [
        item.first_name,
        item.middle_name,
        item.last_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        name === studentValue.toLowerCase() ||
        String(item.admission_number || "").toLowerCase() ===
          studentValue.toLowerCase()
      );
    });

    if (!student) {
      return {
        error: {
          message:
            "Student not found. Enter the student's full name or admission number.",
        },
      };
    }

    let batchId: string | null = null;

    if (batchValue) {
      const { data: batches, error: batchError } = await supabase
        .from("batches")
        .select("id,name")
        .eq("institute_id", instituteId);

      if (batchError) return { error: batchError };

      const batch = (batches || []).find(
        (item: any) =>
          String(item.name || "").toLowerCase() === batchValue.toLowerCase()
      );

      if (!batch) {
        return {
          error: {
            message: "Batch not found. Enter the exact batch name.",
          },
        };
      }

      batchId = batch.id;
    }

    const payload = {
      institute_id: instituteId,
      student_id: student.id,
      batch_id: batchId,
      attendance_date: String(form.date || today()),
      status: String(form.status || "Present").toLowerCase(),
      remarks: String(form.remarks || "").trim() || null,
      marked_by: (await supabase.auth.getUser()).data.user?.id || null,
    };

    return editingId
      ? supabase
          .from("attendance")
          .update(payload)
          .eq("id", editingId)
          .eq("institute_id", instituteId)
      : supabase
          .from("attendance")
          .insert(payload);
  }

  if (key === "students") {
    const fullName = String(form.name || "").trim();
    const admissionNumber = String(form.admissionNo || "").trim();
    const phone = String(form.mobile || "").trim() || null;
    const status = String(form.status || "Active").trim().toLowerCase();
    const guardianName = String(form.guardian || "").trim();
    const fatherName = String(form.fatherName || "").trim();
    const motherName = String(form.motherName || "").trim();
    const familyEmail = String(form.email || "").trim() || null;
    const batchName = String(form.classBatch || "").trim();

    if (!fullName) {
      return {
        error: {
          message: "Student name is required.",
        },
      };
    }

    if (!admissionNumber) {
      return {
        error: {
          message: "Admission number is required.",
        },
      };
    }

    const parts = fullName.split(/\s+/).filter(Boolean);

    let batchId: string | null = null;

    if (batchName) {
      const { data: batches, error: batchError } = await supabase
        .from("batches")
        .select("id,name,course_name,subject,description")
        .eq("institute_id", instituteId);

      if (batchError) {
        return { error: batchError };
      }

      const normalizedBatchName = batchName
        .trim()
        .toLowerCase();

      const batch = (batches || []).find((item: any) => {
        const values = [
          item.name,
          item.course_name,
          item.subject,
          item.description,
        ]
          .filter(Boolean)
          .map((value: any) =>
            String(value).trim().toLowerCase()
          );

        return values.some((value: string) => {
          return (
            value === normalizedBatchName ||
            value.includes(normalizedBatchName) ||
            normalizedBatchName.includes(value)
          );
        });
      });

      if (!batch) {
        return {
          error: {
            message:
              `Batch/Class "${batchName}" was not found. ` +
              `Use the actual batch name (for example "morning") ` +
              `or leave Class / Batch empty.`,
          },
        };
      }

      batchId = batch.id;
    }

    let familyId: string | null = null;

    /*
      Guardian, mobile and email belong to the families table.
      We keep the student UI unchanged but save those details
      to the correct family record.
    */
    if (editingId) {
      const { data: currentStudent, error: currentStudentError } =
        await supabase
          .from("students")
          .select("family_id")
          .eq("id", editingId)
          .eq("institute_id", instituteId)
          .maybeSingle();

      if (currentStudentError) {
        return { error: currentStudentError };
      }

      familyId = currentStudent?.family_id || null;
    }

    if (guardianName || fatherName || motherName || phone || familyEmail) {
      if (!familyId) {
        let familyQuery = supabase
          .from("families")
          .select("id")
          .eq("institute_id", instituteId);

        if (guardianName) {
          familyQuery = familyQuery.ilike("guardian_name", guardianName);
        } else if (fatherName) {
          familyQuery = familyQuery.ilike("father_name", fatherName);
        } else if (motherName) {
          familyQuery = familyQuery.ilike("mother_name", motherName);
        } else if (familyEmail) {
          familyQuery = familyQuery.ilike(
            "email",
            familyEmail
          );
        } else if (phone) {
          familyQuery = familyQuery.eq(
            "phone",
            phone
          );
        }

        const { data: existingFamilies, error: familyLookupError } =
          await familyQuery.limit(1);

        if (familyLookupError) {
          return { error: familyLookupError };
        }

        familyId = existingFamilies?.[0]?.id || null;
      }

      const familyPayload = {
        institute_id: instituteId,
        family_name:
          String(form.familyName || "").trim() ||
          guardianName ||
          `${fullName} Family`,
        guardian_name: guardianName || null,
        father_name: fatherName || null,
        mother_name: motherName || null,
        phone,
        email: familyEmail,
      };

      if (familyId) {
        const { error: familyUpdateError } = await supabase
          .from("families")
          .update(familyPayload)
          .eq("id", familyId)
          .eq("institute_id", instituteId);

        if (familyUpdateError) {
          return { error: familyUpdateError };
        }
      } else {
        const { data: newFamily, error: familyInsertError } = await supabase
          .from("families")
          .insert(familyPayload)
          .select("id")
          .single();

        if (familyInsertError) {
          return { error: familyInsertError };
        }

        familyId = newFamily?.id || null;
      }
    }

    const payload: Record<string, any> = {
      institute_id: instituteId,
      admission_number: admissionNumber,
      first_name: parts[0] || "",
      middle_name:
        parts.length > 2 ? parts.slice(1, -1).join(" ") : null,
      last_name: parts.length > 1 ? parts[parts.length - 1] : null,
      phone,
      status,
    };

    if (batchName) {
      payload.batch_id = batchId;
    }

    if (guardianName || fatherName || motherName || phone || familyEmail) {
      payload.family_id = familyId;
    }

    if (!editingId) {
      return supabase
        .from("students")
        .insert(payload);
    }

    return supabase
      .from("students")
      .update(payload)
      .eq("id", editingId)
      .eq("institute_id", instituteId);
  }

  return { error: { message: `Unsupported Supabase module: ${key}` } };
}

async function deleteSupabaseModule(key: string, id: string) {
  const { supabase, instituteId } = await getSupabaseContext();
  return supabase.from(key).delete().eq("id", id).eq("institute_id", instituteId);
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
  const supabaseKeys = ["students","batches","families","attendance"];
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

    if(supabaseKeys.includes(def.key)){
      try{
        const r=await loadSupabaseModule(def.key);
        if (r && r.length > 0) {
          setRows(r);
          return;
        }
      }catch(error){
        console.warn(`${def.key} module error:`,error);
      }
    }

    let r=readRecords(def.key);

    if(!r.length){
      const s=seed(def.key);
      if(s.length){
        writeRecords(def.key,s);
        r=s;
      }
    }

    setRows(r);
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

    if(supabaseKeys.includes(def.key)){
      try{
        const result=await saveSupabaseModule(
          def.key,
          form,
          editing?.id
        );

        if(!result.error){
          setModal(false);
          setEditing(null);
          await load();
          toast.success(editing ? "Record updated" : "Record saved", `${def.title} updated.`);
          return;
        }
      }catch(error){
        console.warn(`Supabase save fallback to local store:`, error);
      }
    }

    upsertRecord(def.key,form,editing?.id);
    setModal(false);
    setEditing(null);
    await load();
    toast.success(editing ? "Record updated" : "Record saved", `${def.title} updated.`);
  };

  const deleteRow=async(id:string)=>{
    const ok = await confirm({
      title: `Delete ${def.title} record?`,
      description: "This action removes the selected record and cannot be undone.",
      confirmLabel: "Delete record",
      tone: "danger",
    });
    if(!ok) return;

    if(supabaseKeys.includes(def.key)){
      try{
        const result=await deleteSupabaseModule(def.key,id);

        if(!result.error){
          await load();
          toast.success("Record deleted");
          return;
        }
      }catch(error){
        console.warn(`Supabase delete fallback to local store:`, error);
      }
    }

    removeRecord(def.key,id);
    await load();
    toast.success("Record deleted");
  };

  const duplicate=(r:DataRecord)=>{
    if(supabaseKeys.includes(def.key)){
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
    upsertRecord(def.key, {
      ...x,
      ...(duplicateField ? {
        [duplicateField.key]: duplicateValue ? `${String(duplicateValue)} Copy` : "Copy",
      } : {}),
    });

    void load();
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
            hint: supabaseKeys.includes(def.key) ? "Synced workspace" : "Local records",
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
    const [studentResult, attendanceResult, financeResult] = await Promise.allSettled([
      loadSupabaseModule("students"),
      loadSupabaseModule("attendance"),
      loadSupabaseFinance(),
    ]);

    const failures: string[] = [];
    if (studentResult.status === "fulfilled") setStudents(studentResult.value);
    else failures.push("Students: " + (studentResult.reason instanceof Error ? studentResult.reason.message : "Unable to load"));
    if (attendanceResult.status === "fulfilled") setAttendance(attendanceResult.value);
    else failures.push("Attendance: " + (attendanceResult.reason instanceof Error ? attendanceResult.reason.message : "Unable to load"));
    if (financeResult.status === "fulfilled") setFees(financeResult.value.fees);
    else failures.push("Fees: " + (financeResult.reason instanceof Error ? financeResult.reason.message : "Unable to load"));

    setTransactions(readRecords("income-expense"));
    setStaff(readRecords("staff"));
    setExams(readRecords("exams"));
    setError(failures.join(" · "));
    setLoading(false);
  };

  useEffect(() => {
    void refresh();
    const onData = () => {
      setTransactions(readRecords("income-expense"));
      setStaff(readRecords("staff"));
      setExams(readRecords("exams"));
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
  const [form,setForm]=useState<Record<string,string>>(()=> {
    const savedRecord = readRecords("academy-profile")[0];
    const base: Record<string,string> = {name:"Your Institution",director:"Animesh Debnath",email:"",mobile:"",address:"",academicYear:"2026-27"};
    if (savedRecord) Object.entries(savedRecord).forEach(([key,value]) => { if (typeof value === "string") base[key] = value; });
    return base;
  });
  const save=()=>{
    upsertRecord("academy-profile",form,typeof form.id === "string" ? form.id : undefined);
    setSaved(true);
    toast.success("Academy profile saved");
    setTimeout(()=>setSaved(false),1800);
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
            onClick={save}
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
          { id: "storage", label: "Data Storage", value: "Local", tone: "default" },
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
  const [form,setForm]=useState<Record<string,string>>(()=> {
    const saved = readRecords("settings")[0];
    const base: Record<string,string> = {theme:"Dark",timezone:"Asia/Kolkata",academicYear:"2026-27",currency:"INR",attendanceMode:"Daily"};
    if (saved) Object.entries(saved).forEach(([key,value]) => { if (typeof value === "string") base[key] = value; });
    return base;
  });
  const save=()=>{
    upsertRecord("settings",form,typeof form.id === "string" ? form.id : undefined);
    toast.success("Settings saved");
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
            onClick={save}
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


