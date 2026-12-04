"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  Hash,
  ImagePlus,
  KeyRound,
  Link2,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  ShieldBan,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react";
import { writeCacheOnly } from "@/lib/store";
import {
  BRAND_UPDATED_EVENT,
  fetchBrandSettings,
  readBrandSettings,
  saveBrandSettings,
} from "@/lib/brand-settings";
import {
  DEFAULT_REG_CONFIG,
  extractRegConfigFromInstitute,
  formatRegistrationNumber,
  type RegistrationNumberConfig,
} from "@/lib/registration-number";
import { RegistrationNumberConfigFields } from "@/components/admin/RegistrationNumberConfigFields";
import {
  ActionButton,
  AdaptiveSheet,
  AdminTabPanel,
  AdminWorkspace,
  EmptyState,
  FilterBar,
  KpiStrip,
  PageToolbar,
  SA_EASE,
  SegmentedTabs,
  StatusIndicator,
  UnderlineTabs,
  useAdminConfirm,
  useAdminToast,
} from "@/components/admin/ui";

type AcademicMode = "admissions" | "students";

type StudentRow = {
  id: string;
  admissionNo: string;
  name: string;
  phone: string;
  status: string;
  classBatch: string;
  createdAt: string;
  familyId: string | null;
  familyName: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  parentPhone: string;
  parentEmail: string;
  photoPath: string;
  photoUrl: string;
  loginId: string;
  loginPassword: string;
  passwordUpdatedAt: string;
  dbId?: number;
};

type BatchOption = { id: string; name: string };

type FormState = {
  admissionNo: string;
  firstName: string;
  middleName: string;
  lastName: string;
  studentPhone: string;
  batchId: string;
  status: string;
  familyName: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  parentPhone: string;
  parentEmail: string;
  studentPassword: string;
};

const emptyForm: FormState = {
  admissionNo: "",
  firstName: "",
  middleName: "",
  lastName: "",
  studentPhone: "",
  batchId: "",
  status: "active",
  familyName: "",
  fatherName: "",
  motherName: "",
  guardianName: "",
  parentPhone: "",
  parentEmail: "",
  studentPassword: "",
};

const todayLabel = () =>
  new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const fullName = (row: StudentRow) => row.name || "Unnamed student";

/** Compress a student profile photo before saving it in localStorage. */
async function compressPhotoToDataUrl(file: File): Promise<string> {
  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = sourceUrl;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error("Could not read the selected photo."));
    });

    const maxWidth = 480;
    const maxHeight = 600;
    const scale = Math.min(
      1,
      maxWidth / image.width,
      maxHeight / image.height
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error("Photo compression is not supported by this browser.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    let quality = 0.78;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    while (dataUrl.length > 260_000 && quality > 0.42) {
      quality -= 0.08;
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }
    if (dataUrl.length > 300_000) {
      throw new Error(
        "Photo is too large after compression. Please choose a smaller image."
      );
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

async function loadAcademicRows(): Promise<{
  rows: StudentRow[];
  batches: BatchOption[];
  regConfig: RegistrationNumberConfig;
  academicYear: string;
}> {
  const [stuRes, famRes, batRes, instRes] = await Promise.all([
    fetch("/api/admin/students", { cache: "no-store" }),
    fetch("/api/admin/families", { cache: "no-store" }),
    fetch("/api/admin/batches", { cache: "no-store" }),
    fetch("/api/institute", { cache: "no-store" }),
  ]);

  const [stuJson, famJson, batJson, instJson] = await Promise.all([
    stuRes.json().catch(() => ({ students: [] })),
    famRes.json().catch(() => ({ families: [] })),
    batRes.json().catch(() => ({ batches: [] })),
    instRes.json().catch(() => ({ institute: null })),
  ]);

  const students = (stuJson.students || []) as Record<string, unknown>[];
  const families = (famJson.families || []) as Record<string, unknown>[];
  const batchRecords = (batJson.batches || []) as Record<string, unknown>[];
  const institute = (instJson?.institute || null) as Record<string, unknown> | null;
  const regConfig = extractRegConfigFromInstitute(institute);
  const academicYear = String(institute?.academic_year || "2026-27");

  const mappedFamilies = families.map((f) => ({
    id: `FAM-${f.id}`,
    dbId: f.id,
    name: String(f.family_name || f.guardian_name || f.father_name || "Family"),
    familyName: String(f.family_name || ""),
    family_name: String(f.family_name || ""),
    fatherName: String(f.father_name || ""),
    father_name: String(f.father_name || ""),
    motherName: String(f.mother_name || ""),
    mother_name: String(f.mother_name || ""),
    guardianName: String(f.guardian_name || ""),
    guardian_name: String(f.guardian_name || ""),
    mobile: String(f.phone || ""),
    phone: String(f.phone || ""),
    email: String(f.email || ""),
    createdAt: String(f.created_at || new Date().toISOString()),
    updatedAt: String(f.updated_at || f.created_at || new Date().toISOString()),
  }));

  const mappedBatches = batchRecords.map((b) => ({
    id: `BAT-${b.id}`,
    dbId: b.id,
    name: String(b.name || ""),
    batchName: String(b.name || ""),
    createdAt: String(b.created_at || new Date().toISOString()),
    updatedAt: String(b.created_at || new Date().toISOString()),
  }));

  const mappedStudents = students.map((s) => {
    const regNo = String(s.admission_no || s.admissionNo || s.admission_number || "").trim();
    const portalId = regNo || String(s.portal_login_id || s.loginId || "").trim();
    return {
      id: `STU-${s.id}`,
      dbId: s.id,
      admissionNo: regNo,
      admission_number: regNo,
      registrationNo: regNo,
      name: String(s.full_name || s.name || ""),
      firstName: String(s.first_name || ""),
      middleName: String(s.middle_name || ""),
      lastName: String(s.last_name || ""),
      familyId: s.family_id ? `FAM-${s.family_id}` : "",
      batchId: s.batch_id ? `BAT-${s.batch_id}` : "",
      classBatch: String(s.batch_name || ""),
      phone: String(s.phone || ""),
      photoUrl: String(s.photo_url || ""),
      status: String(s.status || "Active"),
      loginId: portalId,
      loginPassword: String(s.portal_password || s.loginPassword || ""),
      createdAt: String(s.created_at || new Date().toISOString()),
      updatedAt: String(s.created_at || new Date().toISOString()),
    };
  });

  writeCacheOnly("families", mappedFamilies);
  writeCacheOnly("batches", mappedBatches);
  writeCacheOnly("students", mappedStudents);

  const batches: BatchOption[] = mappedBatches.map((batch) => ({
    id: String(batch.id),
    name: String(batch.name || ""),
  }));

  const rows: StudentRow[] = students.map((student) => {
    const familyId = student.family_id ? `FAM-${student.family_id}` : "";
    const family = families.find((item) => `FAM-${item.id}` === familyId);
    const batchId = student.batch_id ? `BAT-${student.batch_id}` : "";
    const batch = batches.find((item) => item.id === batchId);

    const firstName = String(student.first_name || "");
    const middleName = String(student.middle_name || "");
    const lastName = String(student.last_name || "");
    const name =
      String(student.full_name || "") ||
      [firstName, middleName, lastName].filter(Boolean).join(" ");
    const photo = String(student.photo_url || "");
    const studentDbId = Number(student.id) || undefined;
    const registrationNo = String(
      student.admission_no || student.admissionNo || student.admission_number || ""
    ).trim();
    const resolvedLoginId =
      registrationNo ||
      String(
        student.portal_login_id ||
          student.loginId ||
          student.studentLoginId ||
          student.student_login_id ||
          ""
      ).trim();

    return {
      id: String(student.id),
      dbId: studentDbId,
      admissionNo: registrationNo,
      name: String(name || "Unnamed student"),
      phone: String(student.phone || student.studentPhone || ""),
      status: String(student.status || "active").toLowerCase(),
      classBatch: String(
        student.batch_name ||
          student.classBatch ||
          batch?.name ||
          student.course ||
          student.courseName ||
          ""
      ),
      createdAt: String(
        student.created_at || student.createdAt || student.admissionDate || ""
      ),
      familyId: familyId || null,
      familyName: String(
        family?.family_name || family?.familyName || student.rel_family_name || student.familyName || ""
      ),
      fatherName: String(
        student.father_name || family?.father_name || family?.fatherName || student.fatherName || ""
      ),
      motherName: String(
        student.mother_name || family?.mother_name || family?.motherName || student.motherName || ""
      ),
      guardianName: String(
        student.guardian_name ||
          family?.guardian_name ||
          family?.guardianName ||
          student.guardianName ||
          ""
      ),
      parentPhone: String(
        student.guardian_phone || family?.phone || student.parentPhone || ""
      ),
      parentEmail: String(
        student.guardian_email || student.email || family?.email || student.parentEmail || ""
      ),
      photoPath: photo,
      photoUrl: photo,
      loginId: resolvedLoginId,
      loginPassword: String(
        student.portal_password ||
          student.loginPassword ||
          student.studentPassword ||
          student.student_password ||
          ""
      ),
      passwordUpdatedAt: String(
        student.passwordUpdatedAt || student.password_updated_at || ""
      ),
    };
  });

  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  batches.sort((a, b) => a.name.localeCompare(b.name));
  return { rows, batches, regConfig, academicYear };
}

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function downloadCsv(rows: StudentRow[]) {
  const columns: (keyof StudentRow)[] = [
    "admissionNo",
    "loginId",
    "loginPassword",
    "name",
    "phone",
    "classBatch",
    "status",
    "fatherName",
    "motherName",
    "guardianName",
    "parentPhone",
    "parentEmail",
  ];
  const headers = [
    "registrationNo",
    "studentId",
    "loginPassword",
    "name",
    "phone",
    "classBatch",
    "status",
    "fatherName",
    "motherName",
    "guardianName",
    "parentPhone",
    "parentEmail",
  ];

  const csv = [
    headers.join(","),
    ...rows.map((r) => columns.map((key) => csvCell(r[key])).join(",")),
  ].join("\r\n");

  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8",
    })
  );

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "institute-students.csv";
  anchor.click();

  URL.revokeObjectURL(url);
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let quoted = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];

    if (char === '"' && line[i + 1] === '"' && quoted) {
      current += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      out.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  out.push(current.trim());
  return out;
}

function generateStudentPassword(length = 10): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#";
  const values = new Uint32Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(values);
    return Array.from(values, (value) => chars[value % chars.length]).join("");
  }
  return Array.from(
    { length },
    () => chars[Math.floor(Math.random() * chars.length)]
  ).join("");
}

const INPUT_CLASS =
  "h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const READONLY_INPUT_CLASS =
  "h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text-secondary)] outline-none md:h-[38px]";

const LABEL_CLASS =
  "mb-1.5 block text-[12px] font-medium text-[var(--sa-text-secondary)]";

export default function AcademicManagementPage() {
  const toast = useAdminToast();
  const confirm = useAdminConfirm();

  const [activeTab, setActiveTab] = useState<AcademicMode>("admissions");
  const [rows, setRows] = useState<StudentRow[]>([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [studentCategory, setStudentCategory] = useState<
    "active" | "suspended" | "examinee"
  >("active");

  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [regConfigOpen, setRegConfigOpen] = useState(false);
  const [regConfig, setRegConfig] = useState<RegistrationNumberConfig>(DEFAULT_REG_CONFIG);
  const [regConfigDraft, setRegConfigDraft] = useState<RegistrationNumberConfig>(DEFAULT_REG_CONFIG);
  const [academicYear, setAcademicYear] = useState("2026-27");
  const [savingRegConfig, setSavingRegConfig] = useState(false);
  const [autoRegNo, setAutoRegNo] = useState(true);
  const [editing, setEditing] = useState<StudentRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [showStudentPassword, setShowStudentPassword] = useState(true);
  const [hiddenPasswords, setHiddenPasswords] = useState<Record<string, boolean>>({});
  const [admissionUrl, setAdmissionUrl] = useState("/admission");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoPath, setPhotoPath] = useState("");
  const photoInputRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const pageSize = 8;
  const isStudents = activeTab === "students";

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await loadAcademicRows();
      setRows(result.rows);
      setBatches(result.batches);
      setRegConfig(result.regConfig);
      setAcademicYear(result.academicYear);
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Unable to load academic records.";
      setError(msg);
      toast.error("Load failed", msg);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setAdmissionUrl(`${window.location.origin}/admission`);
    }
  }, []);

  useEffect(() => {
    const syncRegFromBrand = () => {
      const brand = readBrandSettings();
      setRegConfig(extractRegConfigFromInstitute(brand));
      if (brand.academicYear) setAcademicYear(brand.academicYear);
    };
    window.addEventListener(BRAND_UPDATED_EVENT, syncRegFromBrand);
    return () => window.removeEventListener(BRAND_UPDATED_EVENT, syncRegFromBrand);
  }, []);

  useEffect(() => {
    void refresh();

    const handleDataUpdate = () => void refresh();
    const handleStorageUpdate = (event: StorageEvent) => {
      if (
        !event.key ||
        [
          "studentflow:students",
          "studentflow:families",
          "studentflow:batches",
        ].includes(event.key)
      ) {
        void refresh();
      }
    };

    window.addEventListener("studentflow-data", handleDataUpdate);
    window.addEventListener("storage", handleStorageUpdate);

    return () => {
      window.removeEventListener("studentflow-data", handleDataUpdate);
      window.removeEventListener("storage", handleStorageUpdate);
    };
  }, [refresh]);

  const isSuspended = (status: string) =>
    status === "inactive" || status === "suspended";

  const activeCount = useMemo(
    () =>
      rows.filter((r) => !isSuspended(r.status) && r.status !== "examinee")
        .length,
    [rows]
  );

  const suspendedCount = useMemo(
    () => rows.filter((r) => isSuspended(r.status)).length,
    [rows]
  );

  const examineeCount = useMemo(
    () => rows.filter((r) => r.status === "examinee").length,
    [rows]
  );

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      const search = query.trim().toLowerCase();

      const matchesSearch =
        !search ||
        [
          row.name,
          row.admissionNo,
          row.phone,
          row.classBatch,
          row.fatherName,
          row.motherName,
          row.guardianName,
          row.parentPhone,
        ].some((value) => value.toLowerCase().includes(search));

      const statusMatches =
        statusFilter === "all" ||
        (statusFilter === "inactive"
          ? isSuspended(row.status)
          : !isSuspended(row.status));

      const categoryMatches =
        !isStudents ||
        (studentCategory === "active"
          ? !isSuspended(row.status) && row.status !== "examinee"
          : studentCategory === "suspended"
            ? isSuspended(row.status)
            : row.status === "examinee");

      return matchesSearch && statusMatches && categoryMatches;
    });
  }, [rows, query, statusFilter, isStudents, studentCategory]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const visible = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const handleCopy = useCallback(
    async (key: string, value: string) => {
      if (!value) return;
      try {
        await navigator.clipboard.writeText(value);
        setCopiedField(key);
        toast.info("Copied to clipboard");
        setTimeout(() => {
          setCopiedField((curr) => (curr === key ? null : curr));
        }, 1600);
      } catch {
        toast.error("Copy failed", "Please copy the value manually.");
      }
    },
    [toast]
  );

  const openRegConfig = () => {
    setRegConfigDraft(regConfig);
    setRegConfigOpen(true);
  };

  const saveRegConfig = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingRegConfig(true);
    try {
      const existing = readBrandSettings();
      const synced = await saveBrandSettings({
        ...existing,
        regPrefix: regConfigDraft.prefix,
        regSuffix: regConfigDraft.suffix,
        regSeparator: regConfigDraft.separator,
        regYearFormat: regConfigDraft.yearFormat,
        regDigits: regConfigDraft.digits,
        regNextNumber: regConfigDraft.nextNumber,
      });
      const updatedCfg = extractRegConfigFromInstitute(synced);
      setRegConfig(updatedCfg);
      if (modalOpen && !editing && autoRegNo) {
        setForm((curr) => ({
          ...curr,
          admissionNo: formatRegistrationNumber(
            updatedCfg,
            updatedCfg.nextNumber,
            synced.academicYear || academicYear
          ),
        }));
      }
      setRegConfigOpen(false);
      toast.success(
        "Registration No. format saved",
        `Next ID will be ${formatRegistrationNumber(updatedCfg, updatedCfg.nextNumber, synced.academicYear || academicYear)}.`
      );
    } catch (err) {
      toast.error(
        "Save failed",
        err instanceof Error ? err.message : "Unable to save registration number settings."
      );
    } finally {
      setSavingRegConfig(false);
    }
  };

  const openAdd = () => {
    const nextReg = formatRegistrationNumber(regConfig, regConfig.nextNumber, academicYear);
    setEditing(null);
    setAutoRegNo(true);
    setForm({
      ...emptyForm,
      admissionNo: nextReg,
      studentPassword: generateStudentPassword(),
    });
    setShowStudentPassword(true);
    setPhotoFile(null);
    setPhotoPreview("");
    setPhotoPath("");
    if (photoInputRef.current) photoInputRef.current.value = "";
    setError("");
    setModalOpen(true);
  };

  const openEdit = (row: StudentRow) => {
    const parts = row.name.split(" ");

    setEditing(row);
    setAutoRegNo(false);
    setShowStudentPassword(true);
    setPhotoFile(null);
    setPhotoPreview(row.photoUrl || "");
    setPhotoPath(row.photoPath || "");
    if (photoInputRef.current) photoInputRef.current.value = "";
    setError("");

    setForm({
      admissionNo: row.admissionNo,
      firstName: parts[0] || "",
      middleName: parts.length > 2 ? parts.slice(1, -1).join(" ") : "",
      lastName: parts.length > 1 ? parts[parts.length - 1] : "",
      studentPhone: row.phone,
      batchId: batches.find((b) => b.name === row.classBatch)?.id || "",
      status: row.status,
      familyName: row.familyName,
      fatherName: row.fatherName,
      motherName: row.motherName,
      guardianName: row.guardianName,
      parentPhone: row.parentPhone,
      parentEmail: row.parentEmail,
      studentPassword: "",
    });

    setModalOpen(true);
  };

  /* ADMISSION SAVE — EXACT EXISTING STORAGE & MYSQL SYNC LOGIC */
  const saveStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const isAutoNew = !editing && autoRegNo;
      const registrationNo = form.admissionNo.trim();
      const firstName = form.firstName.trim();
      if (!firstName || (!isAutoNew && !registrationNo)) {
        throw new Error(
          isAutoNew
            ? "Student first name is required."
            : "Student name and Registration Number are required."
        );
      }

      if (registrationNo && (!isAutoNew || editing)) {
        const duplicate = rows.some(
          (student) =>
            String(student.admissionNo || "")
              .trim()
              .toLowerCase() === registrationNo.toLowerCase() &&
            String(student.id) !== String(editing?.id || "")
        );
        if (duplicate)
          throw new Error("This Registration Number is already in use.");
      }

      const hasFamily = [
        form.familyName,
        form.fatherName,
        form.motherName,
        form.guardianName,
        form.parentPhone,
        form.parentEmail,
      ].some((value) => value.trim());
      let familyId: string | null = editing?.familyId || null;
      let numericFamilyId: number | null = familyId
        ? Number(String(familyId).replace("FAM-", "")) || null
        : null;

      if (hasFamily) {
        const familyPayload: Record<string, unknown> = {
          familyName:
            form.familyName.trim() ||
            form.guardianName.trim() ||
            form.fatherName.trim() ||
            `${firstName} Family`,
          fatherName: form.fatherName.trim(),
          motherName: form.motherName.trim(),
          guardianName: form.guardianName.trim(),
          phone: form.parentPhone.trim(),
          email: form.parentEmail.trim(),
        };

        const famRes = await fetch("/api/admin/families", {
          method: numericFamilyId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            numericFamilyId
              ? { id: numericFamilyId, ...familyPayload }
              : familyPayload
          ),
        });
        const famData = await famRes.json().catch(() => null);
        if (!famRes.ok) {
          throw new Error(famData?.error || "Unable to save family details.");
        }
        if (famData?.familyId) {
          numericFamilyId = Number(famData.familyId);
          familyId = `FAM-${numericFamilyId}`;
        } else if (famData?.family?.id) {
          numericFamilyId = Number(famData.family.id);
          familyId = `FAM-${numericFamilyId}`;
        }
      }

      const finalPhotoPath = photoFile
        ? await compressPhotoToDataUrl(photoFile)
        : photoPath;
      const fullStudentName = [
        firstName,
        form.middleName.trim(),
        form.lastName.trim(),
      ]
        .filter(Boolean)
        .join(" ");
      const selectedBatch = batches.find((batch) => batch.id === form.batchId);
      const selectedBatchDbId = selectedBatch?.id
        ? Number(String(selectedBatch.id).replace("BAT-", "")) || null
        : null;
      const normalizedStatus =
        form.status === "inactive" || form.status === "suspended"
          ? "inactive"
          : form.status === "examinee"
            ? "examinee"
            : "active";

      const existingStudent = editing;
      const enteredPassword = form.studentPassword.trim();
      const currentPassword = String(existingStudent?.loginPassword || "");
      const loginPassword =
        enteredPassword || currentPassword || generateStudentPassword();

      const studentDbId =
        editing?.dbId ||
        (typeof editing?.id === "number"
          ? editing.id
          : Number(String(editing?.id || "").replace("STU-", "")) ||
            undefined);

      const apiStatus =
        normalizedStatus === "inactive"
          ? "Inactive"
          : normalizedStatus === "examinee"
            ? "Examinee"
            : "Active";

      const stuRes = await fetch("/api/admin/students", {
        method: editing && studentDbId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: studentDbId,
          ...(isAutoNew
            ? { autoGenerateRegNo: true }
            : {
                registration_no: registrationNo,
                admission_no: registrationNo,
                portal_login_id: registrationNo,
              }),
          full_name: fullStudentName,
          first_name: firstName,
          middle_name: form.middleName.trim(),
          last_name: form.lastName.trim(),
          phone: form.studentPhone.trim(),
          batch_name: selectedBatch?.name || "",
          batch_id: selectedBatchDbId,
          family_id: numericFamilyId,
          father_name: form.fatherName.trim(),
          mother_name: form.motherName.trim(),
          guardian_name: form.guardianName.trim() || form.fatherName.trim(),
          guardian_phone: form.parentPhone.trim(),
          guardian_email: form.parentEmail.trim(),
          email: form.parentEmail.trim() || "",
          photo_url: finalPhotoPath || "",
          portal_password: loginPassword,
          status: apiStatus,
        }),
      });
      const stuData = await stuRes.json().catch(() => null);
      if (!stuRes.ok) {
        throw new Error(
          stuData?.error || "Unable to save student record to database."
        );
      }

      const assignedId = String(
        stuData?.loginId || stuData?.registrationNumber || registrationNo
      );
      const assignedPassword = String(stuData?.portalPassword || loginPassword);

      setModalOpen(false);
      setPhotoFile(null);
      setPhotoPreview("");
      setPhotoPath("");
      toast.success(
        editing ? "Student updated" : "Admission completed",
        editing
          ? `${fullStudentName}'s record updated · ID: ${assignedId}`
          : `${fullStudentName} admitted · ID: ${assignedId} · Password: ${assignedPassword}`
      );
      await Promise.all([refresh(), fetchBrandSettings()]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save student.");
    } finally {
      setSaving(false);
    }
  };

  const deleteStudent = async (row: StudentRow) => {
    const ok = await confirm({
      title: "Delete student record?",
      description: `Permanently delete ${fullName(row)}${row.admissionNo ? ` (${row.admissionNo})` : ""}? This action cannot be undone.`,
      confirmLabel: "Delete student",
      cancelLabel: "Cancel",
      tone: "danger",
    });
    if (!ok) return;

    try {
      const dbId =
        row.dbId || Number(String(row.id).replace("STU-", "")) || undefined;
      if (dbId) {
        const res = await fetch(`/api/admin/students?id=${dbId}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || "Unable to delete student from database.");
        }
      }
      toast.success("Student deleted", `${fullName(row)} was removed.`);
      await refresh();
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Unable to delete student.";
      setError(msg);
      toast.error("Delete failed", msg);
    }
  };

  const toggleSuspend = async (row: StudentRow) => {
    const next = isSuspended(row.status) ? "active" : "inactive";
    const action = next === "inactive" ? "Suspend" : "Reactivate";
    const ok = await confirm({
      title: `${action} student?`,
      description:
        next === "inactive"
          ? `${fullName(row)} will be marked as suspended and moved out of active enrollment.`
          : `${fullName(row)} will be restored to active enrollment status.`,
      confirmLabel: action,
      cancelLabel: "Cancel",
      tone: next === "inactive" ? "danger" : "primary",
    });
    if (!ok) return;

    try {
      const dbId =
        row.dbId || Number(String(row.id).replace("STU-", "")) || undefined;
      if (dbId) {
        const res = await fetch("/api/admin/students", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: dbId,
            status: next === "active" ? "Active" : "Inactive",
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || "Unable to update student status in database.");
        }
      }
      toast.success(
        next === "inactive" ? "Student suspended" : "Student reactivated",
        `${fullName(row)} status updated.`
      );
      await refresh();
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Unable to update student status.";
      setError(msg);
      toast.error("Update failed", msg);
    }
  };

  /* CSV IMPORT — EXACT EXISTING PARSING & RECORD CREATION LOGIC */
  const importCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSaving(true);
    setError("");

    try {
      const lines = (await file.text())
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)
        .filter((line) => line.trim());
      if (lines.length < 2) throw new Error("CSV file has no student rows.");

      const headers = parseCsvLine(lines[0]).map((header) =>
        header.toLowerCase().replace(/\s+/g, "").replace(/_/g, "")
      );
      const index = (...names: string[]) =>
        headers.findIndex((header) => names.includes(header));
      const nameIndex = index("name", "studentname", "fullname");
      const admissionIndex = index(
        "registrationno",
        "registrationnumber",
        "regno",
        "admissionno",
        "admissionnumber",
        "admissionid"
      );
      const phoneIndex = index("phone", "studentphone", "mobile");
      const courseIndex = index("course", "class", "batch", "classbatch");
      const fatherIndex = index("fathername", "father");
      const motherIndex = index("mothername", "mother");
      const guardianIndex = index("guardianname", "guardian");
      const parentPhoneIndex = index("parentphone", "guardianphone");
      const parentEmailIndex = index("parentemail", "email");

      if (nameIndex < 0) {
        throw new Error("CSV must include a Student Name column.");
      }

      const existingNumbers = new Set(
        rows.map((student) =>
          String(student.admissionNo || "")
            .trim()
            .toLowerCase()
        )
      );
      const failures: string[] = [];
      let importedCount = 0;

      for (let i = 1; i < lines.length; i += 1) {
        const values = parseCsvLine(lines[i]);
        const name = (values[nameIndex] || "").trim();
        const admissionNo =
          admissionIndex >= 0 ? (values[admissionIndex] || "").trim() : "";
        if (!name) {
          failures.push(`Row ${i + 1}: missing student name`);
          continue;
        }
        if (admissionNo && existingNumbers.has(admissionNo.toLowerCase())) {
          failures.push(`Row ${i + 1}: duplicate registration number`);
          continue;
        }

        const parts = name.split(/\s+/);
        const firstName = parts[0] || "";
        const middleName = parts.length > 2 ? parts.slice(1, -1).join(" ") : "";
        const lastName = parts.length > 1 ? parts[parts.length - 1] : "";
        const fatherName = fatherIndex >= 0 ? values[fatherIndex] || "" : "";
        const motherName = motherIndex >= 0 ? values[motherIndex] || "" : "";
        const guardianName =
          guardianIndex >= 0 ? values[guardianIndex] || "" : "";
        const parentPhone =
          parentPhoneIndex >= 0 ? values[parentPhoneIndex] || "" : "";
        const parentEmail =
          parentEmailIndex >= 0 ? values[parentEmailIndex] || "" : "";
        let numericFamilyId: number | null = null;

        if (
          [
            fatherName,
            motherName,
            guardianName,
            parentPhone,
            parentEmail,
          ].some(Boolean)
        ) {
          const famRes = await fetch("/api/admin/families", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              familyName: guardianName || fatherName || `${firstName} Family`,
              fatherName,
              motherName,
              guardianName,
              phone: parentPhone,
              email: parentEmail,
            }),
          });
          const famData = await famRes.json().catch(() => null);
          if (famRes.ok && famData?.familyId) {
            numericFamilyId = Number(famData.familyId);
          }
        }

        const course = courseIndex >= 0 ? (values[courseIndex] || "").trim() : "";
        const phone = phoneIndex >= 0 ? (values[phoneIndex] || "").trim() : "";
        const matchedBatch = batches.find(
          (b) => b.name.toLowerCase() === course.toLowerCase()
        );
        const batchDbId = matchedBatch?.id
          ? Number(String(matchedBatch.id).replace("BAT-", "")) || null
          : null;

        const stuRes = await fetch("/api/admin/students", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(admissionNo
              ? {
                  registration_no: admissionNo,
                  admission_no: admissionNo,
                  portal_login_id: admissionNo,
                }
              : { autoGenerateRegNo: true }),
            full_name: name,
            first_name: firstName,
            middle_name: middleName,
            last_name: lastName,
            phone,
            batch_id: batchDbId,
            batch_name: matchedBatch?.name || course,
            family_id: numericFamilyId,
            father_name: fatherName,
            mother_name: motherName,
            guardian_name: guardianName || fatherName,
            guardian_phone: parentPhone,
            guardian_email: parentEmail,
            email: parentEmail,
            portal_password: generateStudentPassword(),
            status: "Active",
          }),
        });
        const stuData = await stuRes.json().catch(() => null);
        if (!stuRes.ok) {
          failures.push(`Row ${i + 1}: ${stuData?.error || "database error"}`);
          continue;
        }
        importedCount += 1;
        const createdReg = String(
          stuData?.registrationNumber || admissionNo || ""
        ).toLowerCase();
        if (createdReg) existingNumbers.add(createdReg);
      }

      toast.success(
        "CSV import complete",
        `${importedCount} student(s) saved to database.${failures.length ? ` ${failures.length} row(s) skipped.` : ""}`
      );
      if (failures.length) setError(failures.slice(0, 5).join(" · "));
      await refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unable to import CSV.";
      setError(msg);
      toast.error("Import failed", msg);
    } finally {
      setSaving(false);
      event.target.value = "";
    }
  };

  const renderStatus = (row: StudentRow) => {
    if (isSuspended(row.status)) {
      return <StatusIndicator label="Suspended" tone="danger" />;
    }
    if (row.status === "examinee") {
      return <StatusIndicator label="Examinee" tone="info" />;
    }
    return <StatusIndicator label="Active" tone="success" />;
  };

  const kpiItems = useMemo(
    () => [
      {
        id: "total",
        label: isStudents ? "Total students" : "Total admissions",
        value: rows.length.toLocaleString("en-IN"),
        hint: "All registered records",
        icon: <UsersRound className="h-4 w-4" />,
        tone: "accent" as const,
      },
      {
        id: "active",
        label: "Active students",
        value: activeCount.toLocaleString("en-IN"),
        hint: "Currently enrolled",
        icon: <CheckCircle2 className="h-4 w-4" />,
        tone: "success" as const,
      },
      {
        id: "suspended",
        label: "Suspended",
        value: suspendedCount.toLocaleString("en-IN"),
        hint: "Temporarily inactive",
        icon: <ShieldBan className="h-4 w-4" />,
        tone: "warning" as const,
      },
      {
        id: "date",
        label: "Admission date",
        value: todayLabel(),
        hint: `${examineeCount} examinee ${examineeCount === 1 ? "record" : "records"}`,
        icon: <CalendarDays className="h-4 w-4" />,
        tone: "default" as const,
      },
    ],
    [isStudents, rows.length, activeCount, suspendedCount, examineeCount]
  );

  return (
    <AdminWorkspace>
      {/* Hidden CSV file input */}
      <input
        ref={importRef}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={importCsv}
      />

      {/* 1. FLUSH WORKSPACE HEADER */}
      <PageToolbar
        title="Academic Management"
        subtitle={
          isStudents
            ? "Official enrolled student directory with status, family, and portal access controls."
            : "Register new student admissions together with parent and guardian records."
        }
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            {isStudents && (
              <ActionButton
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={() => importRef.current?.click()}
                icon={<ArrowUpFromLine className="h-3.5 w-3.5" />}
                className="w-full sm:w-auto"
              >
                Import CSV
              </ActionButton>
            )}
            <ActionButton
              type="button"
              variant="secondary"
              onClick={openRegConfig}
              icon={<Hash className="h-3.5 w-3.5" />}
              className="w-full sm:w-auto"
            >
              Reg. No. Setup
            </ActionButton>
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => void handleCopy("admissionLink", admissionUrl)}
              icon={
                copiedField === "admissionLink" ? (
                  <Check className="h-3.5 w-3.5 text-[var(--sa-success)]" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" />
                )
              }
              className="w-full sm:w-auto"
            >
              {copiedField === "admissionLink" ? "Copied link" : "Share link"}
            </ActionButton>
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => downloadCsv(filtered)}
              icon={<ArrowDownToLine className="h-3.5 w-3.5" />}
              className="w-full sm:w-auto"
            >
              Export CSV
            </ActionButton>
            <ActionButton
              type="button"
              variant="primary"
              onClick={openAdd}
              icon={<Plus className="h-4 w-4" />}
              className={`${isStudents ? "col-span-2" : ""} w-full sm:col-span-1 sm:w-auto`}
            >
              Add admission
            </ActionButton>
          </div>
        }
      />

      {/* 2. SMOOTH ANIMATED WORKSPACE TABS (ADMISSIONS / STUDENTS) */}
      <UnderlineTabs<AcademicMode>
        layoutId="sa-academic-mode-tab"
        active={activeTab}
        onChange={(next) => {
          setActiveTab(next);
          setPage(1);
          setError("");
        }}
        tabs={[
          {
            id: "admissions",
            label: "Admissions",
            count: rows.length,
            icon: <UserPlus className="h-4 w-4" />,
          },
          {
            id: "students",
            label: "Students Directory",
            count: activeCount,
            icon: <GraduationCap className="h-4 w-4" />,
          },
        ]}
      />

      {/* 3. EDGE-TO-EDGE 4-KPI STRIP */}
      <KpiStrip items={kpiItems} columns={4} />

      {/* 3B. PUBLIC SHAREABLE ADMISSION / ENQUIRY LINK BAR */}
      <section className="flex flex-col gap-3 border-b border-[var(--sa-border)] bg-[var(--sa-canvas)] px-4 py-3 md:flex-row md:items-center md:justify-between md:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-accent)]">
            <Link2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[12.5px] font-semibold text-[var(--sa-text)]">
              Public Student Admission &amp; Enquiry Link
            </div>
            <div className="text-[11.5px] text-[var(--sa-text-muted)]">
              Share this link with students so they can submit admission enquiries directly.
            </div>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center md:w-auto">
          <code className="sa-num w-full truncate rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 py-2 text-[12px] font-medium text-[var(--sa-text-secondary)] sm:w-auto sm:max-w-[260px] sm:py-1.5 lg:max-w-none">
            {admissionUrl}
          </code>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => void handleCopy("admissionLink", admissionUrl)}
              icon={
                copiedField === "admissionLink" ? (
                  <Check className="h-3.5 w-3.5 text-[var(--sa-success)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )
              }
              className="w-full sm:w-auto"
            >
              {copiedField === "admissionLink" ? "Copied" : "Copy link"}
            </ActionButton>
            <a
              href="/admission"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 text-[12.5px] font-medium text-[var(--sa-text)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)] sm:min-h-[34px] sm:w-auto"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
              <span>Open form</span>
            </a>
          </div>
        </div>
      </section>

      {/* 4. FLUSH FILTER & CATEGORY BAR */}
      <FilterBar
        search={query}
        onSearchChange={(val) => {
          setQuery(val);
          setPage(1);
        }}
        searchPlaceholder="Search name, registration no., batch, or phone..."
        filters={
          isStudents ? (
            <SegmentedTabs<"active" | "suspended" | "examinee">
              layoutId="sa-student-category-pill"
              value={studentCategory}
              onChange={(next) => {
                setStudentCategory(next);
                setStatusFilter("all");
                setPage(1);
              }}
              options={[
                { id: "active", label: "Active", count: activeCount },
                { id: "suspended", label: "Suspended", count: suspendedCount },
                { id: "examinee", label: "Examinees", count: examineeCount },
              ]}
            />
          ) : (
            <select
              aria-label="Filter by student status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 text-[13px] font-medium text-[var(--sa-text)] outline-none transition-colors focus:border-[var(--sa-accent)] sm:w-auto md:h-[36px]"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Suspended</option>
            </select>
          )
        }
        rightSlot={
          <>
            <span className="sa-num hidden text-[12px] text-[var(--sa-text-muted)] sm:inline">
              {filtered.length} {filtered.length === 1 ? "record" : "records"}
            </span>
            <button
              type="button"
              onClick={() => void refresh()}
              aria-label="Refresh records"
              title="Refresh records"
              className="flex h-[36px] w-[36px] items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] active:scale-95"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </>
        }
      />

      {/* Optional inline error alert (e.g. CSV skipped rows) */}
      {error && !modalOpen && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border-b border-[var(--sa-border)] bg-[var(--sa-danger-soft)] px-4 py-2.5 text-[13px] text-[var(--sa-danger)] md:px-5"
        >
          <span className="flex min-w-0 items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="truncate">{error}</span>
          </span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-[var(--sa-danger)] hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 5. MAIN FULL-SCREEN RECORD WORKSPACE (SMOOTH TAB PANEL TRANSITION) */}
      <AdminTabPanel
        tabKey={`${activeTab}-${isStudents ? studentCategory : statusFilter}`}
        className="flex flex-1 flex-col bg-[var(--sa-surface)]"
      >
        {loading ? (
          <div className="divide-y divide-[var(--sa-border-subtle)]">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-4 px-5 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <div className="sa-skeleton h-9 w-9 rounded-full" />
                  <div className="space-y-1.5">
                    <div className="sa-skeleton h-3.5 w-40 rounded" />
                    <div className="sa-skeleton h-3 w-24 rounded" />
                  </div>
                </div>
                <div className="hidden gap-8 md:flex">
                  <div className="sa-skeleton h-3.5 w-24 rounded" />
                  <div className="sa-skeleton h-3.5 w-28 rounded" />
                  <div className="sa-skeleton h-3.5 w-16 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState
              icon={<GraduationCap className="h-5 w-5" />}
              title={
                query || statusFilter !== "all"
                  ? "No matching records"
                  : isStudents
                    ? studentCategory === "active"
                      ? "No active students yet"
                      : studentCategory === "suspended"
                        ? "No suspended students"
                        : "No examinee students"
                    : "No admissions yet"
              }
              description={
                query || statusFilter !== "all"
                  ? "Try adjusting your search or status filter to see more records."
                  : "Complete a new admission to add the student and parent details together."
              }
              action={
                query || statusFilter !== "all" ? (
                  <ActionButton
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setQuery("");
                      setStatusFilter("all");
                      setPage(1);
                    }}
                  >
                    Clear filters
                  </ActionButton>
                ) : (
                  <ActionButton
                    type="button"
                    variant="primary"
                    onClick={openAdd}
                    icon={<Plus className="h-4 w-4" />}
                  >
                    Add first admission
                  </ActionButton>
                )
              }
            />
          </div>
        ) : (
          <>
            {/* DESKTOP HIGH-DENSITY FULL-WIDTH TABLE (md+) */}
            <div className="sa-scroll hidden flex-1 overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--sa-text-muted)]">
                    <th className="px-5 py-3">Student</th>
                    <th className="px-4 py-3">Registration No.</th>
                    <th className="px-4 py-3">Student ID &amp; Password</th>
                    <th className="px-4 py-3">Class / Batch</th>
                    <th className="px-4 py-3">Parent / Guardian</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sa-border-subtle)] text-[13.5px]">
                  {visible.map((row, idx) => (
                    <motion.tr
                      key={row.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{
                        duration: 0.14,
                        delay: idx * 0.02,
                        ease: SA_EASE,
                      }}
                      className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                    >
                      {/* Student identity */}
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {row.photoUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={row.photoUrl}
                              alt={`${fullName(row)} profile`}
                              className="h-9 w-9 shrink-0 rounded-full border border-[var(--sa-border)] object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--sa-surface-subtle)] text-[12.5px] font-semibold text-[var(--sa-text-secondary)]">
                              {fullName(row).charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[var(--sa-text)]">
                              {fullName(row)}
                            </div>
                            <div className="mt-0.5 text-[11.5px] text-[var(--sa-text-muted)]">
                              Added{" "}
                              {row.createdAt
                                ? new Date(row.createdAt).toLocaleDateString(
                                    "en-IN",
                                    {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric",
                                    }
                                  )
                                : "—"}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Registration No */}
                      <td className="px-4 py-3">
                        <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                          {row.admissionNo || "—"}
                        </div>
                      </td>

                      {/* Student Login ID (= Registration No.) & Password (Admin visible) */}
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-medium text-[var(--sa-text-muted)]">
                              ID:
                            </span>
                            <code className="sa-num rounded bg-[var(--sa-surface-subtle)] px-1.5 py-0.5 text-[12px] font-semibold text-[var(--sa-text)]">
                              {row.loginId || row.admissionNo || "—"}
                            </code>
                            {(row.loginId || row.admissionNo) && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopy(
                                    `row-id-${row.id}`,
                                    row.loginId || row.admissionNo
                                  )
                                }
                                title="Copy student ID"
                                aria-label={`Copy ID for ${fullName(row)}`}
                                className="inline-flex h-6 w-6 items-center justify-center rounded border-0 bg-transparent text-[var(--sa-text-muted)] hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-text)]"
                              >
                                {copiedField === `row-id-${row.id}` ? (
                                  <Check className="h-3 w-3 text-[var(--sa-success)]" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-medium text-[var(--sa-text-muted)]">
                              Pass:
                            </span>
                            <code className="sa-num rounded bg-[var(--sa-surface-subtle)] px-1.5 py-0.5 text-[12px] font-medium text-[var(--sa-text-secondary)]">
                              {row.loginPassword
                                ? hiddenPasswords[row.id]
                                  ? "••••••••"
                                  : row.loginPassword
                                : "Not set"}
                            </code>
                            {row.loginPassword && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setHiddenPasswords((prev) => ({
                                      ...prev,
                                      [row.id]: !prev[row.id],
                                    }))
                                  }
                                  title={
                                    hiddenPasswords[row.id]
                                      ? "Show password"
                                      : "Hide password"
                                  }
                                  aria-label={
                                    hiddenPasswords[row.id]
                                      ? `Show password for ${fullName(row)}`
                                      : `Hide password for ${fullName(row)}`
                                  }
                                  className="inline-flex h-6 w-6 items-center justify-center rounded border-0 bg-transparent text-[var(--sa-text-muted)] hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-text)]"
                                >
                                  {hiddenPasswords[row.id] ? (
                                    <Eye className="h-3 w-3" />
                                  ) : (
                                    <EyeOff className="h-3 w-3" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopy(
                                      `row-pass-${row.id}`,
                                      row.loginPassword
                                    )
                                  }
                                  title="Copy student password"
                                  aria-label={`Copy password for ${fullName(row)}`}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded border-0 bg-transparent text-[var(--sa-text-muted)] hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-text)]"
                                >
                                  {copiedField === `row-pass-${row.id}` ? (
                                    <Check className="h-3 w-3 text-[var(--sa-success)]" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Class / Batch */}
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--sa-text-secondary)]">
                          <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)]" />
                          <span className="truncate">
                            {row.classBatch || "Not assigned"}
                          </span>
                        </span>
                      </td>

                      {/* Parent / Guardian */}
                      <td className="px-4 py-3">
                        <div className="font-medium text-[var(--sa-text)]">
                          {row.guardianName ||
                            row.fatherName ||
                            row.motherName ||
                            "Not provided"}
                        </div>
                        {(row.fatherName || row.motherName) && (
                          <div className="mt-0.5 text-[11.5px] text-[var(--sa-text-muted)]">
                            {[
                              row.fatherName && `F: ${row.fatherName}`,
                              row.motherName && `M: ${row.motherName}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
                      </td>

                      {/* Contact */}
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-0.5 text-[12.5px] text-[var(--sa-text-secondary)]">
                          <span className="sa-num inline-flex items-center gap-1.5">
                            <Phone className="h-3 w-3 shrink-0 text-[var(--sa-text-muted)]" />
                            {row.parentPhone || row.phone || "—"}
                          </span>
                          {row.parentEmail && (
                            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--sa-text-muted)]">
                              <Mail className="h-3 w-3 shrink-0" />
                              <span className="max-w-[180px] truncate">
                                {row.parentEmail}
                              </span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">{renderStatus(row)}</td>

                      {/* Row Actions */}
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(row)}
                            title="Edit student"
                            aria-label={`Edit ${fullName(row)}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-text)]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => void toggleSuspend(row)}
                            title={
                              isSuspended(row.status)
                                ? "Reactivate student"
                                : "Suspend student"
                            }
                            aria-label={
                              isSuspended(row.status)
                                ? `Reactivate ${fullName(row)}`
                                : `Suspend ${fullName(row)}`
                            }
                            className={`flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent transition-colors ${
                              isSuspended(row.status)
                                ? "text-[var(--sa-success)] hover:bg-[var(--sa-success-soft)]"
                                : "text-[var(--sa-warning)] hover:bg-[var(--sa-warning-soft)]"
                            }`}
                          >
                            {isSuspended(row.status) ? (
                              <ShieldCheck className="h-4 w-4" />
                            ) : (
                              <ShieldBan className="h-4 w-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => void deleteStudent(row)}
                            title="Delete student"
                            aria-label={`Delete ${fullName(row)}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE NATIVE STACKED RECORD CARDS (< md) */}
            <div className="flex-1 divide-y divide-[var(--sa-border)] md:hidden">
              {visible.map((row) => (
                <article
                  key={row.id}
                  className="bg-[var(--sa-surface)] px-4 py-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {row.photoUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={row.photoUrl}
                          alt={`${fullName(row)} profile`}
                          className="h-10 w-10 shrink-0 rounded-full border border-[var(--sa-border)] object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--sa-surface-subtle)] text-[13px] font-semibold text-[var(--sa-text-secondary)]">
                          {fullName(row).charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                          {fullName(row)}
                        </h3>
                        <div className="sa-num mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                          Reg. No: {row.admissionNo || "Not set"}
                        </div>
                      </div>
                    </div>
                    {renderStatus(row)}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-[var(--sa-canvas)] px-3 py-2.5 text-[12.5px]">
                    <div className="min-w-0">
                      <div className="text-[11px] text-[var(--sa-text-muted)]">
                        Class / Batch
                      </div>
                      <div className="mt-0.5 truncate font-medium text-[var(--sa-text)]">
                        {row.classBatch || "Not assigned"}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-[var(--sa-text-muted)]">
                        Guardian
                      </div>
                      <div className="mt-0.5 truncate font-medium text-[var(--sa-text)]">
                        {row.guardianName ||
                          row.fatherName ||
                          row.motherName ||
                          "Not provided"}
                      </div>
                    </div>
                    <div className="col-span-2 flex flex-col gap-2 rounded-md border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 py-2 text-[12px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate">
                          <span className="text-[var(--sa-text-muted)]">ID: </span>
                          <code className="sa-num font-semibold text-[var(--sa-text)]">
                            {row.loginId || row.admissionNo || "—"}
                          </code>
                        </span>
                        {(row.loginId || row.admissionNo) && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(
                                `mob-id-${row.id}`,
                                row.loginId || row.admissionNo
                              )
                            }
                            aria-label={`Copy ID for ${fullName(row)}`}
                            className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded border border-[var(--sa-border)] bg-[var(--sa-canvas)] px-2 text-[11px] font-medium text-[var(--sa-text-secondary)]"
                          >
                            {copiedField === `mob-id-${row.id}` ? (
                              <Check className="h-3 w-3 text-[var(--sa-success)]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>Copy ID</span>
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate">
                          <span className="text-[var(--sa-text-muted)]">Pass: </span>
                          <code className="sa-num font-medium text-[var(--sa-text)]">
                            {row.loginPassword
                              ? hiddenPasswords[row.id]
                                ? "••••••••"
                                : row.loginPassword
                              : "Not set"}
                          </code>
                        </span>
                        {row.loginPassword && (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setHiddenPasswords((prev) => ({
                                  ...prev,
                                  [row.id]: !prev[row.id],
                                }))
                              }
                              aria-label={
                                hiddenPasswords[row.id]
                                  ? `Show password for ${fullName(row)}`
                                  : `Hide password for ${fullName(row)}`
                              }
                              className="inline-flex h-[30px] w-[30px] items-center justify-center rounded border border-[var(--sa-border)] bg-[var(--sa-canvas)] text-[var(--sa-text-secondary)]"
                            >
                              {hiddenPasswords[row.id] ? (
                                <Eye className="h-3.5 w-3.5" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy(
                                  `mob-pass-${row.id}`,
                                  row.loginPassword
                                )
                              }
                              aria-label={`Copy password for ${fullName(row)}`}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[var(--sa-border)] bg-[var(--sa-canvas)] px-2 text-[11px] font-medium text-[var(--sa-accent)]"
                            >
                              {copiedField === `mob-pass-${row.id}` ? (
                                <Check className="h-3 w-3 text-[var(--sa-success)]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>Copy</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--sa-text-secondary)]">
                      <span className="sa-num inline-flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                        {row.parentPhone || row.phone || "No phone"}
                      </span>
                      {row.parentEmail && (
                        <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)]" />
                          <span className="truncate">{row.parentEmail}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* >=44px Mobile Touch Actions */}
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(row)}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-2 text-[12.5px] font-medium text-[var(--sa-text)] active:scale-[0.98]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void toggleSuspend(row)}
                      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-2 text-[12.5px] font-medium active:scale-[0.98] ${
                        isSuspended(row.status)
                          ? "text-[var(--sa-success)]"
                          : "text-[var(--sa-warning)]"
                      }`}
                    >
                      {isSuspended(row.status) ? (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Restore</span>
                        </>
                      ) : (
                        <>
                          <ShieldBan className="h-3.5 w-3.5" />
                          <span>Suspend</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void deleteStudent(row)}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-2 text-[12.5px] font-medium text-[var(--sa-danger)] active:scale-[0.98]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {/* 6. FLUSH PAGINATION FOOTER */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3 text-[12.5px] text-[var(--sa-text-muted)] md:px-5">
          <span className="sa-tabular">
            Showing{" "}
            <strong className="sa-num font-semibold text-[var(--sa-text)]">
              {filtered.length ? (safePage - 1) * pageSize + 1 : 0}–
              {Math.min(safePage * pageSize, filtered.length)}
            </strong>{" "}
            of{" "}
            <strong className="sa-num font-semibold text-[var(--sa-text)]">
              {filtered.length}
            </strong>{" "}
            students
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 text-[12.5px] font-medium text-[var(--sa-text)] transition-colors hover:bg-[var(--sa-surface-hover)] disabled:pointer-events-none disabled:opacity-45 md:min-h-[32px]"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>

            <span className="sa-num px-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)]">
              {safePage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 text-[12.5px] font-medium text-[var(--sa-text)] transition-colors hover:bg-[var(--sa-surface-hover)] disabled:pointer-events-none disabled:opacity-45 md:min-h-[32px]"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </footer>
      </AdminTabPanel>

      {/* 7. ADAPTIVE ADMISSION / EDIT SHEET (PC SLIDE-OVER DRAWER / MOBILE BOTTOM SHEET) */}
      <AdaptiveSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        width="lg"
        title={editing ? "Edit student record" : "New student admission"}
        subtitle="Student profile, portal credentials, and family contacts saved together."
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="sa-admission-form"
              variant="primary"
              loading={saving}
              icon={<CheckCircle2 className="h-4 w-4" />}
              className="w-full sm:w-auto"
            >
              {editing ? "Save changes" : "Complete admission"}
            </ActionButton>
          </div>
        }
      >
        <form
          id="sa-admission-form"
          onSubmit={saveStudent}
          className="space-y-6"
        >
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-[var(--sa-danger)]/25 bg-[var(--sa-danger-soft)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--sa-danger)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Photo Upload */}
          <div className="flex flex-col gap-4 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-canvas)] p-4 sm:flex-row sm:items-center">
            <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-muted)]">
              {photoPreview ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={photoPreview}
                  alt="Student photo preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImagePlus className="h-6 w-6" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-[var(--sa-text)]">
                Student profile photo
              </div>
              <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                Clear passport-size photo in JPG, PNG, or WEBP format (up to 3 MB).
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (!file.type.startsWith("image/")) {
                      setError("Please select a valid image file.");
                      return;
                    }
                    if (file.size > 3 * 1024 * 1024) {
                      setError("Student photo must be 3 MB or smaller.");
                      e.target.value = "";
                      return;
                    }
                    setError("");
                    setPhotoFile(file);
                    setPhotoPreview(URL.createObjectURL(file));
                  }}
                />
                <ActionButton
                  type="button"
                  variant="secondary"
                  onClick={() => photoInputRef.current?.click()}
                  icon={<ImagePlus className="h-3.5 w-3.5" />}
                >
                  {photoPreview ? "Change photo" : "Choose photo"}
                </ActionButton>
                {photoPreview && (
                  <ActionButton
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setPhotoFile(null);
                      setPhotoPreview("");
                      setPhotoPath("");
                      if (photoInputRef.current)
                        photoInputRef.current.value = "";
                    }}
                    icon={<X className="h-3.5 w-3.5" />}
                  >
                    Remove
                  </ActionButton>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Student Details */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b border-[var(--sa-border-subtle)] pb-2">
              <GraduationCap className="h-4 w-4 text-[var(--sa-accent)]" />
              <h3 className="text-[13.5px] font-semibold text-[var(--sa-text)]">
                Student information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="text-[12px] font-medium text-[var(--sa-text-secondary)]">
                    Registration number *
                  </label>
                  <div className="flex items-center gap-2">
                    {!editing && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextAuto = !autoRegNo;
                          setAutoRegNo(nextAuto);
                          if (nextAuto) {
                            setForm((curr) => ({
                              ...curr,
                              admissionNo: formatRegistrationNumber(
                                regConfig,
                                regConfig.nextNumber,
                                academicYear
                              ),
                            }));
                          }
                        }}
                        className="border-0 bg-transparent p-0 text-[11px] font-semibold text-[var(--sa-accent)] hover:underline"
                      >
                        {autoRegNo ? "Edit manually" : "Use auto-number"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={openRegConfig}
                      className="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-[11px] font-medium text-[var(--sa-text-muted)] hover:text-[var(--sa-text)]"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      <span>Format</span>
                    </button>
                  </div>
                </div>
                <input
                  required={!(!editing && autoRegNo)}
                  readOnly={!editing && autoRegNo}
                  value={form.admissionNo}
                  onChange={(e) =>
                    setForm({ ...form, admissionNo: e.target.value })
                  }
                  placeholder="e.g. SIE-2026-0001"
                  className={`${!editing && autoRegNo ? READONLY_INPUT_CLASS : INPUT_CLASS} sa-num`}
                />
                {!editing && autoRegNo && (
                  <p className="mt-1 text-[11px] text-[var(--sa-text-muted)]">
                    Auto-allotted on save from your prefix/suffix sequence.
                  </p>
                )}
              </div>

              <div>
                <label className={LABEL_CLASS}>
                  Student Login ID (same as Registration No.)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    value={form.admissionNo.trim() || "Auto-assigned"}
                    readOnly
                    className={`${READONLY_INPUT_CLASS} sa-num flex-1`}
                  />
                  {form.admissionNo.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy("loginId", form.admissionNo.trim())
                      }
                      aria-label="Copy login ID"
                      className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)] md:h-[38px] md:w-[38px]"
                    >
                      {copiedField === "loginId" ? (
                        <Check className="h-4 w-4 text-[var(--sa-success)]" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>First name *</label>
                <input
                  required
                  value={form.firstName}
                  onChange={(e) =>
                    setForm({ ...form, firstName: e.target.value })
                  }
                  placeholder="First name"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Middle name</label>
                <input
                  value={form.middleName}
                  onChange={(e) =>
                    setForm({ ...form, middleName: e.target.value })
                  }
                  placeholder="Middle name"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Last name</label>
                <input
                  value={form.lastName}
                  onChange={(e) =>
                    setForm({ ...form, lastName: e.target.value })
                  }
                  placeholder="Last name"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Student phone</label>
                <input
                  type="tel"
                  value={form.studentPhone}
                  onChange={(e) =>
                    setForm({ ...form, studentPhone: e.target.value })
                  }
                  placeholder="Student contact number"
                  className={`${INPUT_CLASS} sa-num`}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Class / Batch</label>
                <select
                  value={form.batchId}
                  onChange={(e) =>
                    setForm({ ...form, batchId: e.target.value })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="">Select class or batch</option>
                  {batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>
                      {batch.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={LABEL_CLASS}>Admission status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Suspended</option>
                  <option value="examinee">Examinee</option>
                </select>
              </div>
            </div>
          </section>

          {/* Section 3: Student Portal Credentials */}
          <section className="space-y-3.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-canvas)] p-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--sa-text-muted)]" />
              <h3 className="text-[13px] font-semibold text-[var(--sa-text)]">
                Student portal password
              </h3>
            </div>

            <div>
              <label className={LABEL_CLASS}>
                {editing
                  ? "Reset password (optional)"
                  : "Set password (optional)"}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type={showStudentPassword ? "text" : "password"}
                  value={form.studentPassword}
                  onChange={(e) =>
                    setForm({ ...form, studentPassword: e.target.value })
                  }
                  placeholder={
                    editing
                      ? "Leave blank to keep current password"
                      : "Auto-generated password"
                  }
                  autoComplete="new-password"
                  className={`${INPUT_CLASS} sa-num flex-1`}
                />
                <button
                  type="button"
                  aria-label="Generate random password"
                  title="Generate new password"
                  onClick={() => {
                    setForm({ ...form, studentPassword: generateStudentPassword() });
                    setShowStudentPassword(true);
                  }}
                  className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)] md:h-[38px] md:w-[38px]"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={
                    showStudentPassword ? "Hide password" : "Show password"
                  }
                  onClick={() => setShowStudentPassword((v) => !v)}
                  className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)] md:h-[38px] md:w-[38px]"
                >
                  {showStudentPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="mt-1 text-[11.5px] text-[var(--sa-text-muted)]">
                {editing
                  ? "Enter a new password only if you want to reset it."
                  : "A secure temporary password will be created automatically if left blank."}
              </p>
            </div>

            {editing && (
              <div className="border-t border-[var(--sa-border)] pt-3">
                <label className={LABEL_CLASS}>Current student password</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type={showStudentPassword ? "text" : "password"}
                    value={form.studentPassword || editing.loginPassword || ""}
                    readOnly
                    placeholder="Password not set"
                    className={`${READONLY_INPUT_CLASS} sa-num flex-1`}
                  />
                  {(form.studentPassword || editing.loginPassword) && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          "password",
                          form.studentPassword || editing.loginPassword
                        )
                      }
                      aria-label="Copy current password"
                      className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)] md:h-[38px] md:w-[38px]"
                    >
                      {copiedField === "password" ? (
                        <Check className="h-4 w-4 text-[var(--sa-success)]" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
                <p className="mt-1 text-[11.5px] text-[var(--sa-text-muted)]">
                  {editing.passwordUpdatedAt
                    ? `Last updated: ${new Date(editing.passwordUpdatedAt).toLocaleString("en-IN")}`
                    : "Initial / existing password"}
                </p>
              </div>
            )}
          </section>

          {/* Section 4: Parent & Family Details */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b border-[var(--sa-border-subtle)] pb-2">
              <UsersRound className="h-4 w-4 text-[var(--sa-accent)]" />
              <h3 className="text-[13.5px] font-semibold text-[var(--sa-text)]">
                Parent &amp; family information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Father&apos;s name</label>
                <input
                  value={form.fatherName}
                  onChange={(e) =>
                    setForm({ ...form, fatherName: e.target.value })
                  }
                  placeholder="Father full name"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Mother&apos;s name</label>
                <input
                  value={form.motherName}
                  onChange={(e) =>
                    setForm({ ...form, motherName: e.target.value })
                  }
                  placeholder="Mother full name"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Primary guardian</label>
                <input
                  value={form.guardianName}
                  onChange={(e) =>
                    setForm({ ...form, guardianName: e.target.value })
                  }
                  placeholder="Guardian full name"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Parent phone</label>
                <input
                  type="tel"
                  value={form.parentPhone}
                  onChange={(e) =>
                    setForm({ ...form, parentPhone: e.target.value })
                  }
                  placeholder="Parent contact number"
                  className={`${INPUT_CLASS} sa-num`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={LABEL_CLASS}>Parent email</label>
                <input
                  type="email"
                  value={form.parentEmail}
                  onChange={(e) =>
                    setForm({ ...form, parentEmail: e.target.value })
                  }
                  placeholder="parent@example.com"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </section>
        </form>
      </AdaptiveSheet>

      {/* 8. REGISTRATION NUMBER FORMAT SETUP SHEET */}
      <AdaptiveSheet
        open={regConfigOpen}
        onClose={() => !savingRegConfig && setRegConfigOpen(false)}
        width="lg"
        title="Registration Number Setup"
        subtitle="Configure prefix, suffix, separator, and sequence rules. Allotted Registration Numbers double as Student Login IDs."
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <ActionButton
              type="button"
              variant="secondary"
              disabled={savingRegConfig}
              onClick={() => setRegConfigOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="sa-reg-config-form"
              variant="primary"
              loading={savingRegConfig}
              icon={<CheckCircle2 className="h-4 w-4" />}
              className="w-full sm:w-auto"
            >
              {savingRegConfig ? "Saving..." : "Save Format"}
            </ActionButton>
          </div>
        }
      >
        <form id="sa-reg-config-form" onSubmit={saveRegConfig} className="space-y-4">
          <RegistrationNumberConfigFields
            value={regConfigDraft}
            onChange={setRegConfigDraft}
            academicYear={academicYear}
            idPrefix="acad-reg"
          />
        </form>
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}