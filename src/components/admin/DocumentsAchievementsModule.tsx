"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Rnd } from "react-rnd";
import { QRCodeSVG } from "qrcode.react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Award,
  Bold,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileCheck2,
  ImagePlus,
  Info,
  Layers,
  Minus,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Trophy,
  Upload,
  Users,
  X,
} from "lucide-react";
import { exportCsv, type DataRecord } from "@/lib/store";
import { DEFAULT_INSTITUTE_NAME } from "@/lib/brand-settings";
import {
  ActionButton,
  AdaptiveSheet,
  AdminTabPanel,
  AdminWorkspace,
  EmptyState,
  KpiStrip,
  PageToolbar,
  SegmentedTabs,
  StatusIndicator,
  UnderlineTabs,
  useAdminConfirm,
  useAdminToast,
} from "@/components/admin/ui";
import type { KpiItem, TabOption } from "@/components/admin/ui";
import styles from "./documents-achievements.module.css";

type DocKind = "id-cards" | "certificates";
const VALID_MODULE_KEYS = ["id-cards", "certificates", "gallery"] as const;
type ModuleKey = (typeof VALID_MODULE_KEYS)[number];

function isModuleKey(value: string | undefined): value is ModuleKey {
  return !!value && VALID_MODULE_KEYS.includes(value as ModuleKey);
}

type DocStudent = DataRecord & {
  admissionNo: string;
  name: string;
  phone: string;
  status: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  familyPhone: string;
  email: string;
  batch: string;
  photoUrl: string;
  division: string;
  session: string;
};

type CanvasElement = {
  id: string;
  field: string;
  label: string;
  type: "text" | "image" | "qr";
  x: number;
  y: number;
  width: number;
  fontSize: number;
  color: string;
  bold: boolean;
  align: "left" | "center" | "right";
};

type DocTemplate = DataRecord & {
  title: string;
  description: string;
  background: string;
  elements: CanvasElement[];
  width: number;
  height: number;
};

type GalleryItem = DataRecord & {
  title: string;
  category: string;
  description: string;
  imageData: string;
  studentId: string;
  studentName: string;
  status: "Draft" | "Published" | "Hidden";
  eventDate: string;
};

const FIELD_OPTIONS = [
  { field: "student_name", label: "Student Name", type: "text" as const },
  { field: "admission_no", label: "Registration Number", type: "text" as const },
  { field: "batch", label: "Class / Batch", type: "text" as const },
  { field: "course_name", label: "Course / Stream", type: "text" as const },
  {
    field: "institution",
    label: "School / Institution Name",
    type: "text" as const,
  },
  { field: "division", label: "Division / Grade", type: "text" as const },
  { field: "session", label: "Academic Session", type: "text" as const },
  { field: "father_name", label: "Father Name", type: "text" as const },
  { field: "mother_name", label: "Mother Name", type: "text" as const },
  { field: "guardian_name", label: "Guardian Name", type: "text" as const },
  { field: "phone", label: "Contact Number", type: "text" as const },
  { field: "issue_date", label: "Issue Date", type: "text" as const },
  { field: "student_photo", label: "Student Photo", type: "image" as const },
  { field: "qr_code", label: "Student QR Code", type: "qr" as const },
];

const GALLERY_CATEGORIES = [
  "Awards & Achievements",
  "Competition",
  "Exhibition",
  "Workshop",
  "Class Activity",
  "Event",
  "Other",
];

const INPUT_CLASS =
  "h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[36px]";

const TEXTAREA_CLASS =
  "w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2 text-[13px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";

const LABEL_CLASS =
  "mb-1.5 block text-[12px] font-medium text-[var(--sa-text-secondary)]";

function nowDate() {
  return new Date().toISOString().slice(0, 10);
}

function studentProfileUrl(studentId: string) {
  if (typeof window === "undefined") return `/verify/student/${studentId}`;
  return `${window.location.origin}/verify/student/${encodeURIComponent(studentId)}`;
}

async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }
  const bitmap = await createImageBitmap(file);
  const maxSide = 1500;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Image processing is not available in this browser.");
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const data = canvas.toDataURL("image/jpeg", 0.78);
  if (data.length > 1_100_000) {
    throw new Error(
      "This image is still too large. Please choose a smaller image."
    );
  }
  return data;
}

function newTemplate(kind: DocKind): DocTemplate {
  const isCard = kind === "id-cards";
  const width = isCard ? 856 : 1122;
  const height = isCard ? 540 : 793;
  return {
    id: `TPL-${Date.now()}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    title: isCard ? "Student ID Card" : "Student Certificate",
    description: "",
    background: "",
    width,
    height,
    elements: [
      {
        id: "student_name",
        field: "student_name",
        label: "Student Name",
        type: "text",
        x: isCard ? 270 : 180,
        y: isCard ? 155 : 270,
        width: isCard ? 500 : 700,
        fontSize: isCard ? 34 : 42,
        color: "#172554",
        bold: true,
        align: "left",
      },
      {
        id: "admission_no",
        field: "admission_no",
        label: "Registration Number",
        type: "text",
        x: isCard ? 270 : 180,
        y: isCard ? 220 : 355,
        width: 420,
        fontSize: 20,
        color: "#334155",
        bold: false,
        align: "left",
      },
      {
        id: "qr_code",
        field: "qr_code",
        label: "Student QR Code",
        type: "qr",
        x: isCard ? 690 : 850,
        y: isCard ? 330 : 560,
        width: 120,
        fontSize: 16,
        color: "#0f172a",
        bold: false,
        align: "center",
      },
    ],
  };
}

function fieldValue(
  field: string,
  student: DocStudent,
  issueDate: string,
  institution: string
) {
  switch (field) {
    case "student_name":
      return student.name || "Student Name";
    case "admission_no":
      return student.admissionNo || "—";
    case "batch":
    case "course_name":
      return student.batch || "—";
    case "registration_no":
      return student.admissionNo || "—";
    case "division":
      return student.division || "—";
    case "session":
      return student.session || "—";
    case "institution":
      return institution || DEFAULT_INSTITUTE_NAME;
    case "father_name":
      return student.fatherName || "—";
    case "mother_name":
      return student.motherName || "—";
    case "guardian_name":
      return student.guardianName || "—";
    case "phone":
      return student.phone || student.familyPhone || "—";
    case "issue_date":
      return new Date(`${issueDate}T00:00:00`).toLocaleDateString("en-IN");
    default:
      return "";
  }
}

function str(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

export default function DocumentsAchievementsModule({
  moduleKey,
}: { moduleKey?: string } = {}) {
  const [activeModule, setActiveModule] = useState<ModuleKey>(
    isModuleKey(moduleKey) ? moduleKey : "id-cards"
  );
  const [students, setStudents] = useState<DocStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [studentError, setStudentError] = useState("");
  const [institution, setInstitution] = useState(DEFAULT_INSTITUTE_NAME);

  const [counts, setCounts] = useState({
    idTemplates: 0,
    certTemplates: 0,
    issuedTotal: 0,
    galleryPublished: 0,
    galleryTotal: 0,
  });

  const refreshCounts = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/documents", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const json = await response.json();
      const templates = (json.templates || []) as (DocTemplate & {
        kind?: string;
      })[];
      const issued = (json.issued || []) as unknown[];
      const gal = (json.gallery || []) as GalleryItem[];
      setCounts({
        idTemplates: templates.filter((t) => t.kind === "id-cards").length,
        certTemplates: templates.filter((t) => t.kind === "certificates").length,
        issuedTotal: issued.length,
        galleryPublished: gal.filter((g) => g.status === "Published").length,
        galleryTotal: gal.length,
      });
    } catch {
      // Keep current counts if request fails
    }
  }, []);

  useEffect(() => {
    void refreshCounts();
    const handler = () => void refreshCounts();
    window.addEventListener("studentflow-data", handler);
    return () => window.removeEventListener("studentflow-data", handler);
  }, [refreshCounts]);

  useEffect(() => {
    let alive = true;

    (async () => {
      setLoadingStudents(true);
      setStudentError("");
      try {
        const [instRes, stuRes] = await Promise.all([
          fetch("/api/institute", { cache: "no-store" }),
          fetch("/api/admin/students", { cache: "no-store" }),
        ]);

        if (instRes.ok) {
          const instJson = await instRes.json();
          const instName = str(instJson?.institute?.name).trim();
          if (alive && instName) {
            setInstitution(instName);
          }
        }

        const stuJson = await stuRes.json();
        if (!stuRes.ok) {
          throw new Error(stuJson?.error || "Unable to load student roster.");
        }

        const rows = (stuJson.students || []) as Record<string, unknown>[];
        const mapped: DocStudent[] = rows.map((row) => ({
          id: str(row.id).startsWith("STU-") ? str(row.id) : `STU-${str(row.id)}`,
          createdAt: str(row.created_at),
          updatedAt: str(row.updated_at || row.created_at),
          admissionNo: str(row.admission_no || row.admissionNo),
          name:
            str(row.full_name) ||
            [row.first_name, row.middle_name, row.last_name]
              .map((v) => str(v))
              .filter(Boolean)
              .join(" "),
          phone: str(row.phone),
          status: str(row.status) || "Active",
          fatherName: str(
            row.effective_father_name || row.father_name || row.effective_guardian_name
          ),
          motherName: str(row.effective_mother_name || row.mother_name),
          guardianName: str(row.effective_guardian_name || row.guardian_name),
          familyPhone: str(row.effective_guardian_phone || row.guardian_phone || row.phone),
          email: str(row.effective_guardian_email || row.email),
          batch: str(row.batch_name || row.batchName || "Unassigned"),
          photoUrl: str(row.photo_url || row.photoUrl),
          division: str(row.division || row.roll_no || ""),
          session: "2026-27",
        }));

        if (alive) setStudents(mapped);
      } catch (error) {
        if (alive) {
          setStudentError(
            error instanceof Error
              ? error.message
              : "Unable to load student roster."
          );
        }
      } finally {
        if (alive) setLoadingStudents(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (isModuleKey(moduleKey)) setActiveModule(moduleKey);
  }, [moduleKey]);

  const kpiItems: KpiItem[] = [
    {
      id: "students",
      label: "Eligible students",
      value: students.length,
      hint: "Synced from admissions roster",
      icon: <Users className="h-4 w-4" />,
      tone: "accent",
    },
    {
      id: "templates",
      label: "Saved templates",
      value: counts.idTemplates + counts.certTemplates,
      hint: `${counts.idTemplates} ID cards · ${counts.certTemplates} certificates`,
      icon: <Layers className="h-4 w-4" />,
      tone: "default",
    },
    {
      id: "issued",
      label: "Documents issued",
      value: counts.issuedTotal,
      hint: "Logged print issuances",
      icon: <FileCheck2 className="h-4 w-4" />,
      tone: "success",
    },
    {
      id: "gallery",
      label: "Published awards",
      value: counts.galleryPublished,
      hint: `${counts.galleryTotal} total gallery items`,
      icon: <Trophy className="h-4 w-4" />,
      tone: "warning",
    },
  ];

  const tabs: TabOption<ModuleKey>[] = [
    {
      id: "id-cards",
      label: "ID Cards",
      count: counts.idTemplates,
      icon: <CreditCard className="h-4 w-4" />,
    },
    {
      id: "certificates",
      label: "Certificates",
      count: counts.certTemplates,
      icon: <Award className="h-4 w-4" />,
    },
    {
      id: "gallery",
      label: "Gallery & Achievements",
      count: counts.galleryTotal,
      icon: <Trophy className="h-4 w-4" />,
    },
  ];

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Documents & Achievements"
        subtitle="Design student ID cards and certificates, batch-print with QR verification, and manage the achievements gallery"
      />

      <KpiStrip items={kpiItems} columns={4} />

      <UnderlineTabs
        tabs={tabs}
        active={activeModule}
        layoutId="documents-studio-tabs"
        onChange={setActiveModule}
      />

      <AdminTabPanel tabKey={activeModule} className="flex flex-1 flex-col">
        {activeModule === "gallery" ? (
          <GalleryManager students={students} />
        ) : (
          <DocumentStudio
            kind={activeModule}
            students={students}
            loadingStudents={loadingStudents}
            studentError={studentError}
            institution={institution}
            setInstitution={setInstitution}
          />
        )}
      </AdminTabPanel>
    </AdminWorkspace>
  );
}

/* ============================================================================
   DOCUMENT STUDIO (ID CARDS & CERTIFICATES)
   ============================================================================ */

function DocumentStudio({
  kind,
  students,
  loadingStudents,
  studentError,
  institution,
  setInstitution,
}: {
  kind: DocKind;
  students: DocStudent[];
  loadingStudents: boolean;
  studentError: string;
  institution: string;
  setInstitution: (value: string) => void;
}) {
  const toast = useAdminToast();
  const confirmAction = useAdminConfirm();

  const isCard = kind === "id-cards";
  const [mode, setMode] = useState<"builder" | "issue">("issue");
  const [templates, setTemplates] = useState<DocTemplate[]>([]);
  const [issuedHistory, setIssuedHistory] = useState<DataRecord[]>([]);
  const [template, setTemplate] = useState<DocTemplate>(() =>
    newTemplate(kind)
  );
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [fieldToAdd, setFieldToAdd] = useState("student_name");
  const [zoom, setZoom] = useState(0.55);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [issueDate, setIssueDate] = useState(nowDate());
  const [printStudents, setPrintStudents] = useState<DocStudent[]>([]);
  const [showPrint, setShowPrint] = useState(false);
  const [backgroundBusy, setBackgroundBusy] = useState(false);

  const loadStudioData = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/admin/documents?kind=${encodeURIComponent(kind)}`,
        { cache: "no-store" }
      );
      if (!response.ok) return;
      const json = await response.json();
      const loadedTemplates = (json.templates || []) as DocTemplate[];
      setTemplates(loadedTemplates);
      setIssuedHistory((json.issued || []) as DataRecord[]);
      setSelectedTemplate((cur) =>
        cur && loadedTemplates.some((t) => t.id === cur)
          ? cur
          : loadedTemplates[0]?.id || ""
      );
    } catch {
      // Keep current templates if fetch fails
    }
  }, [kind]);

  useEffect(() => {
    setTemplate(newTemplate(kind));
    setSelectedTemplate("");
    setMode("issue");
    setSelectedStudentIds([]);
    void loadStudioData();
  }, [kind, loadStudioData]);

  const filteredStudents = useMemo(
    () =>
      students.filter((s) =>
        `${s.name} ${s.admissionNo} ${s.batch}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      ),
    [students, search]
  );

  const activeTemplate =
    templates.find((t) => t.id === selectedTemplate) || template;

  const previewStudent = useMemo<DocStudent>(() => {
    const chosen = students.find((s) => selectedStudentIds.includes(s.id));
    if (chosen) return chosen;
    if (students[0]) return students[0];
    return {
      id: "preview",
      createdAt: "",
      updatedAt: "",
      admissionNo: "SIE-2026-0001",
      name: "Sample Student",
      phone: "+91 98765 43210",
      status: "Active",
      fatherName: "Guardian Name",
      motherName: "Mother Name",
      guardianName: "Guardian Name",
      familyPhone: "+91 98765 43210",
      email: "student@example.com",
      batch: "Class X · Science",
      photoUrl: "",
      division: "A",
      session: "2026-27",
    };
  }, [students, selectedStudentIds]);

  const setTemplateProp = (patch: Partial<DocTemplate>) =>
    setTemplate((current) => ({
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    }));

  const updateElement = (id: string, patch: Partial<CanvasElement>) =>
    setTemplate((current) => ({
      ...current,
      elements: current.elements.map((el) =>
        el.id === id ? { ...el, ...patch } : el
      ),
    }));

  const saveTemplate = async () => {
    if (!template.title.trim()) {
      toast.error("Template name required", "Enter a title before saving.");
      return;
    }
    try {
      const payload = {
        ...template,
        type: "template",
        kind,
        name: template.title.trim(),
        title: template.title.trim(),
        updatedAt: new Date().toISOString(),
      };
      const response = await fetch("/api/admin/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Could not save template.");
      }

      const savedId = String(json.id || template.id);
      setTemplate((cur) => ({ ...cur, id: savedId }));
      await loadStudioData();
      setSelectedTemplate(savedId);
      window.dispatchEvent(new Event("studentflow-data"));
      toast.success(
        `${isCard ? "ID card" : "Certificate"} template saved`,
        template.title.trim()
      );
    } catch (error) {
      toast.error(
        "Could not save template",
        error instanceof Error
          ? error.message
          : "Reduce the background image size and try again."
      );
    }
  };

  const loadTemplate = (id: string) => {
    const found = templates.find((t) => t.id === id);
    if (found) {
      setTemplate(JSON.parse(JSON.stringify(found)));
      setSelectedTemplate(id);
      setMode("builder");
    }
  };

  const deleteTemplate = async (item: DocTemplate) => {
    const ok = await confirmAction({
      title: `Delete "${item.title}"?`,
      description:
        "This template will be permanently removed from the database.",
      confirmLabel: "Delete template",
      tone: "danger",
    });
    if (!ok) return;

    try {
      const response = await fetch(
        `/api/admin/documents?type=template&id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Could not delete template.");
      }
      await loadStudioData();
      window.dispatchEvent(new Event("studentflow-data"));
      if (selectedTemplate === item.id) {
        setTemplate(newTemplate(kind));
      }
      toast.success("Template deleted", item.title);
    } catch (error) {
      toast.error(
        "Delete failed",
        error instanceof Error ? error.message : "Could not delete template."
      );
    }
  };

  const addField = () => {
    const option = FIELD_OPTIONS.find((f) => f.field === fieldToAdd);
    if (!option) return;
    const count = template.elements.filter(
      (el) => el.field === option.field
    ).length;
    const el: CanvasElement = {
      id: `${option.field}-${Date.now()}`,
      field: option.field,
      label: option.label,
      type: option.type,
      x: 80 + count * 22,
      y: 80 + count * 22,
      width: option.type === "qr" ? 120 : option.type === "image" ? 130 : 300,
      fontSize: 24,
      color: "#172554",
      bold: true,
      align: "left",
    };
    setTemplateProp({ elements: [...template.elements, el] });
    toast.info("Field added to canvas", option.label);
  };

  const uploadBackground = async (file?: File) => {
    if (!file) return;
    setBackgroundBusy(true);
    try {
      const background = await compressImage(file);
      setTemplateProp({ background });
      toast.success(
        "Background applied",
        "Save the template to keep this background."
      );
    } catch (error) {
      toast.error(
        "Image upload failed",
        error instanceof Error ? error.message : "Could not process image."
      );
    } finally {
      setBackgroundBusy(false);
    }
  };

  const toggleStudent = (id: string) =>
    setSelectedStudentIds((current) =>
      current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id]
    );

  const issueSelected = () => {
    const chosen = students.filter((s) => selectedStudentIds.includes(s.id));
    if (!chosen.length) {
      toast.error("Select at least one student");
      return;
    }
    if (!selectedTemplate) {
      toast.error(
        `Select a saved ${isCard ? "ID card" : "certificate"} template first`
      );
      return;
    }
    setPrintStudents(chosen);
    setShowPrint(true);
  };

  const runPrint = async () => {
    const issued = printStudents.map((student) => ({
      kind,
      studentId: student.id,
      studentName: student.name,
      admissionNo: student.admissionNo,
      templateId: selectedTemplate,
      templateTitle: activeTemplate.title,
      issueDate,
      status: "Issued",
      verificationUrl: studentProfileUrl(student.id),
    }));
    try {
      const response = await fetch("/api/admin/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "issued", items: issued }),
      });
      if (!response.ok) {
        const json = await response.json().catch(() => ({}));
        throw new Error(json?.error || "Issuance history could not be saved.");
      }
      await loadStudioData();
      window.dispatchEvent(new Event("studentflow-data"));
    } catch (error) {
      toast.error(
        "Issuance history warning",
        error instanceof Error
          ? error.message
          : "Issuance history could not be saved in database."
      );
    }
    window.setTimeout(() => {
      window.print();
      setShowPrint(false);
    }, 120);
  };

  const printTemplate = templates.find((t) => t.id === selectedTemplate);
  const printMarkup =
    showPrint && printTemplate ? (
      <div className={styles.printRoot}>
        {printStudents.map((student) => (
          <div
            className={`${styles.printPage} ${
              isCard ? styles.printCard : styles.printCertificate
            }`}
            key={student.id}
            style={{
              width: printTemplate.width,
              height: printTemplate.height,
            }}
          >
            {printTemplate.background && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className={styles.printBackground}
                src={printTemplate.background}
                alt=""
              />
            )}
            {printTemplate.elements.map((el) => (
              <div
                key={el.id}
                className={styles.printElement}
                style={{
                  left: `${(el.x / printTemplate.width) * 100}%`,
                  top: `${(el.y / printTemplate.height) * 100}%`,
                  width: `${(el.width / printTemplate.width) * 100}%`,
                  fontSize: el.fontSize,
                  color: el.color,
                  fontWeight: el.bold ? 700 : 400,
                  textAlign: el.align,
                }}
              >
                {el.type === "qr" ? (
                  <QRCodeSVG
                    value={studentProfileUrl(student.id)}
                    size={Math.max(80, el.width)}
                    level="M"
                  />
                ) : el.type === "image" ? (
                  student.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={student.photoUrl} alt="Student" />
                  ) : (
                    <span className={styles.photoFallback}>Photo</span>
                  )
                ) : (
                  fieldValue(el.field, student, issueDate, institution)
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    ) : null;

  return (
    <div className="flex flex-1 flex-col bg-[var(--sa-surface)]">
      {/* Studio Mode Sub-Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sa-border)] px-4 py-2.5 md:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedTabs
            layoutId={`doc-studio-mode-${kind}`}
            value={mode}
            onChange={setMode}
            options={[
              {
                id: "issue",
                label: "Issue & Print",
                icon: <Printer className="h-3.5 w-3.5" />,
              },
              {
                id: "builder",
                label: "Template Builder",
                icon: <Pencil className="h-3.5 w-3.5" />,
              },
            ]}
          />
          <span className="hidden text-[12.5px] text-[var(--sa-text-muted)] lg:inline">
            {isCard
              ? "Design student ID cards with unique verification QR codes and print in batches."
              : "Build certificate templates, preview student data, and issue in batches."}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === "issue" ? (
            <>
              <ActionButton
                variant="secondary"
                onClick={() => {
                  exportCsv(`${kind}-issued-history.csv`, issuedHistory);
                  toast.success("Issuance history exported");
                }}
                icon={<Download className="h-3.5 w-3.5" />}
              >
                <span className="hidden sm:inline">Export history</span>
                <span className="sm:hidden">CSV</span>
              </ActionButton>
              <ActionButton
                variant="primary"
                onClick={issueSelected}
                disabled={!selectedTemplate || selectedStudentIds.length === 0}
                icon={<Printer className="h-4 w-4" />}
              >
                Print ({selectedStudentIds.length})
              </ActionButton>
            </>
          ) : (
            <>
              <ActionButton
                variant="secondary"
                onClick={() => {
                  setTemplate(newTemplate(kind));
                  setSelectedTemplate("");
                }}
                icon={<Plus className="h-3.5 w-3.5" />}
              >
                New template
              </ActionButton>
              <ActionButton
                variant="primary"
                onClick={saveTemplate}
                icon={<CheckCircle2 className="h-4 w-4" />}
              >
                Save template
              </ActionButton>
            </>
          )}
        </div>
      </div>

      {studentError && (
        <div
          role="alert"
          className="border-b border-[var(--sa-danger)]/30 bg-[var(--sa-danger-soft)] px-5 py-2.5 text-[12.5px] font-medium text-[var(--sa-danger)]"
        >
          {studentError}
        </div>
      )}

      {/* ====================================================================
          MODE A: TEMPLATE BUILDER (SPLIT STUDIO: CONTROLS LEFT / CANVAS RIGHT)
          ==================================================================== */}
      {mode === "builder" ? (
        <div className="grid flex-1 grid-cols-1 divide-y divide-[var(--sa-border)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Left 4 cols: Controls Rail */}
          <aside className="flex flex-col divide-y divide-[var(--sa-border)] bg-[var(--sa-surface)] lg:col-span-4 xl:col-span-3">
            {/* Saved Templates */}
            <section className="p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                  Saved templates ({templates.length})
                </h3>
              </div>
              {templates.length > 0 ? (
                <div className="divide-y divide-[var(--sa-border)] rounded-lg border border-[var(--sa-border)]">
                  {templates.map((item) => {
                    const isCurrent = item.id === template.id;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 ${
                          isCurrent ? "bg-[var(--sa-accent-soft)]" : ""
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => loadTemplate(item.id)}
                          className={`min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left text-[13px] font-medium ${
                            isCurrent
                              ? "text-[var(--sa-accent)]"
                              : "text-[var(--sa-text)] hover:text-[var(--sa-accent)]"
                          }`}
                        >
                          {item.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTemplate(item)}
                          aria-label={`Delete ${item.title}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-[var(--sa-text-muted)] hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[12px] text-[var(--sa-text-muted)]">
                  No saved templates yet. Customize the canvas and click Save
                  template.
                </p>
              )}
            </section>

            {/* Template Details & Background */}
            <section className="space-y-3 p-4">
              <h3 className="text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                Template details
              </h3>
              <div>
                <label className={LABEL_CLASS}>Template name</label>
                <input
                  className={INPUT_CLASS}
                  value={template.title}
                  onChange={(e) => setTemplateProp({ title: e.target.value })}
                  placeholder="e.g. Annual ID Card 2026"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Description</label>
                <textarea
                  rows={2}
                  className={TEXTAREA_CLASS}
                  value={template.description}
                  onChange={(e) =>
                    setTemplateProp({ description: e.target.value })
                  }
                  placeholder="Optional design notes"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Institution name</label>
                <input
                  className={INPUT_CLASS}
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Background artwork</label>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--sa-border-strong)] bg-[var(--sa-surface-subtle)]/60 px-3 py-3 text-[12.5px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:border-[var(--sa-accent)] hover:text-[var(--sa-accent)]">
                  <Upload className="h-4 w-4" />
                  <span>
                    {backgroundBusy
                      ? "Processing image..."
                      : template.background
                        ? "Replace background image"
                        : "Upload background image"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => void uploadBackground(e.target.files?.[0])}
                  />
                </label>
                {template.background && (
                  <button
                    type="button"
                    onClick={() => setTemplateProp({ background: "" })}
                    className="mt-1.5 border-0 bg-transparent p-0 text-[11.5px] font-medium text-[var(--sa-danger)] hover:underline"
                  >
                    Remove background
                  </button>
                )}
              </div>
            </section>

            {/* Add Dynamic Student Fields */}
            <section className="space-y-3 p-4">
              <h3 className="text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                Add student fields
              </h3>
              <select
                aria-label="Field to add"
                className={INPUT_CLASS}
                value={fieldToAdd}
                onChange={(e) => setFieldToAdd(e.target.value)}
              >
                {FIELD_OPTIONS.map((field) => (
                  <option value={field.field} key={field.field}>
                    {field.label}
                  </option>
                ))}
              </select>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={addField}
                icon={<Plus className="h-4 w-4" />}
                className="w-full"
              >
                Add field to canvas
              </ActionButton>
            </section>
          </aside>

          {/* Right 8/9 cols: Interactive Drag & Resize Canvas */}
          <section className="flex min-w-0 flex-col lg:col-span-8 xl:col-span-9">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-2.5">
              <div className="min-w-0">
                <strong className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                  {template.title || "Untitled template"}
                </strong>
                <span className="sa-num ml-2 text-[11.5px] text-[var(--sa-text-muted)]">
                  {template.width} × {template.height} px
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((v) => Math.max(0.25, +(v - 0.1).toFixed(2)))}
                  aria-label="Zoom out"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="sa-num w-11 text-center text-[12px] font-medium text-[var(--sa-text-secondary)]">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((v) => Math.min(1.2, +(v + 0.1).toFixed(2)))}
                  aria-label="Zoom in"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div
              className={`${styles.canvasGrid} sa-scroll flex-1 overflow-auto p-5 md:p-8`}
              style={{ minHeight: 480 }}
            >
              <div
                style={{
                  width: Math.round(template.width * zoom),
                  height: Math.round(template.height * zoom),
                  margin: "0 auto",
                }}
              >
                <div
                  className="relative origin-top-left overflow-hidden bg-white shadow-lg ring-1 ring-slate-900/10"
                  style={{
                    width: template.width,
                    height: template.height,
                    transform: `scale(${zoom})`,
                    backgroundImage: template.background
                      ? `url(${template.background})`
                      : undefined,
                    backgroundPosition: "center",
                    backgroundSize: "100% 100%",
                    backgroundRepeat: "no-repeat",
                  }}
                >
                  {!template.background && (
                    <div className="pointer-events-none absolute inset-0 grid place-items-center text-[28px] font-extrabold tracking-[0.2em] text-slate-200">
                      {isCard ? "STUDENT ID CARD" : "CERTIFICATE DESIGN"}
                    </div>
                  )}

                  {template.elements.map((el) => (
                    <Rnd
                      key={el.id}
                      bounds="parent"
                      scale={zoom}
                      position={{ x: el.x, y: el.y }}
                      size={{
                        width: el.width,
                        height:
                          el.type === "qr" || el.type === "image"
                            ? el.width
                            : "auto",
                      }}
                      onDragStop={(_e, d) =>
                        updateElement(el.id, { x: d.x, y: d.y })
                      }
                      onResizeStop={(_e, _dir, ref, _delta, pos) =>
                        updateElement(el.id, {
                          x: pos.x,
                          y: pos.y,
                          width: Number.parseInt(ref.style.width, 10),
                        })
                      }
                    >
                      <div
                        className="group relative min-h-[30px] w-full cursor-move bg-white/30 p-1 outline-1 outline-dashed outline-blue-500"
                        style={{
                          color: el.color,
                          fontSize: el.fontSize,
                          fontWeight: el.bold ? 700 : 400,
                          textAlign: el.align,
                        }}
                      >
                        {el.type === "qr" ? (
                          <QRCodeSVG
                            value="https://study-arena.example/verify/student/preview"
                            size={Math.min(el.width, 120)}
                          />
                        ) : el.type === "image" ? (
                          <div className="grid min-h-[90px] w-full place-items-center bg-slate-200 text-[12px] font-medium text-slate-600">
                            Student Photo
                          </div>
                        ) : (
                          `[${el.label}]`
                        )}

                        <div className="absolute left-0 top-full z-20 mt-1 flex items-center gap-1 rounded-md bg-slate-900 p-1 text-white shadow-md">
                          <input
                            type="color"
                            aria-label="Text color"
                            value={el.color}
                            onChange={(e) =>
                              updateElement(el.id, { color: e.target.value })
                            }
                            className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateElement(el.id, {
                                fontSize: Math.max(10, el.fontSize - 2),
                              })
                            }
                            className="rounded border-0 bg-slate-700 px-1.5 py-0.5 text-[11px] text-white hover:bg-slate-600"
                          >
                            A−
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateElement(el.id, {
                                fontSize: el.fontSize + 2,
                              })
                            }
                            className="rounded border-0 bg-slate-700 px-1.5 py-0.5 text-[11px] text-white hover:bg-slate-600"
                          >
                            A+
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateElement(el.id, { bold: !el.bold })
                            }
                            aria-label="Toggle bold"
                            className={`rounded border-0 p-1 text-white ${
                              el.bold ? "bg-blue-600" : "bg-slate-700"
                            }`}
                          >
                            <Bold className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateElement(el.id, {
                                align:
                                  el.align === "left"
                                    ? "center"
                                    : el.align === "center"
                                      ? "right"
                                      : "left",
                              })
                            }
                            aria-label="Cycle text alignment"
                            className="rounded border-0 bg-slate-700 p-1 text-white hover:bg-slate-600"
                          >
                            {el.align === "center" ? (
                              <AlignCenter className="h-3 w-3" />
                            ) : el.align === "right" ? (
                              <AlignRight className="h-3 w-3" />
                            ) : (
                              <AlignLeft className="h-3 w-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setTemplateProp({
                                elements: template.elements.filter(
                                  (x) => x.id !== el.id
                                ),
                              })
                            }
                            aria-label="Remove element"
                            className="rounded border-0 bg-red-600 p-1 text-white hover:bg-red-500"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </Rnd>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : (
        /* ====================================================================
           MODE B: ISSUE & PRINT (SPLIT STUDIO: ROSTER & SETTINGS LEFT / PREVIEW RIGHT)
           ==================================================================== */
        <div className="grid flex-1 grid-cols-1 divide-y divide-[var(--sa-border)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Left 5 cols: Student Roster Selection */}
          <section className="flex flex-col lg:col-span-5">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--sa-border)] px-4 py-3 md:px-5">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--sa-text)]">
                  Student roster
                </h3>
                <p className="text-[12px] text-[var(--sa-text-muted)]">
                  Select students to include in this print batch
                </p>
              </div>
              <span className="sa-num text-[12px] font-medium text-[var(--sa-text-muted)]">
                {selectedStudentIds.length} / {students.length} selected
              </span>
            </div>

            <div className="border-b border-[var(--sa-border)] px-4 py-2.5 md:px-5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sa-text-muted)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, registration no., or batch..."
                  className="h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] pl-9 pr-3 text-[13px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] md:h-[36px]"
                />
              </div>
            </div>

            <div className="sa-scroll max-h-[420px] flex-1 divide-y divide-[var(--sa-border)] overflow-y-auto lg:max-h-[540px]">
              {loadingStudents ? (
                <div className="px-5 py-8 text-center text-[13px] text-[var(--sa-text-muted)]">
                  Loading admitted students...
                </div>
              ) : filteredStudents.length > 0 ? (
                filteredStudents.map((student) => {
                  const checked = selectedStudentIds.includes(student.id);
                  return (
                    <label
                      key={student.id}
                      className={`flex min-h-[52px] cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--sa-surface-hover)] md:px-5 ${
                        checked ? "bg-[var(--sa-accent-soft)]/60" : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStudent(student.id)}
                        className="h-4 w-4 shrink-0 rounded accent-[var(--sa-accent)]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13.5px] font-medium text-[var(--sa-text)]">
                          {student.name || "Unnamed student"}
                        </div>
                        <div className="sa-num truncate text-[11.5px] text-[var(--sa-text-muted)]">
                          {student.admissionNo || "No registration no."} ·{" "}
                          {student.batch || "No batch"}
                        </div>
                      </div>
                      <a
                        href={studentProfileUrl(student.id)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-[12px] font-medium text-[var(--sa-text-secondary)] no-underline hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-accent)]"
                      >
                        <span>Verify</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </label>
                  );
                })
              ) : (
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="No students found"
                  description="Admitted students appear here automatically once saved in Academic Management."
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/50 px-4 py-2.5 md:px-5">
              <span className="sa-num text-[12px] font-medium text-[var(--sa-text-secondary)]">
                {selectedStudentIds.length} selected
              </span>
              <div className="flex items-center gap-2">
                <ActionButton
                  variant="secondary"
                  onClick={() =>
                    setSelectedStudentIds(filteredStudents.map((s) => s.id))
                  }
                  className="min-h-[34px] px-2.5 text-[12px]"
                >
                  Select all filtered
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  onClick={() => setSelectedStudentIds([])}
                  className="min-h-[34px] px-2.5 text-[12px]"
                >
                  Clear
                </ActionButton>
              </div>
            </div>
          </section>

          {/* Right 7 cols: Issuance Settings + Crisp Live Preview */}
          <div className="flex flex-col divide-y divide-[var(--sa-border)] lg:col-span-7">
            {/* Settings Form */}
            <section className="space-y-4 p-4 md:p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-[var(--sa-text)]">
                  Issuance settings
                </h3>
                <button
                  type="button"
                  onClick={() => setMode("builder")}
                  className="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-[12.5px] font-medium text-[var(--sa-accent)] hover:underline"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Open template builder</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label className={LABEL_CLASS}>Saved template</label>
                  <select
                    className={INPUT_CLASS}
                    value={selectedTemplate}
                    onChange={(e) => setSelectedTemplate(e.target.value)}
                  >
                    <option value="">Select template</option>
                    {templates.map((item) => (
                      <option value={item.id} key={item.id}>
                        {item.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Issue date</label>
                  <input
                    type="date"
                    className={`${INPUT_CLASS} sa-num`}
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Institution name</label>
                  <input
                    className={INPUT_CLASS}
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 p-3 text-[12px] leading-relaxed text-[var(--sa-text-secondary)]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sa-accent)]" />
                <span>
                  {isCard
                    ? "Each ID card receives a QR code linked to that student's unique record."
                    : "Certificate fields populate automatically from each student's admission record."}{" "}
                  QR verification requires an authorised login to view private
                  details.
                </span>
              </div>
            </section>

            {/* Live Print-Ready Preview */}
            <section className="flex flex-1 flex-col p-4 md:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[14px] font-semibold text-[var(--sa-text)]">
                    Print preview
                  </h3>
                  <p className="text-[12px] text-[var(--sa-text-muted)]">
                    Previewing{" "}
                    <strong className="text-[var(--sa-text)]">
                      {previewStudent.name}
                    </strong>{" "}
                    on {activeTemplate.title}
                  </p>
                </div>
                <span className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                  {activeTemplate.width} × {activeTemplate.height} px
                </span>
              </div>

              {templates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--sa-border)]">
                  <EmptyState
                    icon={
                      isCard ? (
                        <CreditCard className="h-5 w-5" />
                      ) : (
                        <Award className="h-5 w-5" />
                      )
                    }
                    title={`No ${isCard ? "ID card" : "certificate"} templates saved`}
                    description="Create and save your first template in the Template Builder before issuing prints."
                    action={
                      <ActionButton
                        variant="primary"
                        onClick={() => setMode("builder")}
                        icon={<Plus className="h-4 w-4" />}
                      >
                        Create template
                      </ActionButton>
                    }
                  />
                </div>
              ) : (
                <div
                  className={`${styles.canvasGrid} flex flex-1 items-center justify-center overflow-hidden rounded-xl border border-[var(--sa-border)] p-4 md:p-6`}
                >
                  <ScaledDocumentPreview
                    template={activeTemplate}
                    student={previewStudent}
                    issueDate={issueDate}
                    institution={institution}
                    isCard={isCard}
                  />
                </div>
              )}

              {/* Bottom Sticky/Inline Mobile & Desktop Action Bar */}
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                <ActionButton
                  variant="primary"
                  onClick={issueSelected}
                  disabled={!selectedTemplate || selectedStudentIds.length === 0}
                  icon={<Printer className="h-4 w-4" />}
                  className="w-full sm:w-auto"
                >
                  Preview &amp; Print {isCard ? "ID Cards" : "Certificates"} (
                  {selectedStudentIds.length})
                </ActionButton>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Confirm & Print Sheet */}
      <AdaptiveSheet
        open={showPrint}
        onClose={() => setShowPrint(false)}
        title="Confirm document issuance"
        subtitle={`Ready to print ${printStudents.length} ${
          isCard ? "ID card(s)" : "certificate(s)"
        }`}
        width="sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              variant="secondary"
              onClick={() => setShowPrint(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              variant="primary"
              onClick={runPrint}
              icon={<Printer className="h-4 w-4" />}
            >
              Confirm &amp; Print
            </ActionButton>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] p-3.5 text-[13px]">
            <div className="flex items-center justify-between py-1">
              <span className="text-[var(--sa-text-muted)]">Template</span>
              <strong className="text-[var(--sa-text)]">
                {printTemplate?.title || "—"}
              </strong>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-[var(--sa-text-muted)]">Students</span>
              <strong className="sa-num text-[var(--sa-text)]">
                {printStudents.length}
              </strong>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-[var(--sa-text-muted)]">Issue date</span>
              <strong className="sa-num text-[var(--sa-text)]">
                {issueDate}
              </strong>
            </div>
          </div>

          <p className="text-[12.5px] leading-relaxed text-[var(--sa-text-muted)]">
            Issuance history will be recorded in this browser before opening the
            system print dialog.
          </p>
        </div>
      </AdaptiveSheet>

      {showPrint && printMarkup && typeof document !== "undefined"
        ? createPortal(printMarkup, document.body)
        : null}
    </div>
  );
}

function ScaledDocumentPreview({
  template,
  student,
  issueDate,
  institution,
  isCard,
}: {
  template: DocTemplate;
  student: DocStudent;
  issueDate: string;
  institution: string;
  isCard: boolean;
}) {
  const aspectRatio = `${template.width} / ${template.height}`;
  return (
    <div
      className="relative w-full max-w-[540px] overflow-hidden rounded-lg bg-white shadow-md ring-1 ring-slate-900/10"
      style={{ aspectRatio }}
    >
      {template.background ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={template.background}
          alt=""
          className="absolute inset-0 h-full w-full object-fill"
        />
      ) : (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-[18px] font-extrabold tracking-[0.18em] text-slate-200">
          {isCard ? "STUDENT ID CARD" : "CERTIFICATE"}
        </div>
      )}

      {template.elements.map((el) => {
        const leftPct = (el.x / template.width) * 100;
        const topPct = (el.y / template.height) * 100;
        const widthPct = (el.width / template.width) * 100;
        const scaledFont = Math.max(8, Math.round(el.fontSize * 0.52));

        return (
          <div
            key={el.id}
            className="absolute z-10 overflow-hidden break-words"
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              fontSize: scaledFont,
              color: el.color,
              fontWeight: el.bold ? 700 : 400,
              textAlign: el.align,
              lineHeight: 1.25,
            }}
          >
            {el.type === "qr" ? (
              <div className="aspect-square w-full bg-white p-0.5">
                <QRCodeSVG
                  value={studentProfileUrl(student.id)}
                  width="100%"
                  height="100%"
                  level="M"
                />
              </div>
            ) : el.type === "image" ? (
              student.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={student.photoUrl}
                  alt={student.name}
                  className="aspect-square w-full object-cover"
                />
              ) : (
                <div className="grid aspect-square w-full place-items-center bg-slate-200 text-[10px] font-medium text-slate-600">
                  Photo
                </div>
              )
            ) : (
              fieldValue(el.field, student, issueDate, institution)
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ============================================================================
   GALLERY & ACHIEVEMENTS MANAGER
   ============================================================================ */

type GalleryStatusFilter = "all" | "Published" | "Draft" | "Hidden";

function GalleryManager({ students }: { students: DocStudent[] }) {
  const toast = useAdminToast();
  const confirmAction = useAdminConfirm();

  const [items, setItems] = useState<GalleryItem[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Awards & Achievements");
  const [description, setDescription] = useState("");
  const [studentId, setStudentId] = useState("");
  const [status, setStatus] = useState<GalleryItem["status"]>("Published");
  const [eventDate, setEventDate] = useState(nowDate());
  const [imageData, setImageData] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<GalleryStatusFilter>("all");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/documents", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const json = await response.json();
      setItems((json.gallery || []) as GalleryItem[]);
    } catch {
      // Keep current items
    }
  }, []);

  useEffect(() => {
    void load();
    const handler = () => void load();
    window.addEventListener("studentflow-data", handler);
    return () => window.removeEventListener("studentflow-data", handler);
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesStatus =
        statusFilter === "all" || item.status === statusFilter;
      const matchesSearch =
        !q ||
        `${item.title} ${item.category} ${item.studentName}`
          .toLowerCase()
          .includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [items, search, statusFilter]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !imageData) {
      toast.error(
        "Photo & title required",
        "Enter a title and upload an achievement photo."
      );
      return;
    }
    const linked = students.find((student) => student.id === studentId);
    try {
      const response = await fetch("/api/admin/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "gallery",
          title: title.trim(),
          category,
          description: description.trim(),
          imageData,
          studentId,
          studentName: linked?.name || "",
          status,
          eventDate,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Could not save achievement photo.");
      }

      await load();
      window.dispatchEvent(new Event("studentflow-data"));
      setTitle("");
      setDescription("");
      setStudentId("");
      setImageData("");
      setStatus("Published");
      toast.success(
        "Achievement photo saved",
        status === "Published"
          ? "Visible on the Student Achievements feed."
          : `Saved as ${status}.`
      );
    } catch (error) {
      toast.error(
        "Save failed",
        error instanceof Error
          ? error.message
          : "Reduce the image size or try again."
      );
    }
  };

  const changeStatus = async (item: GalleryItem, next: GalleryItem["status"]) => {
    try {
      const response = await fetch("/api/admin/documents", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...item,
          type: "gallery",
          status: next,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Could not update status.");
      }
      await load();
      window.dispatchEvent(new Event("studentflow-data"));
      toast.success("Visibility updated", `${item.title} · ${next}`);
    } catch (error) {
      toast.error(
        "Update failed",
        error instanceof Error ? error.message : "Could not update status."
      );
    }
  };

  const deleteItem = async (item: GalleryItem) => {
    const ok = await confirmAction({
      title: `Delete "${item.title}"?`,
      description: "This achievement photo will be permanently removed.",
      confirmLabel: "Delete photo",
      tone: "danger",
    });
    if (!ok) return;
    try {
      const response = await fetch(
        `/api/admin/documents?type=gallery&id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Could not delete photo.");
      }
      await load();
      window.dispatchEvent(new Event("studentflow-data"));
      toast.success("Gallery photo deleted");
    } catch (error) {
      toast.error(
        "Delete failed",
        error instanceof Error ? error.message : "Could not delete photo."
      );
    }
  };

  return (
    <div className="flex flex-1 flex-col bg-[var(--sa-surface)]">
      <div className="grid flex-1 grid-cols-1 divide-y divide-[var(--sa-border)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left 4 cols: Upload Composer */}
        <aside className="p-4 md:p-5 lg:col-span-4 xl:col-span-4">
          <form onSubmit={save} className="space-y-3.5">
            <div>
              <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">
                Upload achievement photo
              </h3>
              <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                Publish student awards, competitions, exhibitions, and events
              </p>
            </div>

            <div>
              <label className={LABEL_CLASS}>Photo title *</label>
              <input
                required
                className={INPUT_CLASS}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. National Art Competition Winner"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Category</label>
                <select
                  className={INPUT_CLASS}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {GALLERY_CATEGORIES.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>Achievement date</label>
                <input
                  type="date"
                  className={`${INPUT_CLASS} sa-num`}
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>Link to student (optional)</label>
              <select
                className={INPUT_CLASS}
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              >
                <option value="">Institute / Group achievement</option>
                {students.map((student) => (
                  <option value={student.id} key={student.id}>
                    {student.name} — {student.admissionNo}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS}>Description</label>
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Achievement details..."
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>Achievement photo *</label>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--sa-border-strong)] bg-[var(--sa-surface-subtle)]/60 px-4 py-4 text-center text-[12.5px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:border-[var(--sa-accent)] hover:text-[var(--sa-accent)]">
                <ImagePlus className="h-5 w-5" />
                <span>
                  {busy
                    ? "Processing photo..."
                    : imageData
                      ? "Choose a different photo"
                      : "Click to upload image"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setBusy(true);
                    try {
                      setImageData(await compressImage(file));
                    } catch (error) {
                      toast.error(
                        "Image upload failed",
                        error instanceof Error
                          ? error.message
                          : "Unable to read image."
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              </label>
              {imageData && (
                <div className="relative mt-2.5 overflow-hidden rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageData}
                    alt="Selected achievement preview"
                    className="max-h-[180px] w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setImageData("")}
                    aria-label="Clear selected image"
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border-0 bg-slate-900/75 text-white hover:bg-slate-900"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className={LABEL_CLASS}>Visibility</label>
              <select
                className={INPUT_CLASS}
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as GalleryItem["status"])
                }
              >
                <option value="Published">Published (Student Portal)</option>
                <option value="Draft">Draft (Admin only)</option>
                <option value="Hidden">Hidden</option>
              </select>
            </div>

            <ActionButton
              type="submit"
              variant="primary"
              loading={busy}
              icon={<Upload className="h-4 w-4" />}
              className="w-full"
            >
              {busy ? "Processing photo..." : "Save gallery photo"}
            </ActionButton>
          </form>
        </aside>

        {/* Right 8 cols: Gallery Library */}
        <section className="flex flex-col lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--sa-border)] px-4 py-3 md:px-5">
            <div className="relative min-w-[200px] flex-1 md:max-w-[300px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sa-text-muted)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, category, or student..."
                className="h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] pl-9 pr-3 text-[13px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] md:h-[36px]"
              />
            </div>

            <SegmentedTabs
              layoutId="gallery-status-filter"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { id: "all", label: "All", count: items.length },
                {
                  id: "Published",
                  label: "Published",
                  count: items.filter((i) => i.status === "Published").length,
                },
                {
                  id: "Draft",
                  label: "Draft",
                  count: items.filter((i) => i.status === "Draft").length,
                },
                {
                  id: "Hidden",
                  label: "Hidden",
                  count: items.filter((i) => i.status === "Hidden").length,
                },
              ]}
            />
          </div>

          <div className="flex-1 p-4 md:p-5">
            {filtered.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] transition-shadow hover:shadow-[var(--sa-shadow-sm)]"
                  >
                    <div className="relative h-40 w-full bg-[var(--sa-surface-subtle)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.imageData}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="line-clamp-1 text-[14px] font-semibold text-[var(--sa-text)]">
                          {item.title}
                        </h4>
                        <StatusIndicator
                          label={item.status}
                          tone={
                            item.status === "Published"
                              ? "success"
                              : item.status === "Draft"
                                ? "warning"
                                : "neutral"
                          }
                        />
                      </div>
                      <p className="mt-1 text-[12px] text-[var(--sa-text-muted)]">
                        {item.category} · {item.studentName || "Institute"}
                      </p>
                      {item.description && (
                        <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--sa-text-secondary)]">
                          {item.description}
                        </p>
                      )}
                      <div className="mt-auto flex items-center gap-2 pt-3">
                        <select
                          aria-label={`Visibility for ${item.title}`}
                          value={item.status}
                          onChange={(e) =>
                            changeStatus(
                              item,
                              e.target.value as GalleryItem["status"]
                            )
                          }
                          className="h-[38px] min-w-0 flex-1 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 text-[12.5px] text-[var(--sa-text)] outline-none focus:border-[var(--sa-accent)] md:h-[34px]"
                        >
                          <option value="Published">Published</option>
                          <option value="Draft">Draft</option>
                          <option value="Hidden">Hidden</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => deleteItem(item)}
                          aria-label={`Delete ${item.title}`}
                          className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-transparent text-[var(--sa-danger)] transition-colors hover:bg-[var(--sa-danger-soft)] md:h-[34px] md:w-[34px]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Trophy className="h-5 w-5" />}
                title="No gallery photos found"
                description="Upload your first student achievement or institute event photo using the composer."
              />
            )}
          </div>

          <div className="mt-auto border-t border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/50 px-4 py-3 text-[12px] text-[var(--sa-text-muted)] md:px-5">
            Student visibility rule: only Published items appear in the Student
            Achievements feed; Draft and Hidden items remain admin-only.
          </div>
        </section>
      </div>
    </div>
  );
}
