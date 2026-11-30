
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  GraduationCap,
  FileText,
  ClipboardList,
  LibraryBig,
  Plus,
  Search,
  Pencil,
  Trash2,
  Download,
  Eye,
  X,
  Upload,
  CalendarDays,
  Clock3,
  Layers3,
  BookMarked,
  RefreshCw,
  Filter,
  CheckCircle2,
  AlertCircle,
  FileUp,
} from "lucide-react";

import {
  readRecords,
  upsertRecord,
  removeRecord,
} from "@/lib/store";

import type { DataRecord } from "@/lib/store";
import styles from "./courses-learning.module.css";

/* =====================================================
   TYPES
===================================================== */

type Section = "courses" | "materials" | "homework" | "library";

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

function formatSize(size?: number): string {
  if (!size) return "—";

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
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
        db.createObjectStore(STORE_NAME, {
          keyPath: "id",
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveFile(file: File): Promise<string> {
  const db = await openFileDB();

  const id = `FILE-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;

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
  const [section, setSection] = useState<Section>("courses");

  const [records, setRecords] = useState<LearningRecord[]>([]);
  const [courses, setCourses] = useState<LearningRecord[]>([]);

  // IMPORTANT: Initial values are static for SSR hydration.
  const [counts, setCounts] = useState({
    courses: 0,
    materials: 0,
    homework: 0,
    library: 0,
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<LearningRecord | null>(null);
  const [preview, setPreview] = useState<LearningRecord | null>(null);

  const [form, setForm] = useState<FormState>(
    initialForm("courses")
  );

  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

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
     FILTERING
  ===================================================== */

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return records.filter((record) => {
      const searchable = [
        titleOf(record),
        record.description || "",
        record.course || "",
        record.subject || "",
        record.category || "",
        record.author || "",
        record.batch || "",
      ]
        .join(" ")
        .toLowerCase();

      const searchMatch = !query || searchable.includes(query);

      const statusMatch =
        statusFilter === "All" ||
        record.status === statusFilter;

      return searchMatch && statusMatch;
    });
  }, [records, search, statusFilter]);

  /* =====================================================
     SECTION CHANGE
  ===================================================== */

  function changeSection(next: Section) {
    setSection(next);
    setSearch("");
    setStatusFilter("All");
    setMessage("");
    setPreview(null);
  }

  /* =====================================================
     FORM
  ===================================================== */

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
    setMessage("");
    setModal(true);
  }

  function openEdit(record: LearningRecord) {
    const next = initialForm(section);

    Object.keys(next).forEach((key) => {
      const value = record[key];

      next[key] =
        value === undefined || value === null
          ? ""
          : String(value);
    });

    setEditing(record);
    setForm(next);
    setFile(null);
    setFileError("");
    setMessage("");
    setModal(true);
  }

  function updateField(key: string, value: string) {
    setForm((old) => ({
      ...old,
      [key]: value,
    }));
  }

  /* =====================================================
     FILE VALIDATION
  ===================================================== */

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
      setFileError(
        "Use PDF, DOC, DOCX, PPT, XLS, JPG, PNG or TXT."
      );
    }
  }

  /* =====================================================
     SAVE RECORD
  ===================================================== */

  async function handleSave(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving) return;

    if (!form.title.trim()) {
      setMessage(`${current.singular} title is required.`);
      return;
    }

    if (section === "homework") {
      if (!form.startDate || !form.endDate) {
        setMessage("Please select start date and end date.");
        return;
      }

      if (form.endDate < form.startDate) {
        setMessage("End date cannot be before start date.");
        return;
      }

      if (
        form.dueDate &&
        form.dueDate < form.startDate
      ) {
        setMessage("Due date cannot be before start date.");
        return;
      }
    }

    if (section === "library") {
      if (
        Number(form.available) > Number(form.quantity)
      ) {
        setMessage(
          "Available copies cannot exceed total quantity."
        );
        return;
      }
    }

    setSaving(true);
    setMessage("");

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

      upsertRecord(
        current.key,
        payload,
        editing?.id
      );

      setModal(false);
      setEditing(null);
      setFile(null);

      setMessage(
        `${current.singular} saved successfully.`
      );

      loadRecords();
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to save record."
      );
    } finally {
      setSaving(false);
    }
  }

  /* =====================================================
     DELETE RECORD
  ===================================================== */

  async function handleDelete(record: LearningRecord) {
    const confirmed = window.confirm(
      `Delete "${titleOf(record)}"?`
    );

    if (!confirmed) return;

    try {
      await deleteFile(record.fileId);

      removeRecord(current.key, record.id);

      setMessage(
        `${current.singular} deleted successfully.`
      );

      loadRecords();
    } catch (error) {
      console.error(error);
      setMessage("Unable to delete record.");
    }
  }

  /* =====================================================
     DOWNLOAD ATTACHMENT
  ===================================================== */

  async function downloadAttachment(
    record: LearningRecord
  ) {
    if (!record.fileId) {
      setMessage("No attachment available.");
      return;
    }

    try {
      const stored = await getFile(record.fileId);

      if (!stored) {
        setMessage(
          "File not found in this browser. It may have been cleared."
        );
        return;
      }

      const url = URL.createObjectURL(stored.blob);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download =
        stored.name || record.fileName || "download";

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      setMessage("Unable to download file.");
    }
  }

  /* =====================================================
     TAB CONFIGURATION
  ===================================================== */

  const tabs = [
    {
      key: "courses" as Section,
      label: "Courses",
      icon: GraduationCap,
      count: counts.courses,
    },
    {
      key: "materials" as Section,
      label: "Study Material",
      icon: FileText,
      count: counts.materials,
    },
    {
      key: "homework" as Section,
      label: "Homework",
      icon: ClipboardList,
      count: counts.homework,
    },
    {
      key: "library" as Section,
      label: "Library",
      icon: LibraryBig,
      count: counts.library,
    },
  ];

  /* =====================================================
     RENDER
  ===================================================== */

  return (
    <main className={styles.page}>

      {/* HERO HEADER */}

      <header className={styles.hero}>
        <div className={styles.heroText}>
          <div className={styles.breadcrumb}>
            STUDY ARENA / ACADEMIC OPERATIONS / LEARNING
          </div>

          <h1>
            Courses & Learning <em>Management</em>
          </h1>

          <p>
            Organise courses, study resources, homework
            assignments and your institute library.
          </p>
        </div>

        <div className={styles.heroActions}>
          <button
            type="button"
            className={styles.refreshButton}
            onClick={loadRecords}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            type="button"
            className={styles.addButton}
            onClick={openAdd}
          >
            <Plus size={18} />
            Add {current.singular}
          </button>
        </div>

        <div className={styles.heroDecoration}>
          <BookOpen size={110} />
        </div>
      </header>

      {/* NOTIFICATION */}

      {message && (
        <div className={styles.message}>
          <CheckCircle2 size={17} />
          <span>{message}</span>

          <button
            type="button"
            onClick={() => setMessage("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* OVERVIEW CARDS */}

      <section className={styles.overview}>
        {tabs.map(({ key, label, icon: Icon, count }) => (
          <div
            className={styles.overviewCard}
            key={key}
          >
            <span
              className={`${styles.overviewIcon} ${
                key === "courses"
                  ? styles.iconPurple
                  : key === "materials"
                    ? styles.iconBlue
                    : key === "homework"
                      ? styles.iconOrange
                      : styles.iconGreen
              }`}
            >
              <Icon />
            </span>

            <div>
              <small>{label}</small>
              <strong>{count}</strong>

              <span>
                {key === "courses"
                  ? "Course catalogue"
                  : key === "materials"
                    ? "Uploaded resources"
                    : key === "homework"
                      ? "Assignments"
                      : "Library records"}
              </span>
            </div>
          </div>
        ))}
      </section>

      {/* NAVIGATION TABS */}

      <nav className={styles.tabs}>
        {tabs.map(({ key, label, icon: Icon, count }) => (
          <button
            type="button"
            key={key}
            onClick={() => changeSection(key)}
            className={`${styles.tab} ${
              section === key ? styles.activeTab : ""
            }`}
          >
            <Icon size={19} />
            <span>{label}</span>
            <b>{count}</b>
          </button>
        ))}
      </nav>

      {/* WORKSPACE */}

      <section className={styles.workspace}>
        <div className={styles.sectionHeader}>
          <div>
            <span className={styles.sectionEyebrow}>
              LEARNING WORKSPACE
            </span>

            <h2>{current.title}</h2>
            <p>{current.description}</p>
          </div>

          <button
            type="button"
            className={styles.mobileAddButton}
            onClick={openAdd}
          >
            <Plus size={16} />
            Add
          </button>
        </div>

        {/* SEARCH AND FILTER */}

        <div className={styles.filters}>
          <label className={styles.search}>
            <Search size={18} />

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder={`Search ${current.title.toLowerCase()}...`}
            />
          </label>

          <label className={styles.statusFilter}>
            <Filter size={16} />

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
            >
              <option value="All">All Status</option>
              <option value="Published">Published</option>
              <option value="Draft">Draft</option>
              <option value="Archived">Archived</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </label>

          <span className={styles.resultCount}>
            {filtered.length} records
          </span>
        </div>

        {/* EMPTY STATE */}

        {filtered.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIllustration}>
              {section === "courses" ? (
                <GraduationCap size={38} />
              ) : section === "materials" ? (
                <FileText size={38} />
              ) : section === "homework" ? (
                <ClipboardList size={38} />
              ) : (
                <LibraryBig size={38} />
              )}
            </div>

            <h3>
              No {current.title.toLowerCase()} added yet
            </h3>

            <p>
              Add your first record to start managing
              this section.
            </p>

            <button
              type="button"
              className={styles.addButton}
              onClick={openAdd}
            >
              <Plus size={17} />
              Add {current.singular}
            </button>
          </div>
        ) : (

          /* RECORD CARDS */

          <div className={styles.cardGrid}>
            {filtered.map((record) => (
              <article
                className={styles.recordCard}
                key={record.id}
              >
                <div className={styles.cardTop}>
                  <div className={styles.cardIcon}>
                    {section === "courses" ? (
                      <GraduationCap />
                    ) : section === "materials" ? (
                      <FileText />
                    ) : section === "homework" ? (
                      <ClipboardList />
                    ) : (
                      <BookMarked />
                    )}
                  </div>

                  <span
                    className={`${styles.status} ${
                      record.status === "Published" ||
                      record.status === "Active"
                        ? styles.statusActive
                        : record.status === "Archived" ||
                          record.status === "Inactive"
                          ? styles.statusMuted
                          : styles.statusDraft
                    }`}
                  >
                    {safeText(record.status, "Draft")}
                  </span>
                </div>

                <h3>{titleOf(record)}</h3>

                <p className={styles.cardDescription}>
                  {safeText(
                    record.description ||
                    record.instructions,
                    "No description added."
                  )}
                </p>

                <div className={styles.cardMeta}>

                  {section === "courses" && (
                    <>
                      <span>
                        <Layers3 size={14} />
                        {safeText(record.category, "General")}
                      </span>

                      <span>
                        <Clock3 size={14} />
                        {safeText(record.duration, "Duration not set")}
                      </span>

                      <span className={styles.metaStrong}>
                        ₹{safeText(record.fee, "0")}
                      </span>
                    </>
                  )}

                  {section === "materials" && (
                    <>
                      <span>
                        <BookOpen size={14} />
                        {safeText(record.course, "No course linked")}
                      </span>

                      <span>
                        <FileText size={14} />
                        {safeText(record.type, "Document")}
                      </span>

                      <span>
                        {safeText(record.batch, "Batch not set")}
                      </span>
                    </>
                  )}

                  {section === "homework" && (
                    <>
                      <span>
                        <BookOpen size={14} />
                        {safeText(record.course, "No course linked")}
                      </span>

                      <span>
                        <CalendarDays size={14} />
                        {formatDate(record.startDate)} –{" "}
                        {formatDate(record.endDate)}
                      </span>

                      <span>
                        <Clock3 size={14} />
                        Due: {formatDate(
                          record.dueDate || record.endDate
                        )}
                      </span>
                    </>
                  )}

                  {section === "library" && (
                    <>
                      <span>
                        <BookMarked size={14} />
                        {safeText(record.author, "Author not added")}
                      </span>

                      <span>
                        <Layers3 size={14} />
                        {safeText(record.category, "General")}
                      </span>

                      <span>
                        Available: {safeText(record.available, "0")} /{" "}
                        {safeText(record.quantity, "0")}
                      </span>
                    </>
                  )}
                </div>

                {/* ATTACHMENT */}

                {record.fileName && (
                  <div className={styles.attachment}>
                    <FileUp size={16} />

                    <span title={record.fileName}>
                      {record.fileName}
                    </span>

                    <small>
                      {formatSize(record.fileSize)}
                    </small>
                  </div>
                )}

                {/* CARD FOOTER */}

                <div className={styles.cardFooter}>
                  <span className={styles.createdDate}>
                    Added {formatDate(record.createdAt)}
                  </span>

                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      title="View"
                      onClick={() => setPreview(record)}
                    >
                      <Eye size={16} />
                    </button>

                    {record.fileId && (
                      <button
                        type="button"
                        title="Download"
                        onClick={() =>
                          void downloadAttachment(record)
                        }
                      >
                        <Download size={16} />
                      </button>
                    )}

                    <button
                      type="button"
                      title="Edit"
                      onClick={() => openEdit(record)}
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      title="Delete"
                      className={styles.deleteAction}
                      onClick={() => void handleDelete(record)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* ADD / EDIT MODAL */}

      {modal && (
        <div
          className={styles.overlay}
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              setModal(false);
            }
          }}
        >
          <section className={styles.modal}>
            <header className={styles.modalHeader}>
              <div>
                <span className={styles.sectionEyebrow}>
                  {editing ? "UPDATE RECORD" : "CREATE NEW RECORD"}
                </span>

                <h2>
                  {editing
                    ? `Edit ${current.singular}`
                    : `Add ${current.singular}`}
                </h2>

                <p>
                  Enter details and save your record.
                </p>
              </div>

              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setModal(false)}
                disabled={saving}
              >
                <X />
              </button>
            </header>

            <form onSubmit={handleSave}>
              <div className={styles.formGrid}>

                <label className={styles.fullField}>
                  {section === "library"
                    ? "Book Title *"
                    : `${current.singular} Title *`}

                  <input
                    required
                    value={form.title}
                    onChange={(event) =>
                      updateField("title", event.target.value)
                    }
                    placeholder="Enter title"
                  />
                </label>

                {/* COURSES FIELDS */}

                {section === "courses" && (
                  <>
                    <label>
                      Category
                      <input
                        value={form.category}
                        onChange={(event) =>
                          updateField("category", event.target.value)
                        }
                        placeholder="Drawing, Music, Dance..."
                      />
                    </label>

                    <label>
                      Duration
                      <input
                        value={form.duration}
                        onChange={(event) =>
                          updateField("duration", event.target.value)
                        }
                        placeholder="e.g. 6 Months"
                      />
                    </label>

                    <label>
                      Course Fee (₹)
                      <input
                        type="number"
                        min="0"
                        value={form.fee}
                        onChange={(event) =>
                          updateField("fee", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Subject
                      <input
                        value={form.subject}
                        onChange={(event) =>
                          updateField("subject", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Instructor
                      <input
                        value={form.instructor}
                        onChange={(event) =>
                          updateField("instructor", event.target.value)
                        }
                      />
                    </label>
                  </>
                )}

                {/* STUDY MATERIAL FIELDS */}

                {section === "materials" && (
                  <>
                    <label>
                      Course
                      <select
                        value={form.course}
                        onChange={(event) =>
                          updateField("course", event.target.value)
                        }
                      >
                        <option value="">Select course</option>

                        {courses.map((course) => (
                          <option
                            key={course.id}
                            value={titleOf(course)}
                          >
                            {titleOf(course)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Subject
                      <input
                        value={form.subject}
                        onChange={(event) =>
                          updateField("subject", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Material Type
                      <select
                        value={form.type}
                        onChange={(event) =>
                          updateField("type", event.target.value)
                        }
                      >
                        <option>PDF</option>
                        <option>Document</option>
                        <option>Presentation</option>
                        <option>Image</option>
                        <option>Other</option>
                      </select>
                    </label>

                    <label>
                      Batch / Grade
                      <input
                        value={form.batch}
                        onChange={(event) =>
                          updateField("batch", event.target.value)
                        }
                        placeholder="Primary III"
                      />
                    </label>
                  </>
                )}

                {/* HOMEWORK FIELDS */}

                {section === "homework" && (
                  <>
                    <label>
                      Course
                      <select
                        value={form.course}
                        onChange={(event) =>
                          updateField("course", event.target.value)
                        }
                      >
                        <option value="">Select course</option>

                        {courses.map((course) => (
                          <option
                            key={course.id}
                            value={titleOf(course)}
                          >
                            {titleOf(course)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Subject
                      <input
                        value={form.subject}
                        onChange={(event) =>
                          updateField("subject", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Batch / Grade
                      <input
                        value={form.batch}
                        onChange={(event) =>
                          updateField("batch", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Start Date *
                      <input
                        type="date"
                        required
                        value={form.startDate}
                        onChange={(event) =>
                          updateField("startDate", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      End Date *
                      <input
                        type="date"
                        required
                        value={form.endDate}
                        onChange={(event) =>
                          updateField("endDate", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Submission Due Date
                      <input
                        type="date"
                        value={form.dueDate}
                        onChange={(event) =>
                          updateField("dueDate", event.target.value)
                        }
                      />
                    </label>
                  </>
                )}

                {/* LIBRARY FIELDS */}

                {section === "library" && (
                  <>
                    <label>
                      Author
                      <input
                        value={form.author}
                        onChange={(event) =>
                          updateField("author", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Category
                      <input
                        value={form.category}
                        onChange={(event) =>
                          updateField("category", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      ISBN
                      <input
                        value={form.isbn}
                        onChange={(event) =>
                          updateField("isbn", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Publisher
                      <input
                        value={form.publisher}
                        onChange={(event) =>
                          updateField("publisher", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Total Quantity
                      <input
                        type="number"
                        min="0"
                        value={form.quantity}
                        onChange={(event) =>
                          updateField("quantity", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Available Copies
                      <input
                        type="number"
                        min="0"
                        value={form.available}
                        onChange={(event) =>
                          updateField("available", event.target.value)
                        }
                      />
                    </label>
                  </>
                )}

                {/* DESCRIPTION */}

                <label className={styles.fullField}>
                  {section === "homework"
                    ? "Instructions"
                    : "Description"}

                  <textarea
                    rows={4}
                    value={
                      section === "homework"
                        ? form.instructions
                        : form.description
                    }
                    onChange={(event) =>
                      updateField(
                        section === "homework"
                          ? "instructions"
                          : "description",
                        event.target.value
                      )
                    }
                    placeholder="Enter details..."
                  />
                </label>

                {/* STATUS */}

                <label>
                  Status
                  <select
                    value={form.status}
                    onChange={(event) =>
                      updateField("status", event.target.value)
                    }
                  >
                    <option>Published</option>
                    <option>Draft</option>
                    <option>Archived</option>
                    <option>Active</option>
                    <option>Inactive</option>
                  </select>
                </label>

                {/* FILE UPLOAD */}

                <div className={styles.fileField}>
                  <span>Attachment (Optional)</span>

                  <label className={styles.uploadBox}>
                    <Upload size={21} />

                    <strong>
                      {file?.name ||
                        editing?.fileName ||
                        "Choose a file"}
                    </strong>

                    <small>
                      PDF, DOC, DOCX, PPT, XLS, JPG, PNG, TXT
                      · Maximum 50 MB
                    </small>

                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.txt"
                      onChange={(event) =>
                        selectFile(event.target.files?.[0])
                      }
                    />
                  </label>

                  {fileError && (
                    <small className={styles.fileError}>
                      <AlertCircle size={14} />
                      {fileError}
                    </small>
                  )}

                  {file && (
                    <small className={styles.fileSelected}>
                      <CheckCircle2 size={14} />
                      {formatSize(file.size)} selected
                    </small>
                  )}
                </div>
              </div>

              <footer className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => setModal(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className={styles.addButton}
                  disabled={saving || !!fileError}
                >
                  {saving
                    ? "Saving..."
                    : (
                      <>
                        <CheckCircle2 size={17} />
                        {editing ? "Update Record" : "Save Record"}
                      </>
                    )}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {/* PREVIEW MODAL */}

      {preview && (
        <div
          className={styles.overlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPreview(null);
            }
          }}
        >
          <section className={styles.previewModal}>
            <header className={styles.modalHeader}>
              <div>
                <span className={styles.sectionEyebrow}>
                  RECORD DETAILS
                </span>

                <h2>{titleOf(preview)}</h2>
              </div>

              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setPreview(null)}
              >
                <X />
              </button>
            </header>

            <div className={styles.previewDetails}>
              {Object.entries(preview).map(([key, value]) => {
                if (
                  [
                    "id",
                    "fileId",
                    "fileType",
                    "fileSize",
                  ].includes(key)
                ) {
                  return null;
                }

                if (
                  value === undefined ||
                  value === null ||
                  value === ""
                ) {
                  return null;
                }

                return (
                  <div key={key}>
                    <span>
                      {key
                        .replace(/([A-Z])/g, " $1")
                        .replace(/^./, (s) => s.toUpperCase())}
                    </span>

                    <strong>{String(value)}</strong>
                  </div>
                );
              })}
            </div>

            {preview.fileId && (
              <button
                type="button"
                className={styles.downloadButton}
                onClick={() =>
                  void downloadAttachment(preview)
                }
              >
                <Download size={17} />
                Download Attachment
              </button>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
