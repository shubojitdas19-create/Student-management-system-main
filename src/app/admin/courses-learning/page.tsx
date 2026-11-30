"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookMarked,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Download,
  Eye,
  FileText,
  FileUp,
  GraduationCap,
  Layers3,
  LibraryBig,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { readRecords, removeRecord, upsertRecord } from "@/lib/store";
import type { DataRecord } from "@/lib/store";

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
   TYPES & CONFIG
===================================================== */

type Section = "courses" | "materials" | "homework" | "library";
type StatusFilter = "All" | "Published" | "Active" | "Draft" | "Archived" | "Inactive";

type LearningRecord = DataRecord & {
  title?: string;
  name?: string;
  description?: string;
  instructions?: string;
  status?: string;
  category?: string;
  duration?: string;
  fee?: string | number;
  subject?: string;
  instructor?: string;
  course?: string;
  batch?: string;
  type?: string;
  startDate?: string;
  endDate?: string;
  dueDate?: string;
  author?: string;
  isbn?: string;
  publisher?: string;
  quantity?: string | number;
  available?: string | number;
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
};

type FormState = Record<string, string>;

const DB_NAME = "study-arena-learning-files";
const STORE_NAME = "files";

const SECTION_CONFIG: Record<
  Section,
  {
    title: string;
    singular: string;
    description: string;
    key: string;
  }
> = {
  courses: {
    title: "Courses",
    singular: "Course",
    description: "Create and manage your institute courses.",
    key: "courses",
  },
  materials: {
    title: "Study Material",
    singular: "Material",
    description: "Upload PDFs, documents, notes and learning resources.",
    key: "study-material",
  },
  homework: {
    title: "Homework",
    singular: "Homework",
    description: "Assign homework with start dates and submission deadlines.",
    key: "homework",
  },
  library: {
    title: "Library",
    singular: "Book",
    description: "Manage books, authors, categories and digital resources.",
    key: "library",
  },
};

const STATUS_OPTIONS: TabOption<StatusFilter>[] = [
  { id: "All", label: "All" },
  { id: "Published", label: "Published" },
  { id: "Active", label: "Active" },
  { id: "Draft", label: "Draft" },
  { id: "Archived", label: "Archived" },
  { id: "Inactive", label: "Inactive" },
];

const INPUT_CLASS =
  "h-[42px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const TEXTAREA_CLASS =
  "w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2.5 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";

const LABEL_CLASS =
  "flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)]";

/* =====================================================
   HELPERS
===================================================== */

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function titleOf(record: LearningRecord): string {
  return String(record.title || record.name || "Untitled");
}

function safeText(value: unknown, fallback = "—"): string {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }
  return String(value);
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

function formatFee(value?: string | number): string {
  const num = Number(value);
  if (!Number.isFinite(num) || value === "" || value === undefined || value === null) {
    return "₹0";
  }
  return `₹${num.toLocaleString("en-IN")}`;
}

function formatSize(size?: number): string {
  if (!size) return "—";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function getStatusTone(
  status?: string
): "success" | "warning" | "neutral" {
  if (status === "Published" || status === "Active") return "success";
  if (status === "Draft") return "warning";
  return "neutral";
}

function initialForm(section: Section): FormState {
  const common: FormState = {
    title: "",
    description: "",
    status: "Published",
  };

  if (section === "courses") {
    return {
      ...common,
      category: "",
      duration: "",
      fee: "",
      subject: "",
      instructor: "",
    };
  }

  if (section === "materials") {
    return {
      ...common,
      course: "",
      subject: "",
      batch: "",
      type: "PDF",
    };
  }

  if (section === "homework") {
    return {
      ...common,
      course: "",
      subject: "",
      batch: "",
      startDate: "",
      endDate: "",
      dueDate: "",
      instructions: "",
    };
  }

  return {
    ...common,
    author: "",
    category: "General",
    isbn: "",
    publisher: "",
    quantity: "1",
    available: "1",
  };
}

function formatFieldLabel(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (s) => s.toUpperCase());
}

/* =====================================================
   INDEXED DB FILE STORAGE
===================================================== */

function openFileDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Browser file storage is not supported."));
      return;
    }

    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveFile(file: File): Promise<string> {
  const db = await openFileDB();
  const id = `FILE-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put({
      id,
      name: file.name,
      type: file.type,
      size: file.size,
      blob: file,
      savedAt: new Date().toISOString(),
    });

    transaction.oncomplete = () => {
      db.close();
      resolve(id);
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function getFile(
  id: string
): Promise<{ name: string; blob: Blob } | null> {
  const db = await openFileDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(id);

    request.onsuccess = () => {
      db.close();
      const result = request.result;
      if (!result) {
        resolve(null);
        return;
      }
      resolve({
        name: String(result.name || "download"),
        blob: result.blob as Blob,
      });
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

async function deleteFile(id?: string): Promise<void> {
  if (!id) return;
  const db = await openFileDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(id);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

/* =====================================================
   MAIN PAGE
===================================================== */

export default function CoursesLearningPage() {
  const toast = useAdminToast();
  const confirm = useAdminConfirm();

  const [section, setSection] = useState<Section>("courses");
  const [records, setRecords] = useState<LearningRecord[]>([]);
  const [courses, setCourses] = useState<LearningRecord[]>([]);

  // Initial values are static for SSR hydration.
  const [counts, setCounts] = useState({
    courses: 0,
    materials: 0,
    homework: 0,
    library: 0,
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<LearningRecord | null>(null);
  const [preview, setPreview] = useState<LearningRecord | null>(null);

  const [form, setForm] = useState<FormState>(() => initialForm("courses"));
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [dragOver, setDragOver] = useState(false);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const current = SECTION_CONFIG[section];

  /* =====================================================
     LOAD LOCAL RECORDS
  ===================================================== */

  const loadRecords = useCallback(() => {
    const courseRows = readRecords("courses") as LearningRecord[];
    const materialRows = readRecords("study-material") as LearningRecord[];
    const homeworkRows = readRecords("homework") as LearningRecord[];
    const libraryRows = readRecords("library") as LearningRecord[];

    const dataMap: Record<Section, LearningRecord[]> = {
      courses: courseRows,
      materials: materialRows,
      homework: homeworkRows,
      library: libraryRows,
    };

    setRecords(dataMap[section]);
    setCourses(courseRows);
    setCounts({
      courses: courseRows.length,
      materials: materialRows.length,
      homework: homeworkRows.length,
      library: libraryRows.length,
    });
  }, [section]);

  useEffect(() => {
    loadRecords();
    const refresh = () => loadRecords();
    window.addEventListener("studentflow-data", refresh);
    return () => {
      window.removeEventListener("studentflow-data", refresh);
    };
  }, [loadRecords]);

  /* =====================================================
     FILTERING & DERIVED CONFIG
  ===================================================== */

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return records.filter((record) => {
      const searchable = [
        titleOf(record),
        record.description || "",
        record.instructions || "",
        record.course || "",
        record.subject || "",
        record.category || "",
        record.author || "",
        record.batch || "",
        record.instructor || "",
      ]
        .join(" ")
        .toLowerCase();

      const searchMatch = !query || searchable.includes(query);
      const statusMatch =
        statusFilter === "All" || record.status === statusFilter;

      return searchMatch && statusMatch;
    });
  }, [records, search, statusFilter]);

  const kpiItems: KpiItem[] = useMemo(
    () => [
      {
        id: "courses",
        label: "Courses",
        value: counts.courses,
        hint: "Course catalogue",
        icon: <GraduationCap className="h-4 w-4" />,
        tone: "default",
      },
      {
        id: "materials",
        label: "Study material",
        value: counts.materials,
        hint: "Uploaded resources",
        icon: <FileText className="h-4 w-4" />,
        tone: "accent",
      },
      {
        id: "homework",
        label: "Homework",
        value: counts.homework,
        hint: "Assigned tasks",
        icon: <ClipboardList className="h-4 w-4" />,
        tone: "warning",
      },
      {
        id: "library",
        label: "Library",
        value: counts.library,
        hint: "Catalogued books",
        icon: <LibraryBig className="h-4 w-4" />,
        tone: "success",
      },
    ],
    [counts]
  );

  const sectionTabs: TabOption<Section>[] = useMemo(
    () => [
      {
        id: "courses",
        label: "Courses",
        count: counts.courses,
        icon: <GraduationCap className="h-4 w-4" />,
      },
      {
        id: "materials",
        label: "Study Material",
        count: counts.materials,
        icon: <FileText className="h-4 w-4" />,
      },
      {
        id: "homework",
        label: "Homework",
        count: counts.homework,
        icon: <ClipboardList className="h-4 w-4" />,
      },
      {
        id: "library",
        label: "Library",
        count: counts.library,
        icon: <LibraryBig className="h-4 w-4" />,
      },
    ],
    [counts]
  );

  /* =====================================================
     HANDLERS
  ===================================================== */

  function changeSection(next: Section) {
    setSection(next);
    setSearch("");
    setStatusFilter("All");
    setFormError("");
    setPreview(null);
  }

  function openAdd() {
    const next = initialForm(section);
    if (section === "homework") {
      next.startDate = today();
      next.endDate = today();
      next.dueDate = today();
    }

    setEditing(null);
    setForm(next);
    setFile(null);
    setFileError("");
    setFormError("");
    setModal(true);
  }

  function openEdit(record: LearningRecord) {
    const next = initialForm(section);
    Object.keys(next).forEach((key) => {
      const value = record[key];
      next[key] = value === undefined || value === null ? "" : String(value);
    });

    setPreview(null);
    setEditing(record);
    setForm(next);
    setFile(null);
    setFileError("");
    setFormError("");
    setModal(true);
  }

  function updateField(key: string, value: string) {
    setForm((old) => ({ ...old, [key]: value }));
  }

  function selectFile(selected?: File) {
    setFileError("");
    setFile(selected || null);
    if (!selected) return;

    const allowedExtension =
      /\.(pdf|doc|docx|ppt|pptx|xls|xlsx|jpg|jpeg|png|webp|txt)$/i;

    if (selected.size > 50 * 1024 * 1024) {
      setFile(null);
      setFileError("Maximum file size is 50 MB.");
      return;
    }

    if (!allowedExtension.test(selected.name)) {
      setFile(null);
      setFileError("Use PDF, DOC, DOCX, PPT, XLS, JPG, PNG or TXT.");
    }
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    if (!form.title.trim()) {
      setFormError(`${current.singular} title is required.`);
      return;
    }

    if (section === "homework") {
      if (!form.startDate || !form.endDate) {
        setFormError("Please select start date and end date.");
        return;
      }
      if (form.endDate < form.startDate) {
        setFormError("End date cannot be before start date.");
        return;
      }
      if (form.dueDate && form.dueDate < form.startDate) {
        setFormError("Due date cannot be before start date.");
        return;
      }
    }

    if (section === "library") {
      if (Number(form.available) > Number(form.quantity)) {
        setFormError("Available copies cannot exceed total quantity.");
        return;
      }
    }

    setSaving(true);
    setFormError("");

    try {
      let fileId = editing?.fileId || "";
      let fileName = editing?.fileName || "";
      let fileType = editing?.fileType || "";
      let fileSize = editing?.fileSize || 0;

      if (file) {
        const newFileId = await saveFile(file);
        if (editing?.fileId) {
          await deleteFile(editing.fileId);
        }
        fileId = newFileId;
        fileName = file.name;
        fileType = file.type;
        fileSize = file.size;
      }

      const payload: Record<string, unknown> = {
        ...form,
        title: form.title.trim(),
        status: form.status || "Published",
        fileId,
        fileName,
        fileType,
        fileSize,
      };

      upsertRecord(current.key, payload, editing?.id);

      setModal(false);
      setEditing(null);
      setFile(null);
      toast.success(
        editing ? `${current.singular} updated` : `${current.singular} saved`,
        `"${form.title.trim()}" has been saved to ${current.title.toLowerCase()}.`
      );
      loadRecords();
    } catch (error) {
      const errMsg =
        error instanceof Error ? error.message : "Unable to save record.";
      setFormError(errMsg);
      toast.error("Save failed", errMsg);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(record: LearningRecord) {
    const confirmed = await confirm({
      title: `Delete ${current.singular.toLowerCase()}?`,
      description: `"${titleOf(record)}" and any attached browser file will be permanently removed.`,
      confirmLabel: "Delete",
      cancelLabel: "Cancel",
      tone: "danger",
    });

    if (!confirmed) return;

    try {
      await deleteFile(record.fileId);
      removeRecord(current.key, record.id);
      if (preview?.id === record.id) setPreview(null);
      toast.success(
        `${current.singular} deleted`,
        `"${titleOf(record)}" was removed.`
      );
      loadRecords();
    } catch {
      toast.error("Delete failed", "Unable to delete record.");
    }
  }

  async function downloadAttachment(record: LearningRecord) {
    if (!record.fileId) {
      toast.info("No attachment", "This record does not have an uploaded file.");
      return;
    }

    try {
      const stored = await getFile(record.fileId);
      if (!stored) {
        toast.warning(
          "Attachment unavailable",
          "File not found in this browser. It may have been cleared."
        );
        return;
      }

      const url = URL.createObjectURL(stored.blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = stored.name || record.fileName || "download";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Download failed", "Unable to download file.");
    }
  }

  const hasActiveFilters = Boolean(search.trim()) || statusFilter !== "All";

  const SectionIcon =
    section === "courses"
      ? GraduationCap
      : section === "materials"
        ? FileText
        : section === "homework"
          ? ClipboardList
          : BookMarked;

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Courses & Learning"
        subtitle="Organise courses, study resources, homework assignments, and institute library."
        actions={
          <>
            <ActionButton
              variant="secondary"
              type="button"
              onClick={loadRecords}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </ActionButton>
            <ActionButton
              variant="primary"
              type="button"
              onClick={openAdd}
              icon={<Plus className="h-4 w-4" />}
            >
              Add {current.singular}
            </ActionButton>
          </>
        }
      />

      <KpiStrip items={kpiItems} columns={4} />

      <UnderlineTabs
        tabs={sectionTabs}
        active={section}
        onChange={changeSection}
        layoutId="sa-learning-section-tab"
      />

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={`Search ${current.title.toLowerCase()}...`}
        filters={
          <SegmentedTabs
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={setStatusFilter}
            layoutId="sa-learning-status-filter"
          />
        }
        rightSlot={
          <div className="flex items-center gap-3">
            <span>
              <strong className="sa-num font-semibold text-[var(--sa-text)]">
                {filtered.length}
              </strong>{" "}
              {filtered.length === 1 ? "record" : "records"}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("All");
                }}
                className="border-0 bg-transparent p-0 text-[12.5px] font-medium text-[var(--sa-accent)] transition-opacity hover:opacity-80"
              >
                Clear
              </button>
            )}
          </div>
        }
      />

      <div className="flex-1 bg-[var(--sa-surface)]">
        <AdminTabPanel tabKey={section}>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<SectionIcon className="h-5 w-5" />}
              title={
                hasActiveFilters
                  ? `No matching ${current.title.toLowerCase()}`
                  : `No ${current.title.toLowerCase()} added yet`
              }
              description={
                hasActiveFilters
                  ? "Try clearing your search or selecting another status filter."
                  : current.description
              }
              action={
                hasActiveFilters ? (
                  <ActionButton
                    variant="secondary"
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("All");
                    }}
                  >
                    Clear filters
                  </ActionButton>
                ) : (
                  <ActionButton
                    variant="primary"
                    type="button"
                    onClick={openAdd}
                    icon={<Plus className="h-4 w-4" />}
                  >
                    Add {current.singular}
                  </ActionButton>
                )
              }
            />
          ) : (
            <>
              {/* Desktop Full-Width Table */}
              <div className="hidden w-full overflow-x-auto md:block">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[11.5px] font-semibold text-[var(--sa-text-muted)]">
                      {section === "courses" && (
                        <>
                          <th className="py-2.5 pl-5 pr-3">Course</th>
                          <th className="px-3 py-2.5">Category & subject</th>
                          <th className="px-3 py-2.5">Instructor</th>
                          <th className="px-3 py-2.5">Duration</th>
                          <th className="px-3 py-2.5 text-right">Fee</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                        </>
                      )}

                      {section === "materials" && (
                        <>
                          <th className="py-2.5 pl-5 pr-3">Resource</th>
                          <th className="px-3 py-2.5">Course & subject</th>
                          <th className="px-3 py-2.5">Batch / grade</th>
                          <th className="px-3 py-2.5">Attachment</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                        </>
                      )}

                      {section === "homework" && (
                        <>
                          <th className="py-2.5 pl-5 pr-3">Assignment</th>
                          <th className="px-3 py-2.5">Course & batch</th>
                          <th className="px-3 py-2.5">Schedule</th>
                          <th className="px-3 py-2.5">Due date</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                        </>
                      )}

                      {section === "library" && (
                        <>
                          <th className="py-2.5 pl-5 pr-3">Book title</th>
                          <th className="px-3 py-2.5">Author & publisher</th>
                          <th className="px-3 py-2.5">Category</th>
                          <th className="px-3 py-2.5">Availability</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                        </>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[var(--sa-border)]">
                    {filtered.map((record) => {
                      const totalQty = Math.max(0, Number(record.quantity) || 0);
                      const availQty = Math.max(0, Number(record.available) || 0);
                      const availPct =
                        totalQty > 0
                          ? Math.min(100, Math.round((availQty / totalQty) * 100))
                          : 0;

                      return (
                        <tr
                          key={record.id}
                          onClick={() => setPreview(record)}
                          className="cursor-pointer transition-colors hover:bg-[var(--sa-surface-hover)]"
                        >
                          {/* Primary Column */}
                          <td className="max-w-[320px] py-3 pl-5 pr-3">
                            <div className="flex items-start gap-3">
                              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-text-secondary)]">
                                <SectionIcon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                                  {titleOf(record)}
                                </div>
                                <div className="mt-0.5 truncate text-[12px] text-[var(--sa-text-muted)]">
                                  {safeText(
                                    record.description || record.instructions,
                                    `Added ${formatDate(record.createdAt)}`
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Section-specific columns */}
                          {section === "courses" && (
                            <>
                              <td className="px-3 py-3 text-[13px] text-[var(--sa-text)]">
                                <div>{safeText(record.category, "General")}</div>
                                {record.subject && (
                                  <div className="text-[12px] text-[var(--sa-text-muted)]">
                                    {record.subject}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-3 text-[13px] text-[var(--sa-text-secondary)]">
                                {safeText(record.instructor)}
                              </td>
                              <td className="px-3 py-3 text-[13px] text-[var(--sa-text-secondary)]">
                                {safeText(record.duration)}
                              </td>
                              <td className="sa-num px-3 py-3 text-right text-[13px] font-semibold text-[var(--sa-text)]">
                                {formatFee(record.fee)}
                              </td>
                            </>
                          )}

                          {section === "materials" && (
                            <>
                              <td className="px-3 py-3 text-[13px] text-[var(--sa-text)]">
                                <div>{safeText(record.course, "Unassigned")}</div>
                                {record.subject && (
                                  <div className="text-[12px] text-[var(--sa-text-muted)]">
                                    {record.subject}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-3 text-[13px] text-[var(--sa-text-secondary)]">
                                {safeText(record.batch)}
                              </td>
                              <td className="max-w-[220px] px-3 py-3 text-[12.5px]">
                                <div className="truncate font-medium text-[var(--sa-text)]">
                                  {record.fileName || safeText(record.type, "Document")}
                                </div>
                                <div className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                                  {record.fileName
                                    ? `${safeText(record.type, "File")} · ${formatSize(record.fileSize)}`
                                    : "No file uploaded"}
                                </div>
                              </td>
                            </>
                          )}

                          {section === "homework" && (
                            <>
                              <td className="px-3 py-3 text-[13px] text-[var(--sa-text)]">
                                <div>{safeText(record.course, "Unassigned")}</div>
                                <div className="text-[12px] text-[var(--sa-text-muted)]">
                                  {[record.subject, record.batch]
                                    .filter(Boolean)
                                    .join(" · ") || "General"}
                                </div>
                              </td>
                              <td className="sa-num px-3 py-3 whitespace-nowrap text-[12.5px] text-[var(--sa-text-secondary)]">
                                {formatDate(record.startDate)} – {formatDate(record.endDate)}
                              </td>
                              <td className="sa-num px-3 py-3 whitespace-nowrap text-[12.5px] font-medium text-[var(--sa-text)]">
                                {formatDate(record.dueDate || record.endDate)}
                              </td>
                            </>
                          )}

                          {section === "library" && (
                            <>
                              <td className="px-3 py-3 text-[13px] text-[var(--sa-text)]">
                                <div>{safeText(record.author)}</div>
                                {(record.publisher || record.isbn) && (
                                  <div className="sa-num text-[12px] text-[var(--sa-text-muted)]">
                                    {[record.publisher, record.isbn]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-3 text-[13px] text-[var(--sa-text-secondary)]">
                                {safeText(record.category, "General")}
                              </td>
                              <td className="px-3 py-3">
                                <div className="flex w-[124px] flex-col gap-1">
                                  <div className="sa-num flex items-center justify-between text-[12px] font-medium text-[var(--sa-text)]">
                                    <span>
                                      {availQty} / {totalQty}
                                    </span>
                                    <span className="text-[11px] text-[var(--sa-text-muted)]">
                                      {availPct}%
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--sa-surface-subtle)]">
                                    <div
                                      className="h-full rounded-full transition-all"
                                      style={{
                                        width: `${availPct}%`,
                                        backgroundColor:
                                          availQty === 0
                                            ? "var(--sa-danger)"
                                            : "var(--sa-success)",
                                      }}
                                    />
                                  </div>
                                </div>
                              </td>
                            </>
                          )}

                          {/* Status */}
                          <td className="px-3 py-3">
                            <StatusIndicator
                              label={safeText(record.status, "Draft")}
                              tone={getStatusTone(record.status)}
                            />
                          </td>

                          {/* Actions */}
                          <td
                            className="py-3 pl-3 pr-5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                title="View details"
                                aria-label={`View ${titleOf(record)}`}
                                onClick={() => setPreview(record)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-text)]"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              {record.fileId && (
                                <button
                                  type="button"
                                  title="Download attachment"
                                  aria-label={`Download attachment for ${titleOf(record)}`}
                                  onClick={() => void downloadAttachment(record)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-accent)]"
                                >
                                  <Download className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                title="Edit"
                                aria-label={`Edit ${titleOf(record)}`}
                                onClick={() => openEdit(record)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-text)]"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                title="Delete"
                                aria-label={`Delete ${titleOf(record)}`}
                                onClick={() => void handleDelete(record)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Record Cards */}
              <div className="divide-y divide-[var(--sa-border)] md:hidden">
                {filtered.map((record) => {
                  const totalQty = Math.max(0, Number(record.quantity) || 0);
                  const availQty = Math.max(0, Number(record.available) || 0);
                  const availPct =
                    totalQty > 0
                      ? Math.min(100, Math.round((availQty / totalQty) * 100))
                      : 0;

                  return (
                    <article
                      key={record.id}
                      onClick={() => setPreview(record)}
                      className="flex flex-col gap-3 px-4 py-3.5 transition-colors active:bg-[var(--sa-surface-hover)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-text-secondary)]">
                            <SectionIcon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                              {titleOf(record)}
                            </h3>
                            <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-[var(--sa-text-muted)]">
                              {safeText(
                                record.description || record.instructions,
                                "No description added."
                              )}
                            </p>
                          </div>
                        </div>
                        <StatusIndicator
                          label={safeText(record.status, "Draft")}
                          tone={getStatusTone(record.status)}
                        />
                      </div>

                      {/* Mobile Section Metadata */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[var(--sa-text-secondary)]">
                        {section === "courses" && (
                          <>
                            <span className="inline-flex items-center gap-1">
                              <Layers3 className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                              {safeText(record.category, "General")}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock3 className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                              {safeText(record.duration, "No duration")}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="sa-num font-semibold text-[var(--sa-text)]">
                              {formatFee(record.fee)}
                            </span>
                          </>
                        )}

                        {section === "materials" && (
                          <>
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                              {safeText(record.course, "No course")}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{safeText(record.type, "Document")}</span>
                            {record.batch && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{record.batch}</span>
                              </>
                            )}
                          </>
                        )}

                        {section === "homework" && (
                          <>
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                              {safeText(record.course, "No course")}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="sa-num inline-flex items-center gap-1">
                              <CalendarDays className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                              Due {formatDate(record.dueDate || record.endDate)}
                            </span>
                          </>
                        )}

                        {section === "library" && (
                          <>
                            <span>{safeText(record.author, "Author not set")}</span>
                            <span aria-hidden="true">·</span>
                            <span>{safeText(record.category, "General")}</span>
                          </>
                        )}
                      </div>

                      {section === "library" && (
                        <div className="flex items-center gap-3">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--sa-surface-subtle)]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${availPct}%`,
                                backgroundColor:
                                  availQty === 0
                                    ? "var(--sa-danger)"
                                    : "var(--sa-success)",
                              }}
                            />
                          </div>
                          <span className="sa-num shrink-0 text-[12px] font-medium text-[var(--sa-text-secondary)]">
                            {availQty}/{totalQty} available
                          </span>
                        </div>
                      )}

                      {record.fileName && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            void downloadAttachment(record);
                          }}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2 text-[12.5px]"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <FileUp className="h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)]" />
                            <span className="truncate font-medium text-[var(--sa-text)]">
                              {record.fileName}
                            </span>
                          </div>
                          <span className="sa-num shrink-0 text-[11.5px] text-[var(--sa-text-muted)]">
                            {formatSize(record.fileSize)}
                          </span>
                        </div>
                      )}

                      <div
                        className="flex items-center gap-2 pt-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ActionButton
                          variant="secondary"
                          type="button"
                          onClick={() => setPreview(record)}
                          icon={<Eye className="h-4 w-4" />}
                          className="min-h-[44px] flex-1"
                        >
                          View
                        </ActionButton>
                        <ActionButton
                          variant="secondary"
                          type="button"
                          onClick={() => openEdit(record)}
                          icon={<Pencil className="h-4 w-4" />}
                          className="min-h-[44px] flex-1"
                        >
                          Edit
                        </ActionButton>
                        {record.fileId && (
                          <button
                            type="button"
                            aria-label="Download attachment"
                            onClick={() => void downloadAttachment(record)}
                            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] active:scale-[0.98]"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label="Delete record"
                          onClick={() => void handleDelete(record)}
                          className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-danger)] active:scale-[0.98]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </AdminTabPanel>
      </div>

      {/* ADD / EDIT ADAPTIVE SHEET */}
      <AdaptiveSheet
        open={modal}
        onClose={() => {
          if (!saving) setModal(false);
        }}
        title={
          editing ? `Edit ${current.singular}` : `Add ${current.singular}`
        }
        subtitle={current.description}
        width="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <ActionButton
              variant="secondary"
              type="button"
              onClick={() => setModal(false)}
              disabled={saving}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              Cancel
            </ActionButton>
            <ActionButton
              variant="primary"
              type="submit"
              form="learning-record-form"
              loading={saving}
              disabled={saving || Boolean(fileError)}
              icon={<CheckCircle2 className="h-4 w-4" />}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              {saving
                ? "Saving..."
                : editing
                  ? "Update Record"
                  : "Save Record"}
            </ActionButton>
          </div>
        }
      >
        <form
          id="learning-record-form"
          onSubmit={handleSave}
          className="flex flex-col gap-4"
        >
          {formError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-danger-soft)] px-3.5 py-3 text-[13px] text-[var(--sa-danger)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className={`${LABEL_CLASS} sm:col-span-2`}>
              <span>
                {section === "library"
                  ? "Book title"
                  : `${current.singular} title`}{" "}
                <span className="text-[var(--sa-danger)]">*</span>
              </span>
              <input
                required
                value={form.title}
                onChange={(e) => updateField("title", e.target.value)}
                placeholder={`Enter ${current.singular.toLowerCase()} title`}
                className={INPUT_CLASS}
              />
            </label>

            {/* COURSES FIELDS */}
            {section === "courses" && (
              <>
                <label className={LABEL_CLASS}>
                  <span>Category</span>
                  <input
                    value={form.category}
                    onChange={(e) => updateField("category", e.target.value)}
                    placeholder="Drawing, Music, Dance..."
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Duration</span>
                  <input
                    value={form.duration}
                    onChange={(e) => updateField("duration", e.target.value)}
                    placeholder="e.g. 6 Months"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Course fee (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={form.fee}
                    onChange={(e) => updateField("fee", e.target.value)}
                    placeholder="0"
                    className={`${INPUT_CLASS} sa-num`}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Subject</span>
                  <input
                    value={form.subject}
                    onChange={(e) => updateField("subject", e.target.value)}
                    placeholder="Primary subject"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Instructor</span>
                  <input
                    value={form.instructor}
                    onChange={(e) => updateField("instructor", e.target.value)}
                    placeholder="Lead instructor"
                    className={INPUT_CLASS}
                  />
                </label>
              </>
            )}

            {/* STUDY MATERIAL FIELDS */}
            {section === "materials" && (
              <>
                <label className={LABEL_CLASS}>
                  <span>Course</span>
                  <select
                    value={form.course}
                    onChange={(e) => updateField("course", e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select course</option>
                    {courses.map((course) => (
                      <option key={course.id} value={titleOf(course)}>
                        {titleOf(course)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={LABEL_CLASS}>
                  <span>Subject</span>
                  <input
                    value={form.subject}
                    onChange={(e) => updateField("subject", e.target.value)}
                    placeholder="Subject name"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Material type</span>
                  <select
                    value={form.type}
                    onChange={(e) => updateField("type", e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option>PDF</option>
                    <option>Document</option>
                    <option>Presentation</option>
                    <option>Image</option>
                    <option>Other</option>
                  </select>
                </label>

                <label className={LABEL_CLASS}>
                  <span>Batch / grade</span>
                  <input
                    value={form.batch}
                    onChange={(e) => updateField("batch", e.target.value)}
                    placeholder="e.g. Primary III"
                    className={INPUT_CLASS}
                  />
                </label>
              </>
            )}

            {/* HOMEWORK FIELDS */}
            {section === "homework" && (
              <>
                <label className={LABEL_CLASS}>
                  <span>Course</span>
                  <select
                    value={form.course}
                    onChange={(e) => updateField("course", e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select course</option>
                    {courses.map((course) => (
                      <option key={course.id} value={titleOf(course)}>
                        {titleOf(course)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={LABEL_CLASS}>
                  <span>Subject</span>
                  <input
                    value={form.subject}
                    onChange={(e) => updateField("subject", e.target.value)}
                    placeholder="Subject name"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Batch / grade</span>
                  <input
                    value={form.batch}
                    onChange={(e) => updateField("batch", e.target.value)}
                    placeholder="Target batch"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>
                    Start date <span className="text-[var(--sa-danger)]">*</span>
                  </span>
                  <input
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) => updateField("startDate", e.target.value)}
                    className={`${INPUT_CLASS} sa-num`}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>
                    End date <span className="text-[var(--sa-danger)]">*</span>
                  </span>
                  <input
                    type="date"
                    required
                    value={form.endDate}
                    onChange={(e) => updateField("endDate", e.target.value)}
                    className={`${INPUT_CLASS} sa-num`}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Submission due date</span>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => updateField("dueDate", e.target.value)}
                    className={`${INPUT_CLASS} sa-num`}
                  />
                </label>
              </>
            )}

            {/* LIBRARY FIELDS */}
            {section === "library" && (
              <>
                <label className={LABEL_CLASS}>
                  <span>Author</span>
                  <input
                    value={form.author}
                    onChange={(e) => updateField("author", e.target.value)}
                    placeholder="Author name"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Category</span>
                  <input
                    value={form.category}
                    onChange={(e) => updateField("category", e.target.value)}
                    placeholder="General, Reference..."
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>ISBN</span>
                  <input
                    value={form.isbn}
                    onChange={(e) => updateField("isbn", e.target.value)}
                    placeholder="ISBN number"
                    className={`${INPUT_CLASS} sa-num`}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Publisher</span>
                  <input
                    value={form.publisher}
                    onChange={(e) => updateField("publisher", e.target.value)}
                    placeholder="Publisher name"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Total quantity</span>
                  <input
                    type="number"
                    min="0"
                    value={form.quantity}
                    onChange={(e) => updateField("quantity", e.target.value)}
                    className={`${INPUT_CLASS} sa-num`}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Available copies</span>
                  <input
                    type="number"
                    min="0"
                    value={form.available}
                    onChange={(e) => updateField("available", e.target.value)}
                    className={`${INPUT_CLASS} sa-num`}
                  />
                </label>
              </>
            )}

            {/* STATUS */}
            <label className={LABEL_CLASS}>
              <span>Status</span>
              <select
                value={form.status}
                onChange={(e) => updateField("status", e.target.value)}
                className={INPUT_CLASS}
              >
                <option>Published</option>
                <option>Draft</option>
                <option>Archived</option>
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </label>

            {/* DESCRIPTION / INSTRUCTIONS */}
            <label className={`${LABEL_CLASS} sm:col-span-2`}>
              <span>
                {section === "homework" ? "Instructions" : "Description"}
              </span>
              <textarea
                rows={4}
                value={
                  section === "homework" ? form.instructions : form.description
                }
                onChange={(e) =>
                  updateField(
                    section === "homework" ? "instructions" : "description",
                    e.target.value
                  )
                }
                placeholder="Enter details..."
                className={TEXTAREA_CLASS}
              />
            </label>
          </div>

          {/* DRAG & DROP FILE UPLOAD */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[12.5px] font-medium text-[var(--sa-text-secondary)]">
              Attachment (optional)
            </span>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                selectFile(e.dataTransfer.files?.[0]);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                dragOver
                  ? "border-[var(--sa-accent)] bg-[var(--sa-accent-soft)]"
                  : "border-[var(--sa-border-strong)] bg-[var(--sa-surface-subtle)] hover:border-[var(--sa-accent)] hover:bg-[var(--sa-surface-hover)]"
              }`}
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)]">
                <Upload className="h-4 w-4" />
              </div>
              <div className="max-w-full truncate text-[13px] font-semibold text-[var(--sa-text)]">
                {file?.name ||
                  editing?.fileName ||
                  "Drop a file here or click to browse"}
              </div>
              <div className="text-[11.5px] text-[var(--sa-text-muted)]">
                PDF, DOC, DOCX, PPT, XLS, JPG, PNG, TXT · Maximum 50 MB
              </div>
              <input
                type="file"
                className="sr-only"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.txt"
                onChange={(e) => selectFile(e.target.files?.[0])}
              />
            </label>

            {fileError && (
              <div className="flex items-center gap-1.5 text-[12px] text-[var(--sa-danger)]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{fileError}</span>
              </div>
            )}

            {file && !fileError && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 py-2 text-[12px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--sa-success)]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="sa-num">{formatSize(file.size)}</span> ready to upload
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setFileError("");
                  }}
                  className="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-[12px] font-medium text-[var(--sa-text-muted)] hover:text-[var(--sa-text)]"
                >
                  <X className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            )}
          </div>
        </form>
      </AdaptiveSheet>

      {/* RECORD INSPECTOR SHEET */}
      <AdaptiveSheet
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview ? titleOf(preview) : "Record Details"}
        subtitle={
          preview
            ? `${current.singular} · Added ${formatDate(preview.createdAt)}`
            : undefined
        }
        width="md"
        footer={
          preview && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ActionButton
                variant="secondary"
                type="button"
                onClick={() => openEdit(preview)}
                icon={<Pencil className="h-3.5 w-3.5" />}
              >
                Edit
              </ActionButton>
              <div className="flex items-center gap-2">
                {preview.fileId && (
                  <ActionButton
                    variant="primary"
                    type="button"
                    onClick={() => void downloadAttachment(preview)}
                    icon={<Download className="h-4 w-4" />}
                  >
                    Download Attachment
                  </ActionButton>
                )}
                <ActionButton
                  variant="secondary"
                  type="button"
                  onClick={() => setPreview(null)}
                >
                  Close
                </ActionButton>
              </div>
            </div>
          )
        }
      >
        {preview && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-[var(--sa-border)] pb-3">
              <span className="text-[12px] font-medium text-[var(--sa-text-muted)]">
                Status
              </span>
              <StatusIndicator
                label={safeText(preview.status, "Draft")}
                tone={getStatusTone(preview.status)}
              />
            </div>

            {(preview.description || preview.instructions) && (
              <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] p-3.5">
                <div className="text-[11.5px] font-semibold text-[var(--sa-text-muted)]">
                  {section === "homework" ? "Instructions" : "Description"}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[var(--sa-text)]">
                  {String(preview.description || preview.instructions)}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-border)] sm:grid-cols-2">
              {Object.entries(preview).map(([key, value]) => {
                if (
                  [
                    "id",
                    "title",
                    "name",
                    "status",
                    "description",
                    "instructions",
                    "fileId",
                    "fileName",
                    "fileType",
                    "fileSize",
                  ].includes(key)
                ) {
                  return null;
                }
                if (value === undefined || value === null || value === "") {
                  return null;
                }

                const formattedValue =
                  key === "fee"
                    ? formatFee(value as string | number)
                    : key.toLowerCase().includes("date") ||
                        key === "createdAt" ||
                        key === "updatedAt"
                      ? formatDate(String(value))
                      : String(value);

                return (
                  <div key={key} className="bg-[var(--sa-surface)] p-3.5">
                    <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                      {formatFieldLabel(key)}
                    </div>
                    <div className="sa-num mt-1 break-words text-[13.5px] font-semibold text-[var(--sa-text)]">
                      {formattedValue}
                    </div>
                  </div>
                );
              })}
            </div>

            {preview.fileName && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3.5 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileUp className="h-4 w-4 shrink-0 text-[var(--sa-text-muted)]" />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold text-[var(--sa-text)]">
                      {preview.fileName}
                    </div>
                    <div className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                      {formatSize(preview.fileSize)}
                    </div>
                  </div>
                </div>
                {preview.fileId && (
                  <ActionButton
                    variant="secondary"
                    type="button"
                    onClick={() => void downloadAttachment(preview)}
                    icon={<Download className="h-3.5 w-3.5" />}
                  >
                    Download
                  </ActionButton>
                )}
              </div>
            )}
          </div>
        )}
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}
