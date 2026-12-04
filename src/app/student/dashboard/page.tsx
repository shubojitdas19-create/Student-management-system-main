
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  Award, Bell, BookOpen, BookMarked, CalendarCheck, Clock,
  CalendarDays, ChartNoAxesCombined, CheckCircle2,
  ChevronRight, CircleHelp, ClipboardList, CreditCard,
  Download, FileText, GraduationCap, Home, Image as ImageIcon,
  LockKeyhole, LogOut, Menu, Search, Settings, ShieldCheck,
  UserRound, Wallet, X,
} from "lucide-react";

import { readRecords, upsertRecord } from "@/lib/store";
import {
  BRAND_UPDATED_EVENT,
  DEFAULT_INSTITUTE_LOGO,
  DEFAULT_INSTITUTE_NAME,
  fetchBrandSettings,
  readBrandSettings,
  resolveBrandIdentity,
} from "@/lib/brand-settings";
import {
  changeStudentPassword,
  getLoggedInStudent,
  getStudentRecords,
  logoutStudent,
  studentDisplayName,
  type StudentRecord,
} from "@/lib/student-portal";

import type { DataRecord } from "@/lib/store";
import styles from "./student-dashboard.module.css";

/* =========================================================
   SECTION 1 — STUDENT PANEL NAVIGATION
========================================================= */

type Section =
  | "overview" | "profile" | "courses" | "materials"
  | "homework" | "exams" | "attendance" | "timetable"
  | "results" | "fees" | "notices" | "certificates"
  | "idCard" | "gallery" | "settings";

const NAV = [
  { id: "overview", label: "Dashboard", icon: Home, group: "MY LEARNING" },
  { id: "profile", label: "My Profile", icon: UserRound, group: "MY LEARNING" },
  { id: "courses", label: "My Courses", icon: BookOpen, group: "MY LEARNING" },
  { id: "materials", label: "Study Materials", icon: BookMarked, group: "MY LEARNING" },
  { id: "homework", label: "Homework & Assignments", icon: ClipboardList, group: "MY LEARNING" },
  { id: "exams", label: "Exams", icon: FileText, group: "MY LEARNING" },
  { id: "attendance", label: "Attendance", icon: CalendarCheck, group: "ACADEMICS" },
  { id: "timetable", label: "Timetable", icon: CalendarDays, group: "ACADEMICS" },
  { id: "results", label: "Results & Performance", icon: ChartNoAxesCombined, group: "ACADEMICS" },
  { id: "fees", label: "Fees & Payment History", icon: Wallet, group: "MY ACCOUNT" },
  { id: "notices", label: "Notices & Announcements", icon: Bell, group: "MY ACCOUNT" },
  { id: "certificates", label: "My Certificates", icon: Award, group: "MY ACCOUNT" },
  { id: "idCard", label: "My Student ID Card", icon: CreditCard, group: "MY ACCOUNT" },
  { id: "gallery", label: "Gallery & Activities", icon: ImageIcon, group: "MY ACCOUNT" },
  { id: "settings", label: "Account Settings", icon: Settings, group: "MY ACCOUNT" },
] as const;

const TITLES: Record<Section, string> = {
  overview: "Student Dashboard",
  profile: "My Profile",
  courses: "My Courses & Subjects",
  materials: "Study Materials",
  homework: "Homework & Assignments",
  exams: "Exams",
  attendance: "My Attendance",
  timetable: "My Timetable",
  results: "Results & Performance",
  fees: "Fees & Payment History",
  notices: "Notices & Announcements",
  certificates: "My Certificates",
  idCard: "My Student ID Card",
  gallery: "Gallery & Activities",
  settings: "Account Settings",
};

/* =========================================================
   SECTION 2 — ADMIN STORAGE KEYS
   Examination keys verified from Admin examination-results.
========================================================= */

const KEYS = {
  exams: "study_arena_examinations_v1",
  questions: "study_arena_exam_questions_v1",
  results: "study_arena_exam_results_v1",
  attendance: "attendance",
  timetable: "study-arena-ops-schedules",
  fees: "study_arena_finance_fees_v1",
};

/* =========================================================
   SECTION 3 — COMMON HELPERS
========================================================= */

const str = (value: unknown) => String(value ?? "").trim();

// SECTION: Local calendar date (avoids UTC date shifting).
function getLocalDateString(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10);
}

function readLocal(key: string): DataRecord[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function titleOf(row: DataRecord) {
  return str(
    row.name || row.title || row.subject ||
    row.course || row.examName || row.exam_name
  ) || "Untitled";
}

function fileOf(row: DataRecord) {
  return str(
    row.fileUrl || row.file_url ||
    row.receiptUrl || row.receipt_url ||
    row.certificateUrl || row.certificate_url ||
    row.url || row.link
  );
}

function published(row: DataRecord) {
  return ![
    "draft", "deleted", "archived",
    "inactive", "unpublished", "hidden",
  ].includes(str(row.status).toLowerCase());
}

/* =========================================================
   SECTION 4 — IMPORTANT: STUDENT AND BATCH MATCHING
   Admin Exam uses batchId and batchName.
   Student must match the same batch.
========================================================= */

function normalizeBatchName(value: unknown): string {
  return str(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

// SECTION 4A — Resolve the student's batch from the local Batches module.
// Admin Examination currently gets batch IDs from Supabase, while the
// Student Portal reads the local STUDY ARENA student/batch records.
function getStudentBatchId(student: StudentRecord): string {
  const batchValue = (student as any).batch;
  return str(
    student.batchId ||
    student.batch_id ||
    (typeof batchValue === "object" && batchValue ? batchValue.id : "")
  );
}

function getStudentBatchName(student: StudentRecord): string {
  const batchValue = (student as any).batch;
  const directName = str(
    student.batchName ||
    student.batch_name ||
    student.classBatch ||
    (typeof batchValue === "string" ? batchValue : batchValue?.name) ||
    student.course ||
    (student as any).courseName ||
    (student as any).course_name
  );

  if (directName) return normalizeBatchName(directName);

  // If the student stores only batchId, resolve its name from local Batches.
  const batchId = getStudentBatchId(student);
  if (!batchId) return "";

  const localBatches = readRecords("batches");
  const matchedBatch = localBatches.find(
    (batch) => str(batch.id) === batchId
  );

  return normalizeBatchName(
    matchedBatch?.name || matchedBatch?.title ||
    matchedBatch?.courseName || matchedBatch?.course_name
  );
}

// SECTION 4B — Student timetable comes from Admin > Batches & Classrooms.
// That module stores the batch's weekly days and timing on the batch record.
function getStudentBatchTimetable(student: StudentRecord): DataRecord[] {
  const batches = readRecords("batches");
  const studentId = str(student.id);
  const studentBatchId = getStudentBatchId(student);
  const studentBatchName = getStudentBatchName(student);

  return batches.filter((batch) => {
    const status = str(batch.status || "Active").toLowerCase();
    if (["inactive", "deleted", "archived", "disabled"].includes(status)) return false;

    const assignedIds = Array.isArray(batch.studentIds)
      ? batch.studentIds.map(str)
      : Array.isArray(batch.student_ids)
        ? batch.student_ids.map(str)
        : [];

    const assignedStudentMatch = Boolean(studentId && assignedIds.includes(studentId));
    const batchIdMatch = Boolean(studentBatchId && str(batch.id) === studentBatchId);
    const batchName = normalizeBatchName(batch.batchName || batch.name || batch.title);
    const batchNameMatch = Boolean(studentBatchName && batchName && studentBatchName === batchName);

    return assignedStudentMatch || batchIdMatch || batchNameMatch;
  });
}

function matchesStudent(
  record: DataRecord,
  student: StudentRecord
): boolean {
  const studentId = str(student.id);
  const admissionNo = str(
    student.admissionNo || student.admission_number
  );

  const directIds = [
    record.studentId,
    record.student_id,
    record.admissionNo,
    record.admission_number,
    record.admissionId,
    record.admission_id,
  ].filter(Boolean).map(str);

  const listIds = [
    ...(Array.isArray(record.studentIds) ? record.studentIds.map(str) : []),
    ...(Array.isArray(record.student_ids) ? record.student_ids.map(str) : []),
    ...(Array.isArray(record.targetStudentIds) ? record.targetStudentIds.map(str) : []),
  ];

  // Direct student assignment has priority.
  if (
    directIds.length ||
    listIds.length
  ) {
    return (
      directIds.includes(studentId) ||
      directIds.includes(admissionNo) ||
      listIds.includes(studentId) ||
      listIds.includes(admissionNo)
    );
  }

  // Batch assignment fallback.
  const recordBatchId = str(record.batchId || record.batch_id);
  const recordBatchName = str(
    record.batchName ||
    record.batch_name ||
    record.batch
  ).toLowerCase();

  const studentBatchId = getStudentBatchId(student);
  const studentBatchName = getStudentBatchName(student);

  if (recordBatchId) {
    return Boolean(
      studentBatchId &&
      recordBatchId === studentBatchId
    );
  }

  if (recordBatchName) {
    return Boolean(
      studentBatchName &&
      recordBatchName === studentBatchName
    );
  }

  // Institute-wide records are visible only when explicitly allowed.
  return false;
}

/* =========================================================
   SECTION 5 — ADMIN EXAM PDF INDEXEDDB READER
========================================================= */

function readExamPdf(paperId: string): Promise<Blob | null> {
  return new Promise(resolve => {
    const request = indexedDB.open("study-arena-exam-files", 1);

    request.onerror = () => resolve(null);

    request.onsuccess = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains("question-papers")) {
        db.close();
        resolve(null);
        return;
      }

      const transaction = db.transaction(
        "question-papers",
        "readonly"
      );

      const get = transaction
        .objectStore("question-papers")
        .get(paperId);

      get.onsuccess = () => {
        const result = get.result;
        db.close();
        resolve(result instanceof Blob ? result : null);
      };

      get.onerror = () => {
        db.close();
        resolve(null);
      };
    };
  });
}

/* =========================================================
   SECTION 6 — MAIN STUDENT DASHBOARD
========================================================= */

export default function StudentDashboardPage() {
  const router = useRouter();

  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [section, setSection] = useState<Section>("overview");

  const [all, setAll] = useState<Record<string, DataRecord[]>>({});
  const [questionBank, setQuestionBank] = useState<DataRecord[]>([]);
  const [examPapers, setExamPapers] = useState<DataRecord[]>([]);

  const [brand, setBrand] = useState({
    instituteName: DEFAULT_INSTITUTE_NAME,
    principalName: "Principal",
    logoDataUrl: DEFAULT_INSTITUTE_LOGO,
  });

  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<DataRecord | null>(null);
  const [selectedHomework, setSelectedHomework] = useState<DataRecord | null>(null);

  const [pdf, setPdf] = useState<{
    title: string;
    url: string;
    fileName: string;
  } | null>(null);

  const [month, setMonth] = useState(
    getLocalDateString().slice(0, 7)
  );

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [feedback, setFeedback] = useState("");

  /* =======================================================
     SECTION 7 — LOAD ALL ADMIN DATA
  ======================================================= */

  const refresh = useCallback(() => {
    const current = getLoggedInStudent();

    if (!current) {
      setStudent(null);
      router.replace("/student/login");
      return;
    }

    setStudent(current);

    // Ordinary Admin records.
    const mapped: Record<string, DataRecord[]> = {};

    const normalSources: Record<string, string> = {
      courses: "courses",
      materials: "study-material",
      homework: "homework",
      notices: "notices",
      gallery: "gallery",
    };

    Object.entries(normalSources).forEach(([sectionName, key]) => {
      mapped[sectionName] = getStudentRecords(key, current)
        .filter(published);
    });

    /* =====================================================
       SECTION 8 — EXAMS: DIRECT ADMIN LOCALSTORAGE CONNECTION

       IMPORTANT:
       Admin saves exam records in:
       study_arena_examinations_v1

       Admin exam type:
       {
         id, name, mode, batchId, batchName,
         subject, examDate, totalMarks,
         passingMarks, duration, status
       }
    ===================================================== */

    const adminExams = readLocal(KEYS.exams);

    const studentBatchId = getStudentBatchId(current);
    const studentBatchName = getStudentBatchName(current);

    mapped.exams = adminExams.filter(exam => {
      if (!published(exam)) return false;

      // Admin batch ID matching.
      const examBatchId = str(exam.batchId || exam.batch_id);

      // Admin batch name matching.
      const examBatchName = normalizeBatchName(
        exam.batchName || exam.batch_name || exam.batch || exam.className || exam.class_name
      );

      const directIds = [
        exam.studentId,
        exam.student_id,
        exam.admissionNo,
        exam.admission_number,
      ].filter(Boolean).map(str);

      const assignedStudents = [
        ...(Array.isArray(exam.studentIds) ? exam.studentIds.map(str) : []),
        ...(Array.isArray(exam.student_ids) ? exam.student_ids.map(str) : []),
      ];

      // Direct student assignment.
      const directMatch =
        directIds.includes(str(current.id)) ||
        directIds.includes(str(current.admissionNo || current.admission_number)) ||
        assignedStudents.includes(str(current.id)) ||
        assignedStudents.includes(str(current.admissionNo || current.admission_number));

      // Batch assignment.
      const batchIdMatch =
        Boolean(studentBatchId && examBatchId &&
        studentBatchId === examBatchId);

      const batchNameMatch = Boolean(
        studentBatchName && examBatchName && studentBatchName === examBatchName
      );

      return directMatch || batchIdMatch || batchNameMatch;
    });

    /* =====================================================
       SECTION 9 — QUESTION PAPERS
    ===================================================== */

    const papers = readLocal(KEYS.questions);

    setExamPapers(papers);
    setQuestionBank(getStudentRecords("question-bank", current));

    /* =====================================================
       SECTION 10 — OTHER PRIVATE ADMIN MODULES
    ===================================================== */

    const privateSources: Record<string, string> = {
      results: KEYS.results,
      fees: KEYS.fees,
      certificates: "documents:certificates:issued",
      idCard: "documents:id-cards:issued",
    };

    Object.entries(privateSources).forEach(([sectionName, key]) => {
      mapped[sectionName] = readLocal(key).filter(record =>
        published(record) &&
        matchesStudent(record, current)
      );
    });

    // SECTION 10A — RESULTS FROM ADMIN > EXAMINATION & RESULTS
    // Admin saves one result per student in study_arena_exam_results_v1.
    // Match by student ID first, then admission number (case-insensitive).
    const studentAdmission = normalizeBatchName(
      current.admissionNo || current.admission_number
    );
    const studentNameKey = normalizeBatchName(studentDisplayName(current));
    const studentBatchKey = getStudentBatchName(current);
    const resultRows = readLocal(KEYS.results);
    const examRows = readLocal(KEYS.exams);

    mapped.results = resultRows
      .filter((result) => {
        if (!published(result)) return false;

        // Admin Results saves the LocalStorage student record ID and admission number.
        // Support both camelCase and snake_case fields for older saved records.
        const nestedStudent = (
          result as DataRecord & {
            student?: {
              id?: string | number;
              studentId?: string | number;
              name?: string;
            };
          }
        ).student;

        const resultStudentId = str(
          result.studentId || result.student_id ||
          nestedStudent?.id || nestedStudent?.studentId
        );
        const resultAdmission = normalizeBatchName(
          result.admissionNo || result.admission_number || result.admissionId || result.admission_id
        );
        const resultNameKey = normalizeBatchName(
          result.studentName || result.student_name || result.name || nestedStudent?.name
        );
        const resultBatchKey = normalizeBatchName(
          result.batchName || result.batch_name || result.batch || result.classBatch
        );

        const idMatch = Boolean(resultStudentId && resultStudentId === str(current.id));
        const admissionMatch = Boolean(
          studentAdmission && resultAdmission && studentAdmission === resultAdmission
        );
        // Legacy records without IDs can only match when BOTH name and batch match.
        const nameAndBatchMatch = Boolean(
          !resultStudentId && !resultAdmission &&
          studentNameKey && resultNameKey && studentNameKey === resultNameKey &&
          studentBatchKey && resultBatchKey && studentBatchKey === resultBatchKey
        );

        return idMatch || admissionMatch || nameAndBatchMatch;
      })
      .map((result) => {
        const examId = str(result.examId || result.exam_id);
        const exam = examRows.find((item) => str(item.id) === examId);
        const marks = Number(result.marks ?? result.obtainedMarks ?? result.obtained_marks ?? 0);
        const total = Number(
          result.totalMarks ?? result.total_marks ?? exam?.totalMarks ?? exam?.total_marks ?? 0
        );
        const percent = total > 0 ? (marks / total) * 100 : 0;
        const passingMarks = Number(exam?.passingMarks ?? exam?.passing_marks ?? 0);

        return {
          ...result,
          title: str(exam?.name || result.examName || result.exam_name || result.title) || "Examination Result",
          subject: str(exam?.subject || result.subject) || "—",
          examDate: str(result.date || result.resultDate || result.result_date || exam?.examDate || exam?.exam_date),
          marks,
          totalMarks: total,
          percentage: Number(percent.toFixed(1)),
          grade: percent >= 90 ? "A+" : percent >= 80 ? "A" : percent >= 70 ? "B+" : percent >= 60 ? "B" : percent >= 50 ? "C" : percent >= 40 ? "D" : "F",
          resultStatus: total > 0 && marks >= passingMarks ? "Passed" : "Needs Improvement",
          remarks: str(result.remarks || result.remark),
        } as DataRecord;
      })
      .sort((a, b) => str(b.date || b.examDate).localeCompare(str(a.date || a.examDate)));

    // Use the same batch record that Admin created. This keeps batch name,
    // class timing, days, teacher and classroom in sync with the student view.
    mapped.timetable = getStudentBatchTimetable(current);

    // Student and Admin attendance both use the shared studentflow:attendance store.
    // Do not read the raw "attendance" key here; it bypasses the shared store.
    mapped.attendance = readRecords("attendance").filter(record =>
      matchesStudent(record, current)
    );

    // Notice Board legacy LocalStorage records.
    mapped.notices = (mapped.notices || []).filter(record =>
      published(record) &&
      matchesStudent(record, current)
    );

    setAll(mapped);

    /* =====================================================
       SECTION 11 — INSTITUTION BRANDING
    ===================================================== */

    try {
      const profile = readRecords("academy-profile")[0];
      const settings = readBrandSettings();
      const resolved = resolveBrandIdentity(settings);

      setBrand({
        instituteName:
          str(profile?.name) ||
          resolved.instituteName,

        principalName:
          str(profile?.director) ||
          str(settings.principalName) ||
          "Principal",

        logoDataUrl:
          str(profile?.logoDataUrl) ||
          resolved.logoUrl,
      });

      void fetchBrandSettings().then((remote) => {
        const next = resolveBrandIdentity(remote);
        setBrand((prev) => ({
          instituteName: str(profile?.name) || next.instituteName || prev.instituteName,
          principalName: str(profile?.director) || str(remote.principalName) || prev.principalName || "Principal",
          logoDataUrl: str(profile?.logoDataUrl) || next.logoUrl || prev.logoDataUrl,
        }));
      });
    } catch (error) {
      console.error("Institution branding error:", error);
    }
  }, [router]);

  /* =======================================================
     SECTION 12 — AUTOMATIC ADMIN UPDATE REFRESH
  ======================================================= */

  useEffect(() => {
    refresh();

    const update = () => refresh();

    window.addEventListener("storage", update);
    window.addEventListener("focus", update);
    window.addEventListener("studentflow-data", update);
    window.addEventListener(BRAND_UPDATED_EVENT, update);

    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener("focus", update);
      window.removeEventListener("studentflow-data", update);
      window.removeEventListener(BRAND_UPDATED_EVENT, update);
    };
  }, [refresh]);

  /* =======================================================
     SECTION 13 — STUDENT DETAILS
  ======================================================= */

  const name = student ? studentDisplayName(student) : "Student";

  const admission = student
    ? str(student.admissionNo || student.admission_number)
    : "";

  const batch = student
    ? str(student.batchName || student.classBatch || student.course)
    : "";

  const photo = student
    ? str(student.photoUrl || student.photoPath || student.photo_url)
    : "";

  const records = all[section] || [];

  const filtered = useMemo(() => {
    return records.filter(row => {
      if (!query) return true;

      return Object.values(row)
        .filter(value => typeof value === "string")
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase());
    });
  }, [records, query]);

  // SECTION 13A — RESULT & PERFORMANCE SUMMARY FOR THIS STUDENT
  const studentResults = all.results || [];
  const resultCount = studentResults.length;
  const averagePercentage = resultCount
    ? studentResults.reduce((sum, row) => sum + Number(row.percentage || 0), 0) / resultCount
    : 0;
  const passedCount = studentResults.filter(row => str(row.resultStatus) === "Passed").length;
  const latestResult = studentResults[0];

  /* =======================================================
     SECTION 14 — HOMEWORK QUESTIONS
  ======================================================= */

  const homeworkQuestions = useMemo(() => {
    if (!selectedHomework) return [];

    const embedded = selectedHomework.questions;

    if (Array.isArray(embedded)) {
      return embedded as DataRecord[];
    }

    const ids = selectedHomework.questionIds ||
      selectedHomework.question_ids;

    if (Array.isArray(ids)) {
      return questionBank.filter(question =>
        ids.map(String).includes(str(question.id))
      );
    }

    const subject = str(selectedHomework.subject).toLowerCase();

    return questionBank.filter(question =>
      subject &&
      str(question.subject).toLowerCase() === subject
    );
  }, [selectedHomework, questionBank]);

  /* =======================================================
     SECTION 15 — EXAM QUESTION PAPERS
  ======================================================= */

  const openPdf = async (paper: DataRecord) => {
    try {
      const blob = await readExamPdf(str(paper.id));

      if (!blob) {
        setFeedback(
          "PDF not found. Please check the Admin upload in this browser."
        );
        return;
      }

      if (pdf?.url) URL.revokeObjectURL(pdf.url);

      setPdf({
        title: str(paper.title) || "Exam Question Paper",
        fileName: str(paper.fileName) || "question-paper.pdf",
        url: URL.createObjectURL(blob),
      });
    } catch {
      setFeedback("Unable to open PDF.");
    }
  };

  /* =======================================================
     SECTION 16 — STUDENT PASSWORD UPDATE
  ======================================================= */

  const savePassword = (event: FormEvent) => {
    event.preventDefault();

    if (!student) return;

    if (newPassword.length < 8) {
      setFeedback("Password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setFeedback("Passwords do not match.");
      return;
    }

    try {
      changeStudentPassword(str(student.id), newPassword);
      setNewPassword("");
      setConfirmPassword("");
      setFeedback("Password updated successfully.");
      refresh();
    } catch {
      setFeedback("Unable to update password.");
    }
  };

  /* =======================================================
     SECTION 17 — COMMON RECORD CARDS
  ======================================================= */

  const renderCards = () => (
    <div className={styles.dataGrid}>
      {filtered.length ? filtered.map((row, index) => (
        <article
          className={styles.dataCard}
          key={str(row.id) || index}
          onClick={() => setSelected(row)}
        >
          {section === "gallery" &&
          str(row.imageUrl || row.image_url || row.image) ? (
            <img
              src={str(row.imageUrl || row.image_url || row.image)}
              alt={titleOf(row)}
              style={{
                width: "100%",
                maxHeight: 220,
                objectFit: "cover",
                borderRadius: 12,
              }}
            />
          ) : (
            <div className={styles.dataIcon}>
              <FileText size={20} />
            </div>
          )}

          <div className={styles.dataMain}>
            <h3>{titleOf(row)}</h3>
            <p>{str(row.description || row.instructions || row.message)}</p>

            <div className={styles.meta}>
              <span>{str(row.date || row.dueDate || row.examDate)}</span>
              <span className={styles.status}>
                {str(row.status) || "Available"}
              </span>
            </div>

            {fileOf(row) && (
              <a
                className={styles.fileLink}
                href={fileOf(row)}
                target="_blank"
                rel="noreferrer"
                onClick={event => event.stopPropagation()}
              >
                <Download size={15} /> View / Download
              </a>
            )}
          </div>

          <span className={styles.cardAction}>
            View details <ChevronRight size={16} />
          </span>
        </article>
      )) : (
        <div className={styles.empty}>
          <BookOpen size={28} />
          <strong>No records available</strong>
          <span>Admin-published information will appear here.</span>
        </div>
      )}
    </div>
  );

  /* =======================================================
     SECTION 18 — HOMEWORK CARDS
  ======================================================= */

  const renderHomework = () => (
    <div className={styles.homeworkGrid}>
      {filtered.length ? filtered.map(row => (
        <article className={styles.homeworkCard} key={str(row.id)}>
          <div className={styles.homeworkCardTop}>
            <span className={styles.homeworkIcon}>
              <ClipboardList size={21} />
            </span>
            <span className={styles.homeworkStatus}>
              {str(row.status) || "Assigned"}
            </span>
          </div>

          <h3>{titleOf(row)}</h3>
          <p className={styles.homeworkDescription}>
            {str(row.description || row.instructions)}
          </p>

          <div className={styles.homeworkMeta}>
            <span>{str(row.subject)}</span>
            <span>Due: {str(row.dueDate || row.due_date)}</span>
          </div>

          <div className={styles.homeworkActions}>
            <button
              className={styles.questionsButton}
              onClick={() => setSelectedHomework(row)}
            >
              <CircleHelp size={16} /> View Questions
            </button>

            <button
              className={styles.detailsButton}
              onClick={() => setSelected(row)}
            >
              View Details
            </button>
          </div>
        </article>
      )) : (
        <div className={styles.empty}>No homework assigned.</div>
      )}
    </div>
  );

  /* =======================================================
     SECTION 19 — EXAMS: ONLINE + OFFLINE
     This section reads Admin exam records directly.
  ======================================================= */

  const renderExams = () => (
    <div className={styles.dataGrid}>
      {filtered.length ? filtered.map((exam, index) => {
        const mode = str(exam.mode).toLowerCase();

        // Match PDF metadata with the correct Exam ID.
        const papers = examPapers.filter(paper =>
          str(paper.examId || paper.exam_id) === str(exam.id)
        );

        return (
          <article
            className={styles.dataCard}
            key={str(exam.id) || index}
          >
            <div className={styles.dataIcon}>
              <FileText size={20} />
            </div>

            <div className={styles.dataMain}>
              <h3>{titleOf(exam)}</h3>

              <p>{str(exam.subject)}</p>

              <div className={styles.meta}>
                <span>
                  {mode === "online" ? "Online Exam" : "Offline Exam"}
                </span>
                <span>{str(exam.status)}</span>
              </div>

              <div className={styles.detailGrid}>
                <div>
                  <small>Exam Date</small>
                  <b>{str(exam.examDate)}</b>
                </div>
                <div>
                  <small>Duration</small>
                  <b>{str(exam.duration)} minutes</b>
                </div>
                <div>
                  <small>Total Marks</small>
                  <b>{str(exam.totalMarks)}</b>
                </div>
                <div>
                  <small>Passing Marks</small>
                  <b>{str(exam.passingMarks)}</b>
                </div>
              </div>

              {papers.length > 0 ? papers.map(paper => (
                <button
                  key={str(paper.id)}
                  className={styles.questionsButton}
                  onClick={() => void openPdf(paper)}
                >
                  <FileText size={16} />
                  View Question Paper — {str(paper.fileName)}
                </button>
              )) : (
                <p className={styles.homeworkDescription}>
                  No PDF question paper uploaded.
                </p>
              )}

              <button
                className={styles.detailsButton}
                onClick={() => setSelected(exam)}
              >
                Exam Details <ChevronRight size={15} />
              </button>
            </div>
          </article>
        );
      }) : (
        <div className={styles.empty}>
          <FileText size={28} />
          <strong>No exams available</strong>
          <span>
            Admin exams assigned to your batch will appear here.
          </span>
          <button onClick={refresh}>Refresh Exams</button>
        </div>
      )}
    </div>
  );

  /* =======================================================
     SECTION 20 — TODAY-ONLY CHECK-IN + MONTHLY ATTENDANCE
     Students can mark attendance only for the current local date.
     Past months are view-only and future months are unavailable.
  ======================================================= */

  const todayDate = getLocalDateString();
  const currentMonth = todayDate.slice(0, 7);
  const attendance = (all.attendance || []).filter(row =>
    str(row.date || row.attendanceDate || row.attendance_date).startsWith(month)
  );

  const todayAttendance = (all.attendance || []).find(row => {
    const rowDate = str(row.date || row.attendanceDate || row.attendance_date);
    const sameStudent =
      str(row.studentId || row.student_id) === str(student?.id) ||
      str(row.admissionNo || row.admission_number) === str(student?.admissionNo || student?.admission_number);
    return rowDate === todayDate && sameStudent;
  });

  const presentCount = attendance.filter(row =>
    ["p", "present"].includes(str(row.status || row.attendance).toLowerCase())
  ).length;
  const absentCount = attendance.filter(row =>
    ["a", "absent"].includes(str(row.status || row.attendance).toLowerCase())
  ).length;
  const markedDays = attendance.length;

  const markTodayAttendance = () => {
    if (!student) return;

    // A historical or future date can never be submitted from the student portal.
    const nowDate = getLocalDateString();
    const existingRows = readRecords("attendance");
    const admissionNo = str(student.admissionNo || student.admission_number);
    const existing = existingRows.find(row => {
      const rowDate = str(row.date || row.attendanceDate || row.attendance_date);
      const rowStudentId = str(row.studentId || row.student_id);
      const rowAdmissionNo = str(row.admissionNo || row.admission_number);
      return rowDate === nowDate && (
        rowStudentId === str(student.id) ||
        (!!admissionNo && rowAdmissionNo === admissionNo)
      );
    });

    if (existing) {
      setFeedback(`Today's attendance is already recorded as ${str(existing.status || existing.attendance) || "Submitted"}.`);
      refresh();
      return;
    }

    const batch = student.batch;
    const batchName = str(
      student.batchName || student.batch_name || student.classBatch ||
      (typeof batch === "string" ? batch : batch?.name) || student.course
    );

    upsertRecord("attendance", {
      studentId: str(student.id),
      studentName: name,
      admissionNo,
      batchId: str(student.batchId || student.batch_id || (typeof batch === "object" && batch ? batch.id : "")),
      batchName,
      date: nowDate,
      status: "Present",
      attendance: "Present",
      source: "student-self-check-in",
      markedBy: "student",
      markedAt: new Date().toISOString(),
    });

    setFeedback("Today's attendance has been submitted successfully.");
    refresh();
  };

  const renderAttendance = () => (
    <div className={styles.attendancePage}>
      <section className={styles.attendanceCheckin}>
        <div className={styles.attendanceCheckinCopy}>
          <span className={styles.attendanceEyebrow}>DAILY ATTENDANCE</span>
          <h3>Mark Today’s Attendance</h3>
          <p>{new Date(`${todayDate}T12:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}</p>
          <small>Attendance can only be submitted for today. Previous and future dates cannot be selected.</small>
        </div>
        {todayAttendance ? (
          <div className={styles.attendanceMarked}>
            <CheckCircle2 size={18} />
            <span>Already recorded</span>
            <strong>{str(todayAttendance.status || todayAttendance.attendance) || "Submitted"}</strong>
          </div>
        ) : (
          <button type="button" className={styles.attendancePrimary} onClick={markTodayAttendance}>
            <CheckCircle2 size={17} /> Mark Present Today
          </button>
        )}
      </section>

      {feedback && <p className={styles.feedback}>{feedback}</p>}

      <section className={styles.attendanceHistory}>
        <div className={styles.attendanceHistoryHead}>
          <div>
            <h3>Attendance History</h3>
            <p>Choose any previous month and year to review your records.</p>
          </div>
          <label className={styles.attendanceMonth}>
            <CalendarDays size={17} />
            <input
              type="month"
              value={month > currentMonth ? currentMonth : month}
              max={currentMonth}
              onChange={event => {
                const next = event.target.value;
                if (next && next <= currentMonth) setMonth(next);
              }}
            />
          </label>
        </div>

        <div className={styles.attendanceStats}>
          <div><small>Present</small><strong>{presentCount}</strong></div>
          <div><small>Absent</small><strong>{absentCount}</strong></div>
          <div><small>Recorded Days</small><strong>{markedDays}</strong></div>
        </div>

        {attendance.length ? (
          <div className={styles.attendanceRows}>
            {attendance
              .slice()
              .sort((a, b) => str(b.date || b.attendanceDate).localeCompare(str(a.date || a.attendanceDate)))
              .map((row, index) => {
                const dateValue = str(row.date || row.attendanceDate || row.attendance_date);
                const status = str(row.status || row.attendance) || "Recorded";
                const isPresent = ["p", "present"].includes(status.toLowerCase());
                return (
                  <article className={styles.attendanceRow} key={str(row.id) || `${dateValue}-${index}`}>
                    <div className={styles.attendanceDateIcon}><CalendarDays size={17} /></div>
                    <div className={styles.attendanceDateText}>
                      <strong>{dateValue ? new Date(`${dateValue}T12:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</strong>
                      <small>{str(row.batchName || row.batch_name || batch || "Student attendance")}</small>
                    </div>
                    <span className={`${styles.attendanceStatus} ${isPresent ? styles.attendancePresent : styles.attendanceAbsent}`}>
                      {status}
                    </span>
                  </article>
                );
              })}
          </div>
        ) : (
          <div className={styles.empty}>
            <CalendarDays size={28} />
            <strong>No attendance records for this month</strong>
            <span>Choose another month or mark today’s attendance.</span>
          </div>
        )}
      </section>
    </div>
  );

  /* =======================================================
     SECTION 21 — DASHBOARD STATISTICS
  ======================================================= */

  const pendingHomework = (all.homework || []).filter(row =>
    !["submitted", "completed", "evaluated"].includes(
      str(row.status).toLowerCase()
    )
  ).length;

  const totalAttendance = (all.attendance || []).length;

  const dueFees = (all.fees || []).reduce((total, row) => {
    const due = Number(
      row.dueAmount || row.balance || row.pendingAmount || 0
    );
    return total + Math.max(0, due);
  }, 0);

  /* =======================================================
     SECTION 22 — NAVIGATION
  ======================================================= */

  const openSection = (id: Section) => {
    setSection(id);
    setMobileOpen(false);
    setSelected(null);
    setSelectedHomework(null);
    setQuery("");
    setFeedback("");
  };

  const logout = () => {
    logoutStudent();
    router.replace("/student/login");
  };

  if (!student) {
    return (
      <main className={styles.loading}>
        Loading Student Portal...
      </main>
    );
  }

  /* =======================================================
     SECTION 23 — MAIN UI
  ======================================================= */

  return (
    <div className={styles.shell}>
      {mobileOpen && (
        <button
          className={styles.scrim}
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside className={`${styles.sidebar} ${
        mobileOpen ? styles.sidebarOpen : ""
      }`}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>
            {brand.logoDataUrl ? (
              <img
                src={brand.logoDataUrl}
                alt="Institution"
              />
            ) : (
              <GraduationCap size={23} />
            )}
          </span>

          <div className={styles.brandText}>
            <b>{brand.instituteName}</b>
            <small>{brand.principalName}</small>
          </div>

          <button
            className={styles.closeMenu}
            onClick={() => setMobileOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className={styles.studentMini}>
          {photo ? (
            <img src={photo} alt={name} />
          ) : (
            <span className={styles.avatar}>
              {name.charAt(0)}
            </span>
          )}

          <div>
            <b>{name}</b>
            <small>{admission}</small>
          </div>

          <span className={styles.online} />
        </div>

        <nav className={styles.nav}>
          {["MY LEARNING", "ACADEMICS", "MY ACCOUNT"].map(group => (
            <div className={styles.navGroup} key={group}>
              <small>{group}</small>

              {NAV.filter(item => item.group === group).map(item => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.id}
                    className={section === item.id ? styles.active : ""}
                    onClick={() => openSection(item.id)}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                    {section === item.id && <i />}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <button className={styles.logout} onClick={logout}>
          <LogOut size={18} /> Sign out
        </button>
      </aside>

      {/* MAIN AREA */}
      <main className={styles.main}>
        <header className={styles.topbar}>
          <button
            className={styles.menuButton}
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={21} />
          </button>

          <div>
            <small>STUDENT PORTAL</small>
            <h1>{TITLES[section]}</h1>
          </div>

          <button
            className={styles.topAvatar}
            onClick={() => openSection("profile")}
          >
            {photo ? <img src={photo} alt="" /> : name.charAt(0)}
          </button>
        </header>

        <div className={styles.content}>

          {/* DASHBOARD */}
          {section === "overview" && (
            <>
              <section className={styles.welcome}>
                <div>
                  <span className={styles.welcomeTag}>
                    YOUR LEARNING SPACE
                  </span>
                  <h2>Welcome Back, {name.split(" ")[0]}!</h2>
                  <p>Your personal academic overview.</p>
                  <div className={styles.welcomeInfo}>
                    <span>{batch}</span>
                    <span>Admission: {admission}</span>
                  </div>
                </div>
              </section>

              <div className={styles.statGrid}>
                {[
                  ["My Courses", (all.courses || []).length, "courses"],
                  ["Homework", pendingHomework, "homework"],
                  ["Attendance", totalAttendance, "attendance"],
                  ["Exams", (all.exams || []).length, "exams"],
                  ["Fees Due", `₹${dueFees.toLocaleString("en-IN")}`, "fees"],
                ].map(([label, count, target]) => (
                  <button
                    key={String(label)}
                    onClick={() => openSection(target as Section)}
                  >
                    <small>{label}</small>
                    <b>{count}</b>
                    <em>View details <ChevronRight size={13} /></em>
                  </button>
                ))}
              </div>

              <section className={styles.panel}>
                <div className={styles.panelHead}>
                  <div>
                    <h3>Recent Notices</h3>
                    <p>Latest announcements</p>
                  </div>
                </div>

                {(all.notices || []).slice(0, 4).map(row => (
                  <button
                    key={str(row.id)}
                    className={styles.noticeRow}
                    onClick={() => setSelected(row)}
                  >
                    <Bell size={17} />
                    <b>{titleOf(row)}</b>
                    <ChevronRight size={15} />
                  </button>
                ))}
              </section>
            </>
          )}

          {/* MY PROFILE */}
          {section === "profile" && (
            <section className={styles.panel}>
              <div className={styles.profileHero}>
                {photo ? <img src={photo} alt={name} /> : <span>{name[0]}</span>}
                <div>
                  <h2>{name}</h2>
                  <p>Registration No: {admission}</p>
                  <label>{str(student.status) || "Active"}</label>
                </div>
              </div>

              <div className={styles.detailGrid}>
                {[
                  ["Name", name],
                  ["Registration Number (ID)", admission],
                  ["Login ID", str(student.loginId) || admission],
                  ["Batch", batch],
                  ["Phone", str(student.phone)],
                  ["Father", str(student.fatherName)],
                  ["Mother", str(student.motherName)],
                  ["Address", str(student.address)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <small>{label}</small>
                    <b>{value || "—"}</b>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ACCOUNT SETTINGS */}
          {section === "settings" && (
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <h3>Account Security</h3>
                <LockKeyhole />
              </div>

              <form
                className={styles.passwordForm}
                onSubmit={event => {
                  event.preventDefault();

                  if (newPassword.length < 8) {
                    setFeedback("Password must contain at least 8 characters.");
                    return;
                  }

                  if (newPassword !== confirmPassword) {
                    setFeedback("Passwords do not match.");
                    return;
                  }

                  try {
                    changeStudentPassword(str(student.id), newPassword);
                    setNewPassword("");
                    setConfirmPassword("");
                    setFeedback("Password updated successfully.");
                    refresh();
                  } catch {
                    setFeedback("Password update failed.");
                  }
                }}
              >
                <label>
                  New Password
                  <input
                    type="password"
                    value={newPassword}
                    onChange={event => setNewPassword(event.target.value)}
                    required
                  />
                </label>

                <label>
                  Confirm Password
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={event => setConfirmPassword(event.target.value)}
                    required
                  />
                </label>

                {feedback && <p>{feedback}</p>}

                <button type="submit">Update Password</button>
              </form>
            </section>
          )}

          {/* ALL OTHER SECTIONS */}
          {!["overview", "profile", "settings"].includes(section) && (
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <div>
                  <h3>{TITLES[section]}</h3>
                  <p>Records assigned to your account</p>
                </div>
                <span className={styles.countBadge}>
                  {filtered.length} Records
                </span>
              </div>

              {section !== "attendance" && (
                <div className={styles.searchBox}>
                  <Search size={17} />
                  <input
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    placeholder={`Search ${TITLES[section]}...`}
                  />
                </div>
              )}

              {feedback && <p className={styles.feedback}>{feedback}</p>}

              {section === "results" ? (
                <div className={styles.dataGrid}>
                  <div className={styles.statGrid}>
                    <article><small>Total Results</small><b>{resultCount}</b></article>
                    <article><small>Average Performance</small><b>{averagePercentage.toFixed(1)}%</b></article>
                    <article><small>Passed</small><b>{passedCount}</b></article>
                    <article><small>Needs Improvement</small><b>{resultCount - passedCount}</b></article>
                  </div>

                  {filtered.map((row, index) => (
                    <article className={styles.dataCard} key={str(row.id) || index}>
                      <div className={styles.dataIcon}><Award size={20} /></div>
                      <div className={styles.dataMain}>
                        <h3>{titleOf(row)}</h3>
                        <p>{str(row.subject)} · {str(row.date || row.examDate)}</p>
                        <div className={styles.detailGrid}>
                          <div><small>Marks Obtained</small><b>{str(row.marks)} / {str(row.totalMarks)}</b></div>
                          <div><small>Percentage</small><b>{str(row.percentage)}%</b></div>
                          <div><small>Grade</small><b>{str(row.grade)}</b></div>
                          <div><small>Result</small><b>{str(row.resultStatus)}</b></div>
                        </div>
                        {str(row.remarks) && <p>{str(row.remarks)}</p>}
                      </div>
                    </article>
                  ))}

                  {studentResults.length > 0 && (
                    <article className={styles.dataCard}>
                      <div className={styles.dataIcon}><ChartNoAxesCombined size={20} /></div>
                      <div className={styles.dataMain}>
                        <h3>Performance Overview</h3>
                        <p>Exam-wise performance calculated from marks entered by Admin.</p>
                        <div className={styles.detailGrid}>
                          <div><small>Exams Completed</small><b>{resultCount}</b></div>
                          <div><small>Average Score</small><b>{averagePercentage.toFixed(1)}%</b></div>
                          <div><small>Passed Exams</small><b>{passedCount}</b></div>
                          <div><small>Overall Grade</small><b>{averagePercentage >= 90 ? "A+" : averagePercentage >= 80 ? "A" : averagePercentage >= 70 ? "B+" : averagePercentage >= 60 ? "B" : averagePercentage >= 50 ? "C" : averagePercentage >= 40 ? "D" : "F"}</b></div>
                        </div>
                      </div>
                    </article>
                  )}

                  {!filtered.length && (
                    <div className={styles.empty}>
                      <Award size={28} />
                      <strong>No results published yet</strong>
                      <span>When Admin enters your marks in Examination & Results, your result and performance summary will appear here.</span>
                      <button onClick={refresh}>Refresh Results</button>
                    </div>
                  )}
                </div>
              ) : section === "homework" ? (
                <div className={styles.homeworkGrid}>
                  {filtered.map(row => (
                    <article className={styles.homeworkCard} key={str(row.id)}>
                      <h3>{titleOf(row)}</h3>
                      <p>{str(row.description || row.instructions)}</p>
                      <div className={styles.homeworkActions}>
                        <button
                          className={styles.questionsButton}
                          onClick={() => setSelectedHomework(row)}
                        >
                          <CircleHelp size={16} /> View Questions
                        </button>
                        <button
                          className={styles.detailsButton}
                          onClick={() => setSelected(row)}
                        >
                          View Details
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : section === "timetable" ? (
                <div className={styles.timetableGrid}>
                  {filtered.length ? filtered.map((batch, index) => {
                    const weekly = (batch.weeklySchedule && typeof batch.weeklySchedule === "object")
                      ? batch.weeklySchedule as Record<string, { startTime?: string; endTime?: string }>
                      : {};
                    const legacyDays = str(batch.days).split(/[,|]/).map(day => day.trim()).filter(Boolean);
                    const scheduleDays = Object.entries(weekly).filter(([, slot]) => slot?.startTime || slot?.endTime);
                    const batchTitle = str(batch.batchName || batch.name || batch.title) || "My Batch";
                    const legacyTiming = str(batch.timing) || [str(batch.startTime || batch.start_time), str(batch.endTime || batch.end_time)].filter(Boolean).join(" – ");
                    const formatTime = (value?: string) => {
                      if (!value) return "—";
                      const [hourText, minute] = value.split(":");
                      const hour = Number(hourText);
                      if (!Number.isFinite(hour)) return value;
                      return `${hour % 12 || 12}:${minute || "00"} ${hour >= 12 ? "PM" : "AM"}`;
                    };

                    return (
                      <article className={styles.timetableCard} key={str(batch.id) || index}>
                        <div className={styles.timetableCardHead}>
                          <div className={styles.timetableIcon}><CalendarDays size={21} /></div>
                          <div><h3>{batchTitle}</h3><p>{str(batch.course || batch.className || batch.subject) || "Class timetable"}</p></div>
                        </div>

                        {scheduleDays.length ? (
                          <div className={styles.studentWeeklySchedule}>
                            {scheduleDays.map(([day, slot]) => (
                              <div className={styles.studentWeeklyScheduleRow} key={day}>
                                <b>{day}</b>
                                <span><Clock size={14} /> {formatTime(slot.startTime)} – {formatTime(slot.endTime)}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <>
                            <div className={styles.timetableTime}><Clock size={18} /><div><small>Class Time</small><strong>{legacyTiming || "Time not set by Admin"}</strong></div></div>
                            <div className={styles.timetableDays}><small>Class Days</small><div>{legacyDays.length ? legacyDays.map(day => <span key={day}>{day}</span>) : <span>Days not set</span>}</div></div>
                          </>
                        )}

                        {(str(batch.subject) || str(batch.teacherName) || str(batch.classroom)) && (
                          <div className={styles.timetableMeta}>
                            {str(batch.subject) && <span><BookOpen size={14} /> {str(batch.subject)}</span>}
                            {str(batch.teacherName) && <span><UserRound size={14} /> {str(batch.teacherName)}</span>}
                            {str(batch.classroom) && <span><GraduationCap size={14} /> {str(batch.classroom)}</span>}
                          </div>
                        )}
                      </article>
                    );
                  }) : (
                    <div className={styles.empty}>
                      <CalendarDays size={28} />
                      <strong>No batch timetable available</strong>
                      <span>The schedule set by Admin for your assigned batch will appear here.</span>
                      <button onClick={refresh}>Refresh Timetable</button>
                    </div>
                  )}
                </div>
              ) : section === "exams" ? (
                <div className={styles.dataGrid}>
                  {filtered.map(exam => {
                    const papers = examPapers.filter(paper =>
                      str(paper.examId || paper.exam_id) === str(exam.id)
                    );

                    return (
                      <article className={styles.dataCard} key={str(exam.id)}>
                        <div className={styles.dataIcon}>
                          <FileText size={20} />
                        </div>

                        <div className={styles.dataMain}>
                          <h3>{titleOf(exam)}</h3>
                          <p>{str(exam.subject)}</p>

                          <div className={styles.meta}>
                            <span>
                              {str(exam.mode).toLowerCase() === "online"
                                ? "Online Exam"
                                : "Offline Exam"}
                            </span>
                            <span>{str(exam.status)}</span>
                          </div>

                          <p>Exam Date: {str(exam.examDate)}</p>
                          <p>Duration: {str(exam.duration)} minutes</p>
                          <p>Total Marks: {str(exam.totalMarks)}</p>

                          {papers.map(paper => (
                            <button
                              key={str(paper.id)}
                              className={styles.questionsButton}
                              onClick={() => void openPdf(paper)}
                            >
                              <FileText size={15} />
                              View Question Paper
                            </button>
                          ))}

                          <button
                            className={styles.detailsButton}
                            onClick={() => setSelected(exam)}
                          >
                            View Exam Details
                          </button>
                        </div>
                      </article>
                    );
                  })}

                  {!filtered.length && (
                    <div className={styles.empty}>
                      <FileText size={28} />
                      <strong>No exams available</strong>
                      <span>
                        No exam matches this student's assigned batch. Verify the student's Batch in Academic Management and the exam's selected batch in Admin Examination.
                      </span>
                      <button onClick={refresh}>Refresh Exams</button>
                    </div>
                  )}
                </div>
              ) : section === "attendance" ? (
                renderAttendance()
              ) : (
                <div className={styles.dataGrid}>
                  {filtered.map(row => (
                    <article
                      className={styles.dataCard}
                      key={str(row.id)}
                      onClick={() => setSelected(row)}
                    >
                      <h3>{titleOf(row)}</h3>
                      <p>{str(row.description || row.message)}</p>

                      {fileOf(row) && (
                        <a href={fileOf(row)} target="_blank" rel="noreferrer">
                          <Download size={15} /> View / Download
                        </a>
                      )}

                      <button
                        className={styles.detailsButton}
                        onClick={() => setSelected(row)}
                      >
                        View Details
                      </button>
                    </article>
                  ))}

                  {!filtered.length && (
                    <div className={styles.empty}>
                      No records available.
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        {/* SECTION 24 — INSTITUTION FOOTER */}
        <footer className={styles.footer}>
          <strong>{brand.instituteName || DEFAULT_INSTITUTE_NAME}</strong>
          <span>Principal: {brand.principalName}</span>
          <span>© {new Date().getFullYear()} · {brand.instituteName || DEFAULT_INSTITUTE_NAME}</span>
        </footer>
      </main>

      {/* SECTION 25 — PDF PREVIEW */}
      {pdf && (
        <div className={styles.detailOverlay}>
          <section className={styles.detailModal}>
            <header className={styles.detailModalHead}>
              <h2>{pdf.title}</h2>
              <button onClick={() => setPdf(null)}>
                <X size={20} />
              </button>
            </header>

            <iframe
              src={pdf.url}
              title={pdf.fileName}
              style={{ width: "100%", height: "70vh", border: 0 }}
            />

            <footer className={styles.detailModalFoot}>
              <a href={pdf.url} download={pdf.fileName}>
                <Download size={16} /> Download PDF
              </a>
              <button onClick={() => setPdf(null)}>Close</button>
            </footer>
          </section>
        </div>
      )}

      {/* SECTION 26 — HOMEWORK QUESTIONS */}
      {selectedHomework && (
        <div className={styles.detailOverlay}>
          <section className={styles.detailModal}>
            <header className={styles.detailModalHead}>
              <h2>{titleOf(selectedHomework)}</h2>
              <button onClick={() => setSelectedHomework(null)}>
                <X size={20} />
              </button>
            </header>

            <div className={styles.detailModalBody}>
              {homeworkQuestions.map((question, index) => (
                <article className={styles.questionItem} key={index}>
                  <h3>
                    {index + 1}. {str(question.question || question.text)}
                  </h3>

                  {Array.isArray(question.options) &&
                    question.options.map((option, optionIndex) => (
                      <p key={optionIndex}>
                        {String.fromCharCode(65 + optionIndex)}. {str(option)}
                      </p>
                    ))}
                </article>
              ))}

              {!homeworkQuestions.length && (
                <p>No questions linked to this homework.</p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 27 — RECORD DETAILS */}
      {selected && (
        <div className={styles.detailOverlay}>
          <section className={styles.detailModal}>
            <header className={styles.detailModalHead}>
              <h2>{titleOf(selected)}</h2>
              <button onClick={() => setSelected(null)}>
                <X size={20} />
              </button>
            </header>

            <div className={styles.detailModalBody}>
              {Object.entries(selected)
                .filter(([key, value]) =>
                  ![
                    "loginPassword", "password",
                    "correctAnswer", "answer",
                  ].includes(key) &&
                  value !== null &&
                  value !== undefined &&
                  value !== ""
                )
                .map(([key, value]) => (
                  <div className={styles.detailField} key={key}>
                    <small>{key.replace(/_/g, " ")}</small>
                    <p>
                      {typeof value === "object"
                        ? JSON.stringify(value)
                        : str(value)}
                    </p>
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}
      {/* NATIVE APP MOBILE BOTTOM NAVIGATION */}
      <nav className={styles.mobileBottomNav} aria-label="Mobile Navigation">
        <button
          type="button"
          className={`${styles.mobileNavItem} ${section === "overview" ? styles.mobileNavActive : ""}`}
          onClick={() => setSection("overview")}
        >
          <Home size={20} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileNavItem} ${section === "timetable" ? styles.mobileNavActive : ""}`}
          onClick={() => setSection("timetable")}
        >
          <CalendarDays size={20} />
          <span>Schedule</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileNavItem} ${section === "exams" ? styles.mobileNavActive : ""}`}
          onClick={() => setSection("exams")}
        >
          <FileText size={20} />
          <span>Exams</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileNavItem} ${section === "fees" ? styles.mobileNavActive : ""}`}
          onClick={() => setSection("fees")}
        >
          <Wallet size={20} />
          <span>Fees</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileNavItem} ${section === "idCard" ? styles.mobileNavActive : ""}`}
          onClick={() => setSection("idCard")}
        >
          <CreditCard size={20} />
          <span>My ID</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileNavItem} ${mobileOpen ? styles.mobileNavActive : ""}`}
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          <Menu size={20} />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
