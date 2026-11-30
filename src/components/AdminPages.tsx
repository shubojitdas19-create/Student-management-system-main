"use client";

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, react-hooks/exhaustive-deps, @next/next/no-html-link-for-pages */



import {useEffect,useMemo,useState} from "react";
import type { ReactNode, Dispatch, SetStateAction } from "react";



import {moduleMap,modules} from "../lib/admin";
import type { Field } from "../lib/admin";
import AdmissionsPage from "@/components/AdmissionsPage";
import NoticeBoardModule from "@/components/admin/NoticeBoardModule";
import DocumentsAchievementsModule from "@/components/admin/DocumentsAchievementsModule";

import {createClient} from "@/lib/supabase/client";
import { getValidSupabaseUser } from "@/lib/supabase/valid-user";




import {exportCsv,money,readRecords,removeRecord,upsertRecord,writeRecords} from "../lib/store";
import type { DataRecord } from "../lib/store";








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











function DashIcon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    students: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
    batches: "M3 3h8v8H3z M13 3h8v5h-8z M13 10h8v11h-8z M3 13h8v8H3z",
    fees: "M7 4h13 M7 8h13 M7 12h8 M7 16h5 M4 4v16",
    dues: "M12 8v4l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
    plus: "M12 5v14 M5 12h14",
    attendance: "M9 11l3 3L22 4 M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
    enquiry: "M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z",
    homework: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h8",
    arrow: "M7 17 17 7 M7 7h10v10",
    wallet: "M3 6.5A2.5 2.5 0 0 1 5.5 4H20v16H5.5A2.5 2.5 0 0 1 3 17.5z M3 7h17 M16 13h.01",
    chart: "M3 3v18h18 M8 15l4-4 4 3 5-7",
    calendar: "M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2z",
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.chart} />
    </svg>
  );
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

  const metrics = [
    {
      label: "Total students",
      value: students.length,
      detail: `${activeStudents} active · ${inactiveStudents} inactive`,
      icon: "students",
      tone: "violet",
      href: "/admin/students",
      trend: "Student directory",
    },
    {
      label: "Active batches",
      value: activeBatches,
      detail: `${batches.length} total batches`,
      icon: "batches",
      tone: "blue",
      href: "/admin/batches",
      trend: "Academic groups",
    },
    {
      label: "Fee collection",
      value: money(totalCollection),
      detail: "Total collected",
      icon: "fees",
      tone: "green",
      href: "/admin/tuition-fees",
      trend: "Tuition overview",
    },
    {
      label: "Outstanding dues",
      value: money(pending),
      detail: `${fees.filter(
        (r) =>
          Number(r.amount || 0) -
            Number(r.discount || 0) -
            Number(r.paid_amount || 0) >
          0
      ).length} pending records`,
      icon: "dues",
      tone: "orange",
      href: "/admin/tuition-fees",
      trend: "Pending payments",
    },
  ];

  const quickLinks = [
    { icon: "plus", label: "Add student", hint: "Register a learner", href: "/admin/students/add", tone: "violet" },
    { icon: "batches", label: "Create batch", hint: "Organise classes", href: "/admin/batches", tone: "blue" },
    { icon: "attendance", label: "Take attendance", hint: "Mark daily presence", href: "/admin/attendance", tone: "green" },
    { icon: "enquiry", label: "New enquiry", hint: "Manage admissions", href: "/admin/enquiries", tone: "orange" },
    { icon: "wallet", label: "Record a fee", hint: "Update fee records", href: "/admin/tuition-fees", tone: "pink" },
    { icon: "homework", label: "Create homework", hint: "Share assignments", href: "/admin/homework", tone: "slate" },
  ];

  const dateLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="saas-dashboard saas-dashboard-v2">
      <style jsx global>{`
        .saas-dashboard-v2 {
          --d-ink: #18243b;
          --d-muted: #7d8aa3;
          --d-line: #e8edf6;
          --d-card: #ffffff;
          --d-bg: #f5f7fc;
          color: var(--d-ink);
          display: grid;
          gap: 22px;
          min-width: 0;
          animation: dashEnter .55s cubic-bezier(.2,.7,.2,1) both;
        }
        html.dark-more .saas-dashboard-v2 {
          --d-ink: #eef3ff;
          --d-muted: #a1aec5;
          --d-line: rgba(148,163,184,.16);
          --d-card: #172237;
          --d-bg: #0c1424;
        }
        .saas-dashboard-v2 * { box-sizing: border-box; }
        @keyframes dashEnter {
          from { opacity: 0; transform: translateY(15px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes dashFloat {
          0%,100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-9px) rotate(4deg); }
        }
        @keyframes dashCardIn {
          from { opacity: 0; transform: translateY(15px) scale(.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes dashShimmer {
          from { background-position: 100% 0; }
          to { background-position: -100% 0; }
        }
        .d-head {
          display:flex; justify-content:space-between; align-items:flex-end;
          gap:16px; flex-wrap:wrap;
        }
        .d-eyebrow {
          display:inline-flex; align-items:center; gap:8px;
          color:#7062df; font-size:10px; font-weight:850;
          letter-spacing:.17em; text-transform:uppercase;
        }
        .d-eyebrow:before {
          content:""; width:22px; height:2px; border-radius:5px;
          background:linear-gradient(90deg,#7062df,#38bdf8);
        }
        .d-title {
          margin:9px 0 5px; color:var(--d-ink);
          font-size:clamp(27px,3.2vw,39px); line-height:1.08;
          font-weight:900; letter-spacing:-.055em;
        }
        .d-subtitle { margin:0; color:var(--d-muted); font-size:13px; line-height:1.6; }
        .d-head-meta {
          display:flex; align-items:center; gap:10px; padding:10px 14px;
          border:1px solid var(--d-line); border-radius:14px;
          background:var(--d-card); color:var(--d-muted);
          font-size:11px; font-weight:700; box-shadow:0 5px 18px rgba(28,42,78,.035);
        }
        .d-live-dot { width:8px; height:8px; border-radius:50%; background:#20bd86; box-shadow:0 0 0 4px rgba(32,189,134,.12); }
        .d-hero {
          position:relative; isolation:isolate; overflow:hidden;
          display:grid; grid-template-columns:minmax(0,1fr);
          gap:22px; padding:clamp(24px,3.4vw,38px);
          border-radius:27px; color:#fff;
          background:
            radial-gradient(circle at 82% 10%,rgba(255,255,255,.22),transparent 26%),
            linear-gradient(118deg,#28205f 0%,#5748c9 52%,#327fc9 100%);
          box-shadow:0 22px 55px rgba(69,72,172,.22);
        }
        .d-hero:before,.d-hero:after {
          content:""; position:absolute; z-index:-1; border-radius:50%;
          border:1px solid rgba(255,255,255,.15); pointer-events:none;
        }
        .d-hero:before { width:390px;height:390px;right:7%;top:-285px; }
        .d-hero:after { width:270px;height:270px;right:-95px;bottom:-185px; }
        .d-hero-copy { position:relative; z-index:1; }
        .d-hero-kicker { color:#d7d3ff; font-size:10px; font-weight:850; letter-spacing:.18em; }
        .d-hero h2 {
          margin:12px 0 10px; color:#fff; font-size:clamp(27px,3vw,38px);
          line-height:1.12; font-weight:900; letter-spacing:-.045em;
        }
        .d-hero p { max-width:560px; margin:0; color:rgba(255,255,255,.76); font-size:13px; line-height:1.75; }
        .d-hero-actions { display:flex; flex-wrap:wrap; gap:10px; margin-top:24px; }
        .d-hero-actions a {
          display:inline-flex; align-items:center; justify-content:center; gap:8px;
          min-height:42px; padding:0 16px; border-radius:12px;
          font-size:11px; font-weight:850; text-decoration:none;
          transition:transform .22s,box-shadow .22s,background .22s;
        }
        .d-hero-actions a:first-child { background:#fff; color:#43369f; box-shadow:0 8px 20px rgba(16,20,65,.15); }
        .d-hero-actions a:last-child { color:#fff; border:1px solid rgba(255,255,255,.28); background:rgba(255,255,255,.09); }
        .d-hero-actions a:hover { transform:translateY(-3px); box-shadow:0 10px 22px rgba(15,20,65,.18); }
        .d-hero-art {
          position:absolute;
          right:24%;
          bottom:4px;
          width:min(34%,320px);
          height:220px;
          display:flex;
          align-items:flex-end;
          justify-content:center;
          pointer-events:none;
          opacity:.98;
          animation:dashFloat 6s ease-in-out infinite;
        }
        .d-hero-art svg {
          display:block;
          width:100%;
          height:100%;
          overflow:visible;
        }

        .d-section-label {
          margin:0 0 12px; color:var(--d-muted); font-size:10px;
          font-weight:900; letter-spacing:.15em; text-transform:uppercase;
        }
        .d-metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; }
        /* Colour-rich KPI cards — clean geometry, no decorative corner blobs */
        .d-metric {
          position:relative; isolation:isolate; overflow:hidden; min-width:0; display:block;
          padding:20px; min-height:154px; border:1px solid rgba(255,255,255,.42);
          border-radius:20px; color:#fff; text-decoration:none;
          background:var(--metric-gradient);
          box-shadow:0 12px 28px var(--metric-shadow),inset 0 1px 0 rgba(255,255,255,.22);
          transition:transform .26s cubic-bezier(.2,.8,.2,1),box-shadow .26s,filter .26s;
          animation:dashCardIn .55s both;
        }
        .d-metric:nth-child(2){animation-delay:70ms}
        .d-metric:nth-child(3){animation-delay:140ms}
        .d-metric:nth-child(4){animation-delay:210ms}
        .d-metric:hover {
          transform:translateY(-6px) scale(1.012);
          box-shadow:0 19px 38px var(--metric-shadow),inset 0 1px 0 rgba(255,255,255,.3);
          filter:saturate(1.08);
        }
        .d-metric:focus-visible { outline:3px solid rgba(91,124,250,.45); outline-offset:3px; }
        .d-metric-top { display:flex; align-items:center; justify-content:space-between; gap:8px; }
        .d-metric-icon {
          display:grid; place-items:center; width:44px;height:44px;border-radius:14px;
          background:rgba(255,255,255,.19); color:#fff;
          border:1px solid rgba(255,255,255,.24);
          box-shadow:inset 0 1px 0 rgba(255,255,255,.2);
          backdrop-filter:blur(8px);
        }
        .d-metric-arrow {
          display:grid;place-items:center;width:30px;height:30px;border-radius:10px;
          background:rgba(255,255,255,.17);color:#fff;
          border:1px solid rgba(255,255,255,.2);
          transition:transform .22s,background .22s;
        }
        .d-metric:hover .d-metric-arrow { transform:translate(2px,-2px);background:rgba(255,255,255,.27); }
        .d-metric-label { display:block; margin-top:17px; color:rgba(255,255,255,.82); font-size:11px; font-weight:800; letter-spacing:.015em; }
        .d-metric-value { display:block; margin-top:5px; color:#fff; font-size:clamp(23px,2.1vw,31px); font-weight:950; letter-spacing:-.045em; overflow-wrap:anywhere; text-shadow:0 2px 12px rgba(20,25,70,.12); }
        .d-metric-detail { display:block; margin-top:6px; color:rgba(255,255,255,.76); font-size:9px; font-weight:600; }
        .d-tone-violet { --metric-gradient:linear-gradient(135deg,#6558e8 0%,#8174f2 55%,#a18cf8 100%);--metric-shadow:rgba(94,79,220,.24); }
        .d-tone-blue { --metric-gradient:linear-gradient(135deg,#147cc8 0%,#279ee8 55%,#55b8f5 100%);--metric-shadow:rgba(27,137,211,.23); }
        .d-tone-green { --metric-gradient:linear-gradient(135deg,#079b78 0%,#18b990 55%,#52d4ad 100%);--metric-shadow:rgba(13,164,126,.22); }
        .d-tone-orange { --metric-gradient:linear-gradient(135deg,#e56d24 0%,#f28b36 55%,#ffb45d 100%);--metric-shadow:rgba(226,119,43,.23); }
        .d-panel {
          min-width:0; padding:21px; border:1px solid var(--d-line);
          border-radius:21px; background:var(--d-card);
          box-shadow:0 8px 26px rgba(24,38,76,.035);
        }
        .d-panel-head { display:flex; justify-content:space-between; align-items:flex-end; gap:12px; margin-bottom:17px; }
        .d-panel-title { margin:4px 0 0; color:var(--d-ink); font-size:16px; font-weight:900; letter-spacing:-.025em; }
        .d-panel-link { color:#7062df; font-size:10px; font-weight:850; text-decoration:none; white-space:nowrap; }
        .d-shortcuts {
          display:grid;
          grid-template-columns:repeat(3,minmax(0,1fr));
          gap:13px;
        }
        .d-shortcut {
          --shortcut-accent:#7162e8;
          --shortcut-soft:#f0edff;
          --shortcut-wash:#faf9ff;
          position:relative;
          isolation:isolate;
          min-width:0;
          min-height:132px;
          display:flex;
          flex-direction:column;
          align-items:flex-start;
          gap:10px;
          padding:16px;
          overflow:hidden;
          border:1px solid color-mix(in srgb,var(--shortcut-accent) 19%,#ffffff);
          border-radius:18px;
          color:var(--d-ink);
          background:linear-gradient(145deg,#fff 0%,var(--shortcut-wash) 100%);
          text-decoration:none;
          box-shadow:0 5px 16px rgba(34,48,91,.035),inset 0 1px 0 #fff;
          transition:transform .24s cubic-bezier(.2,.8,.2,1),border-color .24s,box-shadow .24s,background .24s;
          animation:dashCardIn .48s both;
        }
        .d-shortcut:nth-child(2){animation-delay:45ms}
        .d-shortcut:nth-child(3){animation-delay:90ms}
        .d-shortcut:nth-child(4){animation-delay:135ms}
        .d-shortcut:nth-child(5){animation-delay:180ms}
        .d-shortcut:nth-child(6){animation-delay:225ms}
        .d-shortcut:before {
          content:"";
          position:absolute;
          z-index:-1;
          top:0;left:0;right:0;
          height:3px;
          background:linear-gradient(90deg,var(--shortcut-accent),color-mix(in srgb,var(--shortcut-accent) 30%,#fff));
          opacity:.9;
        }
        .d-shortcut:hover {
          transform:translateY(-5px);
          border-color:color-mix(in srgb,var(--shortcut-accent) 48%,#fff);
          box-shadow:0 15px 30px color-mix(in srgb,var(--shortcut-accent) 13%,transparent);
        }
        .d-shortcut:focus-visible {
          outline:3px solid color-mix(in srgb,var(--shortcut-accent) 35%,transparent);
          outline-offset:3px;
        }
        .d-shortcut-top {
          width:100%;
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:10px;
        }
        .d-shortcut-icon {
          display:grid;
          place-items:center;
          width:43px;height:43px;
          border-radius:14px;
          background:var(--shortcut-soft);
          color:var(--shortcut-accent);
          box-shadow:inset 0 1px 0 rgba(255,255,255,.9);
          transition:transform .24s,background .24s,color .24s;
        }
        .d-shortcut:hover .d-shortcut-icon { transform:rotate(-5deg) scale(1.07); }
        .d-shortcut-arrow {
          display:grid;
          place-items:center;
          width:29px;height:29px;
          border-radius:10px;
          color:var(--shortcut-accent);
          background:rgba(255,255,255,.82);
          border:1px solid color-mix(in srgb,var(--shortcut-accent) 15%,#fff);
          transition:transform .24s,background .24s;
        }
        .d-shortcut:hover .d-shortcut-arrow {
          transform:translate(2px,-2px);
          background:#fff;
        }
        .d-shortcut-copy { display:flex;flex-direction:column;gap:4px;min-width:0; }
        .d-shortcut strong { color:var(--d-ink);font-size:12px;line-height:1.35;font-weight:900; }
        .d-shortcut small { color:var(--d-muted);font-size:10px;line-height:1.45; }
        .d-shortcut.violet{--shortcut-accent:#7058e8;--shortcut-soft:#eeeaff;--shortcut-wash:#f8f6ff}
        .d-shortcut.blue{--shortcut-accent:#218bd8;--shortcut-soft:#e5f3ff;--shortcut-wash:#f4faff}
        .d-shortcut.green{--shortcut-accent:#0da77a;--shortcut-soft:#def8ee;--shortcut-wash:#f1fcf7}
        .d-shortcut.orange{--shortcut-accent:#e77b2d;--shortcut-soft:#fff0df;--shortcut-wash:#fff9f1}
        .d-shortcut.pink{--shortcut-accent:#d95391;--shortcut-soft:#ffe8f2;--shortcut-wash:#fff6fa}
        .d-shortcut.slate{--shortcut-accent:#607694;--shortcut-soft:#eaf0f8;--shortcut-wash:#f6f8fc}
        html.dark-more .d-shortcut {
          background:linear-gradient(145deg,#17243a 0%,#111c30 100%);
          border-color:color-mix(in srgb,var(--shortcut-accent) 28%,#26334a);
        }
        html.dark-more .d-shortcut-arrow { background:#202e45;border-color:#34435c; }
        .d-content-grid { display:grid; grid-template-columns:minmax(0,1.15fr) minmax(280px,.85fr); gap:16px; }
        .d-student-row { display:flex;align-items:center;gap:11px;padding:12px 0;border-bottom:1px solid var(--d-line); }
        .d-student-row:last-child { border-bottom:0; }
        .d-avatar {
          display:grid;place-items:center;flex:0 0 39px;width:39px;height:39px;
          border-radius:14px;background:linear-gradient(145deg,#e8e5ff,#dcecff);
          color:#6256c5;font-size:13px;font-weight:900;
        }
        .d-student-info { flex:1;min-width:0; }
        .d-student-info strong { display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--d-ink);font-size:11px;font-weight:850; }
        .d-student-info span { display:block;margin-top:4px;color:var(--d-muted);font-size:9px; }
        .d-status { padding:6px 9px;border-radius:99px;background:#e5faf1;color:#13976b;font-size:9px;font-weight:850; }
        .d-batch-row { margin:17px 0 20px; }
        .d-batch-head { display:flex;justify-content:space-between;gap:10px;color:var(--d-ink);font-size:10px; }
        .d-batch-head strong { font-weight:850; }
        .d-batch-head span { color:var(--d-muted); }
        .d-progress { height:9px;margin-top:9px;border-radius:99px;background:var(--d-bg);overflow:hidden; }
        .d-progress span { display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#7968eb,#43a7e8);transition:width .8s cubic-bezier(.2,.7,.2,1); }
        .d-bottom-grid { display:grid;grid-template-columns:minmax(0,1.1fr) minmax(280px,.9fr);gap:16px; }
        .d-finance-grid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px; }
        .d-finance-item { padding:15px;border:1px solid var(--d-line);border-radius:15px;background:var(--d-bg); }
        .d-finance-item span { display:block;color:var(--d-muted);font-size:9px;font-weight:750; }
        .d-finance-item strong { display:block;margin-top:7px;color:var(--d-ink);font-size:clamp(16px,1.8vw,21px);font-weight:900;letter-spacing:-.035em;overflow-wrap:anywhere; }
        .d-finance-item.income strong { color:#129b70; }
        .d-finance-item.expense strong { color:#e17b65; }
        .d-attendance-layout { display:flex;align-items:center;gap:22px; }
        .d-donut {
          position:relative;display:grid;place-items:center;flex:0 0 132px;width:132px;height:132px;
          border-radius:50%;
          background:conic-gradient(#21b98a 0 var(--present),#f07c83 var(--present) var(--absent-end),#e8b65c var(--absent-end) 100%);
        }
        .d-donut:before { content:"";position:absolute;inset:12px;border-radius:50%;background:var(--d-card); }
        .d-donut-center { position:relative;z-index:1;text-align:center; }
        .d-donut-center strong { display:block;color:var(--d-ink);font-size:25px;font-weight:900;letter-spacing:-.05em; }
        .d-donut-center span { display:block;margin-top:2px;color:var(--d-muted);font-size:9px;font-weight:750; }
        .d-legend { display:grid;gap:12px;min-width:0; }
        .d-legend-item { display:flex;align-items:center;gap:8px;color:var(--d-muted);font-size:10px; }
        .d-legend-dot { width:8px;height:8px;flex:0 0 8px;border-radius:50%;background:#21b98a; }
        .d-legend-dot.absent { background:#f07c83; }
        .d-legend-dot.leave { background:#e8b65c; }
        .d-legend-item strong { margin-left:auto;color:var(--d-ink);font-size:11px; }
        .d-empty { padding:25px 12px;text-align:center;color:var(--d-muted);font-size:11px;line-height:1.6; }
        .d-empty a { display:inline-block;margin-top:8px;color:#7062df;font-weight:850;text-decoration:none; }
        .d-loading { height:13px;border-radius:9px;background:linear-gradient(90deg,#edf0f7 25%,#fafbfe 45%,#edf0f7 65%);background-size:200% 100%;animation:dashShimmer 1.2s linear infinite; }
        .d-footer { display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;color:var(--d-muted);font-size:10px; }
        .d-footer a { color:#7062df;font-weight:850;text-decoration:none; }
        html.dark-more .d-metric,html.dark-more .d-panel,html.dark-more .d-shortcut { background:var(--d-card);border-color:var(--d-line);color:var(--d-ink); }
        html.dark-more .d-finance-item { background:#111b2d;border-color:var(--d-line); }
        html.dark-more .d-progress { background:#26334a; }
        html.dark-more .d-avatar { background:#292b51;color:#c9c5ff; }
        html.dark-more .d-status { background:rgba(22,156,107,.15);color:#6ee7b7; }
        @media(max-width:1120px) {
          .d-metrics { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .d-shortcuts { grid-template-columns:repeat(2,minmax(0,1fr)); }
        }
        @media(max-width:820px) {
          .d-hero { grid-template-columns:1fr; }
          .d-content-grid,.d-bottom-grid { grid-template-columns:1fr; }
        }
        
        @media(max-width:600px) {
          .saas-dashboard-v2 .d-hero {
            grid-template-columns:minmax(0,1fr);
            min-height:0;
            padding:22px 19px 18px;
            gap:15px;
          }
          .saas-dashboard-v2 .d-hero-copy {
            max-width:100%;
            padding-right:0;
          }
          .saas-dashboard-v2 .d-hero h2 {
            max-width:65%;
            font-size:25px;
          }
          .saas-dashboard-v2 .d-hero p {
            max-width:64%;
            font-size:11px;
          }
          .saas-dashboard-v2 .d-hero-art {
            right:4px;
            top:20px;
            bottom:auto;
            width:43%;
            height:145px;
          }
        }

        @media(max-width:600px) {
          .saas-dashboard-v2 { gap:14px; }
          .d-head { align-items:flex-start; }
          .d-title { font-size:29px; }
          .d-subtitle { font-size:12px; }
          .d-head-meta { width:100%;justify-content:flex-start; }
          .d-hero { padding:21px;border-radius:20px;gap:16px; }
          .d-hero h2 { font-size:27px; }
          .d-hero p { font-size:12px; }
          .d-hero-actions { margin-top:18px; }
          .d-hero-actions a { flex:1;min-width:0;padding:0 10px;font-size:10px; }
          .d-metrics { gap:9px; }
          .d-metric { padding:14px;border-radius:16px; }
          .d-metric-icon { width:37px;height:37px;border-radius:12px; }
          .d-metric-label { margin-top:12px;font-size:10px; }
          .d-metric-value { font-size:20px; }
          .d-metric-detail { font-size:8px;line-height:1.45; }
          .d-panel { padding:15px;border-radius:17px; }
          .d-panel-title { font-size:15px; }
          .d-shortcuts { grid-template-columns:repeat(2,minmax(0,1fr));gap:8px; }
          .d-shortcut { min-height:124px;padding:13px;gap:10px;border-radius:16px; }
          .d-shortcut-icon { width:40px;height:40px;border-radius:13px; }
          .d-shortcut strong { font-size:11px; }
          .d-shortcut small { font-size:9px; }
          .d-content-grid,.d-bottom-grid { gap:12px; }
          .d-attendance-layout { gap:15px; }
          .d-donut { flex-basis:112px;width:112px;height:112px; }
          .d-donut-center strong { font-size:22px; }
          .d-legend { flex:1;gap:10px; }
        }
        @media(max-width:360px) {
          .d-metrics { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .d-metric { padding:11px; }
          .d-metric-value { font-size:17px; }
          .d-attendance-layout { flex-direction:column;align-items:flex-start; }
          .d-legend { width:100%; }
        }

        /* ==========================================
           DISTINCT DASHBOARD LOWER-SECTION DESIGNS
           Recent admissions / batch distribution /
           financial snapshot / attendance
        ========================================== */

        /* Recent admissions — clean directory rows with individual identity */
        .saas-dashboard-v2 .d-content-grid > .d-panel:first-child {
          position:relative;
          overflow:hidden;
          background:
            linear-gradient(145deg,rgba(239,244,255,.82),rgba(255,255,255,1) 42%),
            var(--d-card);
          border-color:#dfe8ff;
          box-shadow:0 14px 34px rgba(63,91,160,.075);
        }
        .saas-dashboard-v2 .d-content-grid > .d-panel:first-child:before {
          content:"";
          position:absolute;
          top:0;left:0;right:0;height:4px;
          background:linear-gradient(90deg,#526dff,#40b9df,#46c99b);
        }
        .saas-dashboard-v2 .d-student-row {
          position:relative;
          margin:0 0 9px;
          padding:12px 13px;
          border:1px solid #e8edfb;
          border-radius:15px;
          background:rgba(255,255,255,.86);
          transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease;
        }
        .saas-dashboard-v2 .d-student-row:hover {
          transform:translateX(4px);
          border-color:#cbd8ff;
          box-shadow:0 8px 20px rgba(76,103,177,.09);
        }
        .saas-dashboard-v2 .d-student-row:last-child { margin-bottom:0; }
        .saas-dashboard-v2 .d-avatar {
          flex-basis:43px;width:43px;height:43px;
          border-radius:14px;
          color:#fff;
          background:linear-gradient(145deg,#665df2,#45a9e8);
          box-shadow:0 6px 14px rgba(91,105,226,.2);
          font-size:14px;
        }
        .saas-dashboard-v2 .d-student-row:nth-of-type(2) .d-avatar {
          background:linear-gradient(145deg,#0fae9a,#56c9a9);
          box-shadow:0 6px 14px rgba(15,174,154,.18);
        }
        .saas-dashboard-v2 .d-student-row:nth-of-type(3) .d-avatar {
          background:linear-gradient(145deg,#ef8a42,#f3b64d);
          box-shadow:0 6px 14px rgba(239,138,66,.18);
        }
        .saas-dashboard-v2 .d-student-info strong { font-size:12px;letter-spacing:-.01em; }
        .saas-dashboard-v2 .d-student-info span { font-size:10px; }
        .saas-dashboard-v2 .d-status {
          padding:7px 11px;
          border:1px solid #c9f1df;
          background:linear-gradient(135deg,#e7fbf1,#d8f7e9);
          color:#07845c;
          font-size:9px;
          letter-spacing:.02em;
        }

        /* Batch distribution — separate colour-coded tracks */
        .saas-dashboard-v2 .d-content-grid > .d-panel:nth-child(2) {
          position:relative;
          overflow:hidden;
          background:linear-gradient(145deg,#f5f2ff 0%,#fff 65%);
          border-color:#e7defe;
          box-shadow:0 14px 34px rgba(112,84,190,.07);
        }
        .saas-dashboard-v2 .d-content-grid > .d-panel:nth-child(2):before {
          content:"";
          position:absolute;
          top:0;left:0;right:0;height:4px;
          background:linear-gradient(90deg,#8a5cf6,#c084fc,#f0abfc);
        }
        .saas-dashboard-v2 .d-batch-row {
          margin:13px 0 14px;
          padding:13px 14px 14px;
          border:1px solid #ece6ff;
          border-radius:14px;
          background:rgba(255,255,255,.88);
          transition:transform .2s ease,box-shadow .2s ease;
        }
        .saas-dashboard-v2 .d-batch-row:hover {
          transform:translateY(-2px);
          box-shadow:0 8px 18px rgba(111,82,190,.09);
        }
        .saas-dashboard-v2 .d-batch-head {
          align-items:center;
          font-size:11px;
        }
        .saas-dashboard-v2 .d-batch-head strong { font-size:11px; }
        .saas-dashboard-v2 .d-batch-head span {
          padding:4px 8px;
          border-radius:99px;
          background:#f1edff;
          color:#7652c8;
          font-size:9px;
          font-weight:800;
        }
        .saas-dashboard-v2 .d-progress {
          height:10px;
          margin-top:11px;
          background:#eeeafd;
          box-shadow:inset 0 1px 2px rgba(72,48,130,.07);
        }
        .saas-dashboard-v2 .d-batch-row:nth-of-type(2) .d-progress span {
          background:linear-gradient(90deg,#0eae9a,#55d3b4);
        }
        .saas-dashboard-v2 .d-batch-row:nth-of-type(3) .d-progress span {
          background:linear-gradient(90deg,#f08a45,#f5bd59);
        }
        .saas-dashboard-v2 .d-batch-row:nth-of-type(4) .d-progress span {
          background:linear-gradient(90deg,#3389e8,#5fc2f0);
        }

        /* Financial snapshot — four clearly differentiated metric tiles */
        .saas-dashboard-v2 .d-bottom-grid > .d-panel:first-child {
          position:relative;
          overflow:hidden;
          background:linear-gradient(145deg,#f0f8ff 0%,#fff 55%);
          border-color:#dceafd;
          box-shadow:0 14px 34px rgba(46,111,173,.075);
        }
        .saas-dashboard-v2 .d-bottom-grid > .d-panel:first-child:before {
          content:"";
          position:absolute;
          top:0;left:0;right:0;height:4px;
          background:linear-gradient(90deg,#2388e8,#36b9c8,#24b887);
        }
        .saas-dashboard-v2 .d-finance-grid { gap:12px; }
        .saas-dashboard-v2 .d-finance-item {
          position:relative;
          overflow:hidden;
          min-height:91px;
          padding:16px;
          border:1px solid transparent;
          border-radius:16px;
          background:linear-gradient(145deg,#edf5ff,#f8fbff);
          box-shadow:0 5px 14px rgba(45,80,140,.045);
          transition:transform .2s ease,box-shadow .2s ease;
        }
        .saas-dashboard-v2 .d-finance-item:before {
          content:"";
          position:absolute;
          left:0;top:0;bottom:0;width:4px;
          background:#428ee8;
        }
        .saas-dashboard-v2 .d-finance-item:hover {
          transform:translateY(-3px);
          box-shadow:0 10px 20px rgba(45,80,140,.09);
        }
        .saas-dashboard-v2 .d-finance-item.income {
          background:linear-gradient(145deg,#e5fbf2,#f5fdf9);
          border-color:#d4f4e5;
        }
        .saas-dashboard-v2 .d-finance-item.income:before { background:#13ad7b; }
        .saas-dashboard-v2 .d-finance-item.income strong { color:#079768; }
        .saas-dashboard-v2 .d-finance-item.expense {
          background:linear-gradient(145deg,#fff0e9,#fff9f5);
          border-color:#ffe4d6;
        }
        .saas-dashboard-v2 .d-finance-item.expense:before { background:#f08055; }
        .saas-dashboard-v2 .d-finance-item.expense strong { color:#e66b45; }
        .saas-dashboard-v2 .d-finance-item:nth-child(3) {
          background:linear-gradient(145deg,#f0edff,#faf9ff);
          border-color:#e6e0ff;
        }
        .saas-dashboard-v2 .d-finance-item:nth-child(3):before { background:#8065e9; }
        .saas-dashboard-v2 .d-finance-item:nth-child(3) strong { color:#6651c8; }
        .saas-dashboard-v2 .d-finance-item:nth-child(4) {
          background:linear-gradient(145deg,#fff7df,#fffdf4);
          border-color:#f8edc9;
        }
        .saas-dashboard-v2 .d-finance-item:nth-child(4):before { background:#e5a52e; }
        .saas-dashboard-v2 .d-finance-item:nth-child(4) strong { color:#bd841c; }
        .saas-dashboard-v2 .d-finance-item span { font-size:10px;font-weight:800; }
        .saas-dashboard-v2 .d-finance-item strong { font-size:clamp(17px,1.8vw,22px); }

        /* Attendance — dedicated teal workspace */
        .saas-dashboard-v2 .d-bottom-grid > .d-panel:nth-child(2) {
          position:relative;
          overflow:hidden;
          background:linear-gradient(145deg,#edfbf8 0%,#fff 62%);
          border-color:#d8f2eb;
          box-shadow:0 14px 34px rgba(26,145,122,.07);
        }
        .saas-dashboard-v2 .d-bottom-grid > .d-panel:nth-child(2):before {
          content:"";
          position:absolute;
          top:0;left:0;right:0;height:4px;
          background:linear-gradient(90deg,#0eaa91,#42c6a4,#82d9bd);
        }
        .saas-dashboard-v2 .d-donut {
          filter:drop-shadow(0 7px 12px rgba(19,157,125,.12));
        }
        .saas-dashboard-v2 .d-legend-item {
          padding:8px 10px;
          border:1px solid #e3f3ee;
          border-radius:10px;
          background:rgba(255,255,255,.8);
          font-size:10px;
        }

        /* Header links: keep clean text links without decorative arrow glyphs */
        .saas-dashboard-v2 .d-panel-link {
          padding:7px 10px;
          border:1px solid #e1e8ff;
          border-radius:9px;
          background:#f4f6ff;
          color:#5d65d9;
          transition:background .18s ease,transform .18s ease;
        }
        .saas-dashboard-v2 .d-panel-link:hover {
          transform:translateY(-1px);
          background:#e9edff;
        }

        html.dark-more .saas-dashboard-v2 .d-content-grid > .d-panel:first-child,
        html.dark-more .saas-dashboard-v2 .d-content-grid > .d-panel:nth-child(2),
        html.dark-more .saas-dashboard-v2 .d-bottom-grid > .d-panel:first-child,
        html.dark-more .saas-dashboard-v2 .d-bottom-grid > .d-panel:nth-child(2) {
          background:var(--d-card);
          border-color:var(--d-line);
        }
        html.dark-more .saas-dashboard-v2 .d-student-row,
        html.dark-more .saas-dashboard-v2 .d-batch-row,
        html.dark-more .saas-dashboard-v2 .d-legend-item {
          background:#17243a;
          border-color:#2b3b55;
        }
        html.dark-more .saas-dashboard-v2 .d-finance-item {
          background:#17243a;
          border-color:#2b3b55;
        }
        html.dark-more .saas-dashboard-v2 .d-finance-item strong {
          color:#e8eefb;
        }
        html.dark-more .saas-dashboard-v2 .d-batch-head span,
        html.dark-more .saas-dashboard-v2 .d-panel-link {
          background:#202e45;
          border-color:#34435c;
          color:#c5caff;
        }

        @media(max-width:600px) {
          .saas-dashboard-v2 .d-student-row { padding:10px;gap:9px; }
          .saas-dashboard-v2 .d-avatar { width:39px;height:39px;flex-basis:39px; }
          .saas-dashboard-v2 .d-finance-item { min-height:82px;padding:13px; }
          .saas-dashboard-v2 .d-finance-item span { font-size:9px; }
          .saas-dashboard-v2 .d-finance-item strong { font-size:16px; }
          .saas-dashboard-v2 .d-batch-row { padding:11px; }
        }

        @media(prefers-reduced-motion:reduce) {
          .saas-dashboard-v2 *, .saas-dashboard-v2 *:before, .saas-dashboard-v2 *:after {
            animation:none!important;transition:none!important;scroll-behavior:auto!important;
          }
        }
      `}</style>

      <header className="d-head">
        <div>
          <span className="d-eyebrow">STUDY ARENA / ADMIN OVERVIEW</span>
          <h1 className="d-title">
            Welcome back, {accountName.split(" ")[0]}.
          </h1>
          <p className="d-subtitle">
            Here&apos;s what&apos;s happening across your institution today.
          </p>
        </div>
        <div className="d-head-meta">
          <span className="d-live-dot" />
          <DashIcon name="calendar" size={15} />
          {dateLabel}
        </div>
      </header>

      <section className="d-hero">
        <div className="d-hero-copy">
          <span className="d-hero-kicker">YOUR INSTITUTION AT A GLANCE</span>
          <h2>Make every day<br />a step forward.</h2>
          <p>
            One clear view of your students, classes, attendance and finances.
            Keep your institution organised and moving forward.
          </p>
          <div className="d-hero-actions">
            <a href="/admin/students/add">
              <DashIcon name="plus" size={16} /> Add a student
            </a>
            <a href="/admin/reports">
              <DashIcon name="chart" size={15} /> Explore reports
            </a>
          </div>
        </div>
        <div className="d-hero-art" aria-hidden="true">
          <svg viewBox="0 0 320 230" role="presentation">
            <defs>
              <linearGradient id="heroBookA" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff2a8" />
                <stop offset="100%" stopColor="#ffad55" />
              </linearGradient>
              <linearGradient id="heroBookB" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ff8fc5" />
                <stop offset="100%" stopColor="#ed5a9d" />
              </linearGradient>
              <linearGradient id="heroBookC" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#91e8ff" />
                <stop offset="100%" stopColor="#48a8e8" />
              </linearGradient>
              <linearGradient id="heroCap" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#25265e" />
                <stop offset="100%" stopColor="#11183f" />
              </linearGradient>
              <filter id="heroShadow" x="-30%" y="-30%" width="160%" height="170%">
                <feDropShadow dx="0" dy="9" stdDeviation="7" floodColor="#17164f" floodOpacity=".25" />
              </filter>
            </defs>
            <g filter="url(#heroShadow)">
              <path d="M74 168h165l-12 22H61z" fill="#f8faff" opacity=".95"/>
              <path d="M68 145h177l-11 24H57z" fill="url(#heroBookB)"/>
              <path d="M78 139h160l7 6H68z" fill="#ffc4df"/>
              <path d="M86 119h151l-10 23H76z" fill="url(#heroBookA)"/>
              <path d="M92 113h140l5 6H86z" fill="#fff0bd"/>
              <path d="M101 93h128l-8 22H93z" fill="url(#heroBookC)"/>
              <path d="M108 87h116l5 6H101z" fill="#c6f4ff"/>
              <path d="m111 72 62-31 88 27-65 34z" fill="url(#heroCap)"/>
              <path d="m196 102 7-35 10 4-8 34z" fill="#f5c85d"/>
              <circle cx="205" cy="107" r="5" fill="#ffd86e"/>
              <path d="M263 167c-7-22 3-44 19-53 10 18 8 37-7 52" fill="#65d5a3"/>
              <path d="M264 166c-2-20 9-40 27-46 4 21-5 39-21 49" fill="#8be5b0"/>
              <path d="M270 177c-1-16 10-29 24-31 1 16-8 28-22 34" fill="#40b98d"/>
              <path d="M257 181h39l-5 9h-29z" fill="#f3a76c"/>
            </g>
            <circle cx="55" cy="68" r="8" fill="#fff" opacity=".4"/>
            <circle cx="274" cy="47" r="5" fill="#ffd36d"/>
            <path d="M42 102c10-9 18-9 27 0" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".55" fill="none"/>
          </svg>
        </div>
      </section>

      <section>
        <p className="d-section-label">Institution performance</p>
        <div className="d-metrics" aria-label="Institution statistics">
          {metrics.map((item) => (
            <a
              className={`d-metric d-tone-${item.tone}`}
              href={item.href}
              key={item.label}
            >
              <div className="d-metric-top">
                <span className="d-metric-icon">
                  <DashIcon name={item.icon} size={21} />
                </span>
              </div>
              <span className="d-metric-label">{item.label}</span>
              <strong className="d-metric-value">
                {loading ? "—" : item.value}
              </strong>
              <small className="d-metric-detail">{item.detail}</small>
            </a>
          ))}
        </div>
      </section>

      <section className="d-panel">
        <div className="d-panel-head">
          <div>
            <span className="d-eyebrow">WORKSPACE</span>
            <h3 className="d-panel-title">Quick actions</h3>
          </div>
          <span className="d-subtitle">Your everyday tasks, one click away</span>
        </div>
        <div className="d-shortcuts">
          {quickLinks.map((item) => (
            <a
              className={`d-shortcut ${item.tone}`}
              href={item.href}
              key={item.label}
            >
              <span className="d-shortcut-top">
                <span className="d-shortcut-icon">
                  <DashIcon name={item.icon} size={21} />
                </span>
              </span>
              <span className="d-shortcut-copy">
                <strong>{item.label}</strong>
                <small>{item.hint}</small>
              </span>
            </a>
          ))}
        </div>
      </section>

      <div className="d-content-grid">
        <section className="d-panel">
          <div className="d-panel-head">
            <div>
              <span className="d-eyebrow">STUDENT DIRECTORY</span>
              <h3 className="d-panel-title">Recent admissions</h3>
            </div>
            <a className="d-panel-link" href="/admin/students">View all</a>
          </div>
          {loading ? (
            <div className="d-loading" />
          ) : recentStudents.length ? (
            recentStudents.map((student) => (
              <div className="d-student-row" key={student.id}>
                {student.photoUrl || student.photo_url || student.photoPath ? (
                  <img
                    className="d-avatar"
                    src={String(student.photoUrl || student.photo_url || student.photoPath)}
                    alt=""
                    style={{ objectFit: "cover" }}
                  />
                ) : (
                  <div className="d-avatar">
                    {displayValue(student.name, "S").charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="d-student-info">
                  <strong>{displayValue(student.name, "Student")}</strong>
                  <span>
                    {displayValue(student.classBatch, "No batch assigned")} ·{" "}
                    {displayValue(student.admissionNo, "No admission no.")}
                  </span>
                </div>
                <span className="d-status">
                  {displayValue(student.status, "Active")}
                </span>
              </div>
            ))
          ) : (
            <div className="d-empty">
              No student records available yet.
              <br />
              <a href="/admin/students/add">Add your first student</a>
            </div>
          )}
        </section>

        <section className="d-panel">
          <div className="d-panel-head">
            <div>
              <span className="d-eyebrow">ACADEMIC STRUCTURE</span>
              <h3 className="d-panel-title">Batch distribution</h3>
            </div>
            <a className="d-panel-link" href="/admin/batches">Manage</a>
          </div>
          {loading ? (
            <div className="d-loading" />
          ) : batches.length ? (
            batches.slice(0, 5).map((batch) => {
              const count = students.filter(
                (student) =>
                  String(student.classBatch || "").toLowerCase() ===
                  String(batch.name || "").toLowerCase()
              ).length;
              const capacity = Math.max(1, Number(batch.capacity || 1));
              const percent = Math.min(100, (count / capacity) * 100);

              return (
                <div className="d-batch-row" key={batch.id}>
                  <div className="d-batch-head">
                    <strong>{displayValue(batch.name, "Unnamed batch")}</strong>
                    <span>
                      {count} / {displayValue(batch.capacity, "—")} students
                    </span>
                  </div>
                  <div className="d-progress">
                    <span style={{ width: `${percent}%` }} />
                  </div>
                </div>
              );
            })
          ) : (
            <div className="d-empty">
              No batches have been created.
              <br />
              <a href="/admin/batches">Create a batch</a>
            </div>
          )}
        </section>
      </div>

      <div className="d-bottom-grid">
        <section className="d-panel">
          <div className="d-panel-head">
            <div>
              <span className="d-eyebrow">FINANCIAL SNAPSHOT</span>
              <h3 className="d-panel-title">Income &amp; expenses</h3>
            </div>
            <a className="d-panel-link" href="/admin/income-expense">Full report</a>
          </div>
          <div className="d-finance-grid">
            <div className="d-finance-item income">
              <span>Total income</span>
              <strong>{money(totalIncome)}</strong>
            </div>
            <div className="d-finance-item expense">
              <span>Total expenses</span>
              <strong>{money(totalExpense)}</strong>
            </div>
            <div className="d-finance-item">
              <span>Net balance</span>
              <strong>{money(totalIncome - totalExpense)}</strong>
            </div>
            <div className="d-finance-item">
              <span>Outstanding fees</span>
              <strong>{money(pending)}</strong>
            </div>
          </div>
        </section>

        <section className="d-panel">
          <div className="d-panel-head">
            <div>
              <span className="d-eyebrow">DAILY ATTENDANCE</span>
              <h3 className="d-panel-title">Attendance overview</h3>
            </div>
            <a className="d-panel-link" href="/admin/attendance">Open</a>
          </div>
          <div className="d-attendance-layout">
            <div
              className="d-donut"
              style={{
                "--present": `${attendance.length ? (present / attendance.length) * 100 : 0}%`,
                "--absent-end": `${attendance.length ? ((present + absent) / attendance.length) * 100 : 0}%`,
              } as any}
            >
              <div className="d-donut-center">
                <strong>{attendanceRate}%</strong>
                <span>Present</span>
              </div>
            </div>
            <div className="d-legend">
              <div className="d-legend-item">
                <i className="d-legend-dot" /> Present <strong>{present}</strong>
              </div>
              <div className="d-legend-item">
                <i className="d-legend-dot absent" /> Absent <strong>{absent}</strong>
              </div>
              <div className="d-legend-item">
                <i className="d-legend-dot leave" /> On leave <strong>{onLeave}</strong>
              </div>
            </div>
          </div>
        </section>
      </div>

      <footer className="d-footer">
        <span>
          {activeStaff} active staff · {totalEnquiries} enquiries ·{" "}
          {students.length} student records
        </span>
        <a href="/admin/reports">Explore all reports</a>
      </footer>
    </div>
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
    <div className="module-page workspace-page">
      <header className="module-hero workspace-hero">
        <div><span className="eyebrow">STUDY ARENA / INSTITUTION MANAGEMENT</span><h2>{workspace.title}</h2><p>{workspace.description}</p></div>
        <span className="workspace-module-count">{workspace.items.length} work areas</span>
      </header>
      <nav className="workspace-tabs" aria-label={`${workspace.title} work areas`} role="tablist">
        {workspace.items.map((item) => <button key={item.key} type="button" role="tab" aria-selected={activeItem?.key === item.key} className={activeItem?.key === item.key ? "active" : ""} onClick={() => setActiveKey(item.key)}>{item.label}</button>)}
      </nav>
      <section className="workspace-content" role="tabpanel">{content}</section>
    </div>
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
    const init:any={};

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
        alert(`${f.label} is required`);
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
          return;
        }
      }catch(error){
        console.warn(`Supabase save fallback to MySQL store:`, error);
      }
    }

    upsertRecord(def.key,form,editing?.id);
    setModal(false);
    setEditing(null);
    await load();
  };

  const deleteRow=async(id:string)=>{
    if(!confirm("Delete this record? This action cannot be undone.")) return;

    if(supabaseKeys.includes(def.key)){
      try{
        const result=await deleteSupabaseModule(def.key,id);

        if(!result.error){
          await load();
          return;
        }
      }catch(error){
        console.warn(`Supabase delete fallback to MySQL store:`, error);
      }
    }

    removeRecord(def.key,id);
    await load();

    removeRecord(def.key,id);
    await load();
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

  return (
    <div className="module-page">
      <div className="module-hero">
        <div>
          <span className="eyebrow">{def.title.toUpperCase()}</span>
          <h2>{def.title}</h2>
          <p>{def.description}</p>
        </div>

        <div className="hero-actions">
          <button
            className="secondary-btn"
            onClick={()=>window.print()}
          >
            Print
          </button>

          <button
            className="primary-btn"
            onClick={openAdd}
          >
            ＋ {def.addLabel}
          </button>
        </div>
      </div>

      {loadError&&(
        <div
          style={{
            margin:"0 0 20px",
            padding:"14px 18px",
            borderRadius:14,
            background:"#fff1f1",
            border:"1px solid #ffc4c4",
            color:"#c62828",
          }}
        >
          {loadError}
        </div>
      )}

      <div className="module-metrics">
        <div>
          <span>Total Records</span>
          <strong>{rows.length}</strong>
          <small>All records</small>
        </div>

        <div>
          <span>Filtered</span>
          <strong>{filtered.length}</strong>
          <small>Current view</small>
        </div>

        <div>
          <span>{def.key==="tuition-fees"?"Outstanding":"Active / Open"}</span>
          <strong>{metric}</strong>
          <small>Live calculation</small>
        </div>

        <div>
          <span>Last update</span>
          <strong>
            {latestUpdatedAt
              ?new Date(latestUpdatedAt).toLocaleDateString("en-IN")
              :"—"}
          </strong>
          <small>{supabaseKeys.includes(def.key)?"Supabase":"Local records"}</small>
        </div>
      </div>

      <ContextActions
        keyName={def.key}
        openAdd={openAdd}
      />

      <section className="data-panel">
        <div className="data-toolbar">
          <div className="tabs">
            <button
              className={status==="All"?"on":""}
              onClick={()=>{setStatus("All");setPage(1)}}
            >
              All ({rows.length})
            </button>

            {statusField?.options?.map((s:string)=>(
              <button
                key={s}
                className={status===s?"on":""}
                onClick={()=>{setStatus(s);setPage(1)}}
              >
                {s} ({rows.filter(r=>r.status===s).length})
              </button>
            ))}
          </div>

          <div className="toolbar-right">
            <select
              value={pageSize}
              onChange={e=>{setPageSize(Number(e.target.value));setPage(1)}}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>

            <button
              onClick={()=>exportCsv(`${def.key}.csv`,filtered)}
            >
              Export CSV
            </button>

            <button onClick={()=>window.print()}>
              Print / Save PDF
            </button>

            <input
              value={q}
              onChange={e=>{setQ(e.target.value);setPage(1)}}
              placeholder={`Search ${def.title.toLowerCase()}...`}
            />
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>

                {def.fields.slice(0,6).map((f:Field)=>(
                  <th
                    key={f.key}
                    onClick={()=>{
                      if(sortKey===f.key) setSort(v=>v==="asc"?"desc":"asc");
                      else { setSortKey(f.key); setSort("asc"); }
                      setPage(1);
                    }}
                  >
                    {f.label} {sortKey===f.key?(sort==="asc"?"↑":"↓"):"↕"}
                  </th>
                ))}

                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {shown.map((r,i)=>(
                <tr key={r.id}>
                  <td>{(page-1)*pageSize+i+1}</td>

                  {def.fields.slice(0,6).map((f:Field)=>(
                    <td key={f.key}>
                      {f.key==="status" ? (
                        <span
                          className={`pill ${String(r[f.key]||"")
                            .toLowerCase()
                            .replaceAll(" ","-")}`}
                        >
                          {displayValue(r[f.key])}
                        </span>
                      ) : (
                        f.key.toLowerCase().includes("amount")||
                        f.key.toLowerCase().includes("fees")||
                        f.key==="paid"||
                        f.key==="salary"
                      ) ? (
                        money(Number(r[f.key] ?? 0))
                      ) : (
                        String(r[f.key]??"—")
                      )}
                    </td>
                  ))}

                  <td>
                    <div className="row-actions">
                      <button onClick={()=>setViewing(r)}>◉</button>
                      <button onClick={()=>openEdit(r)}>✎</button>
                      <button onClick={()=>duplicate(r)}>⧉</button>
                      <button
                        className="danger"
                        onClick={()=>deleteRow(r.id)}
                      >
                        ⌫
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!shown.length&&(
                <tr>
                  <td colSpan={Math.min(def.fields.length, 6) + 2}>
                    <Empty
                      text={
                        loadError
                          ? "Unable to load records"
                          : `No ${def.title.toLowerCase()} found`
                      }
                      action={def.addLabel}
                      href="#"
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="module-pagination">
        <span>Showing {filtered.length ? (page-1)*pageSize+1 : 0}–{Math.min(page*pageSize,filtered.length)} of {filtered.length} records</span>
        <div>
          <button type="button" onClick={()=>setPage(1)} disabled={page<=1}>First</button>
          <button type="button" onClick={()=>setPage((value)=>Math.max(1,value-1))} disabled={page<=1}>Previous</button>
          <strong>Page {page} / {pageCount}</strong>
          <button type="button" onClick={()=>setPage((value)=>Math.min(pageCount,value+1))} disabled={page>=pageCount}>Next</button>
          <button type="button" onClick={()=>setPage(pageCount)} disabled={page>=pageCount}>Last</button>
        </div>
      </div>

      {modal&&(
        <Modal
          title={editing?`Edit ${def.title}`:def.addLabel}
          fields={def.fields}
          form={form}
          setForm={setForm}
          onClose={()=>{
            setModal(false);
            setEditing(null);
          }}
          onSave={save}
        />
      )}

      {viewing&&(
        <ViewModal
          row={viewing}
          fields={def.fields}
          onClose={()=>setViewing(null)}
        />
      )}
    </div>
  );
}

function ContextActions({keyName,openAdd}:{keyName:string;openAdd:()=>void}){const sets:Record<string,[string,string][]>={staff:[["Mark Attendance","/admin/staff-attendance"],["Attendance Report","/admin/reports"],["Salary Report","/admin/payroll"]],performance:[["Bulk Rating","/admin/performance"],["Individual Rating","/admin/performance"],["By Batch","/admin/performance"]],"study-material":[["New Folder","/admin/study-material"],["Add Material","/admin/study-material"]],"online-exams":[["Create Exam","/admin/online-exams"],["Publish","/admin/online-exams"]],"income-expense":[["Add Income","/admin/income-expense"],["Add Expense","/admin/income-expense"],["Full Report","/admin/reports"]],families:[["Multi-Student Families","/admin/families"],["Single-Student Families","/admin/families"]],attendance:[["Daily Report","/admin/reports"],["Monthly Summary","/admin/reports"],["Absentee List","/admin/reports"]],exams:[["Result Entry","/admin/exams"],["Schedule Exam","/admin/exams"]],homework:[["Create Homework","/admin/homework"],["Track Completion","/admin/homework"]],"leave-manager":[["Pending Requests","/admin/leave-manager"],["Approved","/admin/leave-manager"]]};const actions=sets[keyName];if(!actions)return null;return <div className="context-actions">{actions.map(([label,href])=><a href={href} key={label} onClick={(e)=>{if(label.startsWith('Add ')||label.startsWith('Create ')||label==='New Folder'||label==='Mark Attendance'){if(href===`/admin/${keyName}`){e.preventDefault();openAdd()}}}}>{label}<b>↗</b></a>)}</div>}



function Modal({title,fields,form,setForm,onClose,onSave}:{title:string;fields:Field[];form:Record<string,unknown>;setForm:Dispatch<SetStateAction<Record<string,unknown>>>;onClose:()=>void;onSave:()=>void}){return <div className="modal-backdrop"><form className="modal" onSubmit={event=>{event.preventDefault();onSave();}}><div className="modal-head"><div><span>RECORD FORM</span><h3>{title}</h3></div><button type="button" onClick={onClose} aria-label="Close form">×</button></div><div className="form-grid">{fields.map(f=><label key={f.key} className={f.type==='textarea'?'full':''}>{f.label}{f.required&&' *'}{f.type==='select'?<select required={f.required} value={displayValue(form[f.key], '')} onChange={e=>setForm({...form,[f.key]:e.target.value})}><option value="">Select</option>{f.options?.map(o=><option key={o}>{o}</option>)}</select>:f.type==='textarea'?<textarea required={f.required} rows={4} value={displayValue(form[f.key], '')} onChange={e=>setForm({...form,[f.key]:e.target.value})}/>:<input required={f.required} type={f.type||'text'} value={displayValue(form[f.key], '')} onChange={e=>setForm({...form,[f.key]:e.target.value})} />}</label>)}</div><div className="modal-actions"><button type="button" onClick={onClose}>Cancel</button><button type="submit" className="primary-btn">Save Record</button></div></form></div>}



function ViewModal({row,fields,onClose}:{row:DataRecord;fields:Field[];onClose:()=>void}){return <div className="modal-backdrop"><div className="modal view-modal"><div className="modal-head"><div><span>RECORD DETAILS</span><h3>{displayValue(row.name ?? row.title ?? row.student ?? row.staff ?? row.id)}</h3></div><button onClick={onClose}>×</button></div><div className="detail-grid">{fields.map(f=><div key={f.key}><span>{f.label}</span><strong>{f.key.toLowerCase().includes('amount')||f.key.toLowerCase().includes('fees')||f.key==='paid'||f.key==='salary'?money(row[f.key]):String(row[f.key]??'—')}</strong></div>)}</div><div className="modal-actions"><button className="primary-btn" onClick={onClose}>Close</button></div></div></div>}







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
    <div className="module-page">
      <div className="module-hero">
        <div><span className="eyebrow">STUDY ARENA / INSIGHTS</span><h2>Reports & Analytics</h2><p>Review institute records and export the data used in each report.</p></div>
        <div className="hero-actions"><button className="secondary-btn" type="button" onClick={() => void refresh()} disabled={loading}>↻ Refresh</button><button className="primary-btn" type="button" onClick={() => window.print()}>Print Reports</button></div>
      </div>
      {error && <div role="alert" className="module-alert">Some live reports could not load: {error}</div>}
      <div className="report-summary">
        <div><b>{loading ? "—" : students.length}</b><span>Students</span></div>
        <div><b>{loading ? "—" : attendance.length}</b><span>Attendance records</span></div>
        <div><b>{loading ? "—" : fees.length}</b><span>Fee records</span></div>
        <div><b>{transactions.length}</b><span>Transactions</span></div>
        <div><b>{staff.length}</b><span>Staff records</span></div>
      </div>
      <div className="report-grid">
        {cards.map((card) => (
          <section className="report-card" key={card.title}>
            <span>{card.title}</span><h3>{card.description}</h3>
            <div>{card.links.map((label) => <a href={card.href} key={label}>{label}<b>↗</b></a>)}</div>
            <div className="report-card-actions"><a href={card.href}>Open module</a><button type="button" onClick={() => exportCsv(card.file, card.data)} disabled={!card.data.length}>Export CSV</button></div>
            <small>{loading ? "Refreshing live data…" : `${card.data.length} record(s) available`}</small>
          </section>
        ))}
      </div>
    </div>
  );
}



function AcademyProfile(){const [saved,setSaved]=useState(false);const [form,setForm]=useState<Record<string,string>>(()=> {
  const saved = readRecords("academy-profile")[0];
  const base: Record<string,string> = {name:"Your Institution",director:"Animesh Debnath",email:"",mobile:"",address:"",academicYear:"2026-27"};
  if (saved) Object.entries(saved).forEach(([key,value]) => { if (typeof value === "string") base[key] = value; });
  return base;
});const save=()=>{upsertRecord('academy-profile',form,typeof form.id === 'string' ? form.id : undefined);setSaved(true);setTimeout(()=>setSaved(false),1800)};return <div className="module-page"><div className="module-hero"><div><span className="eyebrow">ACADEMY PROFILE</span><h2>Academy Profile</h2><p>Update your academy information.</p></div></div><section className="settings-card"><div className="settings-title"><div><span>ACADEMY DETAILS</span><h3>Institute information</h3></div></div><div className="form-grid">{[['name','Academy name'],['director','Director name'],['email','Email'],['mobile','Mobile'],['address','Address'],['academicYear','Academic year']].map(([k,l])=><label key={k}>{l}<input value={form[k] ?? ''} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}</div><button className="primary-btn" onClick={save}>{saved?'✓ Saved':'Save Changes'}</button></section><section className="report-summary"><div><b>READY</b><span>Workspace</span></div><div><b>2026-27</b><span>Academic year</span></div><div><b>LOCAL</b><span>Data storage</span></div></section></div>}



function Settings(){const [form,setForm]=useState<Record<string,string>>(()=> {
  const saved = readRecords("settings")[0];
  const base: Record<string,string> = {theme:"Dark",timezone:"Asia/Kolkata",academicYear:"2026-27",currency:"INR",attendanceMode:"Daily"};
  if (saved) Object.entries(saved).forEach(([key,value]) => { if (typeof value === "string") base[key] = value; });
  return base;
});const save=()=>upsertRecord('settings',form,typeof form.id === 'string' ? form.id : undefined);return <div className="module-page"><div className="module-hero"><div><span className="eyebrow">SYSTEM</span><h2>Settings</h2><p>Configure institute and system preferences.</p></div></div><section className="settings-card"><div className="settings-title"><div><span>GENERAL SETTINGS</span><h3>System configuration</h3></div></div><div className="form-grid"><label>Theme<select value={form.theme ?? 'Dark'} onChange={e=>setForm({...form,theme:e.target.value})}><option>Dark</option><option>Light</option></select></label><label>Timezone<input value={form.timezone ?? 'Asia/Kolkata'} onChange={e=>setForm({...form,timezone:e.target.value})}/></label><label>Academic year<input value={form.academicYear ?? '2026-27'} onChange={e=>setForm({...form,academicYear:e.target.value})}/></label><label>Currency<select value={form.currency ?? 'INR'} onChange={e=>setForm({...form,currency:e.target.value})}><option>INR</option><option>USD</option></select></label><label>Attendance mode<select value={form.attendanceMode ?? 'Daily'} onChange={e=>setForm({...form,attendanceMode:e.target.value})}><option>Daily</option><option>Period-wise</option></select></label></div><button className="primary-btn" onClick={save}>Save Settings</button></section></div>}



function Notifications(){const [rows,setRows]=useState(()=>readRecords('notifications'));const mark=()=>{writeRecords('notifications',rows.map(r=>({...r,status:'Read'})));setRows(readRecords('notifications'))};return <div className="module-page"><div className="module-hero"><div><span className="eyebrow">SYSTEM</span><h2>Notifications</h2><p>System alerts and generated activity notifications.</p></div><button className="primary-btn" onClick={mark}>Mark all read</button></div><section className="data-panel notification-list">{rows.length?rows.map(r=><div className="notification-row" key={r.id}><div>♢</div><section><strong>{displayValue(r.title, 'Notification')}</strong><p>{displayValue(r.message ?? r.details, 'System notification')}</p></section><span>{displayValue(r.status, 'Unread')}</span></div>):<Empty text="No notifications" action="Go to dashboard" href="/admin"/>}</section></div>}



function NotFound(){return <div className="module-page"><section className="empty large"><div>404</div><strong>Module not found</strong><span>Use the sidebar to open a supported module.</span><a href="/admin">Back to dashboard</a></section></div>}


