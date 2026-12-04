"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Download,
  FileQuestion,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  X,
} from "lucide-react";

import {
  ActionButton,
  AdaptiveSheet,
  AdminTabPanel,
  AdminWorkspace,
  EmptyState,
  FilterBar,
  KpiStrip,
  PageToolbar,
  SegmentedTabs,
  StatusIndicator,
  UnderlineTabs,
  useAdminConfirm,
  useAdminToast,
} from "@/components/admin/ui";
import type { KpiItem, TabOption } from "@/components/admin/ui";

/* =====================================================
   TYPES & STORAGE CONSTANTS
===================================================== */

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
type ModeFilter = "All" | "Offline" | "Online";

const MAX_PAPER_FILE_BYTES = 15 * 1024 * 1024;

const INPUT_CLASS =
  "h-[42px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const TEXTAREA_CLASS =
  "w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2.5 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";

const LABEL_CLASS =
  "flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)]";

/* =====================================================
   HELPERS (PRESERVED EXACTLY)
===================================================== */

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to read file."));
      }
    };
    reader.onerror = () => reject(reader.error || new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

function percentage(marks: number, total: number) {
  return total > 0 ? (marks / total) * 100 : 0;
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

function formatDate(value?: string): string {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getExamStatusTone(
  status?: string
): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "Completed") return "success";
  if (status === "Ongoing") return "warning";
  if (status === "Cancelled") return "danger";
  if (status === "Scheduled") return "info";
  return "neutral";
}

function normalizeBatchId(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  return raw.startsWith("BAT-") ? raw : `BAT-${raw}`;
}

function normalizeStudentId(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  return raw.startsWith("STU-") ? raw : `STU-${raw}`;
}

function studentBelongsToBatch(student: Student, batch: Batch): boolean {
  const normalize = (value: unknown) =>
    String(value ?? "")
      .trim()
      .replace(/\s+/g, " ")
      .toLocaleLowerCase();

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

/* =====================================================
   MAIN MODULE
===================================================== */

export default function ExaminationResultsModule() {
  const toast = useAdminToast();
  const confirm = useAdminConfirm();

  const [tab, setTab] = useState<Tab>("exams");

  const [exams, setExams] = useState<Exam[]>([]);
  const [papers, setPapers] = useState<QuestionPaper[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("All");
  const [resultExamFilter, setResultExamFilter] = useState("All");

  const [examModal, setExamModal] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [examFormError, setExamFormError] = useState("");

  const [paperModal, setPaperModal] = useState(false);
  const [paperTargetExam, setPaperTargetExam] = useState<Exam | null>(null);
  const [paperSaving, setPaperSaving] = useState(false);
  const [paperDragActive, setPaperDragActive] = useState(false);
  const [paperFormError, setPaperFormError] = useState("");

  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);
  const [profileStudent, setProfileStudent] = useState<Student | null>(null);

  const [resultModal, setResultModal] = useState(false);
  const [resultTarget, setResultTarget] = useState<{
    exam: Exam;
    student: Student;
  } | null>(null);
  const [resultFormError, setResultFormError] = useState("");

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

  /* =====================================================
     DATABASE SYNC & LOADERS
  ===================================================== */

  const loadStudentsAndBatches = useCallback(async () => {
    const normalize = (value: unknown) =>
      String(value ?? "")
        .trim()
        .replace(/\s+/g, " ")
        .toLocaleLowerCase();

    try {
      const [batchesRes, studentsRes] = await Promise.all([
        fetch("/api/admin/batches", { cache: "no-store" }),
        fetch("/api/admin/students", { cache: "no-store" }),
      ]);

      const batchesJson = await batchesRes.json();
      const studentsJson = await studentsRes.json();

      const uniqueBatches = new Map<string, Batch>();
      ((batchesJson.batches || []) as Record<string, unknown>[]).forEach((row) => {
        const status = normalize(row.status || "active");
        if (["inactive", "archived", "deleted", "suspended"].includes(status))
          return;
        const id = normalizeBatchId(row.id);
        const name = String(row.name || row.batchName || row.title || "").trim();
        if (!id || !name) return;
        const normalizedName = normalize(name);
        if (!uniqueBatches.has(normalizedName)) {
          uniqueBatches.set(normalizedName, { id, name });
        }
      });

      const batchList = Array.from(uniqueBatches.values()).sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
      );
      setBatches(batchList);

      const batchById = new Map(batchList.map((b) => [b.id, b]));
      const batchByName = new Map(
        batchList.map((b) => [normalize(b.name), b])
      );

      const studentList: Student[] = (
        (studentsJson.students || []) as Record<string, unknown>[]
      )
        .filter((student) => {
          const status = normalize(student.status || "active");
          return !["deleted", "archived", "inactive", "suspended"].includes(
            status
          );
        })
        .map((student) => {
          const rawBatchId = normalizeBatchId(
            student.batch_id ?? student.batchId
          );
          const rawBatchName = String(
            student.batch_name || student.batchName || student.classBatch || ""
          ).trim();

          const matchedBatch =
            (rawBatchId ? batchById.get(rawBatchId) : undefined) ||
            (rawBatchName
              ? batchByName.get(normalize(rawBatchName))
              : undefined);

          const fullName = String(
            student.full_name ||
              student.name ||
              [student.first_name, student.middle_name, student.last_name]
                .filter(Boolean)
                .join(" ") ||
              "Unnamed student"
          ).trim();

          return {
            id: normalizeStudentId(student.id),
            name: fullName,
            admissionNo: String(
              student.admission_no || student.admissionNo || ""
            ),
            batchId: matchedBatch?.id || rawBatchId,
            batchName:
              matchedBatch?.name || rawBatchName || "Unassigned",
          };
        })
        .filter((s) => Boolean(s.id));

      setStudents(studentList);
    } catch {
      setBatches([]);
      setStudents([]);
    }
  }, []);

  const loadExamData = useCallback(async () => {
    const response = await fetch("/api/admin/exams", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) {
      throw new Error(json?.error || "Failed to load examination data.");
    }
    setExams((json.exams || []) as Exam[]);
    setPapers((json.papers || []) as QuestionPaper[]);
    setResults((json.results || []) as Result[]);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadExamData(), loadStudentsAndBatches()]);
    } catch (error) {
      toast.error(
        "Load failed",
        error instanceof Error ? error.message : "Unable to load examinations."
      );
    } finally {
      setLoading(false);
    }
  }, [loadExamData, loadStudentsAndBatches, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const syncData = () => {
      void loadStudentsAndBatches();
    };
    window.addEventListener("studentflow-data", syncData);
    window.addEventListener("focus", syncData);
    return () => {
      window.removeEventListener("studentflow-data", syncData);
      window.removeEventListener("focus", syncData);
    };
  }, [loadStudentsAndBatches]);

  /* =====================================================
     DERIVED DATA & KPIs
  ===================================================== */

  const overallAverage = useMemo(() => {
    if (results.length === 0) return 0;
    const sum = results.reduce(
      (acc, r) => acc + percentage(r.marks, r.totalMarks),
      0
    );
    return sum / results.length;
  }, [results]);

  const kpiItems: KpiItem[] = useMemo(() => {
    const scheduled = exams.filter((e) => e.status === "Scheduled").length;
    return [
      {
        id: "exams",
        label: "Total exams",
        value: exams.length,
        hint: `${scheduled} scheduled`,
        icon: <ClipboardList className="h-4 w-4" />,
        tone: "default",
      },
      {
        id: "papers",
        label: "Question papers",
        value: papers.length,
        hint: "Attached exam files",
        icon: <FileQuestion className="h-4 w-4" />,
        tone: "accent",
      },
      {
        id: "results",
        label: "Results entered",
        value: results.length,
        hint:
          results.length > 0
            ? `${overallAverage.toFixed(1)}% overall average`
            : "No scores recorded yet",
        icon: <Award className="h-4 w-4" />,
        tone: "success",
      },
      {
        id: "students",
        label: "Students",
        value: students.length,
        hint: `Across ${batches.length} active batch${batches.length === 1 ? "" : "es"}`,
        icon: <Users className="h-4 w-4" />,
        tone: "default",
      },
    ];
  }, [exams, papers.length, results.length, overallAverage, students.length, batches.length]);

  const sectionTabs: TabOption<Tab>[] = useMemo(
    () => [
      {
        id: "exams",
        label: "Exams",
        count: exams.length,
        icon: <ClipboardList className="h-4 w-4" />,
      },
      {
        id: "questions",
        label: "Question Papers",
        count: papers.length,
        icon: <FileQuestion className="h-4 w-4" />,
      },
      {
        id: "results",
        label: "Results",
        count: results.length,
        icon: <Award className="h-4 w-4" />,
      },
      {
        id: "performance",
        label: "Performance",
        count: students.length,
        icon: <TrendingUp className="h-4 w-4" />,
      },
    ],
    [exams.length, papers.length, results.length, students.length]
  );

  const modeTabs: TabOption<ModeFilter>[] = useMemo(
    () => [
      { id: "All", label: "All", count: exams.length },
      {
        id: "Offline",
        label: "Offline",
        count: exams.filter((e) => e.mode === "Offline").length,
      },
      {
        id: "Online",
        label: "Online",
        count: exams.filter((e) => e.mode === "Online").length,
      },
    ],
    [exams]
  );

  const filteredExams = useMemo(() => {
    const query = search.toLowerCase().trim();
    return exams.filter((exam) => {
      const matchesMode = modeFilter === "All" || exam.mode === modeFilter;
      const matchesQuery =
        !query ||
        [exam.name, exam.subject, exam.batchName, exam.mode, exam.status].some(
          (value) => value.toLowerCase().includes(query)
        );
      return matchesMode && matchesQuery;
    });
  }, [exams, search, modeFilter]);

  const filteredQuestionExams = useMemo(() => {
    const query = search.toLowerCase().trim();
    if (!query) return exams;
    return exams.filter((exam) => {
      const examPapers = papers.filter((p) => p.examId === exam.id);
      return (
        [exam.name, exam.subject, exam.batchName].some((v) =>
          v.toLowerCase().includes(query)
        ) ||
        examPapers.some((p) =>
          [p.title, p.fileName].some((v) => v.toLowerCase().includes(query))
        )
      );
    });
  }, [exams, papers, search]);

  const batchResultRows = useMemo(() => {
    if (!selectedBatch) return [];
    const query = search.toLowerCase().trim();
    const batchStudents = students.filter((s) =>
      studentBelongsToBatch(s, selectedBatch)
    );
    const batchExams = exams.filter(
      (e) =>
        e.batchId === selectedBatch.id &&
        (resultExamFilter === "All" || e.id === resultExamFilter)
    );

    const rows: { student: Student; exam: Exam; result?: Result }[] = [];
    batchStudents.forEach((student) => {
      batchExams.forEach((exam) => {
        if (
          query &&
          ![student.name, student.admissionNo, exam.name, exam.subject].some(
            (v) => v.toLowerCase().includes(query)
          )
        ) {
          return;
        }
        const result = results.find(
          (r) => r.examId === exam.id && r.studentId === student.id
        );
        rows.push({ student, exam, result });
      });
    });
    return rows;
  }, [selectedBatch, students, exams, results, search, resultExamFilter]);

  const filteredPerformanceStudents = useMemo(() => {
    const query = search.toLowerCase().trim();
    if (!query) return students;
    return students.filter((s) =>
      [s.name, s.admissionNo, s.batchName].some((v) =>
        v.toLowerCase().includes(query)
      )
    );
  }, [students, search]);

  /* =====================================================
     HANDLERS
  ===================================================== */

  function openNewExam() {
    setEditingExam(null);
    setExamFormError("");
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
    setExamFormError("");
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

  async function saveExam(e: React.FormEvent) {
    e.preventDefault();
    const batch = batches.find((b) => b.id === examForm.batchId);
    const total = Number(examForm.totalMarks);
    const passing = Number(examForm.passingMarks);

    if (!examForm.name.trim() || !examForm.subject.trim() || !batch) {
      setExamFormError("Exam name, subject, and batch are required.");
      return;
    }

    if (total <= 0 || passing < 0 || passing > total) {
      setExamFormError("Please enter valid total and passing marks.");
      return;
    }

    try {
      const payload = {
        id: editingExam?.id,
        kind: "exam",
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
      };

      const response = await fetch("/api/admin/exams", {
        method: editingExam ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to save examination.");
      }

      await loadExamData();
      setExamModal(false);
      toast.success(
        editingExam ? "Examination updated" : "Examination created",
        `"${payload.name}" saved for ${payload.batchName}.`
      );
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Failed to save examination.";
      setExamFormError(msg);
      toast.error("Save failed", msg);
    }
  }

  async function deleteExam(exam: Exam) {
    const confirmed = await confirm({
      title: `Delete "${exam.name}"?`,
      description:
        "This examination along with its linked question papers and entered results will be permanently removed from the database.",
      confirmLabel: "Delete Exam",
      cancelLabel: "Cancel",
      tone: "danger",
    });

    if (!confirmed) return;

    try {
      const response = await fetch(
        `/api/admin/exams?kind=exam&id=${encodeURIComponent(exam.id)}`,
        { method: "DELETE" }
      );
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to delete examination.");
      }
      await loadExamData();
      if (paperTargetExam?.id === exam.id) {
        setPaperTargetExam(null);
      }
      toast.success("Examination deleted", `"${exam.name}" was removed.`);
    } catch (error) {
      toast.error(
        "Delete failed",
        error instanceof Error ? error.message : "Failed to delete examination."
      );
    }
  }

  function openPaperUpload(exam: Exam) {
    setPaperTargetExam(exam);
    setPaperForm({ title: "", file: null });
    setPaperFormError("");
    setPaperDragActive(false);
    setPaperModal(true);
  }

  function selectQuestionPaperFile(file?: File) {
    if (!file) return;
    if (file.size > MAX_PAPER_FILE_BYTES) {
      setPaperFormError("Question paper file must be 15 MB or smaller.");
      return;
    }
    setPaperFormError("");
    setPaperForm((current) => ({ ...current, file }));
  }

  async function addPaper(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (paperSaving) return;

    const exam = paperTargetExam;
    const file = paperForm.file;
    const title = paperForm.title.trim();

    if (!exam || !title || !file) {
      setPaperFormError("Please enter a paper title and select a file.");
      return;
    }

    setPaperSaving(true);
    setPaperFormError("");

    try {
      const fileData = await readFileAsDataUrl(file);
      const response = await fetch("/api/admin/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "paper",
          examId: exam.id,
          title,
          fileName: file.name || "paper.pdf",
          fileType: file.type || "application/pdf",
          fileData,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Unable to upload file.");
      }

      await loadExamData();
      setPaperForm({ title: "", file: null });
      setPaperModal(false);
      setPaperDragActive(false);
      toast.success(
        "Question paper uploaded",
        `"${title}" attached to ${exam.name}.`
      );
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Unable to upload file.";
      setPaperFormError(msg);
      toast.error("Upload failed", msg);
    } finally {
      setPaperSaving(false);
    }
  }

  async function downloadPaper(paper: QuestionPaper) {
    try {
      const response = await fetch(
        `/api/admin/exams?paperId=${encodeURIComponent(paper.id)}`,
        { cache: "no-store" }
      );
      const json = await response.json();
      if (!response.ok || !json.fileData) {
        toast.warning(
          "File unavailable",
          json?.error || "This file was not found in database storage."
        );
        return;
      }

      const anchor = document.createElement("a");
      anchor.href = String(json.fileData);
      anchor.download = String(json.fileName || paper.fileName || "paper.pdf");
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (error) {
      toast.error(
        "Download failed",
        error instanceof Error ? error.message : "Unable to download file."
      );
    }
  }

  async function removePaper(paper: QuestionPaper) {
    const confirmed = await confirm({
      title: `Delete "${paper.title}"?`,
      description: "This attached question paper file will be permanently removed.",
      confirmLabel: "Delete File",
      cancelLabel: "Cancel",
      tone: "danger",
    });

    if (!confirmed) return;

    try {
      const response = await fetch(
        `/api/admin/exams?kind=paper&id=${encodeURIComponent(paper.id)}`,
        { method: "DELETE" }
      );
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to delete file.");
      }
      await loadExamData();
      toast.success("File deleted", `"${paper.title}" was removed.`);
    } catch (error) {
      toast.error(
        "Delete failed",
        error instanceof Error ? error.message : "Failed to delete file."
      );
    }
  }

  function openResult(exam: Exam, student: Student) {
    const existing = results.find(
      (r) => r.examId === exam.id && r.studentId === student.id
    );

    setResultTarget({ exam, student });
    setResultFormError("");
    setResultForm({
      examId: exam.id,
      studentId: student.id,
      date: existing?.date || new Date().toISOString().slice(0, 10),
      marks: existing ? String(existing.marks) : "",
      remarks: existing?.remarks || "",
    });
    setResultModal(true);
  }

  async function saveResult(e: React.FormEvent) {
    e.preventDefault();
    const exam = exams.find((x) => x.id === resultForm.examId);
    const student = students.find((x) => x.id === resultForm.studentId);
    const marks = Number(resultForm.marks);

    if (!exam || !student || resultForm.marks === "") {
      setResultFormError("Select an exam and student, then enter marks.");
      return;
    }

    if (marks < 0 || marks > exam.totalMarks) {
      setResultFormError(`Marks must be between 0 and ${exam.totalMarks}.`);
      return;
    }

    try {
      const response = await fetch("/api/admin/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "result",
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
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to save result.");
      }

      await loadExamData();
      setResultModal(false);
      toast.success(
        "Result saved",
        `${student.name}: ${marks}/${exam.totalMarks} (${percentage(
          marks,
          exam.totalMarks
        ).toFixed(1)}%).`
      );
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Failed to save result.";
      setResultFormError(msg);
      toast.error("Save failed", msg);
    }
  }

  // Live auto-calculated preview for Result Entry Sheet
  const liveMarksPreview = useMemo(() => {
    if (!resultTarget || resultForm.marks === "") return null;
    const numeric = Number(resultForm.marks);
    if (!Number.isFinite(numeric)) return null;
    const pct = percentage(numeric, resultTarget.exam.totalMarks);
    const isPassed = numeric >= resultTarget.exam.passingMarks;
    return { pct, letter: grade(pct), isPassed };
  }, [resultTarget, resultForm.marks]);

  const batchExamsForSelected = useMemo(
    () =>
      selectedBatch
        ? exams.filter((e) => e.batchId === selectedBatch.id)
        : [],
    [selectedBatch, exams]
  );

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Examination & Results"
        subtitle="Schedule exams, attach question papers, record student marks, and track performance."
        actions={
          <>
            <ActionButton
              variant="secondary"
              type="button"
              onClick={() => void load()}
              disabled={loading}
              icon={
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
              }
            >
              Refresh
            </ActionButton>
            <ActionButton
              variant="primary"
              type="button"
              onClick={openNewExam}
              icon={<Plus className="h-4 w-4" />}
            >
              Create Exam
            </ActionButton>
          </>
        }
      />

      <KpiStrip items={kpiItems} columns={4} />

      <UnderlineTabs
        tabs={sectionTabs}
        active={tab}
        onChange={(next) => {
          setTab(next);
          setSearch("");
          if (next === "results") {
            setSelectedBatch(null);
            setResultExamFilter("All");
          }
        }}
        layoutId="sa-exam-section-tab"
      />

      <div className="flex flex-1 flex-col bg-[var(--sa-surface)]">
        <AdminTabPanel tabKey={tab}>
          {loading ? (
            <div className="divide-y divide-[var(--sa-border)]">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-4 px-4 py-3.5 md:px-5"
                >
                  <div className="space-y-2">
                    <div className="sa-skeleton h-3.5 w-44 rounded" />
                    <div className="sa-skeleton h-3 w-28 rounded" />
                  </div>
                  <div className="sa-skeleton h-8 w-24 rounded-lg" />
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* =====================================================
                  TAB 1: EXAMS SCHEDULE
              ===================================================== */}
              {tab === "exams" && (
                <>
                  <FilterBar
                    search={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Search exams, subject, batch..."
                    filters={
                      <SegmentedTabs
                        options={modeTabs}
                        value={modeFilter}
                        onChange={setModeFilter}
                        layoutId="sa-exam-mode-filter"
                      />
                    }
                    rightSlot={
                      <span>
                        <strong className="sa-num font-semibold text-[var(--sa-text)]">
                          {filteredExams.length}
                        </strong>{" "}
                        {filteredExams.length === 1 ? "exam" : "exams"}
                      </span>
                    }
                  />

                  {filteredExams.length === 0 ? (
                    <EmptyState
                      icon={<ClipboardList className="h-5 w-5" />}
                      title={
                        search || modeFilter !== "All"
                          ? "No matching examinations"
                          : "No examinations scheduled yet"
                      }
                      description={
                        search || modeFilter !== "All"
                          ? "Try clearing your search or switching exam mode."
                          : "Create your first online or offline examination to attach question papers and enter marks."
                      }
                      action={
                        search || modeFilter !== "All" ? (
                          <ActionButton
                            variant="secondary"
                            type="button"
                            onClick={() => {
                              setSearch("");
                              setModeFilter("All");
                            }}
                          >
                            Clear filters
                          </ActionButton>
                        ) : (
                          <ActionButton
                            variant="primary"
                            type="button"
                            onClick={openNewExam}
                            icon={<Plus className="h-4 w-4" />}
                          >
                            Create Exam
                          </ActionButton>
                        )
                      }
                    />
                  ) : (
                    <>
                      {/* Desktop Table */}
                      <div className="hidden w-full overflow-x-auto md:block">
                        <table className="w-full border-collapse text-left">
                          <thead>
                            <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[11.5px] font-semibold text-[var(--sa-text-muted)]">
                              <th className="py-2.5 pl-5 pr-3">Examination</th>
                              <th className="px-3 py-2.5">Subject & batch</th>
                              <th className="px-3 py-2.5">Date</th>
                              <th className="px-3 py-2.5 text-right">
                                Marks (Pass)
                              </th>
                              <th className="px-3 py-2.5 text-right">
                                Duration
                              </th>
                              <th className="px-3 py-2.5">Status</th>
                              <th className="py-2.5 pl-3 pr-5 text-right">
                                Actions
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--sa-border)]">
                            {filteredExams.map((exam) => (
                              <tr
                                key={exam.id}
                                className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                              >
                                <td className="py-3 pl-5 pr-3">
                                  <div className="text-[13.5px] font-semibold text-[var(--sa-text)]">
                                    {exam.name}
                                  </div>
                                  <div className="text-[12px] text-[var(--sa-text-muted)]">
                                    {exam.mode} exam
                                  </div>
                                </td>
                                <td className="px-3 py-3 text-[13px]">
                                  <div className="font-medium text-[var(--sa-text)]">
                                    {exam.subject}
                                  </div>
                                  <div className="text-[12px] text-[var(--sa-text-muted)]">
                                    {exam.batchName}
                                  </div>
                                </td>
                                <td className="sa-num px-3 py-3 whitespace-nowrap text-[12.5px] text-[var(--sa-text-secondary)]">
                                  {formatDate(exam.examDate)}
                                </td>
                                <td className="sa-num px-3 py-3 text-right text-[13px] font-medium text-[var(--sa-text)]">
                                  {exam.totalMarks}{" "}
                                  <span className="text-[12px] text-[var(--sa-text-muted)]">
                                    ({exam.passingMarks})
                                  </span>
                                </td>
                                <td className="sa-num px-3 py-3 text-right text-[12.5px] text-[var(--sa-text-secondary)]">
                                  {exam.duration} min
                                </td>
                                <td className="px-3 py-3">
                                  <StatusIndicator
                                    label={exam.status}
                                    tone={getExamStatusTone(exam.status)}
                                  />
                                </td>
                                <td className="py-3 pl-3 pr-5 text-right">
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <ActionButton
                                      variant="ghost"
                                      type="button"
                                      onClick={() => openPaperUpload(exam)}
                                      icon={<Upload className="h-3.5 w-3.5" />}
                                    >
                                      Paper
                                    </ActionButton>
                                    <ActionButton
                                      variant="secondary"
                                      type="button"
                                      onClick={() => {
                                        const match =
                                          batches.find(
                                            (b) => b.id === exam.batchId
                                          ) || {
                                            id: exam.batchId,
                                            name: exam.batchName,
                                          };
                                        setSelectedBatch(match);
                                        setResultExamFilter(exam.id);
                                        setTab("results");
                                      }}
                                      icon={<Award className="h-3.5 w-3.5" />}
                                    >
                                      Marks
                                    </ActionButton>
                                    <button
                                      type="button"
                                      aria-label={`Edit ${exam.name}`}
                                      onClick={() => openEditExam(exam)}
                                      className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-text)]"
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Delete ${exam.name}`}
                                      onClick={() => void deleteExam(exam)}
                                      className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile Exam Cards */}
                      <div className="divide-y divide-[var(--sa-border)] md:hidden">
                        {filteredExams.map((exam) => (
                          <article
                            key={exam.id}
                            className="flex flex-col gap-3 px-4 py-3.5"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                                  {exam.name}
                                </h3>
                                <div className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                                  {exam.subject} · {exam.batchName} · {exam.mode}
                                </div>
                              </div>
                              <StatusIndicator
                                label={exam.status}
                                tone={getExamStatusTone(exam.status)}
                              />
                            </div>

                            <div className="sa-num flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--sa-text-secondary)]">
                              <span className="inline-flex items-center gap-1">
                                <CalendarDays className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                                {formatDate(exam.examDate)}
                              </span>
                              <span>
                                {exam.totalMarks} marks (pass {exam.passingMarks})
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock3 className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                                {exam.duration} min
                              </span>
                            </div>

                            <div className="flex items-center gap-2 pt-0.5">
                              <ActionButton
                                variant="secondary"
                                type="button"
                                onClick={() => openPaperUpload(exam)}
                                icon={<Upload className="h-4 w-4" />}
                                className="min-h-[44px] flex-1"
                              >
                                Paper
                              </ActionButton>
                              <ActionButton
                                variant="primary"
                                type="button"
                                onClick={() => {
                                  const match =
                                    batches.find(
                                      (b) => b.id === exam.batchId
                                    ) || {
                                      id: exam.batchId,
                                      name: exam.batchName,
                                    };
                                  setSelectedBatch(match);
                                  setResultExamFilter(exam.id);
                                  setTab("results");
                                }}
                                icon={<Award className="h-4 w-4" />}
                                className="min-h-[44px] flex-1"
                              >
                                Marks
                              </ActionButton>
                              <button
                                type="button"
                                aria-label="Edit exam"
                                onClick={() => openEditExam(exam)}
                                className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)]"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete exam"
                                onClick={() => void deleteExam(exam)}
                                className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-danger)]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}

              {/* =====================================================
                  TAB 2: QUESTION PAPERS
              ===================================================== */}
              {tab === "questions" && (
                <>
                  <FilterBar
                    search={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Search exams or question paper files..."
                    rightSlot={
                      <span>
                        <strong className="sa-num font-semibold text-[var(--sa-text)]">
                          {papers.length}
                        </strong>{" "}
                        {papers.length === 1 ? "file" : "files"}
                      </span>
                    }
                  />

                  {filteredQuestionExams.length === 0 ? (
                    <EmptyState
                      icon={<FileQuestion className="h-5 w-5" />}
                      title={
                        exams.length === 0
                          ? "Create an examination first"
                          : "No matching question papers"
                      }
                      description={
                        exams.length === 0
                          ? "Schedule an examination so you can upload and manage its question papers here."
                          : "Try adjusting your search query."
                      }
                      action={
                        exams.length === 0 ? (
                          <ActionButton
                            variant="primary"
                            type="button"
                            onClick={openNewExam}
                            icon={<Plus className="h-4 w-4" />}
                          >
                            Create Exam
                          </ActionButton>
                        ) : undefined
                      }
                    />
                  ) : (
                    <div className="divide-y divide-[var(--sa-border)]">
                      {filteredQuestionExams.map((exam) => {
                        const examPapers = papers.filter(
                          (p) => p.examId === exam.id
                        );

                        return (
                          <section
                            key={exam.id}
                            className="flex flex-col gap-3 px-4 py-4 md:px-5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">
                                    {exam.name}
                                  </h3>
                                  <span className="text-[12px] text-[var(--sa-text-muted)]">
                                    · {exam.subject} · {exam.batchName} ·{" "}
                                    {exam.mode}
                                  </span>
                                </div>
                                <div className="sa-num mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                                  {formatDate(exam.examDate)} ·{" "}
                                  {examPapers.length} attached file
                                  {examPapers.length === 1 ? "" : "s"}
                                </div>
                              </div>

                              <ActionButton
                                variant="secondary"
                                type="button"
                                onClick={() => openPaperUpload(exam)}
                                icon={<Upload className="h-3.5 w-3.5" />}
                              >
                                Add Question Paper
                              </ActionButton>
                            </div>

                            {examPapers.length === 0 ? (
                              <div className="rounded-lg border border-dashed border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/50 px-3.5 py-3 text-[12.5px] text-[var(--sa-text-muted)]">
                                No question paper attached yet.
                              </div>
                            ) : (
                              <div className="divide-y divide-[var(--sa-border)] overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/40">
                                {examPapers.map((paper) => (
                                  <div
                                    key={paper.id}
                                    className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                                  >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)]">
                                        <FileText className="h-4 w-4" />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="truncate text-[13px] font-semibold text-[var(--sa-text)]">
                                          {paper.title}
                                        </div>
                                        <div className="truncate text-[12px] text-[var(--sa-text-muted)]">
                                          {paper.fileName} ·{" "}
                                          <span className="sa-num">
                                            {formatDate(paper.createdAt)}
                                          </span>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                      <ActionButton
                                        variant="secondary"
                                        type="button"
                                        onClick={() => void downloadPaper(paper)}
                                        icon={<Download className="h-3.5 w-3.5" />}
                                      >
                                        Download
                                      </ActionButton>
                                      <button
                                        type="button"
                                        aria-label={`Delete ${paper.title}`}
                                        onClick={() => void removePaper(paper)}
                                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-muted)] transition-colors hover:border-[var(--sa-danger)] hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)] md:h-[34px] md:w-[34px]"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </section>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* =====================================================
                  TAB 3: RESULTS & MARKS ENTRY
              ===================================================== */}
              {tab === "results" && (
                <>
                  {!selectedBatch ? (
                    batches.length === 0 ? (
                      <EmptyState
                        icon={<Users className="h-5 w-5" />}
                        title="No active batches found"
                        description="Create batches in Batches & Classrooms to organize exams and record student marks."
                      />
                    ) : (
                      <>
                        {/* Desktop Batch Selector Table */}
                        <div className="hidden w-full overflow-x-auto md:block">
                          <table className="w-full border-collapse text-left">
                            <thead>
                              <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[11.5px] font-semibold text-[var(--sa-text-muted)]">
                                <th className="py-2.5 pl-5 pr-3">Batch</th>
                                <th className="px-3 py-2.5 text-right">
                                  Students
                                </th>
                                <th className="px-3 py-2.5 text-right">
                                  Exams
                                </th>
                                <th className="px-3 py-2.5 text-right">
                                  Results entered
                                </th>
                                <th className="py-2.5 pl-3 pr-5 text-right">
                                  Action
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--sa-border)]">
                              {batches.map((batch) => {
                                const studentCount = students.filter((s) =>
                                  studentBelongsToBatch(s, batch)
                                ).length;
                                const examCount = exams.filter(
                                  (e) => e.batchId === batch.id
                                ).length;
                                const resultCount = results.filter(
                                  (r) => r.batchId === batch.id
                                ).length;

                                return (
                                  <tr
                                    key={batch.id}
                                    onClick={() => {
                                      setSelectedBatch(batch);
                                      setResultExamFilter("All");
                                      setSearch("");
                                    }}
                                    className="cursor-pointer transition-colors hover:bg-[var(--sa-surface-hover)]"
                                  >
                                    <td className="py-3 pl-5 pr-3 text-[13.5px] font-semibold text-[var(--sa-text)]">
                                      {batch.name}
                                    </td>
                                    <td className="sa-num px-3 py-3 text-right text-[13px] text-[var(--sa-text-secondary)]">
                                      {studentCount}
                                    </td>
                                    <td className="sa-num px-3 py-3 text-right text-[13px] text-[var(--sa-text-secondary)]">
                                      {examCount}
                                    </td>
                                    <td className="sa-num px-3 py-3 text-right text-[13px] font-medium text-[var(--sa-text)]">
                                      {resultCount}
                                    </td>
                                    <td
                                      className="py-3 pl-3 pr-5 text-right"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <ActionButton
                                        variant="primary"
                                        type="button"
                                        onClick={() => {
                                          setSelectedBatch(batch);
                                          setResultExamFilter("All");
                                          setSearch("");
                                        }}
                                      >
                                        Enter Marks
                                      </ActionButton>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {/* Mobile Batch Cards */}
                        <div className="divide-y divide-[var(--sa-border)] md:hidden">
                          {batches.map((batch) => {
                            const studentCount = students.filter((s) =>
                              studentBelongsToBatch(s, batch)
                            ).length;
                            const resultCount = results.filter(
                              (r) => r.batchId === batch.id
                            ).length;

                            return (
                              <article
                                key={batch.id}
                                className="flex items-center justify-between gap-3 px-4 py-3.5"
                              >
                                <div className="min-w-0">
                                  <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                                    {batch.name}
                                  </h3>
                                  <div className="sa-num mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                                    {studentCount} students · {resultCount}{" "}
                                    results
                                  </div>
                                </div>
                                <ActionButton
                                  variant="primary"
                                  type="button"
                                  onClick={() => {
                                    setSelectedBatch(batch);
                                    setResultExamFilter("All");
                                    setSearch("");
                                  }}
                                  className="min-h-[44px]"
                                >
                                  Open
                                </ActionButton>
                              </article>
                            );
                          })}
                        </div>
                      </>
                    )
                  ) : (
                    <>
                      <FilterBar
                        search={search}
                        onSearchChange={setSearch}
                        searchPlaceholder={`Search students in ${selectedBatch.name}...`}
                        filters={
                          <div className="flex flex-wrap items-center gap-2">
                            <ActionButton
                              variant="secondary"
                              type="button"
                              onClick={() => {
                                setSelectedBatch(null);
                                setResultExamFilter("All");
                                setSearch("");
                              }}
                              icon={<ArrowLeft className="h-3.5 w-3.5" />}
                            >
                              All Batches
                            </ActionButton>
                            {batchExamsForSelected.length > 0 && (
                              <select
                                value={resultExamFilter}
                                onChange={(e) =>
                                  setResultExamFilter(e.target.value)
                                }
                                aria-label="Filter by exam"
                                className="h-[40px] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13px] text-[var(--sa-text)] outline-none focus:border-[var(--sa-accent)] md:h-[34px]"
                              >
                                <option value="All">
                                  All exams ({batchExamsForSelected.length})
                                </option>
                                {batchExamsForSelected.map((exam) => (
                                  <option key={exam.id} value={exam.id}>
                                    {exam.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        }
                        rightSlot={
                          <span className="font-medium text-[var(--sa-text)]">
                            {selectedBatch.name}
                          </span>
                        }
                      />

                      {batchResultRows.length === 0 ? (
                        <EmptyState
                          icon={<Award className="h-5 w-5" />}
                          title="No marks entries available"
                          description={
                            batchExamsForSelected.length === 0
                              ? `Create an exam for ${selectedBatch.name} first to begin entering student marks.`
                              : `No enrolled students match this filter for ${selectedBatch.name}.`
                          }
                          action={
                            batchExamsForSelected.length === 0 ? (
                              <ActionButton
                                variant="primary"
                                type="button"
                                onClick={openNewExam}
                                icon={<Plus className="h-4 w-4" />}
                              >
                                Create Exam
                              </ActionButton>
                            ) : undefined
                          }
                        />
                      ) : (
                        <>
                          {/* Desktop Marks Entry Table */}
                          <div className="hidden w-full overflow-x-auto md:block">
                            <table className="w-full border-collapse text-left">
                              <thead>
                                <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[11.5px] font-semibold text-[var(--sa-text-muted)]">
                                  <th className="py-2.5 pl-5 pr-3">Student</th>
                                  <th className="px-3 py-2.5">Exam</th>
                                  <th className="px-3 py-2.5">Result date</th>
                                  <th className="px-3 py-2.5 text-right">
                                    Marks
                                  </th>
                                  <th className="px-3 py-2.5 text-right">
                                    Grade
                                  </th>
                                  <th className="px-3 py-2.5">Status</th>
                                  <th className="py-2.5 pl-3 pr-5 text-right">
                                    Action
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--sa-border)]">
                                {batchResultRows.map(
                                  ({ student, exam, result }) => {
                                    const pct = result
                                      ? percentage(
                                          result.marks,
                                          result.totalMarks
                                        )
                                      : null;
                                    const passed = result
                                      ? result.marks >= exam.passingMarks
                                      : null;

                                    return (
                                      <tr
                                        key={`${student.id}-${exam.id}`}
                                        className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                                      >
                                        <td className="py-3 pl-5 pr-3">
                                          <div className="text-[13.5px] font-semibold text-[var(--sa-text)]">
                                            {student.name}
                                          </div>
                                          <div className="sa-num text-[12px] text-[var(--sa-text-muted)]">
                                            {student.admissionNo ||
                                              "No registration no."}
                                          </div>
                                        </td>
                                        <td className="px-3 py-3 text-[13px]">
                                          <div className="font-medium text-[var(--sa-text)]">
                                            {exam.name}
                                          </div>
                                          <div className="text-[12px] text-[var(--sa-text-muted)]">
                                            {exam.subject}
                                          </div>
                                        </td>
                                        <td className="sa-num px-3 py-3 whitespace-nowrap text-[12.5px] text-[var(--sa-text-secondary)]">
                                          {result
                                            ? formatDate(result.date)
                                            : "—"}
                                        </td>
                                        <td className="sa-num px-3 py-3 text-right text-[13px] font-semibold text-[var(--sa-text)]">
                                          {result
                                            ? `${result.marks} / ${result.totalMarks}`
                                            : "—"}
                                        </td>
                                        <td className="sa-num px-3 py-3 text-right text-[13px] font-semibold text-[var(--sa-text)]">
                                          {pct !== null ? (
                                            <>
                                              {grade(pct)}{" "}
                                              <span className="text-[11.5px] font-normal text-[var(--sa-text-muted)]">
                                                ({pct.toFixed(1)}%)
                                              </span>
                                            </>
                                          ) : (
                                            "—"
                                          )}
                                        </td>
                                        <td className="px-3 py-3">
                                          {passed === null ? (
                                            <StatusIndicator
                                              label="Pending"
                                              tone="neutral"
                                            />
                                          ) : passed ? (
                                            <StatusIndicator
                                              label="Pass"
                                              tone="success"
                                            />
                                          ) : (
                                            <StatusIndicator
                                              label="Fail"
                                              tone="danger"
                                            />
                                          )}
                                        </td>
                                        <td className="py-3 pl-3 pr-5 text-right">
                                          <ActionButton
                                            variant={
                                              result ? "secondary" : "primary"
                                            }
                                            type="button"
                                            onClick={() =>
                                              openResult(exam, student)
                                            }
                                          >
                                            {result
                                              ? "Edit Marks"
                                              : "Enter Marks"}
                                          </ActionButton>
                                        </td>
                                      </tr>
                                    );
                                  }
                                )}
                              </tbody>
                            </table>
                          </div>

                          {/* Mobile Marks Entry Cards */}
                          <div className="divide-y divide-[var(--sa-border)] md:hidden">
                            {batchResultRows.map(
                              ({ student, exam, result }) => {
                                const pct = result
                                  ? percentage(result.marks, result.totalMarks)
                                  : null;
                                const passed = result
                                  ? result.marks >= exam.passingMarks
                                  : null;

                                return (
                                  <article
                                    key={`${student.id}-${exam.id}`}
                                    className="flex flex-col gap-2.5 px-4 py-3.5"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <h3 className="truncate text-[14px] font-semibold text-[var(--sa-text)]">
                                          {student.name}
                                        </h3>
                                        <div className="text-[12px] text-[var(--sa-text-muted)]">
                                          {exam.name} ·{" "}
                                          <span className="sa-num">
                                            {student.admissionNo || "No ID"}
                                          </span>
                                        </div>
                                      </div>
                                      {passed === null ? (
                                        <StatusIndicator
                                          label="Pending"
                                          tone="neutral"
                                        />
                                      ) : passed ? (
                                        <StatusIndicator
                                          label="Pass"
                                          tone="success"
                                        />
                                      ) : (
                                        <StatusIndicator
                                          label="Fail"
                                          tone="danger"
                                        />
                                      )}
                                    </div>

                                    <div className="flex items-center justify-between gap-3">
                                      <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                                        {result && pct !== null
                                          ? `${result.marks}/${result.totalMarks} · ${pct.toFixed(1)}% (${grade(pct)})`
                                          : "Marks not entered"}
                                      </div>
                                      <ActionButton
                                        variant={
                                          result ? "secondary" : "primary"
                                        }
                                        type="button"
                                        onClick={() =>
                                          openResult(exam, student)
                                        }
                                        className="min-h-[44px]"
                                      >
                                        {result ? "Edit" : "Enter Marks"}
                                      </ActionButton>
                                    </div>
                                  </article>
                                );
                              }
                            )}
                          </div>
                        </>
                      )}
                    </>
                  )}
                </>
              )}

              {/* =====================================================
                  TAB 4: STUDENT PERFORMANCE
              ===================================================== */}
              {tab === "performance" && (
                <>
                  <FilterBar
                    search={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Search student name, ID, or batch..."
                    rightSlot={
                      <span>
                        <strong className="sa-num font-semibold text-[var(--sa-text)]">
                          {filteredPerformanceStudents.length}
                        </strong>{" "}
                        students
                      </span>
                    }
                  />

                  {filteredPerformanceStudents.length === 0 ? (
                    <EmptyState
                      icon={<TrendingUp className="h-5 w-5" />}
                      title="No student performance data"
                      description="Admit students and enter examination marks to track performance analytics here."
                    />
                  ) : (
                    <>
                      {/* Desktop Performance Table */}
                      <div className="hidden w-full overflow-x-auto md:block">
                        <table className="w-full border-collapse text-left">
                          <thead>
                            <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[11.5px] font-semibold text-[var(--sa-text-muted)]">
                              <th className="py-2.5 pl-5 pr-3">Student</th>
                              <th className="px-3 py-2.5">Batch</th>
                              <th className="px-3 py-2.5 text-right">Exams</th>
                              <th className="px-3 py-2.5">Average score</th>
                              <th className="px-3 py-2.5 text-right">Grade</th>
                              <th className="py-2.5 pl-3 pr-5 text-right">
                                History
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--sa-border)]">
                            {filteredPerformanceStudents.map((student) => {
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
                                <tr
                                  key={student.id}
                                  onClick={() => setProfileStudent(student)}
                                  className="cursor-pointer transition-colors hover:bg-[var(--sa-surface-hover)]"
                                >
                                  <td className="py-3 pl-5 pr-3">
                                    <div className="text-[13.5px] font-semibold text-[var(--sa-text)]">
                                      {student.name}
                                    </div>
                                    <div className="sa-num text-[12px] text-[var(--sa-text-muted)]">
                                      {student.admissionNo || "No registration no."}
                                    </div>
                                  </td>
                                  <td className="px-3 py-3 text-[13px] text-[var(--sa-text-secondary)]">
                                    {student.batchName}
                                  </td>
                                  <td className="sa-num px-3 py-3 text-right text-[13px] text-[var(--sa-text-secondary)]">
                                    {records.length}
                                  </td>
                                  <td className="px-3 py-3">
                                    {records.length > 0 ? (
                                      <div className="flex w-[160px] items-center gap-2.5">
                                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--sa-surface-subtle)]">
                                          <div
                                            className="h-full rounded-full"
                                            style={{
                                              width: `${Math.min(100, Math.round(average))}%`,
                                              backgroundColor:
                                                average >= 60
                                                  ? "var(--sa-success)"
                                                  : average >= 40
                                                    ? "var(--sa-warning)"
                                                    : "var(--sa-danger)",
                                            }}
                                          />
                                        </div>
                                        <span className="sa-num w-12 text-right text-[12.5px] font-semibold text-[var(--sa-text)]">
                                          {average.toFixed(1)}%
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="text-[12.5px] text-[var(--sa-text-muted)]">
                                        —
                                      </span>
                                    )}
                                  </td>
                                  <td className="sa-num px-3 py-3 text-right text-[13px] font-semibold text-[var(--sa-text)]">
                                    {records.length ? grade(average) : "—"}
                                  </td>
                                  <td
                                    className="py-3 pl-3 pr-5 text-right"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <ActionButton
                                      variant="secondary"
                                      type="button"
                                      onClick={() => setProfileStudent(student)}
                                    >
                                      View Profile
                                    </ActionButton>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile Performance Cards */}
                      <div className="divide-y divide-[var(--sa-border)] md:hidden">
                        {filteredPerformanceStudents.map((student) => {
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
                            <article
                              key={student.id}
                              onClick={() => setProfileStudent(student)}
                              className="flex flex-col gap-2.5 px-4 py-3.5 active:bg-[var(--sa-surface-hover)]"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                                    {student.name}
                                  </h3>
                                  <div className="text-[12px] text-[var(--sa-text-muted)]">
                                    {student.batchName} ·{" "}
                                    <span className="sa-num">
                                      {records.length} exam
                                      {records.length === 1 ? "" : "s"}
                                    </span>
                                  </div>
                                </div>
                                <span className="sa-num text-[14px] font-bold text-[var(--sa-text)]">
                                  {records.length ? grade(average) : "—"}
                                </span>
                              </div>

                              {records.length > 0 && (
                                <div className="flex items-center gap-3">
                                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--sa-surface-subtle)]">
                                    <div
                                      className="h-full rounded-full"
                                      style={{
                                        width: `${Math.min(100, Math.round(average))}%`,
                                        backgroundColor:
                                          average >= 60
                                            ? "var(--sa-success)"
                                            : average >= 40
                                              ? "var(--sa-warning)"
                                              : "var(--sa-danger)",
                                      }}
                                    />
                                  </div>
                                  <span className="sa-num text-[12.5px] font-semibold text-[var(--sa-text-secondary)]">
                                    {average.toFixed(1)}%
                                  </span>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </AdminTabPanel>
      </div>

      {/* =====================================================
          SHEET 1: CREATE / EDIT EXAMINATION
      ===================================================== */}
      <AdaptiveSheet
        open={examModal}
        onClose={() => setExamModal(false)}
        title={editingExam ? "Edit Examination" : "Create Examination"}
        subtitle="Configure schedule, batch assignment, marks, and pass criteria."
        width="md"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <ActionButton
              variant="secondary"
              type="button"
              onClick={() => setExamModal(false)}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              Cancel
            </ActionButton>
            <ActionButton
              variant="primary"
              type="submit"
              form="exam-editor-form"
              icon={<CheckCircle2 className="h-4 w-4" />}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              Save Examination
            </ActionButton>
          </div>
        }
      >
        <form
          id="exam-editor-form"
          onSubmit={saveExam}
          className="flex flex-col gap-4"
        >
          {examFormError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-danger-soft)] px-3.5 py-3 text-[13px] text-[var(--sa-danger)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{examFormError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className={`${LABEL_CLASS} sm:col-span-2`}>
              <span>
                Examination name{" "}
                <span className="text-[var(--sa-danger)]">*</span>
              </span>
              <input
                required
                value={examForm.name}
                onChange={(e) =>
                  setExamForm({ ...examForm, name: e.target.value })
                }
                placeholder="e.g. First Internal Assessment"
                className={INPUT_CLASS}
              />
            </label>

            <label className={LABEL_CLASS}>
              <span>Exam mode</span>
              <select
                value={examForm.mode}
                onChange={(e) =>
                  setExamForm({
                    ...examForm,
                    mode: e.target.value as "Online" | "Offline",
                  })
                }
                className={INPUT_CLASS}
              >
                <option>Offline</option>
                <option>Online</option>
              </select>
            </label>

            <label className={LABEL_CLASS}>
              <span>
                Batch <span className="text-[var(--sa-danger)]">*</span>
              </span>
              <select
                required
                value={examForm.batchId}
                onChange={(e) =>
                  setExamForm({ ...examForm, batchId: e.target.value })
                }
                className={INPUT_CLASS}
              >
                <option value="">Select batch</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>

            <label className={LABEL_CLASS}>
              <span>
                Subject <span className="text-[var(--sa-danger)]">*</span>
              </span>
              <input
                required
                value={examForm.subject}
                onChange={(e) =>
                  setExamForm({ ...examForm, subject: e.target.value })
                }
                placeholder="Subject name"
                className={INPUT_CLASS}
              />
            </label>

            <label className={LABEL_CLASS}>
              <span>
                Exam date <span className="text-[var(--sa-danger)]">*</span>
              </span>
              <input
                required
                type="date"
                value={examForm.examDate}
                onChange={(e) =>
                  setExamForm({ ...examForm, examDate: e.target.value })
                }
                className={`${INPUT_CLASS} sa-num`}
              />
            </label>

            <label className={LABEL_CLASS}>
              <span>
                Total marks <span className="text-[var(--sa-danger)]">*</span>
              </span>
              <input
                required
                type="number"
                min="1"
                value={examForm.totalMarks}
                onChange={(e) =>
                  setExamForm({ ...examForm, totalMarks: e.target.value })
                }
                className={`${INPUT_CLASS} sa-num`}
              />
            </label>

            <label className={LABEL_CLASS}>
              <span>
                Passing marks{" "}
                <span className="text-[var(--sa-danger)]">*</span>
              </span>
              <input
                required
                type="number"
                min="0"
                value={examForm.passingMarks}
                onChange={(e) =>
                  setExamForm({ ...examForm, passingMarks: e.target.value })
                }
                className={`${INPUT_CLASS} sa-num`}
              />
            </label>

            <label className={LABEL_CLASS}>
              <span>Duration (minutes)</span>
              <input
                type="number"
                min="0"
                value={examForm.duration}
                onChange={(e) =>
                  setExamForm({ ...examForm, duration: e.target.value })
                }
                className={`${INPUT_CLASS} sa-num`}
              />
            </label>

            <label className={LABEL_CLASS}>
              <span>Status</span>
              <select
                value={examForm.status}
                onChange={(e) =>
                  setExamForm({ ...examForm, status: e.target.value })
                }
                className={INPUT_CLASS}
              >
                <option>Scheduled</option>
                <option>Ongoing</option>
                <option>Completed</option>
                <option>Cancelled</option>
              </select>
            </label>
          </div>
        </form>
      </AdaptiveSheet>

      {/* =====================================================
          SHEET 2: UPLOAD QUESTION PAPER
      ===================================================== */}
      <AdaptiveSheet
        open={Boolean(paperModal && paperTargetExam)}
        onClose={() => {
          if (!paperSaving) {
            setPaperModal(false);
            setPaperDragActive(false);
          }
        }}
        title="Add Question Paper"
        subtitle={
          paperTargetExam
            ? `${paperTargetExam.name} · ${paperTargetExam.subject}`
            : undefined
        }
        width="md"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <ActionButton
              variant="secondary"
              type="button"
              disabled={paperSaving}
              onClick={() => {
                setPaperModal(false);
                setPaperDragActive(false);
              }}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              Cancel
            </ActionButton>
            <ActionButton
              variant="primary"
              type="submit"
              form="question-paper-form"
              loading={paperSaving}
              icon={<Upload className="h-4 w-4" />}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              {paperSaving ? "Uploading..." : "Save File"}
            </ActionButton>
          </div>
        }
      >
        <form
          id="question-paper-form"
          onSubmit={addPaper}
          className="flex flex-col gap-4"
        >
          {paperFormError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-danger-soft)] px-3.5 py-3 text-[13px] text-[var(--sa-danger)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{paperFormError}</span>
            </div>
          )}

          <label className={LABEL_CLASS}>
            <span>
              Paper title <span className="text-[var(--sa-danger)]">*</span>
            </span>
            <input
              required
              value={paperForm.title}
              onChange={(e) =>
                setPaperForm({ ...paperForm, title: e.target.value })
              }
              placeholder="e.g. Set A Question Paper"
              className={INPUT_CLASS}
            />
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-[12.5px] font-medium text-[var(--sa-text-secondary)]">
              Question paper file <span className="text-[var(--sa-danger)]">*</span>
            </span>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                if (!paperSaving) setPaperDragActive(true);
              }}
              onDragLeave={() => setPaperDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setPaperDragActive(false);
                if (!paperSaving) {
                  selectQuestionPaperFile(e.dataTransfer.files?.[0]);
                }
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
                paperDragActive
                  ? "border-[var(--sa-accent)] bg-[var(--sa-accent-soft)]"
                  : "border-[var(--sa-border-strong)] bg-[var(--sa-surface-subtle)] hover:border-[var(--sa-accent)] hover:bg-[var(--sa-surface-hover)]"
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)]">
                <Upload className="h-4 w-4" />
              </div>
              <div className="text-[13.5px] font-semibold text-[var(--sa-text)]">
                {paperDragActive
                  ? "Drop your file here"
                  : "Drag & drop or click to choose a file"}
              </div>
              <div className="text-[12px] text-[var(--sa-text-muted)]">
                Any file type is supported
              </div>
              <input
                type="file"
                accept="*/*"
                disabled={paperSaving}
                className="sr-only"
                onChange={(e) => {
                  selectQuestionPaperFile(e.currentTarget.files?.[0]);
                  e.currentTarget.value = "";
                }}
              />
            </label>

            {paperForm.file && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold text-[var(--sa-text)]">
                    {paperForm.file.name}
                  </div>
                  <div className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                    {(paperForm.file.size / (1024 * 1024)).toFixed(2)} MB
                  </div>
                </div>
                <button
                  type="button"
                  disabled={paperSaving}
                  aria-label="Remove selected file"
                  onClick={() =>
                    setPaperForm((current) => ({ ...current, file: null }))
                  }
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-[var(--sa-danger)] hover:bg-[var(--sa-danger-soft)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </form>
      </AdaptiveSheet>

      {/* =====================================================
          SHEET 3: ENTER / EDIT STUDENT MARKS
      ===================================================== */}
      <AdaptiveSheet
        open={Boolean(resultModal && resultTarget)}
        onClose={() => setResultModal(false)}
        title="Enter Student Result"
        subtitle={
          resultTarget
            ? `${resultTarget.student.name} · ${resultTarget.exam.name}`
            : undefined
        }
        width="sm"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <ActionButton
              variant="secondary"
              type="button"
              onClick={() => setResultModal(false)}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              Cancel
            </ActionButton>
            <ActionButton
              variant="primary"
              type="submit"
              form="result-entry-form"
              icon={<CheckCircle2 className="h-4 w-4" />}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              Save Result
            </ActionButton>
          </div>
        }
      >
        {resultTarget && (
          <form
            id="result-entry-form"
            onSubmit={saveResult}
            className="flex flex-col gap-4"
          >
            {resultFormError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-danger-soft)] px-3.5 py-3 text-[13px] text-[var(--sa-danger)]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{resultFormError}</span>
              </div>
            )}

            <label className={LABEL_CLASS}>
              <span>Result date</span>
              <input
                type="date"
                required
                value={resultForm.date}
                onChange={(e) =>
                  setResultForm({ ...resultForm, date: e.target.value })
                }
                className={`${INPUT_CLASS} sa-num`}
              />
            </label>

            <label className={LABEL_CLASS}>
              <span>
                Marks obtained (out of {resultTarget.exam.totalMarks})
              </span>
              <input
                type="number"
                required
                min="0"
                max={resultTarget.exam.totalMarks}
                step="0.01"
                value={resultForm.marks}
                onChange={(e) =>
                  setResultForm({ ...resultForm, marks: e.target.value })
                }
                placeholder={`0 – ${resultTarget.exam.totalMarks}`}
                className={`${INPUT_CLASS} sa-num`}
              />
            </label>

            {liveMarksPreview && (
              <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-border)]">
                <div className="bg-[var(--sa-surface-subtle)] px-3 py-2.5">
                  <div className="text-[11px] text-[var(--sa-text-muted)]">
                    Percentage
                  </div>
                  <div className="sa-num mt-0.5 text-[15px] font-bold text-[var(--sa-text)]">
                    {liveMarksPreview.pct.toFixed(1)}%
                  </div>
                </div>
                <div className="bg-[var(--sa-surface-subtle)] px-3 py-2.5">
                  <div className="text-[11px] text-[var(--sa-text-muted)]">
                    Grade
                  </div>
                  <div className="sa-num mt-0.5 text-[15px] font-bold text-[var(--sa-text)]">
                    {liveMarksPreview.letter}
                  </div>
                </div>
                <div className="bg-[var(--sa-surface-subtle)] px-3 py-2.5">
                  <div className="text-[11px] text-[var(--sa-text-muted)]">
                    Outcome
                  </div>
                  <div className="mt-1">
                    <StatusIndicator
                      label={liveMarksPreview.isPassed ? "Pass" : "Fail"}
                      tone={liveMarksPreview.isPassed ? "success" : "danger"}
                    />
                  </div>
                </div>
              </div>
            )}

            <label className={LABEL_CLASS}>
              <span>Remarks</span>
              <textarea
                rows={3}
                value={resultForm.remarks}
                onChange={(e) =>
                  setResultForm({ ...resultForm, remarks: e.target.value })
                }
                placeholder="Optional teacher remarks..."
                className={TEXTAREA_CLASS}
              />
            </label>
          </form>
        )}
      </AdaptiveSheet>

      {/* =====================================================
          SHEET 4: STUDENT PERFORMANCE PROFILE
      ===================================================== */}
      <AdaptiveSheet
        open={Boolean(profileStudent)}
        onClose={() => setProfileStudent(null)}
        title={profileStudent ? profileStudent.name : "Student Performance"}
        subtitle={
          profileStudent
            ? `${profileStudent.admissionNo || "No registration number"} · ${
                profileStudent.batchName
              }`
            : undefined
        }
        width="lg"
        footer={
          <div className="flex justify-end">
            <ActionButton
              variant="secondary"
              type="button"
              onClick={() => setProfileStudent(null)}
            >
              Close Profile
            </ActionButton>
          </div>
        }
      >
        {profileStudent &&
          (() => {
            const records = results.filter(
              (r) => r.studentId === profileStudent.id
            );
            const average = records.length
              ? records.reduce(
                  (sum, r) => sum + percentage(r.marks, r.totalMarks),
                  0
                ) / records.length
              : 0;
            const passed = records.filter((r) => {
              const exam = exams.find((e) => e.id === r.examId);
              return exam ? r.marks >= exam.passingMarks : false;
            }).length;
            const failed = records.length - passed;

            return (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-border)] sm:grid-cols-4">
                  <div className="bg-[var(--sa-surface)] px-3.5 py-3">
                    <div className="text-[11px] font-medium text-[var(--sa-text-muted)]">
                      Exams taken
                    </div>
                    <div className="sa-num mt-0.5 text-[18px] font-bold text-[var(--sa-text)]">
                      {records.length}
                    </div>
                  </div>
                  <div className="bg-[var(--sa-surface)] px-3.5 py-3">
                    <div className="text-[11px] font-medium text-[var(--sa-text-muted)]">
                      Average
                    </div>
                    <div className="sa-num mt-0.5 text-[18px] font-bold text-[var(--sa-text)]">
                      {records.length ? `${average.toFixed(1)}%` : "—"}
                    </div>
                  </div>
                  <div className="bg-[var(--sa-surface)] px-3.5 py-3">
                    <div className="text-[11px] font-medium text-[var(--sa-text-muted)]">
                      Overall grade
                    </div>
                    <div className="sa-num mt-0.5 text-[18px] font-bold text-[var(--sa-text)]">
                      {records.length ? grade(average) : "—"}
                    </div>
                  </div>
                  <div className="bg-[var(--sa-surface)] px-3.5 py-3">
                    <div className="text-[11px] font-medium text-[var(--sa-text-muted)]">
                      Pass / Fail
                    </div>
                    <div className="sa-num mt-0.5 text-[18px] font-bold text-[var(--sa-text)]">
                      <span className="text-[var(--sa-success)]">{passed}</span>
                      <span className="text-[var(--sa-text-muted)]"> / </span>
                      <span className="text-[var(--sa-danger)]">{failed}</span>
                    </div>
                  </div>
                </div>

                {records.length === 0 ? (
                  <EmptyState
                    icon={<ClipboardList className="h-5 w-5" />}
                    title="No examination records yet"
                    description="Results will appear here automatically after marks are entered."
                  />
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-[var(--sa-border)]">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[11.5px] font-semibold text-[var(--sa-text-muted)]">
                          <th className="py-2.5 pl-3.5 pr-3">Examination</th>
                          <th className="px-3 py-2.5">Date</th>
                          <th className="px-3 py-2.5 text-right">Marks</th>
                          <th className="px-3 py-2.5 text-right">%</th>
                          <th className="px-3 py-2.5 text-right">Grade</th>
                          <th className="py-2.5 pl-3 pr-3.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--sa-border)]">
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
                              <td className="py-2.5 pl-3.5 pr-3">
                                <div className="text-[13px] font-semibold text-[var(--sa-text)]">
                                  {exam?.name || "Examination"}
                                </div>
                                {exam?.subject && (
                                  <div className="text-[11.5px] text-[var(--sa-text-muted)]">
                                    {exam.subject}
                                  </div>
                                )}
                              </td>
                              <td className="sa-num px-3 py-2.5 whitespace-nowrap text-[12px] text-[var(--sa-text-secondary)]">
                                {formatDate(record.date)}
                              </td>
                              <td className="sa-num px-3 py-2.5 text-right text-[13px] font-medium text-[var(--sa-text)]">
                                {record.marks}/{record.totalMarks}
                              </td>
                              <td className="sa-num px-3 py-2.5 text-right text-[12.5px] text-[var(--sa-text-secondary)]">
                                {pct.toFixed(1)}%
                              </td>
                              <td className="sa-num px-3 py-2.5 text-right text-[13px] font-semibold text-[var(--sa-text)]">
                                {grade(pct)}
                              </td>
                              <td className="py-2.5 pl-3 pr-3.5">
                                <StatusIndicator
                                  label={isPassed ? "Pass" : "Fail"}
                                  tone={isPassed ? "success" : "danger"}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}
