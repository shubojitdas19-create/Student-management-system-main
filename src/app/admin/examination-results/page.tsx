
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ClipboardList,
  FileQuestion,
  Award,
  Plus,
  Search,
  Pencil,
  Trash2,
  Upload,
  FileText,
  Users,
  TrendingUp,
  X,
  Download,
  RefreshCw,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getValidSupabaseUser } from "@/lib/supabase/valid-user";
import { readRecords } from "@/lib/store";
import styles from "./examination-results.module.css";

type Student = {
  id: string;
  name: string;
  admissionNo: string;
  batchId: string;
  batchName: string;
};

type Batch = {
  id: string;
  name: string;
};

// Read batches from the same LocalStorage store used by Admin > Batches & Classrooms.
// This keeps the Exam dropdown connected to newly-created/edited batches.
function getLocalExamBatches(): Batch[] {
  const rows = readRecords("batches");
  const unique = new Map<string, Batch>();

  rows.forEach((row) => {
    const status = String(row.status || "Active").trim().toLowerCase();
    if (["inactive", "archived", "deleted", "suspended"].includes(status)) return;

    const id = String(row.id || "").trim();
    const name = String(row.batchName || row.name || row.title || "").trim();
    if (!id || !name) return;

    // Avoid duplicate dropdown entries such as "morning batch" and "Morning Batch".
    const normalizedName = name.replace(/\s+/g, " ").toLocaleLowerCase();
    if (!unique.has(normalizedName)) unique.set(normalizedName, { id, name });
  });

  return Array.from(unique.values()).sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
}

type Exam = {
  id: string;
  name: string;
  mode: "Online" | "Offline";
  batchId: string;
  batchName: string;
  subject: string;
  examDate: string;
  totalMarks: number;
  passingMarks: number;
  duration: number;
  status: string;
  createdAt: string;
};

type QuestionPaper = {
  id: string;
  examId: string;
  title: string;
  fileName: string;
  createdAt: string;
};

type Result = {
  id: string;
  examId: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  batchId: string;
  batchName: string;
  date: string;
  marks: number;
  totalMarks: number;
  remarks: string;
};

type Tab = "exams" | "questions" | "results" | "performance";

const KEYS = {
  exams: "study_arena_examinations_v1",
  questions: "study_arena_exam_questions_v1",
  results: "study_arena_exam_results_v1",
};

const makeId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function readLocal<T,>(key: string): T[] {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : [];
  } catch {
    return [];
  }
}

function writeLocal<T,>(key: string, value: T[]) {
  localStorage.setItem(key, JSON.stringify(value));
}

function percentage(marks: number, total: number) {
  return total > 0 ? (marks / total) * 100 : 0;
}

// SECTION: Match students to a batch using ID first, then the saved batch name.
function studentBelongsToBatch(student: Student, batch: Batch): boolean {
  const normalize = (value: unknown) =>
    String(value ?? "").trim().replace(/\\s+/g, " ").toLocaleLowerCase();

  const studentBatchId = String(student.batchId || "").trim();
  const selectedBatchId = String(batch.id || "").trim();

  if (studentBatchId && selectedBatchId && studentBatchId === selectedBatchId) {
    return true;
  }

  return Boolean(
    normalize(student.batchName) &&
    normalize(batch.name) &&
    normalize(student.batchName) === normalize(batch.name)
  );
}

function grade(value: number) {
  if (value >= 90) return "A+";
  if (value >= 80) return "A";
  if (value >= 70) return "B+";
  if (value >= 60) return "B";
  if (value >= 50) return "C";
  if (value >= 40) return "D";
  return "F";
}

// File storage using IndexedDB.
// Any file type is accepted.
const DB_NAME = "study-arena-exam-files";
const STORE_NAME = "question-papers";

function openFileDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }

    let request: IDBOpenDBRequest;

    try {
      request = window.indexedDB.open(DB_NAME, 2);
    } catch (error) {
      reject(
        error instanceof Error
          ? error
          : new Error("Unable to open browser storage.")
      );
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };

    request.onerror = () => {
      reject(
        request.error ||
          new Error("Unable to open question paper storage.")
      );
    };

    request.onblocked = () => {
      reject(
        new Error(
          "Storage is busy. Close other STUDY ARENA tabs and try again."
        )
      );
    };
  });
}

async function savePDF(id: string, file: File): Promise<void> {
  const db = await openFileDB();

  return new Promise<void>((resolve, reject) => {
    let settled = false;

    const finish = (error?: Error) => {
      if (settled) return;

      settled = true;
      db.close();

      if (error) reject(error);
      else resolve();
    };

    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      // Store a Blob instead of the File wrapper for consistent browser support.
      const safeBlob = new Blob([file], {
        type: file.type || "application/octet-stream",
      });
      tx.objectStore(STORE_NAME).put(safeBlob, id);

      tx.oncomplete = () => finish();

      tx.onerror = () => {
        finish(
          new Error(
            tx.error?.message || "The browser could not save this file."
          )
        );
      };

      tx.onabort = () => {
        finish(
          new Error(
            tx.error?.message || "File saving was interrupted."
          )
        );
      };
    } catch (error) {
      finish(
        error instanceof Error
          ? error
          : new Error("Unable to write file to browser storage.")
      );
    }
  });
}

async function getPDF(id: string): Promise<Blob | null> {
  const db = await openFileDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const request = tx.objectStore(STORE_NAME).get(id);

    request.onsuccess = () => {
      db.close();
      resolve(request.result || null);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

async function deletePDF(id: string) {
  const db = await openFileDB();

  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);

    tx.oncomplete = () => {
      db.close();
      resolve();
    };

    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export default function ExaminationResultsModule() {
  const [tab, setTab] = useState<Tab>("exams");

  const [exams, setExams] = useState<Exam[]>([]);
  const [papers, setPapers] = useState<QuestionPaper[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [examModal, setExamModal] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  const [paperModal, setPaperModal] = useState(false);
  const [paperSaving, setPaperSaving] = useState(false);
  const [paperDragActive, setPaperDragActive] = useState(false);

  const [resultModal, setResultModal] = useState(false);

  const [examForm, setExamForm] = useState({
    name: "",
    mode: "Offline" as "Online" | "Offline",
    batchId: "",
    subject: "",
    examDate: new Date().toISOString().slice(0, 10),
    totalMarks: "100",
    passingMarks: "40",
    duration: "60",
    status: "Scheduled",
  });

  const [paperForm, setPaperForm] = useState({
    title: "",
    file: null as File | null,
  });

  const [resultForm, setResultForm] = useState({
    examId: "",
    studentId: "",
    date: new Date().toISOString().slice(0, 10),
    marks: "",
    remarks: "",
  });

  const persistExams = (next: Exam[]) => {
    setExams(next);
    writeLocal(KEYS.exams, next);
    // Notify the Student Portal when Admin changes the exam schedule.
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("studentflow-data"));
    }
  };

  const persistPapers = (next: QuestionPaper[]) => {
    setPapers(next);
    writeLocal(KEYS.questions, next);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("studentflow-data"));
    }
  };

  const persistResults = (next: Result[]) => {
    setResults(next);
    writeLocal(KEYS.results, next);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("studentflow-data"));
    }
  };

  const loadStudentsAndBatches = useCallback(async () => {
    setError("");

    // SECTION: Load the same LocalStorage records used by Academic Management.
    // Batches and admitted students are both stored through readRecords().
    const localBatchList = getLocalExamBatches();
    setBatches(localBatchList);

    const normalize = (value: unknown) =>
      String(value ?? "")
        .trim()
        .replace(/\\s+/g, " ")
        .toLocaleLowerCase();

    const batchById = new Map(localBatchList.map((batch) => [String(batch.id), batch]));
    const batchByName = new Map(
      localBatchList.map((batch) => [normalize(batch.name), batch])
    );

    const localStudentRows = readRecords("students");

    const localStudentList: Student[] = localStudentRows
      .filter((student) => {
        const status = normalize(student.status || "active");
        return !["deleted", "archived", "inactive", "suspended"].includes(status);
      })
      .map((student: any) => {
        const rawBatchId = String(
          student.batchId || student.batch_id || student.batchID || ""
        ).trim();

        const rawBatchName = String(
          student.classBatch ||
          student.batchName ||
          student.batch_name ||
          (typeof student.batch === "string" ? student.batch : student.batch?.name) ||
          student.courseName ||
          student.course_name ||
          student.course ||
          ""
        ).trim();

        // Resolve legacy/missing batch IDs from the saved batch name.
        const matchedBatch =
          (rawBatchId ? batchById.get(rawBatchId) : undefined) ||
          (rawBatchName ? batchByName.get(normalize(rawBatchName)) : undefined);

        const firstName = student.firstName || student.first_name || "";
        const middleName = student.middleName || student.middle_name || "";
        const lastName = student.lastName || student.last_name || "";
        const fullName = student.name ||
          [firstName, middleName, lastName].filter(Boolean).join(" ");

        return {
          id: String(student.id || student.studentId || student.student_id || ""),
          name: String(fullName || "Unnamed student"),
          admissionNo: String(
            student.admissionNo ||
            student.admission_number ||
            student.admissionNo ||
            ""
          ),
          batchId: String(matchedBatch?.id || rawBatchId),
          batchName: String(matchedBatch?.name || rawBatchName || "Unassigned"),
        };
      })
      .filter((student) => student.id);

    // Local admitted-student records are the source of truth for this project.
    // Use Supabase only as a fallback when no local student records exist.
    if (localStudentList.length > 0) {
      setStudents(localStudentList);
      return;
    }

    try {
      const supabase = createClient();
      const user = await getValidSupabaseUser(supabase);

      if (!user) {
        setStudents([]);
        setError("No locally registered students were found. Please check Academic Management > Students.");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("institute_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (!profile?.institute_id) {
        throw new Error("No local students were found and the account is not linked to an institute.");
      }

      const { data: studentRows, error: studentError } = await supabase
        .from("students")
        .select("id,first_name,middle_name,last_name,admission_number,batch_id")
        .eq("institute_id", profile.institute_id);

      if (studentError) throw studentError;

      const fallbackStudents: Student[] = (studentRows || []).map((student: any) => {
        const batchId = String(student.batch_id || "");
        return {
          id: String(student.id),
          name: [student.first_name, student.middle_name, student.last_name]
            .filter(Boolean)
            .join(" ") || "Unnamed student",
          admissionNo: String(student.admission_number || ""),
          batchId,
          batchName: batchById.get(batchId)?.name || "Unassigned",
        };
      });

      setStudents(fallbackStudents);
      if (fallbackStudents.length === 0) {
        setError("No students found. Add/admit students in Academic Management first.");
      }
    } catch (err: any) {
      setStudents([]);
      setError(err?.message || "Unable to load students.");
    }
  }, []);
  const loadLocalData = useCallback(() => {
    setExams(readLocal<Exam>(KEYS.exams));
    setPapers(readLocal<QuestionPaper>(KEYS.questions));
    setResults(readLocal<Result>(KEYS.results));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    loadLocalData();
    await loadStudentsAndBatches();
    setLoading(false);
  }, [loadLocalData, loadStudentsAndBatches]);

  useEffect(() => {
    load();
  }, [load]);

  // Live-sync the Exam batch dropdown whenever Batches & Classrooms saves a batch.
  useEffect(() => {
    const syncBatches = () => {
      const nextBatches = getLocalExamBatches();
      setBatches(nextBatches);
      setExamForm((current) => ({
        ...current,
        batchId: current.batchId && nextBatches.some((batch) => batch.id === current.batchId)
          ? current.batchId
          : current.batchId && !nextBatches.some((batch) => batch.id === current.batchId)
            ? ""
            : current.batchId,
      }));
    };

    window.addEventListener("studentflow-data", syncBatches);
    window.addEventListener("focus", syncBatches);
    return () => {
      window.removeEventListener("studentflow-data", syncBatches);
      window.removeEventListener("focus", syncBatches);
    };
  }, []);

  const filteredExams = useMemo(() => {
    const query = search.toLowerCase().trim();

    return exams.filter((exam) =>
      [exam.name, exam.subject, exam.batchName, exam.mode].some(
        (value) => value.toLowerCase().includes(query)
      )
    );
  }, [exams, search]);

  const totalStudents = students.length;

  function openNewExam() {
    setEditingExam(null);

    setExamForm({
      name: "",
      mode: "Offline",
      batchId: "",
      subject: "",
      examDate: new Date().toISOString().slice(0, 10),
      totalMarks: "100",
      passingMarks: "40",
      duration: "60",
      status: "Scheduled",
    });

    setExamModal(true);
  }

  function openEditExam(exam: Exam) {
    setEditingExam(exam);

    setExamForm({
      name: exam.name,
      mode: exam.mode,
      batchId: exam.batchId,
      subject: exam.subject,
      examDate: exam.examDate,
      totalMarks: String(exam.totalMarks),
      passingMarks: String(exam.passingMarks),
      duration: String(exam.duration),
      status: exam.status,
    });

    setExamModal(true);
  }

  function saveExam(e: React.FormEvent) {
    e.preventDefault();

    const batch = batches.find(
      (b) => b.id === examForm.batchId
    );

    const total = Number(examForm.totalMarks);
    const passing = Number(examForm.passingMarks);

    if (!examForm.name.trim() || !examForm.subject.trim() || !batch) {
      alert("Exam name, subject and batch are required.");
      return;
    }

    if (total <= 0 || passing < 0 || passing > total) {
      alert("Please enter valid total and passing marks.");
      return;
    }

    const record: Exam = {
      id: editingExam?.id || makeId(),
      name: examForm.name.trim(),
      mode: examForm.mode,
      batchId: batch.id,
      batchName: batch.name,
      subject: examForm.subject.trim(),
      examDate: examForm.examDate,
      totalMarks: total,
      passingMarks: passing,
      duration: Math.max(0, Number(examForm.duration) || 0),
      status: examForm.status,
      createdAt: editingExam?.createdAt || new Date().toISOString(),
    };

    const next = editingExam
      ? exams.map((x) => (x.id === record.id ? record : x))
      : [record, ...exams];

    persistExams(next);
    setExamModal(false);
  }

  async function deleteExam(exam: Exam) {
    if (
      !confirm(
        `Delete "${exam.name}" and its linked questions/results?`
      )
    ) {
      return;
    }

    const linkedPapers = papers.filter(
      (p) => p.examId === exam.id
    );

    for (const paper of linkedPapers) {
      await deletePDF(paper.id).catch(() => undefined);
    }

    persistPapers(
      papers.filter((p) => p.examId !== exam.id)
    );

    persistResults(
      results.filter((r) => r.examId !== exam.id)
    );

    persistExams(
      exams.filter((e) => e.id !== exam.id)
    );

    if (selectedExam?.id === exam.id) {
      setSelectedExam(null);
    }
  }

  // Accept any filename and file type.
  function selectQuestionPaperFile(file?: File) {
    if (!file) return;

    setPaperForm((current) => ({
      ...current,
      file,
    }));
  }

  // Save selected file directly to IndexedDB.
  async function addPaper(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (paperSaving) return;

    const exam = selectedExam;
    const file = paperForm.file;
    const title = paperForm.title.trim();

    if (!exam || !title || !file) {
      alert("Please enter a paper title and select a file.");
      return;
    }

    setPaperSaving(true);

    try {
      const id = makeId();

      await savePDF(id, file);

      const record: QuestionPaper = {
        id,
        examId: exam.id,
        title,
        fileName: file.name || "uploaded-file",
        createdAt: new Date().toISOString(),
      };

      const nextPapers = [record, ...papers];

      try {
        writeLocal(KEYS.questions, nextPapers);
      } catch (storageError) {
        await deletePDF(id).catch(() => undefined);

        throw new Error(
          storageError instanceof Error
            ? storageError.message
            : "Unable to save file details."
        );
      }

      setPapers(nextPapers);
      window.dispatchEvent(new Event("studentflow-data"));
      setPaperForm({ title: "", file: null });
      setPaperModal(false);
      setPaperDragActive(false);

      alert("File uploaded successfully.");
    } catch (error) {
      console.error("File upload failed:", error);

      alert(
        error instanceof Error
          ? `Unable to upload file: ${error.message}`
          : "Unable to upload file."
      );
    } finally {
      setPaperSaving(false);
    }
  }

  async function downloadPaper(paper: QuestionPaper) {
    try {
      const file = await getPDF(paper.id);

      if (!file) {
        alert("File not found in this browser storage.");
        return;
      }

      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = paper.fileName;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Unable to download file."
      );
    }
  }

  async function removePaper(paper: QuestionPaper) {
    if (!confirm("Delete this file?")) return;

    await deletePDF(paper.id).catch(() => undefined);

    persistPapers(
      papers.filter((p) => p.id !== paper.id)
    );
  }

  function openResult(exam: Exam, student: Student) {
    const existing = results.find(
      (r) =>
        r.examId === exam.id &&
        r.studentId === student.id
    );

    setSelectedExam(exam);
    setSelectedStudent(student);

    setResultForm({
      examId: exam.id,
      studentId: student.id,
      date: existing?.date || new Date().toISOString().slice(0, 10),
      marks: existing ? String(existing.marks) : "",
      remarks: existing?.remarks || "",
    });

    setResultModal(true);
  }

  function saveResult(e: React.FormEvent) {
    e.preventDefault();

    const exam = exams.find(
      (x) => x.id === resultForm.examId
    );

    const student = students.find(
      (x) => x.id === resultForm.studentId
    );

    const marks = Number(resultForm.marks);

    if (!exam || !student || resultForm.marks === "") {
      alert("Select an exam and student, then enter marks.");
      return;
    }

    if (marks < 0 || marks > exam.totalMarks) {
      alert(`Marks must be between 0 and ${exam.totalMarks}.`);
      return;
    }

    const record: Result = {
      id: makeId(),
      examId: exam.id,
      studentId: student.id,
      studentName: student.name,
      admissionNo: student.admissionNo,
      batchId: student.batchId,
      batchName: student.batchName,
      date: resultForm.date,
      marks,
      totalMarks: exam.totalMarks,
      remarks: resultForm.remarks.trim(),
    };

    const existing = results.findIndex(
      (r) =>
        r.examId === exam.id &&
        r.studentId === student.id
    );

    const next = [...results];

    if (existing >= 0) {
      next[existing] = {
        ...next[existing],
        ...record,
        id: next[existing].id,
      };
    } else {
      next.unshift(record);
    }

    persistResults(next);
    setResultModal(false);
  }

  const studentResults = selectedStudent
    ? results.filter(
        (r) => r.studentId === selectedStudent.id
      )
    : [];

  const stats = {
    exams: exams.length,
    questions: papers.length,
    results: results.length,
    students: totalStudents,
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        Loading Examination & Results...
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div>
          <span className={styles.eyebrow}>
            STUDY ARENA / ACADEMICS
          </span>

          <h1>
            Examination <span>& Results</span>
          </h1>

          <p>
            Conduct examinations, manage question papers and record student performance.
          </p>
        </div>

        <button className={styles.refresh} onClick={load}>
          <RefreshCw size={16} /> Refresh
        </button>
      </header>

      {error && (
        <div className={styles.error}>
          {error}
        </div>
      )}

      <section className={styles.stats}>
        <article>
          <ClipboardList />
          <span>Total Exams</span>
          <strong>{stats.exams}</strong>
        </article>

        <article>
          <FileQuestion />
          <span>Question Papers</span>
          <strong>{stats.questions}</strong>
        </article>

        <article>
          <Award />
          <span>Results Entered</span>
          <strong>{stats.results}</strong>
        </article>

        <article>
          <Users />
          <span>Students</span>
          <strong>{stats.students}</strong>
        </article>
      </section>

      <nav
        className={styles.tabs}
        role="tablist"
        aria-label="Examination sections"
      >
        <button
          className={tab === "exams" ? styles.active : ""}
          onClick={() => setTab("exams")}
          role="tab"
          aria-selected={tab === "exams"}
        >
          <ClipboardList size={17} /> Conduct Exam
        </button>

        <button
          className={tab === "questions" ? styles.active : ""}
          onClick={() => setTab("questions")}
          role="tab"
          aria-selected={tab === "questions"}
        >
          <FileQuestion size={17} /> Question Bank
        </button>

        <button
          className={tab === "results" ? styles.active : ""}
          onClick={() => {
            setSelectedBatch(null);
            setTab("results");
          }}
          role="tab"
          aria-selected={tab === "results"}
        >
          <Award size={17} /> Results
        </button>

        <button
          className={tab === "performance" ? styles.active : ""}
          onClick={() => setTab("performance")}
          role="tab"
          aria-selected={tab === "performance"}
        >
          <TrendingUp size={17} /> Performance
        </button>
      </nav>

      {/* CONDUCT EXAM */}
      {tab === "exams" && (
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2>Examination Schedule</h2>
              <p>
                Create and manage online or offline examinations.
              </p>
            </div>

            <button
              className={styles.primary}
              onClick={openNewExam}
            >
              <Plus size={16} /> Create Exam
            </button>
          </div>

          <div className={styles.toolbar}>
            <div className={styles.search}>
              <Search size={16} />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search exams..."
              />
            </div>
          </div>

          {filteredExams.length === 0 ? (
            <div className={styles.empty}>
              <ClipboardList size={34} />
              <h3>No examinations yet</h3>
              <p>
                Create your first examination to get started.
              </p>
            </div>
          ) : (
            <div className={styles.examGrid}>
              {filteredExams.map((exam) => (
                <article
                  className={styles.examCard}
                  key={exam.id}
                >
                  <div className={styles.cardTop}>
                    <span className={styles.mode}>
                      {exam.mode}
                    </span>

                    <span className={styles.status}>
                      {exam.status}
                    </span>
                  </div>

                  <h3>{exam.name}</h3>

                  <p>
                    {exam.subject} · {exam.batchName}
                  </p>

                  <div className={styles.meta}>
                    <span>
                      <CalendarDays size={14} />
                      {exam.examDate}
                    </span>

                    <span>{exam.totalMarks} marks</span>
                    <span>{exam.duration} min</span>
                  </div>

                  <div className={styles.cardActions}>
                    <button
                      onClick={() => {
                        setSelectedExam(exam);
                        setTab("questions");
                      }}
                    >
                      <FileQuestion size={15} /> Questions
                    </button>

                    <button
                      onClick={() => {
                        setSelectedExam(exam);
                        setSelectedBatch(
                          batches.find(
                            (b) => b.id === exam.batchId
                          ) || null
                        );
                        setTab("results");
                      }}
                    >
                      <Award size={15} /> Results
                    </button>

                    <button
                      onClick={() => openEditExam(exam)}
                      aria-label="Edit exam"
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      className={styles.dangerButton}
                      onClick={() => deleteExam(exam)}
                      aria-label="Delete exam"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* QUESTION BANK */}
      {tab === "questions" && (
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2>Question Bank</h2>
              <p>
                Select an examination and attach any file.
              </p>
            </div>
          </div>

          <div className={styles.examGrid}>
            {exams.map((exam) => (
              <article
                className={styles.examCard}
                key={exam.id}
              >
                <span className={styles.mode}>
                  {exam.mode}
                </span>

                <h3>{exam.name}</h3>

                <p>
                  {exam.subject} · {exam.batchName}
                </p>

                <div className={styles.paperList}>
                  {papers
                    .filter((p) => p.examId === exam.id)
                    .map((paper) => (
                      <div
                        className={styles.paper}
                        key={paper.id}
                      >
                        <FileText size={17} />

                        <span>
                          {paper.title}
                          <small>{paper.fileName}</small>
                        </span>

                        <button
                          onClick={() => downloadPaper(paper)}
                          title="Download"
                        >
                          <Download size={15} />
                        </button>

                        <button
                          onClick={() => removePaper(paper)}
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}

                  {papers.every(
                    (p) => p.examId !== exam.id
                  ) && (
                    <p className={styles.muted}>
                      No file attached.
                    </p>
                  )}
                </div>

                <button
                  className={styles.primary}
                  onClick={() => {
                    setSelectedExam(exam);
                    setPaperForm({
                      title: "",
                      file: null,
                    });
                    setPaperModal(true);
                  }}
                >
                  <Upload size={15} /> Add Question Paper
                </button>
              </article>
            ))}
          </div>

          {exams.length === 0 && (
            <div className={styles.empty}>
              Create an examination first. It will appear here as a card.
            </div>
          )}
        </section>
      )}

      {/* RESULTS */}
      {tab === "results" && (
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2>
                {selectedBatch
                  ? `${selectedBatch.name} — Students`
                  : "Batch-wise Results"}
              </h2>

              <p>
                {selectedBatch
                  ? "Select a student to enter or update marks."
                  : "Choose a batch to manage student results."}
              </p>
            </div>

            {selectedBatch && (
              <button
                className={styles.secondary}
                onClick={() => setSelectedBatch(null)}
              >
                All Batches
              </button>
            )}
          </div>

          {!selectedBatch ? (
            <div className={styles.examGrid}>
              {batches.map((batch) => {
                const count = students.filter(
                  (s) => studentBelongsToBatch(s, batch)
                ).length;

                const resultCount = results.filter(
                  (r) => r.batchId === batch.id
                ).length;

                return (
                  <article
                    className={styles.batchCard}
                    key={batch.id}
                  >
                    <Users size={25} />

                    <h3>{batch.name}</h3>

                    <p>
                      {count} students · {resultCount} result records
                    </p>

                    <button
                      className={styles.primary}
                      onClick={() => setSelectedBatch(batch)}
                    >
                      View Details
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Admission No.</th>
                    <th>Exam</th>
                    <th>Result Date</th>
                    <th>Marks</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {students
                    .filter(
                      (s) => studentBelongsToBatch(s, selectedBatch)
                    )
                    .map((student) =>
                      exams
                        .filter(
                          (e) => e.batchId === selectedBatch.id
                        )
                        .map((exam) => {
                          const result = results.find(
                            (r) =>
                              r.examId === exam.id &&
                              r.studentId === student.id
                          );

                          return (
                            <tr key={`${student.id}-${exam.id}`}>
                              <td>{student.name}</td>

                              <td>
                                {student.admissionNo || "—"}
                              </td>

                              <td>{exam.name}</td>

                              <td>{result?.date || "—"}</td>

                              <td>
                                {result
                                  ? `${result.marks}/${result.totalMarks}`
                                  : "Not entered"}
                              </td>

                              <td>
                                <button
                                  className={styles.tableAction}
                                  onClick={() =>
                                    openResult(exam, student)
                                  }
                                >
                                  {result
                                    ? "Edit Marks"
                                    : "Enter Marks"}
                                </button>
                              </td>
                            </tr>
                          );
                        })
                    )}
                </tbody>
              </table>

              {students.filter(
                (s) => studentBelongsToBatch(s, selectedBatch)
              ).length === 0 && (
                <p className={styles.empty}>
                  No students are assigned to this batch.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* PERFORMANCE */}
      {tab === "performance" && (
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2>Student Performance</h2>
              <p>
                Performance is calculated from the same saved result records.
              </p>
            </div>
          </div>

          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Batch</th>
                  <th>Exams</th>
                  <th>Average</th>
                  <th>Grade</th>
                  <th>History</th>
                </tr>
              </thead>

              <tbody>
                {students.map((student) => {
                  const records = results.filter(
                    (r) => r.studentId === student.id
                  );

                  const average = records.length
                    ? records.reduce(
                        (sum, r) =>
                          sum + percentage(r.marks, r.totalMarks),
                        0
                      ) / records.length
                    : 0;

                  return (
                    <tr key={student.id}>
                      <td>{student.name}</td>
                      <td>{student.batchName}</td>
                      <td>{records.length}</td>

                      <td>
                        {records.length
                          ? `${average.toFixed(1)}%`
                          : "—"}
                      </td>

                      <td>
                        {records.length
                          ? grade(average)
                          : "—"}
                      </td>

                      <td>
                        <button
                          className={styles.tableAction}
                          onClick={() => setSelectedStudent(student)}
                        >
                          View Profile
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* STUDENT PROFILE POPUP */}
      {selectedStudent && (
        <div
          className={styles.overlay}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedStudent(null);
            }
          }}
        >
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-profile-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHead}>
              <div>
                <span className={styles.eyebrow}>
                  STUDENT PERFORMANCE PROFILE
                </span>

                <h2 id="student-profile-title">
                  {selectedStudent.name}
                </h2>

                <p>
                  {selectedStudent.admissionNo || "No Admission Number"}
                  {" · "}
                  {selectedStudent.batchName}
                </p>
              </div>

              <button
                type="button"
                className={styles.iconButton}
                onClick={() => setSelectedStudent(null)}
                aria-label="Close student profile"
              >
                <X size={20} />
              </button>
            </div>

            {(() => {
              const records = results.filter(
                (r) => r.studentId === selectedStudent.id
              );

              const average = records.length
                ? records.reduce(
                    (sum, r) =>
                      sum + percentage(r.marks, r.totalMarks),
                    0
                  ) / records.length
                : 0;

              const passed = records.filter((r) => {
                const exam = exams.find(
                  (e) => e.id === r.examId
                );

                return exam
                  ? r.marks >= exam.passingMarks
                  : false;
              }).length;

              const failed = records.length - passed;

              return (
                <>
                  <div className={styles.stats}>
                    <article>
                      <ClipboardList />
                      <span>Total Exams</span>
                      <strong>{records.length}</strong>
                    </article>

                    <article>
                      <TrendingUp />
                      <span>Average</span>
                      <strong>
                        {records.length
                          ? `${average.toFixed(1)}%`
                          : "—"}
                      </strong>
                    </article>

                    <article>
                      <Award />
                      <span>Overall Grade</span>
                      <strong>
                        {records.length ? grade(average) : "—"}
                      </strong>
                    </article>

                    <article>
                      <Users />
                      <span>Pass / Fail</span>
                      <strong>
                        {passed} / {failed}
                      </strong>
                    </article>
                  </div>

                  <div className={styles.profilePanel}>
                    <div className={styles.panelHead}>
                      <div>
                        <h3>Examination History</h3>
                        <p>
                          Complete marks and performance records.
                        </p>
                      </div>
                    </div>

                    {records.length > 0 ? (
                      <div className={styles.tableWrap}>
                        <table>
                          <thead>
                            <tr>
                              <th>Examination</th>
                              <th>Date</th>
                              <th>Marks</th>
                              <th>Percentage</th>
                              <th>Grade</th>
                              <th>Status</th>
                            </tr>
                          </thead>

                          <tbody>
                            {records.map((record) => {
                              const exam = exams.find(
                                (e) => e.id === record.examId
                              );

                              const pct = percentage(
                                record.marks,
                                record.totalMarks
                              );

                              const isPassed = exam
                                ? record.marks >= exam.passingMarks
                                : false;

                              return (
                                <tr key={record.id}>
                                  <td>
                                    {exam?.name || "Examination"}
                                    <small>
                                      {exam?.subject || ""}
                                    </small>
                                  </td>

                                  <td>{record.date}</td>

                                  <td>
                                    {record.marks}/{record.totalMarks}
                                  </td>

                                  <td>{pct.toFixed(1)}%</td>
                                  <td>{grade(pct)}</td>
                                  <td>{isPassed ? "Pass" : "Fail"}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className={styles.empty}>
                        <ClipboardList size={30} />
                        <h3>No Examination Records</h3>
                        <p>
                          Results will appear here after marks are entered.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className={styles.modalActions}>
                    <button
                      type="button"
                      className={styles.secondary}
                      onClick={() => setSelectedStudent(null)}
                    >
                      Close Profile
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* CREATE / EDIT EXAM MODAL */}
      {examModal && (
        <div className={styles.overlay}>
          <form
            className={styles.modal}
            onSubmit={saveExam}
          >
            <div className={styles.modalHead}>
              <div>
                <h2>
                  {editingExam
                    ? "Edit Examination"
                    : "Create Examination"}
                </h2>
                <p>Enter examination details below.</p>
              </div>

              <button
                type="button"
                onClick={() => setExamModal(false)}
              >
                <X />
              </button>
            </div>

            <label>
              Examination Name
              <input
                required
                value={examForm.name}
                onChange={(e) =>
                  setExamForm({
                    ...examForm,
                    name: e.target.value,
                  })
                }
                placeholder="e.g. First Internal Assessment"
              />
            </label>

            <div className={styles.formGrid}>
              <label>
                Exam Mode
                <select
                  value={examForm.mode}
                  onChange={(e) =>
                    setExamForm({
                      ...examForm,
                      mode: e.target.value as "Online" | "Offline",
                    })
                  }
                >
                  <option>Offline</option>
                  <option>Online</option>
                </select>
              </label>

              <label>
                Batch
                <select
                  required
                  value={examForm.batchId}
                  onChange={(e) =>
                    setExamForm({
                      ...examForm,
                      batchId: e.target.value,
                    })
                  }
                >
                  <option value="">Select batch</option>

                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Subject
                <input
                  required
                  value={examForm.subject}
                  onChange={(e) =>
                    setExamForm({
                      ...examForm,
                      subject: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Exam Date
                <input
                  required
                  type="date"
                  value={examForm.examDate}
                  onChange={(e) =>
                    setExamForm({
                      ...examForm,
                      examDate: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Total Marks
                <input
                  required
                  type="number"
                  min="1"
                  value={examForm.totalMarks}
                  onChange={(e) =>
                    setExamForm({
                      ...examForm,
                      totalMarks: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Passing Marks
                <input
                  required
                  type="number"
                  min="0"
                  value={examForm.passingMarks}
                  onChange={(e) =>
                    setExamForm({
                      ...examForm,
                      passingMarks: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Duration (minutes)
                <input
                  type="number"
                  min="0"
                  value={examForm.duration}
                  onChange={(e) =>
                    setExamForm({
                      ...examForm,
                      duration: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Status
                <select
                  value={examForm.status}
                  onChange={(e) =>
                    setExamForm({
                      ...examForm,
                      status: e.target.value,
                    })
                  }
                >
                  <option>Scheduled</option>
                  <option>Ongoing</option>
                  <option>Completed</option>
                  <option>Cancelled</option>
                </select>
              </label>
            </div>

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.secondary}
                onClick={() => setExamModal(false)}
              >
                Cancel
              </button>

              <button
                className={styles.primary}
                type="submit"
              >
                Save Examination
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD QUESTION PAPER / ANY FILE MODAL */}
      {paperModal && selectedExam && (
        <div className={styles.overlay}>
          <form
            className={styles.modal}
            onSubmit={addPaper}
            onDragEnter={(e) => {
              e.preventDefault();
              e.stopPropagation();

              if (!paperSaving) {
                setPaperDragActive(true);
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();

              if (!paperSaving) {
                setPaperDragActive(true);
              }
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();

              if (e.currentTarget === e.target) {
                setPaperDragActive(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();

              setPaperDragActive(false);

              if (!paperSaving) {
                selectQuestionPaperFile(
                  e.dataTransfer.files?.[0]
                );
              }
            }}
          >
            <div className={styles.modalHead}>
              <div>
                <h2>Add Question Paper</h2>
                <p>{selectedExam.name}</p>
              </div>

              <button
                type="button"
                disabled={paperSaving}
                onClick={() => {
                  setPaperModal(false);
                  setPaperDragActive(false);
                }}
              >
                <X />
              </button>
            </div>

            <label>
              Paper Title
              <input
                required
                value={paperForm.title}
                onChange={(e) =>
                  setPaperForm({
                    ...paperForm,
                    title: e.target.value,
                  })
                }
                placeholder="Enter file title"
              />
            </label>

            <div
              style={{
                border: paperDragActive
                  ? "2px dashed #2563eb"
                  : "2px dashed #cbd5e1",
                background: paperDragActive
                  ? "#eff6ff"
                  : "#f8fafc",
                borderRadius: "12px",
                padding: "24px 16px",
                textAlign: "center",
                transition: "all 0.2s ease",
              }}
            >
              <Upload
                size={30}
                style={{
                  margin: "0 auto 10px",
                  color: "#2563eb",
                }}
              />

              <strong
                style={{
                  display: "block",
                  marginBottom: "6px",
                }}
              >
                {paperDragActive
                  ? "Drop your file here"
                  : "Drag & drop your file"}
              </strong>

              <p
                style={{
                  margin: "0 0 12px",
                  color: "#64748b",
                }}
              >
                Or choose any file from your computer
              </p>

              <input
                type="file"
                accept="*/*"
                disabled={paperSaving}
                onChange={(e) => {
                  selectQuestionPaperFile(
                    e.currentTarget.files?.[0]
                  );
                  e.currentTarget.value = "";
                }}
                style={{
                  display: "block",
                  width: "100%",
                  maxWidth: "100%",
                  fontSize: "13px",
                }}
              />

              <small
                style={{
                  display: "block",
                  marginTop: "10px",
                  color: "#64748b",
                }}
              >
                Any file type is allowed
              </small>
            </div>

            {paperForm.file && (
              <div
                style={{
                  marginTop: "12px",
                  padding: "10px 12px",
                  border: "1px solid #dbeafe",
                  borderRadius: "9px",
                  background: "#eff6ff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                }}
              >
                <span
                  style={{
                    minWidth: 0,
                    overflowWrap: "anywhere",
                  }}
                >
                  <strong
                    style={{
                      display: "block",
                      fontSize: "13px",
                    }}
                  >
                    {paperForm.file.name}
                  </strong>

                  <small style={{ color: "#64748b" }}>
                    {(paperForm.file.size / (1024 * 1024)).toFixed(2)} MB
                  </small>
                </span>

                <button
                  type="button"
                  disabled={paperSaving}
                  onClick={() =>
                    setPaperForm((current) => ({
                      ...current,
                      file: null,
                    }))
                  }
                  aria-label="Remove selected file"
                  style={{
                    border: 0,
                    background: "transparent",
                    cursor: "pointer",
                    color: "#dc2626",
                    flexShrink: 0,
                  }}
                >
                  <X size={17} />
                </button>
              </div>
            )}

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.secondary}
                disabled={paperSaving}
                onClick={() => {
                  setPaperModal(false);
                  setPaperDragActive(false);
                }}
              >
                Cancel
              </button>

              <button
                className={styles.primary}
                type="submit"
                disabled={paperSaving}
              >
                <Upload size={15} />
                {paperSaving ? "Uploading..." : "Save File"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ENTER / EDIT RESULT MODAL */}
      {resultModal && selectedExam && selectedStudent && (
        <div className={styles.overlay}>
          <form
            className={styles.modal}
            onSubmit={saveResult}
          >
            <div className={styles.modalHead}>
              <div>
                <h2>Enter Student Result</h2>
                <p>
                  {selectedStudent.name} · {selectedExam.name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setResultModal(false)}
              >
                <X />
              </button>
            </div>

            <label>
              Result Date
              <input
                type="date"
                required
                value={resultForm.date}
                onChange={(e) =>
                  setResultForm({
                    ...resultForm,
                    date: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Marks Obtained (out of {selectedExam.totalMarks})
              <input
                type="number"
                required
                min="0"
                max={selectedExam.totalMarks}
                step="0.01"
                value={resultForm.marks}
                onChange={(e) =>
                  setResultForm({
                    ...resultForm,
                    marks: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Remarks
              <textarea
                value={resultForm.remarks}
                onChange={(e) =>
                  setResultForm({
                    ...resultForm,
                    remarks: e.target.value,
                  })
                }
                rows={3}
              />
            </label>

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.secondary}
                onClick={() => setResultModal(false)}
              >
                Cancel
              </button>

              <button
                className={styles.primary}
                type="submit"
              >
                Save Result
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
