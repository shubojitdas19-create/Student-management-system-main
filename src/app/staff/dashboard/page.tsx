
"use client";

// SECTION 1: IMPORTS
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, UserRound, BookOpen, GraduationCap,
  ClipboardCheck, CalendarDays, PencilLine, FileText,
  ChartNoAxesCombined, Megaphone, Wallet, LogOut, Menu,
  X, RefreshCw, Plus, Clock3, Bell, Search, CheckCircle2,
  Users, BookMarked, CircleDollarSign, CalendarCheck,
} from "lucide-react";

import { readRecords, upsertRecord } from "@/lib/store";
import {
  BRAND_UPDATED_EVENT,
  fetchBrandSettings,
  readBrandSettings,
  resolveBrandIdentity,
  type BrandSettings,
} from "@/lib/brand-settings";
import {
  getLoggedInStaff,
  getStaffSession,
  logoutStaff,
} from "@/lib/staff-portal";

import styles from "./dashboard.module.css";

// SECTION 2: TYPES
type Tab =
  | "dashboard" | "profile" | "batches" | "students"
  | "attendance" | "timetable" | "homework"
  | "exams" | "results" | "notices" | "salary";

type Row = {
  id: string;
  [key: string]: any;
};

type Staff = {
  id: string;
  name?: string;
  role?: string;
  phone?: string;
  email?: string;
  address?: string;
  joiningDate?: string;
  qualification?: string;
  status?: string;
  loginId?: string;
  batches?: { batchName: string; monthlyAmount?: number }[];
};

// SECTION 3: MENU
const menuGroups = [
  {
    title: "MY WORKSPACE",
    items: [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      { id: "profile", label: "My Profile", icon: UserRound },
      { id: "batches", label: "My Classes & Batches", icon: BookOpen },
      { id: "students", label: "Student Directory", icon: GraduationCap },
    ],
  },
  {
    title: "ACADEMIC MANAGEMENT",
    items: [
      { id: "attendance", label: "Attendance", icon: ClipboardCheck },
      { id: "timetable", label: "Timetable", icon: CalendarDays },
      { id: "homework", label: "Homework & Assignments", icon: PencilLine },
      { id: "exams", label: "Examinations", icon: FileText },
      { id: "results", label: "Results & Performance", icon: ChartNoAxesCombined },
    ],
  },
  {
    title: "COMMUNICATION & ACCOUNT",
    items: [
      { id: "notices", label: "Notices", icon: Megaphone },
      { id: "salary", label: "My Salary & Payroll", icon: Wallet },
    ],
  },
] as const;

const pageTitles: Record<Tab, string> = {
  dashboard: "Dashboard",
  profile: "My Profile",
  batches: "My Classes & Batches",
  students: "Student Directory",
  attendance: "Attendance Management",
  timetable: "Timetable & Schedule",
  homework: "Homework & Assignments",
  exams: "Examination Management",
  results: "Results & Performance",
  notices: "Notices & Announcements",
  salary: "My Salary & Payroll",
};

// SECTION 4: STORAGE
const KEYS = {
  payroll: "study_arena_staff_hr_payroll_v1",
  homework: "study_arena_staff_homework_v1",
  notices: "study_arena_staff_notices_v1",
  exams: "study_arena_examinations_v1",
  results: "study_arena_exam_results_v1",
};

function localRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function localWrite<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event("studentflow-data"));
}

function makeId() {
  return `SA-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function batchLabel(batch: Row) {
  return batch.batchName || batch.name || batch.className || "Batch";
}

function studentName(student: Row) {
  return student.name || student.studentName || "Student";
}

function studentBatchName(student: Row, batches: Row[]) {
  const id = String(student.batchId || student.batch_id || "");
  const batch = batches.find((b) => String(b.id) === id);
  return student.batchName || student.batch || student.className ||
    (batch ? batchLabel(batch) : "Batch not assigned");
}

// SECTION 5: TIME HELPERS
function formatTime(value: unknown): string {
  if (!value) return "";
  const time = String(value).trim();
  const match = time.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return time;

  let hour = Number(match[1]);
  const minute = match[2];
  const period = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;

  return `${String(hour).padStart(2, "0")}:${minute} ${period}`;
}

function getBatchTiming(batch: Row): string[] {
  const schedule = batch.weeklySchedule || batch.schedule || {};
  const days = [
    "Monday", "Tuesday", "Wednesday", "Thursday",
    "Friday", "Saturday", "Sunday",
  ];

  const output: string[] = [];

  if (schedule && typeof schedule === "object") {
    days.forEach((day) => {
      const slot = schedule[day] ||
        schedule[day.toLowerCase()] ||
        schedule[day.toUpperCase()];

      if (!slot || typeof slot !== "object") return;

      const start = slot.startTime || slot.start || slot.from || "";
      const end = slot.endTime || slot.end || slot.to || "";

      if (!start && !end) return;

      output.push(
        `${day}: ${formatTime(start)}${end ? ` - ${formatTime(end)}` : ""}`
      );
    });

    if (output.length === 0) {
      Object.entries(schedule).forEach(([day, slot]: [string, any]) => {
        if (!slot || typeof slot !== "object") return;
        const start = slot.startTime || slot.start || slot.from || "";
        const end = slot.endTime || slot.end || slot.to || "";
        if (start || end) {
          output.push(
            `${day}: ${formatTime(start)}${end ? ` - ${formatTime(end)}` : ""}`
          );
        }
      });
    }
  }

  if (!output.length && batch.startTime && batch.endTime) {
    output.push(
      `${formatTime(batch.startTime)} - ${formatTime(batch.endTime)}`
    );
  }

  if (!output.length && batch.timing) {
    output.push(String(batch.timing));
  }

  return output;
}

// SECTION 6: SHARED UI COMPONENTS
function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: any;
  title: string;
  description: string;
}) {
  return (
    <div className={styles.emptyCard}>
      <Icon size={38} />
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

function TimingList({ batch }: { batch: Row }) {
  const timings = getBatchTiming(batch);
  if (!timings.length) {
    return <small className={styles.noTiming}>Timing not set</small>;
  }

  return (
    <div className={styles.timingList}>
      {timings.map((time) => (
        <div key={time}>
          <Clock3 size={14} />
          <span>{time}</span>
        </div>
      ))}
    </div>
  );
}

// SECTION 7: MAIN COMPONENT
export default function StaffDashboardPage() {
  const router = useRouter();

  const [staff, setStaff] = useState<Staff | null>(null);
  const [ready, setReady] = useState(false);
  const [brandSettings, setBrandSettings] = useState<BrandSettings>({});

  useEffect(() => {
    const syncBrand = () => setBrandSettings(readBrandSettings());
    syncBrand();
    void fetchBrandSettings().then((remote) => {
      if (remote && (remote.instituteName || remote.logoDataUrl)) {
        setBrandSettings(remote);
      }
    });
    window.addEventListener(BRAND_UPDATED_EVENT, syncBrand);
    window.addEventListener("storage", syncBrand);
    return () => {
      window.removeEventListener(BRAND_UPDATED_EVENT, syncBrand);
      window.removeEventListener("storage", syncBrand);
    };
  }, []);

  const brandIdentity = resolveBrandIdentity(brandSettings);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [selectedBatch, setSelectedBatch] = useState("");

  const [batches, setBatches] = useState<Row[]>([]);
  const [students, setStudents] = useState<Row[]>([]);
  const [attendance, setAttendance] = useState<Row[]>([]);
  const [payroll, setPayroll] = useState<Row[]>([]);
  const [homework, setHomework] = useState<Row[]>([]);
  const [notices, setNotices] = useState<Row[]>([]);
  const [exams, setExams] = useState<Row[]>([]);
  const [results, setResults] = useState<Row[]>([]);

  const [homeworkForm, setHomeworkForm] = useState({
    title: "", description: "", batchId: "", dueDate: today(),
  });

  const [noticeForm, setNoticeForm] = useState({
    title: "", message: "", batchId: "",
  });

  const [examForm, setExamForm] = useState({
    name: "", subject: "", batchId: "", examDate: today(),
    totalMarks: 100, passingMarks: 35, duration: 60,
  });

  const [resultForm, setResultForm] = useState({
    examId: "", studentId: "", marks: 0, remarks: "",
  });

  // SECTION 8: LOAD DATA
  const refresh = useCallback(() => {
    const sessionId = getStaffSession();

    if (!sessionId) {
      router.replace("/staff/login");
      return;
    }

    const current = getLoggedInStaff() as Staff | null;

    if (!current || String(current.id) !== String(sessionId)) {
      logoutStaff();
      router.replace("/staff/login");
      return;
    }

    setStaff(current);

    const allBatches = readRecords("batches") as Row[];

    const assigned = allBatches.filter((batch) => {
      const byId = String(batch.teacherId || "") === String(current.id);

      const byName =
        String(batch.teacherName || "").trim().toLowerCase() ===
        String(current.name || "").trim().toLowerCase();

      const byProfile = (current.batches || []).some(
        (item) =>
          item.batchName.trim().toLowerCase() ===
          batchLabel(batch).trim().toLowerCase()
      );

      return byId || byName || byProfile;
    });

    setBatches(assigned);

    const ids = assigned.map((b) => String(b.id));
    const names = assigned.map((b) => batchLabel(b).toLowerCase());

    const allStudents = readRecords("students") as Row[];

    const assignedStudents = allStudents.filter((student) => {
      const id = String(student.batchId || student.batch_id || "");
      const name = String(
        student.batchName || student.batch || student.className || ""
      ).trim().toLowerCase();

      return ids.includes(id) || names.includes(name);
    });

    setStudents(assignedStudents);
    setAttendance(readRecords("attendance") as Row[]);

    setPayroll(
      localRead<Row[]>(KEYS.payroll, []).filter(
        (item) => String(item.staffId) === String(current.id)
      )
    );

    setHomework(
      localRead<Row[]>(KEYS.homework, []).filter(
        (item) =>
          String(item.staffId) === String(current.id) ||
          ids.includes(String(item.batchId))
      )
    );

    setNotices(
      localRead<Row[]>(KEYS.notices, []).filter(
        (item) =>
          String(item.staffId) === String(current.id) ||
          ids.includes(String(item.batchId))
      )
    );

    setExams(
      localRead<Row[]>(KEYS.exams, []).filter(
        (item) => ids.includes(String(item.batchId))
      )
    );

    setResults(
      localRead<Row[]>(KEYS.results, []).filter(
        (item) => ids.includes(String(item.batchId))
      )
    );

    setReady(true);
  }, [router]);

  // SECTION 9: LIVE REFRESH
  useEffect(() => {
    refresh();

    const update = () => refresh();
    window.addEventListener("studentflow-data", update);
    window.addEventListener("storage", update);

    return () => {
      window.removeEventListener("studentflow-data", update);
      window.removeEventListener("storage", update);
    };
  }, [refresh]);

  // SECTION 10: FILTERS
  const visibleStudents = students.filter((student) => {
    const id = String(student.batchId || student.batch_id || "");
    const name = studentName(student).toLowerCase();
    const admission = String(student.admissionNo || "").toLowerCase();

    return (
      (!selectedBatch || id === selectedBatch) &&
      (!search ||
        name.includes(search.toLowerCase()) ||
        admission.includes(search.toLowerCase()))
    );
  });

  // SECTION 11: ATTENDANCE
  function markAttendance(student: Row, status: "Present" | "Absent") {
    const batchId = String(student.batchId || student.batch_id || "");

    const all = readRecords("attendance") as Row[];

    const existing = all.find(
      (item) =>
        String(item.studentId) === String(student.id) &&
        String(item.batchId) === batchId &&
        item.date === today()
    );

    const record = {
      id: existing?.id || makeId(),
      studentId: String(student.id),
      studentName: studentName(student),
      batchId,
      batchName: studentBatchName(student, batches),
      date: today(),
      status,
      markedBy: staff?.id || "",
      markedByName: staff?.name || "",
    };

    upsertRecord("attendance", record, record.id);
    setAttendance(readRecords("attendance") as Row[]);
    setMessage(`${studentName(student)} marked ${status}.`);
  }

  // SECTION 12: HOMEWORK
  function saveHomework(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!homeworkForm.title.trim() || !homeworkForm.batchId) {
      setMessage("Enter title and select a batch.");
      return;
    }

    const batch = batches.find(
      (item) => String(item.id) === homeworkForm.batchId
    );

    const record = {
      id: makeId(),
      ...homeworkForm,
      batchName: batch ? batchLabel(batch) : "",
      staffId: staff?.id || "",
      staffName: staff?.name || "",
      createdAt: new Date().toISOString(),
    };

    const next = [record, ...localRead<Row[]>(KEYS.homework, [])];
    localWrite(KEYS.homework, next);
    setHomework(next);
    setHomeworkForm({
      title: "", description: "", batchId: "", dueDate: today(),
    });
    setMessage("Homework published successfully.");
  }

  // SECTION 13: NOTICES
  function saveNotice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!noticeForm.title.trim() || !noticeForm.message.trim() || !noticeForm.batchId) {
      setMessage("Complete all notice details.");
      return;
    }

    const batch = batches.find(
      (item) => String(item.id) === noticeForm.batchId
    );

    const record = {
      id: makeId(),
      ...noticeForm,
      batchName: batch ? batchLabel(batch) : "",
      staffId: staff?.id || "",
      staffName: staff?.name || "",
      createdAt: new Date().toISOString(),
    };

    const next = [record, ...localRead<Row[]>(KEYS.notices, [])];
    localWrite(KEYS.notices, next);
    setNotices(next);
    setNoticeForm({ title: "", message: "", batchId: "" });
    setMessage("Notice published successfully.");
  }

  // SECTION 14: EXAMS
  function saveExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const batch = batches.find(
      (item) => String(item.id) === examForm.batchId
    );

    if (!batch || !examForm.name.trim()) {
      setMessage("Enter exam name and select a batch.");
      return;
    }

    const record = {
      id: makeId(),
      name: examForm.name,
      subject: examForm.subject,
      batchId: examForm.batchId,
      batchName: batchLabel(batch),
      mode: "Offline",
      examDate: examForm.examDate,
      totalMarks: Number(examForm.totalMarks),
      passingMarks: Number(examForm.passingMarks),
      duration: Number(examForm.duration),
      status: "Scheduled",
      createdAt: new Date().toISOString(),
    };

    const next = [record, ...localRead<Row[]>(KEYS.exams, [])];
    localWrite(KEYS.exams, next);
    setExams(next);
    setExamForm({
      name: "", subject: "", batchId: "", examDate: today(),
      totalMarks: 100, passingMarks: 35, duration: 60,
    });
    setMessage("Examination created successfully.");
  }

  // SECTION 15: RESULTS
  function saveResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const exam = exams.find(
      (item) => String(item.id) === resultForm.examId
    );

    const student = students.find(
      (item) => String(item.id) === resultForm.studentId
    );

    if (!exam || !student) {
      setMessage("Select examination and student.");
      return;
    }

    const marks = Number(resultForm.marks);
    const total = Number(exam.totalMarks || 100);

    if (marks < 0 || marks > total) {
      setMessage(`Marks must be between 0 and ${total}.`);
      return;
    }

    const all = localRead<Row[]>(KEYS.results, []);
    const old = all.find(
      (item) =>
        String(item.examId) === String(exam.id) &&
        String(item.studentId) === String(student.id)
    );

    const record = {
      id: old?.id || makeId(),
      examId: exam.id,
      studentId: student.id,
      studentName: studentName(student),
      admissionNo: student.admissionNo || "",
      batchId: exam.batchId,
      batchName: exam.batchName,
      date: today(),
      marks,
      totalMarks: total,
      remarks: resultForm.remarks,
    };

    const next = [
      record,
      ...all.filter((item) => item.id !== old?.id),
    ];

    localWrite(KEYS.results, next);
    setResults(next.filter((item) =>
      batches.some((b) => String(b.id) === String(item.batchId))
    ));
    setResultForm({
      examId: "", studentId: "", marks: 0, remarks: "",
    });
    setMessage("Result saved successfully.");
  }

  // SECTION 16: TIMETABLE
  function saveTimetable(
    batch: Row,
    day: string,
    startTime: string,
    endTime: string
  ) {
    if (!startTime || !endTime || startTime >= endTime) {
      setMessage("Enter valid timetable timings.");
      return;
    }

    const weeklySchedule = {
      ...(batch.weeklySchedule || {}),
      [day]: { startTime, endTime },
    };

    upsertRecord(
      "batches",
      { ...batch, weeklySchedule },
      String(batch.id)
    );

    refresh();
    setMessage("Timetable updated.");
  }

  // SECTION 17: LOGOUT
  function handleLogout() {
    logoutStaff();
    router.replace("/staff/login");
  }

  if (!ready || !staff) {
    return (
      <div className={styles.loading}>
        <div className={styles.loadingCard}>
          <GraduationCap size={38} />
          <strong>Loading Staff Portal</strong>
          <span>Please wait...</span>
        </div>
      </div>
    );
  }

  // SECTION 18: DASHBOARD CALCULATIONS
  const presentToday = attendance.filter(
    (item) =>
      item.date === today() &&
      item.status === "Present" &&
      students.some((s) => String(s.id) === String(item.studentId))
  ).length;

  const absentToday = attendance.filter(
    (item) =>
      item.date === today() &&
      item.status === "Absent" &&
      students.some((s) => String(s.id) === String(item.studentId))
  ).length;

  const totalPaid = payroll.reduce(
    (sum, item) => sum + Number(item.paid || 0),
    0
  );

  // SECTION 19: MAIN UI
  return (
    <div className={styles.shell}>
      {menuOpen && (
        <button
          type="button"
          className={styles.overlay}
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ""}`}>
        <div className={styles.brand}>
          <div className={styles.brandIcon}>
            {brandIdentity.logoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={brandIdentity.logoUrl}
                alt={`${brandIdentity.instituteName} logo`}
              />
            ) : (
              <GraduationCap size={25} />
            )}
          </div>
          <div>
            <strong>{brandIdentity.instituteName}</strong>
            <small>STAFF PORTAL</small>
          </div>
          <button
            className={styles.closeMenu}
            type="button"
            onClick={() => setMenuOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className={styles.staffMini}>
          <div className={styles.staffAvatar}>
            {(staff.name || "S").charAt(0).toUpperCase()}
          </div>
          <div>
            <strong>{staff.name || "Staff Member"}</strong>
            <small>{staff.role || "Teacher"}</small>
          </div>
          <i />
        </div>

        <nav className={styles.navigation}>
          {menuGroups.map((group) => (
            <div className={styles.navGroup} key={group.title}>
              <small>{group.title}</small>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={tab === item.id ? styles.activeNav : ""}
                    onClick={() => {
                      setTab(item.id);
                      setMenuOpen(false);
                      setMessage("");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <button className={styles.logout} onClick={handleLogout} type="button">
          <LogOut size={18} /> Sign Out
        </button>
      </aside>

      {/* MAIN */}
      <main className={styles.main}>
        <header className={styles.topbar}>
          <button
            type="button"
            className={styles.menuButton}
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={21} />
          </button>

          <div className={styles.topTitle}>
            <small>{brandIdentity.instituteName} / STAFF WORKSPACE</small>
            <h1>{pageTitles[tab]}</h1>
          </div>

          <div className={styles.topActions}>
            <span className={styles.portalStatus}>● Portal Active</span>
            <button type="button" onClick={refresh} className={styles.refreshButton}>
              <RefreshCw size={16} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              className={styles.topAvatar}
              onClick={() => setTab("profile")}
            >
              {(staff.name || "S").charAt(0).toUpperCase()}
            </button>
          </div>
        </header>

        <div className={styles.content}>
          {message && (
            <div className={styles.message}>
              <CheckCircle2 size={17} />
              <span>{message}</span>
              <button type="button" onClick={() => setMessage("")}>×</button>
            </div>
          )}

          {/* SECTION 20: DASHBOARD */}
          {tab === "dashboard" && (
            <>
              <section className={styles.welcome}>
                <div>
                  <span>WELCOME BACK</span>
                  <h2>{staff.name}</h2>
                  <p>
                    Manage your assigned classes, students and academic
                    activities from one place.
                  </p>
                  <small>Staff ID: {staff.id}</small>
                </div>
                <GraduationCap size={66} />
              </section>

              <div className={styles.statsGrid}>
                <article className={styles.statBlue}>
                  <div><BookOpen /></div>
                  <strong>{batches.length}</strong>
                  <span>Assigned Batches</span>
                </article>
                <article className={styles.statPurple}>
                  <div><Users /></div>
                  <strong>{students.length}</strong>
                  <span>Assigned Students</span>
                </article>
                <article className={styles.statGreen}>
                  <div><ClipboardCheck /></div>
                  <strong>{presentToday}</strong>
                  <span>Present Today</span>
                </article>
                <article className={styles.statOrange}>
                  <div><Wallet /></div>
                  <strong>₹{totalPaid.toLocaleString("en-IN")}</strong>
                  <span>Salary Received</span>
                </article>
              </div>

              <section className={styles.panel}>
                <div className={styles.panelHeading}>
                  <div>
                    <span className={styles.eyebrow}>YOUR TEACHING ASSIGNMENTS</span>
                    <h2>My Classes & Batches</h2>
                  </div>
                  <button type="button" className={styles.textButton} onClick={() => setTab("batches")}>
                    View all
                  </button>
                </div>

                <div className={styles.batchGrid}>
                  {batches.map((batch) => (
                    <article className={styles.batchCard} key={batch.id}>
                      <div className={styles.cardIconBlue}><BookOpen /></div>
                      <h3>{batchLabel(batch)}</h3>
                      <p>{batch.course || batch.subject || "Course"}</p>
                      <small>Batch ID: {batch.id}</small>
                      <small>{batch.days || "Days not set"}</small>
                      <TimingList batch={batch} />
                      <span className={styles.cardMeta}>
                        Students: {students.filter((s) =>
                          String(s.batchId || s.batch_id || "") === String(batch.id)
                        ).length}
                      </span>
                    </article>
                  ))}
                </div>

                {!batches.length && (
                  <EmptyState
                    icon={BookOpen}
                    title="No Batches Assigned"
                    description="Ask your administrator to assign you as a batch teacher."
                  />
                )}
              </section>

              <section className={styles.quickGrid}>
                <button onClick={() => setTab("attendance")} type="button">
                  <ClipboardCheck /><span>Mark Attendance</span>
                </button>
                <button onClick={() => setTab("homework")} type="button">
                  <PencilLine /><span>Create Homework</span>
                </button>
                <button onClick={() => setTab("exams")} type="button">
                  <FileText /><span>Manage Exams</span>
                </button>
                <button onClick={() => setTab("notices")} type="button">
                  <Bell /><span>Publish Notice</span>
                </button>
              </section>
            </>
          )}

          {/* SECTION 21: PROFILE */}
          {tab === "profile" && (
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <span className={styles.eyebrow}>PERSONAL INFORMATION</span>
                  <h2>My Staff Profile</h2>
                </div>
                <div className={styles.profileAvatar}>
                  {(staff.name || "S").charAt(0).toUpperCase()}
                </div>
              </div>

              <div className={styles.profileGrid}>
                {[
                  ["Staff ID", staff.id],
                  ["Login ID", staff.loginId],
                  ["Full Name", staff.name],
                  ["Designation", staff.role],
                  ["Phone Number", staff.phone],
                  ["Email Address", staff.email],
                  ["Qualification", staff.qualification],
                  ["Joining Date", staff.joiningDate],
                  ["Address", staff.address],
                  ["Status", staff.status],
                ].map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{value || "Not provided"}</strong>
                  </div>
                ))}
              </div>
              <p className={styles.infoNote}>
                Contact your administrator to update your personal information.
              </p>
            </section>
          )}

          {/* SECTION 22: BATCHES */}
          {tab === "batches" && (
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <span className={styles.eyebrow}>YOUR TEACHING ASSIGNMENTS</span>
                  <h2>My Classes & Batches</h2>
                </div>
                <span className={styles.countBadge}>{batches.length} Batches</span>
              </div>

              <div className={styles.batchGrid}>
                {batches.map((batch) => (
                  <article className={styles.batchCard} key={batch.id}>
                    <div className={styles.cardIconBlue}><BookOpen /></div>
                    <h3>{batchLabel(batch)}</h3>
                    <p>{batch.course || batch.subject || "Course"}</p>
                    <small>Batch ID: {batch.id}</small>
                    <small>{batch.days || "Days not set"}</small>
                    <TimingList batch={batch} />
                    <span className={styles.cardMeta}>
                      Students: {students.filter((s) =>
                        String(s.batchId || s.batch_id || "") === String(batch.id)
                      ).length}
                    </span>
                  </article>
                ))}
              </div>

              {!batches.length && (
                <EmptyState icon={BookOpen} title="No Batches Found" description="No batches are assigned to your account." />
              )}
            </section>
          )}

          {/* SECTION 23: STUDENT DIRECTORY */}
          {tab === "students" && (
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <span className={styles.eyebrow}>YOUR ASSIGNED STUDENTS</span>
                  <h2>Student Directory</h2>
                  <p className={styles.description}>View students from your assigned batches.</p>
                </div>
                <span className={styles.countBadge}>{visibleStudents.length} Students</span>
              </div>

              <div className={styles.filters}>
                <div className={styles.searchBox}>
                  <Search size={17} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search student name or registration no."
                  />
                </div>
                <select value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)}>
                  <option value="">All assigned batches</option>
                  {batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>{batchLabel(batch)}</option>
                  ))}
                </select>
              </div>

              <div className={styles.studentGrid}>
                {visibleStudents.map((student, index) => (
                  <article className={styles.studentCard} key={student.id}>
                    <div className={styles.studentTop}>
                      <div className={styles.studentAvatar}>
                        {student.photo || student.profileImage ? (
                          <img src={student.photo || student.profileImage} alt={studentName(student)} />
                        ) : studentName(student).charAt(0).toUpperCase()}
                      </div>
                      <span className={styles.studentIndex}>#{String(index + 1).padStart(2, "0")}</span>
                    </div>
                    <h3>{studentName(student)}</h3>
                    <p>Registration No: {student.admissionNo || "Not available"}</p>
                    <div className={styles.infoRows}>
                      <div><span>Assigned Batch</span><strong>{studentBatchName(student, batches)}</strong></div>
                      <div><span>Phone Number</span><strong>{student.phone || student.mobile || "Not available"}</strong></div>
                      <div><span>Student ID</span><strong>{student.id}</strong></div>
                    </div>
                    <div className={styles.studentStatus}><i /> Assigned Student</div>
                  </article>
                ))}
              </div>

              {!visibleStudents.length && (
                <EmptyState icon={GraduationCap} title="No Students Found" description="No students match your search or selected batch." />
              )}
            </section>
          )}

          {/* SECTION 24: ATTENDANCE */}
          {tab === "attendance" && (
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <span className={styles.eyebrow}>DAILY CLASS RECORD</span>
                  <h2>Attendance Management</h2>
                  <p className={styles.description}>Mark daily attendance for your students.</p>
                </div>
                <span className={styles.countBadge}>{today()}</span>
              </div>

              <div className={styles.attendanceSummary}>
                <article><span>Present</span><strong>{presentToday}</strong></article>
                <article><span>Absent</span><strong>{absentToday}</strong></article>
                <article><span>Total Students</span><strong>{students.length}</strong></article>
              </div>

              <div className={styles.studentGrid}>
                {students.map((student) => {
                  const batchId = String(student.batchId || student.batch_id || "");
                  const record = attendance.find((item) =>
                    String(item.studentId) === String(student.id) &&
                    String(item.batchId) === batchId &&
                    item.date === today()
                  );

                  return (
                    <article className={styles.attendanceCard} key={student.id}>
                      <div className={styles.attendanceHead}>
                        <div className={styles.studentAvatar}>
                          {studentName(student).charAt(0).toUpperCase()}
                        </div>
                        <div className={styles.attendanceStudent}>
                          <h3>{studentName(student)}</h3>
                          <span>{student.admissionNo || "No registration number"}</span>
                        </div>
                        <span className={
                          record?.status === "Present" ? styles.presentBadge :
                          record?.status === "Absent" ? styles.absentBadge :
                          styles.pendingBadge
                        }>
                          {record?.status || "Pending"}
                        </span>
                      </div>
                      <div className={styles.batchTag}><BookOpen size={14} />{studentBatchName(student, batches)}</div>
                      <div className={styles.attendanceActions}>
                        <button type="button" onClick={() => markAttendance(student, "Present")} className={styles.presentButton}>
                          <CheckCircle2 size={16} /> Present
                        </button>
                        <button type="button" onClick={() => markAttendance(student, "Absent")} className={styles.absentButton}>
                          <X size={16} /> Absent
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {!students.length && (
                <EmptyState icon={ClipboardCheck} title="No Assigned Students" description="Assign students to your batches first." />
              )}
            </section>
          )}

          {/* SECTION 25: TIMETABLE */}
          {tab === "timetable" && (
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <span className={styles.eyebrow}>CLASS SCHEDULE</span>
                  <h2>Timetable & Schedule</h2>
                </div>
              </div>
              {batches.map((batch) => (
                <TimetableCard key={batch.id} batch={batch} onSave={saveTimetable} />
              ))}
              {!batches.length && (
                <EmptyState icon={CalendarDays} title="No Timetable" description="No assigned batches are available." />
              )}
            </section>
          )}

          {/* SECTION 26: HOMEWORK */}
          {tab === "homework" && (
            <>
              <section className={styles.panel}>
                <div className={styles.panelHeading}>
                  <div><span className={styles.eyebrow}>ACADEMIC TASKS</span><h2>Create Homework</h2></div>
                </div>
                <form className={styles.form} onSubmit={saveHomework}>
                  <label>Assignment Title
                    <input required value={homeworkForm.title} onChange={(e) => setHomeworkForm({ ...homeworkForm, title: e.target.value })} placeholder="Enter homework title" />
                  </label>
                  <label>Assigned Batch
                    <select required value={homeworkForm.batchId} onChange={(e) => setHomeworkForm({ ...homeworkForm, batchId: e.target.value })}>
                      <option value="">Select batch</option>
                      {batches.map((b) => <option key={b.id} value={b.id}>{batchLabel(b)}</option>)}
                    </select>
                  </label>
                  <label>Submission Date
                    <input type="date" value={homeworkForm.dueDate} onChange={(e) => setHomeworkForm({ ...homeworkForm, dueDate: e.target.value })} />
                  </label>
                  <label className={styles.fullField}>Instructions
                    <textarea value={homeworkForm.description} onChange={(e) => setHomeworkForm({ ...homeworkForm, description: e.target.value })} placeholder="Write assignment instructions..." />
                  </label>
                  <button className={styles.primaryButton} type="submit"><Plus size={17} /> Publish Assignment</button>
                </form>
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHeading}><div><span className={styles.eyebrow}>PUBLISHED TASKS</span><h2>My Assignments</h2></div><span className={styles.countBadge}>{homework.length} Assignments</span></div>
                <div className={styles.batchGrid}>
                  {homework.map((item) => (
                    <article className={styles.homeworkCard} key={item.id}>
                      <div className={styles.cardIconPurple}><PencilLine /></div>
                      <h3>{item.title}</h3>
                      <p>{item.description || "No description"}</p>
                      <div className={styles.cardMeta}><BookOpen size={14} /> {item.batchName || "Batch"}</div>
                      <div className={styles.cardMeta}><CalendarDays size={14} /> Due: {item.dueDate || "Not set"}</div>
                    </article>
                  ))}
                </div>
                {!homework.length && <EmptyState icon={PencilLine} title="No Assignments Yet" description="Your published assignments will appear here." />}
              </section>
            </>
          )}

          {/* SECTION 27: EXAMINATIONS */}
          {tab === "exams" && (
            <>
              <section className={styles.panel}>
                <div className={styles.panelHeading}><div><span className={styles.eyebrow}>ASSESSMENT MANAGEMENT</span><h2>Create Examination</h2></div></div>
                <form className={styles.form} onSubmit={saveExam}>
                  <label>Examination Name
                    <input required value={examForm.name} onChange={(e) => setExamForm({ ...examForm, name: e.target.value })} placeholder="Monthly Assessment" />
                  </label>
                  <label>Subject
                    <input value={examForm.subject} onChange={(e) => setExamForm({ ...examForm, subject: e.target.value })} placeholder="Subject name" />
                  </label>
                  <label>Assigned Batch
                    <select required value={examForm.batchId} onChange={(e) => setExamForm({ ...examForm, batchId: e.target.value })}>
                      <option value="">Select batch</option>
                      {batches.map((b) => <option key={b.id} value={b.id}>{batchLabel(b)}</option>)}
                    </select>
                  </label>
                  <label>Exam Date
                    <input type="date" value={examForm.examDate} onChange={(e) => setExamForm({ ...examForm, examDate: e.target.value })} />
                  </label>
                  <label>Total Marks
                    <input type="number" min="1" value={examForm.totalMarks} onChange={(e) => setExamForm({ ...examForm, totalMarks: Number(e.target.value) })} />
                  </label>
                  <label>Passing Marks
                    <input type="number" min="0" value={examForm.passingMarks} onChange={(e) => setExamForm({ ...examForm, passingMarks: Number(e.target.value) })} />
                  </label>
                  <label>Duration (minutes)
                    <input type="number" min="1" value={examForm.duration} onChange={(e) => setExamForm({ ...examForm, duration: Number(e.target.value) })} />
                  </label>
                  <button type="submit" className={styles.primaryButton}><Plus size={17} /> Create Examination</button>
                </form>
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHeading}><div><span className={styles.eyebrow}>ASSESSMENT SCHEDULE</span><h2>My Examinations</h2></div><span className={styles.countBadge}>{exams.length} Exams</span></div>
                <div className={styles.batchGrid}>
                  {exams.map((exam) => (
                    <article className={styles.examCard} key={exam.id}>
                      <div className={styles.cardIconOrange}><FileText /></div>
                      <h3>{exam.name}</h3>
                      <p>{exam.subject || "Subject not set"}</p>
                      <div className={styles.cardMeta}><BookOpen size={14} /> {exam.batchName}</div>
                      <div className={styles.cardMeta}><CalendarDays size={14} /> {exam.examDate}</div>
                      <div className={styles.cardMeta}><ChartNoAxesCombined size={14} /> {exam.totalMarks} Marks</div>
                      <span className={styles.examStatus}>{exam.status || "Scheduled"}</span>
                    </article>
                  ))}
                </div>
                {!exams.length && <EmptyState icon={FileText} title="No Examinations" description="Create an examination to see it here." />}
              </section>
            </>
          )}

          {/* SECTION 28: RESULTS */}
          {tab === "results" && (
            <>
              <section className={styles.panel}>
                <div className={styles.panelHeading}><div><span className={styles.eyebrow}>STUDENT ASSESSMENT</span><h2>Enter Student Results</h2></div></div>
                <form className={styles.form} onSubmit={saveResult}>
                  <label>Examination
                    <select required value={resultForm.examId} onChange={(e) => setResultForm({ ...resultForm, examId: e.target.value, studentId: "" })}>
                      <option value="">Select examination</option>
                      {exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.name} — {exam.batchName}</option>)}
                    </select>
                  </label>
                  <label>Student
                    <select required value={resultForm.studentId} onChange={(e) => setResultForm({ ...resultForm, studentId: e.target.value })}>
                      <option value="">Select student</option>
                      {students.filter((student) => {
                        const exam = exams.find((item) => String(item.id) === resultForm.examId);
                        return !exam || String(student.batchId || student.batch_id || "") === String(exam.batchId);
                      }).map((student) => <option key={student.id} value={student.id}>{studentName(student)}</option>)}
                    </select>
                  </label>
                  <label>Marks Obtained
                    <input type="number" min="0" required value={resultForm.marks} onChange={(e) => setResultForm({ ...resultForm, marks: Number(e.target.value) })} />
                  </label>
                  <label>Remarks
                    <input value={resultForm.remarks} onChange={(e) => setResultForm({ ...resultForm, remarks: e.target.value })} placeholder="Optional remarks" />
                  </label>
                  <button type="submit" className={styles.primaryButton}>Save Student Result</button>
                </form>
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHeading}><div><span className={styles.eyebrow}>PERFORMANCE OVERVIEW</span><h2>Student Results</h2></div><span className={styles.countBadge}>{results.length} Results</span></div>
                <div className={styles.resultGrid}>
                  {results.map((result) => {
                    const percent = result.totalMarks ? Math.round(Number(result.marks) / Number(result.totalMarks) * 100) : 0;
                    return (
                      <article className={styles.resultCard} key={result.id}>
                        <div className={styles.resultTop}><div className={styles.cardIconBlue}><ChartNoAxesCombined /></div><span>{percent}%</span></div>
                        <h3>{result.studentName}</h3>
                        <p>{result.batchName}</p>
                        <div className={styles.resultMarks}><strong>{result.marks}</strong><span>/ {result.totalMarks} Marks</span></div>
                        <div className={styles.progress}><div style={{ width: `${Math.min(100, percent)}%` }} /></div>
                        <small>{result.remarks || "No remarks"}</small>
                      </article>
                    );
                  })}
                </div>
                {!results.length && <EmptyState icon={ChartNoAxesCombined} title="No Results Available" description="Submitted student results will appear here." />}
              </section>
            </>
          )}

          {/* SECTION 29: NOTICES */}
          {tab === "notices" && (
            <>
              <section className={styles.panel}>
                <div className={styles.panelHeading}><div><span className={styles.eyebrow}>COMMUNICATION</span><h2>Publish Batch Notice</h2></div></div>
                <form className={styles.form} onSubmit={saveNotice}>
                  <label>Notice Title
                    <input required value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} placeholder="Enter notice title" />
                  </label>
                  <label>Target Batch
                    <select required value={noticeForm.batchId} onChange={(e) => setNoticeForm({ ...noticeForm, batchId: e.target.value })}>
                      <option value="">Select batch</option>
                      {batches.map((b) => <option key={b.id} value={b.id}>{batchLabel(b)}</option>)}
                    </select>
                  </label>
                  <label className={styles.fullField}>Notice Message
                    <textarea required value={noticeForm.message} onChange={(e) => setNoticeForm({ ...noticeForm, message: e.target.value })} placeholder="Write your notice..." />
                  </label>
                  <button type="submit" className={styles.primaryButton}><Plus size={17} /> Publish Notice</button>
                </form>
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHeading}><div><span className={styles.eyebrow}>ANNOUNCEMENTS</span><h2>Published Notices</h2></div><span className={styles.countBadge}>{notices.length} Notices</span></div>
                <div className={styles.batchGrid}>
                  {notices.map((item) => (
                    <article className={styles.noticeCard} key={item.id}>
                      <div className={styles.cardIconPink}><Megaphone /></div>
                      <h3>{item.title}</h3>
                      <p>{item.message}</p>
                      <div className={styles.cardMeta}><BookOpen size={14} /> {item.batchName || "Batch"}</div>
                    </article>
                  ))}
                </div>
                {!notices.length && <EmptyState icon={Megaphone} title="No Notices Published" description="Your published batch notices will appear here." />}
              </section>
            </>
          )}

          {/* SECTION 30: SALARY */}
          {tab === "salary" && (
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div><span className={styles.eyebrow}>PERSONAL PAYROLL</span><h2>My Salary & Payroll</h2><p className={styles.description}>Your salary and payment history.</p></div>
              </div>

              <div className={styles.salaryHero}>
                <div><Wallet size={27} /></div>
                <section><span>Total Salary Received</span><strong>₹{totalPaid.toLocaleString("en-IN")}</strong></section>
              </div>

              <div className={styles.salaryGrid}>
                {payroll.map((item) => {
                  const payable = Number(item.payable || 0);
                  const paid = Number(item.paid || 0);
                  const pending = Math.max(0, payable - paid);

                  return (
                    <article className={styles.salaryCard} key={item.id}>
                      <div className={styles.salaryTop}>
                        <div className={styles.cardIconGreen}><Wallet /></div>
                        <span className={pending === 0 ? styles.paidBadge : styles.pendingBadge}>{pending === 0 ? "Paid" : "Pending"}</span>
                      </div>
                      <h3>{item.month || "Salary"}</h3>
                      <p>{item.batchName || "Assigned Batch"}</p>
                      <div className={styles.salaryAmount}>₹{paid.toLocaleString("en-IN")}<small>Paid Amount</small></div>
                      <div className={styles.salaryRows}>
                        <div><span>Total Payable</span><strong>₹{payable.toLocaleString("en-IN")}</strong></div>
                        <div><span>Pending Amount</span><strong>₹{pending.toLocaleString("en-IN")}</strong></div>
                        <div><span>Payment Date</span><strong>{item.paidDate || "Not paid"}</strong></div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {!payroll.length && <EmptyState icon={Wallet} title="No Salary Records" description="Your payroll history will appear here when Admin updates it." />}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

// SECTION 31: TIMETABLE CARD
function TimetableCard({
  batch,
  onSave,
}: {
  batch: Row;
  onSave: (batch: Row, day: string, start: string, end: string) => void;
}) {
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const [day, setDay] = useState("Monday");
  const [start, setStart] = useState(batch.weeklySchedule?.Monday?.startTime || "09:00");
  const [end, setEnd] = useState(batch.weeklySchedule?.Monday?.endTime || "10:00");

  function selectDay(value: string) {
    setDay(value);
    setStart(batch.weeklySchedule?.[value]?.startTime || "09:00");
    setEnd(batch.weeklySchedule?.[value]?.endTime || "10:00");
  }

  return (
    <article className={styles.timetableCard}>
      <div className={styles.panelHeading}>
        <div><span className={styles.eyebrow}>BATCH SCHEDULE</span><h3>{batchLabel(batch)}</h3></div>
        <div className={styles.cardIconBlue}><CalendarCheck /></div>
      </div>
      <TimingList batch={batch} />
      <div className={styles.timeForm}>
        <label>Day
          <select value={day} onChange={(e) => selectDay(e.target.value)}>
            {days.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label>Start Time
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label>End Time
          <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
        <button type="button" onClick={() => onSave(batch, day, start, end)}>Save Schedule</button>
      </div>
    </article>
  );
}
