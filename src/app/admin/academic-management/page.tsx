"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import {
  ArrowDownToLine, ArrowUpFromLine, Search, Plus, RefreshCw, Pencil,
  Trash2, UsersRound, GraduationCap, Phone, Mail, ShieldBan,
  ShieldCheck, X, ChevronLeft, ChevronRight, BookOpen, CalendarDays,
  CheckCircle2, AlertCircle, UserPlus, Filter, ImagePlus, Eye, EyeOff,
} from "lucide-react";
import { makeId, readRecords, writeRecords } from "@/lib/store";
import type { DataRecord } from "@/lib/store";
import styles from "./academic-management.module.css";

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
      image.onerror = () => reject(new Error("Could not read the selected photo."));
    });

    const maxWidth = 480;
    const maxHeight = 600;
    const scale = Math.min(1, maxWidth / image.width, maxHeight / image.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Photo compression is not supported by this browser.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    let quality = 0.78;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    while (dataUrl.length > 260_000 && quality > 0.42) {
      quality -= 0.08;
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }
    if (dataUrl.length > 300_000) {
      throw new Error("Photo is too large after compression. Please choose a smaller image.");
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

async function loadAcademicRows(): Promise<{
  rows: StudentRow[];
  batches: BatchOption[];
}> {
  const students = readRecords("students");
  const families = readRecords("families");
  const batchRecords = readRecords("batches");

  const batches: BatchOption[] = batchRecords.map((batch) => ({
    id: String(batch.id),
    name: String(batch.name || batch.title || batch.courseName || batch.course_name || ""),
  }));

  const rows: StudentRow[] = students.map((student) => {
    const familyId = String(student.familyId || student.family_id || "");
    const family = families.find((item) => String(item.id) === familyId);
    const batchId = String(student.batchId || student.batch_id || "");
    const batch = batches.find((item) => item.id === batchId);

    const firstName = student.firstName || student.first_name || "";
    const middleName = student.middleName || student.middle_name || "";
    const lastName = student.lastName || student.last_name || "";
    const name = student.name || [firstName, middleName, lastName].filter(Boolean).join(" ");
    const photo = String(student.photoPath || student.photoUrl || student.photo_url || "");
    const studentDbId = student.dbId ? Number(student.dbId) : (typeof student.id === "number" ? student.id : Number(String(student.id).replace("STU-", "")) || undefined);

    return {
      id: String(student.id),
      dbId: studentDbId,
      admissionNo: String(student.admissionNo || student.admission_number || ""),
      name: String(name || "Unnamed student"),
      phone: String(student.phone || student.studentPhone || ""),
      status: String(student.status || "active").toLowerCase(),
      classBatch: String(student.classBatch || batch?.name || student.course || student.courseName || ""),
      createdAt: String(student.createdAt || student.created_at || student.admissionDate || ""),
      familyId: familyId || null,
      familyName: String(family?.familyName || family?.family_name || student.familyName || ""),
      fatherName: String(family?.fatherName || family?.father_name || student.fatherName || ""),
      motherName: String(family?.motherName || family?.mother_name || student.motherName || ""),
      guardianName: String(family?.guardianName || family?.guardian_name || student.guardianName || ""),
      parentPhone: String(family?.phone || student.parentPhone || ""),
      parentEmail: String(family?.email || student.parentEmail || ""),
      photoPath: photo,
      photoUrl: photo,
      loginId: String(student.loginId || student.studentLoginId || student.student_login_id || `SA-${student.admissionNo || student.admission_number || ""}`),
      loginPassword: String(student.loginPassword || student.studentPassword || student.student_password || ""),
      passwordUpdatedAt: String(student.passwordUpdatedAt || student.password_updated_at || ""),
    };
  });

  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  batches.sort((a, b) => a.name.localeCompare(b.name));
  return { rows, batches };
}

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function downloadCsv(rows: StudentRow[]) {
  const columns: (keyof StudentRow)[] = [
    "admissionNo",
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
    columns.join(","),
    ...rows.map((r) =>
      columns.map((key) => csvCell(r[key])).join(",")
    ),
  ].join("\r\n");

  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8",
    })
  );

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "study-arena-students.csv";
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
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

function AcademicRecords({
  mode = "admissions",
}: {
  mode?: AcademicMode;
}) {
  const [rows, setRows] = useState<StudentRow[]>([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [studentCategory, setStudentCategory] = useState<
    "active" | "suspended" | "examinee"
  >("active");

  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [showStudentPassword, setShowStudentPassword] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoPath, setPhotoPath] = useState("");
  const photoInputRef = useRef<HTMLInputElement>(null);

  const importRef = useRef<HTMLInputElement>(null);

  const pageSize = 8;
  const isStudents = mode === "students";

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await loadAcademicRows();
      setRows(result.rows);
      setBatches(result.batches);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to load academic records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();

    const handleDataUpdate = () => void refresh();
    const handleStorageUpdate = (event: StorageEvent) => {
      if (!event.key || ["studentflow:students", "studentflow:families", "studentflow:batches"].includes(event.key)) {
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

  const activeCount = rows.filter(
    (r) => !isSuspended(r.status) && r.status !== "examinee"
  ).length;

  const suspendedCount = rows.filter(
    (r) => isSuspended(r.status)
  ).length;

  const examineeCount = rows.filter(
    (r) => r.status === "examinee"
  ).length;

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

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );

  const visible = filtered.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowStudentPassword(false);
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
    setShowStudentPassword(false);
    setPhotoFile(null);
    setPhotoPreview(row.photoUrl || "");
    setPhotoPath(row.photoPath || "");
    if (photoInputRef.current) photoInputRef.current.value = "";
    setError("");

    setForm({
      admissionNo: row.admissionNo,
      firstName: parts[0] || "",
      middleName:
        parts.length > 2 ? parts.slice(1, -1).join(" ") : "",
      lastName:
        parts.length > 1 ? parts[parts.length - 1] : "",
      studentPhone: row.phone,
      batchId:
        batches.find((b) => b.name === row.classBatch)?.id || "",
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

  /* ADMISSION SAVE — LOCAL STORAGE ONLY */
  const saveStudent = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const admissionNo = form.admissionNo.trim();
      const firstName = form.firstName.trim();
      if (!firstName || !admissionNo) {
        throw new Error("Student name and admission number are required.");
      }

      const students = readRecords("students");
      const families = readRecords("families");
      const now = new Date().toISOString();
      const duplicate = students.some((student) =>
        String(student.admissionNo || student.admission_number || "").trim().toLowerCase() === admissionNo.toLowerCase() &&
        String(student.id) !== String(editing?.id || "")
      );
      if (duplicate) throw new Error("This admission number is already in use.");

      const hasFamily = [form.familyName, form.fatherName, form.motherName, form.guardianName, form.parentPhone, form.parentEmail].some((value) => value.trim());
      let familyId: string | null = editing?.familyId || null;

      if (hasFamily) {
        const familyPayload: Record<string, any> = {
          familyName: form.familyName.trim() || form.guardianName.trim() || `${firstName} Family`,
          family_name: form.familyName.trim() || form.guardianName.trim() || `${firstName} Family`,
          fatherName: form.fatherName.trim(), father_name: form.fatherName.trim(),
          motherName: form.motherName.trim(), mother_name: form.motherName.trim(),
          guardianName: form.guardianName.trim(), guardian_name: form.guardianName.trim(),
          phone: form.parentPhone.trim(), email: form.parentEmail.trim(), updatedAt: now,
        };

        if (familyId && families.some((family) => String(family.id) === String(familyId))) {
          writeRecords("families", families.map((family) =>
            String(family.id) === String(familyId) ? { ...family, ...familyPayload } : family
          ));
        } else {
          familyId = makeId("families");
          const newFamily: DataRecord = { id: familyId, createdAt: now, updatedAt: now, ...familyPayload };
          writeRecords("families", [newFamily, ...families]);
        }
      }

      const studentId = editing?.id || makeId("students");
      const finalPhotoPath = photoFile ? await compressPhotoToDataUrl(photoFile) : photoPath;
      const fullStudentName = [firstName, form.middleName.trim(), form.lastName.trim()].filter(Boolean).join(" ");
      const selectedBatch = batches.find((batch) => batch.id === form.batchId);
      const normalizedStatus = form.status === "inactive" || form.status === "suspended"
        ? "inactive"
        : form.status === "examinee" ? "examinee" : "active";

      const existingStudent = students.find((student) => String(student.id) === String(studentId));
      const loginId = `SA-${admissionNo}`;
      const enteredPassword = form.studentPassword.trim();
      const currentPassword = String(
        existingStudent?.loginPassword || existingStudent?.studentPassword || existingStudent?.student_password || ""
      );
      const loginPassword = enteredPassword || currentPassword || generateStudentPassword();
      const passwordUpdatedAt = enteredPassword
        ? now
        : String(existingStudent?.passwordUpdatedAt || existingStudent?.password_updated_at || "");

      const studentPayload: DataRecord = {
        id: studentId,
        createdAt: students.find((student) => String(student.id) === String(studentId))?.createdAt || now,
        updatedAt: now,
        admissionNo, admission_number: admissionNo,
        loginId, studentLoginId: loginId, student_login_id: loginId,
        loginPassword, studentPassword: loginPassword, student_password: loginPassword,
        passwordUpdatedAt, password_updated_at: passwordUpdatedAt,
        name: fullStudentName,
        firstName, first_name: firstName,
        middleName: form.middleName.trim(), middle_name: form.middleName.trim(),
        lastName: form.lastName.trim(), last_name: form.lastName.trim(),
        phone: form.studentPhone.trim(), studentPhone: form.studentPhone.trim(),
        status: normalizedStatus,
        batchId: form.batchId || "", batch_id: form.batchId || "",
        classBatch: selectedBatch?.name || "",
        course: selectedBatch?.name || "",
        familyId, family_id: familyId,
        familyName: form.familyName.trim(),
        fatherName: form.fatherName.trim(), motherName: form.motherName.trim(),
        guardianName: form.guardianName.trim(),
        parentPhone: form.parentPhone.trim(), parentEmail: form.parentEmail.trim(),
        photoPath: finalPhotoPath || "", photoUrl: finalPhotoPath || "", photo_url: finalPhotoPath || "",
        admissionDate: students.find((student) => String(student.id) === String(studentId))?.admissionDate || now,
      };

      const updatedStudents = editing
        ? students.map((student) => String(student.id) === String(studentId) ? { ...student, ...studentPayload } : student)
        : [studentPayload, ...students];
      writeRecords("students", updatedStudents);

      // Save directly to MySQL database via API
      try {
        const studentDbId = editing?.dbId || (typeof editing?.id === "number" ? editing.id : Number(String(editing?.id || "").replace("STU-", "")) || undefined);
        await fetch("/api/admin/students", {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: studentDbId,
            admission_no: admissionNo,
            full_name: fullStudentName,
            phone: form.studentPhone.trim(),
            batch_name: selectedBatch?.name || "",
            batch_id: selectedBatch?.id ? Number(selectedBatch.id) : null,
            guardian_name: form.guardianName.trim() || form.fatherName.trim(),
            guardian_phone: form.parentPhone.trim(),
            email: form.parentEmail.trim() || "",
            photo_url: finalPhotoPath || "",
            status: normalizedStatus === "active" ? "Active" : "Inactive",
          }),
        });
      } catch (syncErr) {
        console.warn("Direct MySQL sync error:", syncErr);
      }

      setModalOpen(false);
      setPhotoFile(null);
      setPhotoPreview("");
      setPhotoPath("");
      setNotice(editing
        ? "Student record updated successfully."
        : "Admission completed. Student added to the Students list.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save student.");
    } finally {
      setSaving(false);
    }
  };

  const deleteStudent = async (row: StudentRow) => {
    if (!window.confirm(`Permanently delete ${fullName(row)} (${row.admissionNo})? This cannot be undone.`)) return;
    try {
      writeRecords("students", readRecords("students").filter((student) => String(student.id) !== String(row.id)));
      const dbId = row.dbId || Number(String(row.id).replace("STU-", "")) || undefined;
      if (dbId) {
        await fetch(`/api/admin/students?id=${dbId}`, { method: "DELETE" }).catch(console.error);
      }
      setNotice("Student record deleted.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to delete student.");
    }
  };

  const toggleSuspend = async (row: StudentRow) => {
    const next = isSuspended(row.status) ? "active" : "inactive";
    const action = next === "inactive" ? "Suspend" : "Reactivate";
    if (!window.confirm(`${action} ${fullName(row)}?`)) return;

    try {
      const students = readRecords("students");
      writeRecords("students", students.map((student) =>
        String(student.id) === String(row.id)
          ? { ...student, status: next, updatedAt: new Date().toISOString() }
          : student
      ));
      const dbId = row.dbId || Number(String(row.id).replace("STU-", "")) || undefined;
      if (dbId) {
        await fetch("/api/admin/students", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: dbId, status: next === "active" ? "Active" : "Inactive" }),
        }).catch(console.error);
      }
      setNotice(next === "inactive" ? "Student suspended." : "Student reactivated.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update student status.");
    }
  };

  /* CSV IMPORT */

  const importCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const lines = (await file.text()).replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
      if (lines.length < 2) throw new Error("CSV file has no student rows.");

      const headers = parseCsvLine(lines[0]).map((header) => header.toLowerCase().replace(/\s+/g, "").replace(/_/g, ""));
      const index = (...names: string[]) => headers.findIndex((header) => names.includes(header));
      const nameIndex = index("name", "studentname", "fullname");
      const admissionIndex = index("admissionno", "admissionnumber", "admissionid");
      const phoneIndex = index("phone", "studentphone", "mobile");
      const courseIndex = index("course", "class", "batch", "classbatch");
      const fatherIndex = index("fathername", "father");
      const motherIndex = index("mothername", "mother");
      const guardianIndex = index("guardianname", "guardian");
      const parentPhoneIndex = index("parentphone", "guardianphone");
      const parentEmailIndex = index("parentemail", "email");

      if (nameIndex < 0 || admissionIndex < 0) {
        throw new Error("CSV must include Name and Admission No columns.");
      }

      const students = readRecords("students");
      const existingNumbers = new Set(students.map((student) => String(student.admissionNo || student.admission_number || "").trim().toLowerCase()));
      const families = readRecords("families");
      const now = new Date().toISOString();
      const importedRows: DataRecord[] = [];
      const importedFamilies: DataRecord[] = [];
      const failures: string[] = [];

      for (let i = 1; i < lines.length; i += 1) {
        const values = parseCsvLine(lines[i]);
        const name = (values[nameIndex] || "").trim();
        const admissionNo = (values[admissionIndex] || "").trim();
        if (!name || !admissionNo) { failures.push(`Row ${i + 1}: missing name/admission number`); continue; }
        if (existingNumbers.has(admissionNo.toLowerCase())) { failures.push(`Row ${i + 1}: duplicate admission number`); continue; }

        const parts = name.split(/\s+/);
        const firstName = parts[0] || "";
        const middleName = parts.length > 2 ? parts.slice(1, -1).join(" ") : "";
        const lastName = parts.length > 1 ? parts[parts.length - 1] : "";
        const fatherName = fatherIndex >= 0 ? values[fatherIndex] || "" : "";
        const motherName = motherIndex >= 0 ? values[motherIndex] || "" : "";
        const guardianName = guardianIndex >= 0 ? values[guardianIndex] || "" : "";
        const parentPhone = parentPhoneIndex >= 0 ? values[parentPhoneIndex] || "" : "";
        const parentEmail = parentEmailIndex >= 0 ? values[parentEmailIndex] || "" : "";
        let familyId: string | null = null;

        if ([fatherName, motherName, guardianName, parentPhone, parentEmail].some(Boolean)) {
          familyId = makeId("families");
          importedFamilies.push({
            id: familyId, createdAt: now, updatedAt: now,
            familyName: guardianName || `${firstName} Family`,
            family_name: guardianName || `${firstName} Family`,
            fatherName, father_name: fatherName,
            motherName, mother_name: motherName,
            guardianName, guardian_name: guardianName,
            phone: parentPhone, email: parentEmail,
          });
        }

        const course = courseIndex >= 0 ? values[courseIndex] || "" : "";
        const phone = phoneIndex >= 0 ? values[phoneIndex] || "" : "";
        importedRows.push({
          id: makeId("students"), createdAt: now, updatedAt: now,
          name, admissionNo, admission_number: admissionNo,
          firstName, first_name: firstName, middleName, middle_name: middleName,
          lastName, last_name: lastName, phone, studentPhone: phone,
          course, classBatch: course, status: "active",
          familyId, family_id: familyId,
          fatherName, motherName, guardianName, parentPhone, parentEmail,
        });
        existingNumbers.add(admissionNo.toLowerCase());
      }

      if (importedFamilies.length) writeRecords("families", [...importedFamilies, ...families]);
      if (importedRows.length) writeRecords("students", [...importedRows, ...students]);
      setNotice(`${importedRows.length} student(s) imported successfully.${failures.length ? ` ${failures.length} row(s) skipped.` : ""}`);
      if (failures.length) setError(failures.slice(0, 5).join(" • "));
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to import CSV.");
    } finally {
      setSaving(false);
      event.target.value = "";
    }
  };

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <div className={styles.eyebrow}>
            <span /> STUDY ARENA <i>/</i> ACADEMIC MANAGEMENT
          </div>

          <h1>
            {isStudents ? "Student Directory" : "Admissions"}
          </h1>

          <p>
            {isStudents
              ? "Your official student register — admitted learners only, with secure record controls."
              : "Complete a student admission with parent and guardian details in one structured form."}
          </p>
        </div>

        <div className={styles.heroIcon}>
          {isStudents ? (
            <GraduationCap size={42} strokeWidth={1.7} />
          ) : (
            <UserPlus size={42} strokeWidth={1.7} />
          )}
        </div>
      </header>

      <section className={styles.metrics}>
        <article className={`${styles.metric} ${styles.metricViolet}`}>
          <span className={styles.metricIcon}>
            <UsersRound size={28} />
          </span>
          <div>
            <small>
              {isStudents ? "TOTAL STUDENTS" : "TOTAL ADMISSIONS"}
            </small>
            <strong>{rows.length}</strong>
            <em>All registered records</em>
          </div>
        </article>

        <article className={`${styles.metric} ${styles.metricMint}`}>
          <span className={styles.metricIcon}>
            <CheckCircle2 size={28} />
          </span>
          <div>
            <small>ACTIVE STUDENTS</small>
            <strong>{activeCount}</strong>
            <em>Currently enrolled</em>
          </div>
        </article>

        <article className={`${styles.metric} ${styles.metricAmber}`}>
          <span className={styles.metricIcon}>
            <ShieldBan size={28} />
          </span>
          <div>
            <small>SUSPENDED</small>
            <strong>{suspendedCount}</strong>
            <em>Temporarily inactive</em>
          </div>
        </article>

        <article className={`${styles.metric} ${styles.metricBlue}`}>
          <span className={styles.metricIcon}>
            <CalendarDays size={28} />
          </span>
          <div>
            <small>ADMISSION DATE</small>
            <strong className={styles.dateMetric}>
              {todayLabel()}
            </strong>
            <em>Current academic activity</em>
          </div>
        </article>
      </section>

      <section className={styles.listCard}>
        <div className={styles.listTop}>
          <div>
            <span className={styles.sectionKicker}>
              {isStudents ? "ACADEMIC RECORDS" : "ADMISSION DESK"}
            </span>

            <h2>
              {isStudents ? "Enrolled students" : "Admission register"}
            </h2>

            <p>
              {isStudents
                ? "Only completed admissions appear in this directory."
                : "Every completed admission is added to the student directory automatically."}
            </p>
          </div>

          <div className={styles.topActions}>
            {isStudents && (
              <>
                <input
                  ref={importRef}
                  type="file"
                  accept=".csv,text/csv"
                  hidden
                  onChange={importCsv}
                />

                <button
                  className={styles.secondaryButton}
                  onClick={() => importRef.current?.click()}
                  disabled={saving}
                >
                  <ArrowUpFromLine size={19} />
                  Import CSV
                </button>

                <button
                  className={styles.secondaryButton}
                  onClick={() => downloadCsv(filtered)}
                >
                  <ArrowDownToLine size={19} />
                  Export CSV
                </button>
              </>
            )}

            {!isStudents && (
              <button
                className={styles.secondaryButton}
                onClick={() => downloadCsv(filtered)}
              >
                <ArrowDownToLine size={19} />
                Export CSV
              </button>
            )}

            {!isStudents && (
              <button
                className={styles.primaryButton}
                onClick={openAdd}
              >
                <Plus size={21} />
                Add admission
              </button>
            )}
          </div>
        </div>

        <div className={styles.filterBar}>
          <label className={styles.searchField}>
            <Search size={21} />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, admission no., parent or phone..."
            />
          </label>

          <label className={styles.statusFilter}>
            <Filter size={18} />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All students</option>
              <option value="active">Active</option>
              <option value="inactive">Suspended</option>
            </select>
          </label>

          <button
            className={styles.iconButton}
            onClick={() => void refresh()}
            aria-label="Refresh records"
            title="Refresh"
          >
            <RefreshCw size={20} />
          </button>
        </div>

        {(error || notice) && (
          <div
            className={
              error ? styles.errorNotice : styles.successNotice
            }
          >
            <span>
              {error ? (
                <AlertCircle size={19} />
              ) : (
                <CheckCircle2 size={19} />
              )}
            </span>

            <p>{error || notice}</p>

            <button
              onClick={() => {
                setError("");
                setNotice("");
              }}
              aria-label="Dismiss"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* STUDENTS ONLY: CATEGORY TABS */}
        {isStudents && (
          <div
            className={styles.studentCategoryTabs}
            role="tablist"
            aria-label="Student categories"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studentCategory === "active"}
              className={
                studentCategory === "active"
                  ? styles.studentCategoryActive
                  : styles.studentCategoryTab
              }
              onClick={() => {
                setStudentCategory("active");
                setStatusFilter("all");
                setPage(1);
              }}
            >
              Active Students <span>{activeCount}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={studentCategory === "suspended"}
              className={
                studentCategory === "suspended"
                  ? styles.studentCategoryActive
                  : styles.studentCategoryTab
              }
              onClick={() => {
                setStudentCategory("suspended");
                setStatusFilter("all");
                setPage(1);
              }}
            >
              Suspended IDs <span>{suspendedCount}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={studentCategory === "examinee"}
              className={
                studentCategory === "examinee"
                  ? styles.studentCategoryActive
                  : styles.studentCategoryTab
              }
              onClick={() => {
                setStudentCategory("examinee");
                setStatusFilter("all");
                setPage(1);
              }}
            >
              Examinee Students <span>{examineeCount}</span>
            </button>
          </div>
        )}

        {/* STUDENTS: CARD LIST | ADMISSIONS: EXISTING TABLE */}
        {isStudents ? (
          <div className={styles.studentCards}>
            {loading ? (
              <div className={styles.emptyState}>
                <span className={styles.loadingSpinner} />
                Loading student records...
              </div>
            ) : visible.length > 0 ? (
              visible.map((row) => (
                <article
                  className={styles.studentCard}
                  key={row.id}
                >
                  <div className={styles.studentCardSection}>
                    <span className={styles.studentCardLabel}>
                      STUDENT INFO
                    </span>

                    <div className={styles.studentCardIdentity}>
                      {row.photoUrl ? (
                        <img
                          className={styles.studentCardPhoto}
                          src={row.photoUrl}
                          alt={`${fullName(row)} profile`}
                        />
                      ) : (
                        <span className={styles.studentCardAvatar}>
                          {fullName(row).charAt(0).toUpperCase()}
                        </span>
                      )}

                      <div>
                        <strong>{fullName(row)}</strong>
                        <small>
                          {row.admissionNo || "No admission number"}
                        </small>
                      </div>
                    </div>
                  </div>

                  <div className={styles.studentCardSection}>
                    <span className={styles.studentCardLabel}>
                      COURSE / GRADE
                    </span>

                    <div className={styles.studentCourse}>
                      {row.classBatch || "Not assigned"}
                    </div>
                  </div>

                  <div className={styles.studentCardSection}>
                    <span className={styles.studentCardLabel}>
                      CONTACT
                    </span>

                    <div className={styles.studentCardContact}>
                      <span>
                        <Phone size={16} />
                        {row.phone || row.parentPhone || "Not provided"}
                      </span>

                      {row.parentEmail && (
                        <span>
                          <Mail size={16} />
                          {row.parentEmail}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={styles.studentCardSection}>
                    <span className={styles.studentCardLabel}>
                      STATUS
                    </span>

                    <div className={styles.studentCardStatus}>
                      <span
                        className={`${styles.studentStatusBadge} ${
                          isSuspended(row.status)
                            ? styles.studentSuspended
                            : styles.studentActive
                        }`}
                      >
                        {isSuspended(row.status)
                          ? "SUSPENDED"
                          : "ACTIVE"}
                      </span>

                      {row.status === "examinee" && (
                        <span className={styles.examineeBadge}>
                          EXAMINEE
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={styles.studentCardOperations}>
                    <span className={styles.studentCardLabel}>
                      OPERATIONS
                    </span>

                    <div className={styles.studentCardActions}>
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        title="Edit student"
                        aria-label="Edit student"
                      >
                        <Pencil size={19} />
                      </button>

                      <button
                        type="button"
                        className={
                          isSuspended(row.status)
                            ? styles.cardRestore
                            : styles.cardSuspend
                        }
                        onClick={() => void toggleSuspend(row)}
                        title={
                          isSuspended(row.status)
                            ? "Reactivate student"
                            : "Suspend student"
                        }
                        aria-label={
                          isSuspended(row.status)
                            ? "Reactivate student"
                            : "Suspend student"
                        }
                      >
                        {isSuspended(row.status) ? (
                          <ShieldCheck size={20} />
                        ) : (
                          <ShieldBan size={20} />
                        )}
                      </button>

                      <button
                        type="button"
                        className={styles.cardDelete}
                        onClick={() => void deleteStudent(row)}
                        title="Delete student"
                        aria-label="Delete student"
                      >
                        <Trash2 size={19} />
                      </button>
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div className={styles.emptyState}>
                <span className={styles.emptyIcon}>
                  <GraduationCap size={32} />
                </span>

                <strong>
                  {query
                    ? "No matching students"
                    : studentCategory === "active"
                      ? "No active students"
                      : studentCategory === "suspended"
                        ? "No suspended students"
                        : "No examinee students"}
                </strong>

                <small>
                  {query
                    ? "Try a different search term."
                    : "Students in this category will appear here."}
                </small>
              </div>
            )}
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>STUDENT</th>
                  <th>ADMISSION NO.</th>
                  <th>CLASS / BATCH</th>
                  <th>PARENT / GUARDIAN</th>
                  <th>CONTACT</th>
                  <th>STATUS</th>
                  <th className={styles.actionColumn}>ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7}>
                      <div className={styles.emptyState}>
                        <span className={styles.loadingSpinner} />
                        Loading academic records...
                      </div>
                    </td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <div className={styles.studentCell}>
                          {row.photoUrl ? (
                            <img
                              className={styles.studentAvatar}
                              src={row.photoUrl}
                              alt={`${fullName(row)} profile`}
                              style={{ objectFit: "cover" }}
                            />
                          ) : (
                            <span className={styles.studentAvatar}>
                              {fullName(row).charAt(0).toUpperCase()}
                            </span>
                          )}

                          <div>
                            <strong>{fullName(row)}</strong>
                            <small>
                              Added{" "}
                              {row.createdAt
                                ? new Date(row.createdAt).toLocaleDateString(
                                    "en-IN"
                                  )
                                : "—"}
                            </small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className={styles.admissionCode}>
                          {row.admissionNo || "—"}
                        </span>
                      </td>

                      <td>
                        <span className={styles.batchBadge}>
                          <BookOpen size={15} />
                          {row.classBatch || "Not assigned"}
                        </span>
                      </td>

                      <td>
                        <div className={styles.parentCell}>
                          <strong>
                            {row.guardianName ||
                              row.fatherName ||
                              row.motherName ||
                              "Not provided"}
                          </strong>

                          <small>
                            {[
                              row.fatherName && `F: ${row.fatherName}`,
                              row.motherName && `M: ${row.motherName}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        </div>
                      </td>

                      <td>
                        <div className={styles.contactCell}>
                          <span>
                            <Phone size={14} />
                            {row.parentPhone || row.phone || "—"}
                          </span>

                          {row.parentEmail && (
                            <span>
                              <Mail size={14} />
                              {row.parentEmail}
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <span
                          className={`${styles.statusPill} ${
                            isSuspended(row.status)
                              ? styles.statusSuspended
                              : styles.statusActive
                          }`}
                        >
                          <i />
                          {isSuspended(row.status)
                            ? "Suspended"
                            : "Active"}
                        </span>
                      </td>

                      <td>
                        <div className={styles.rowActions}>
                          <button
                            onClick={() => openEdit(row)}
                            title="Edit student"
                            aria-label="Edit student"
                          >
                            <Pencil size={18} />
                          </button>

                          <button
                            className={
                              isSuspended(row.status)
                                ? styles.restoreAction
                                : styles.suspendAction
                            }
                            onClick={() => void toggleSuspend(row)}
                            title={
                              isSuspended(row.status)
                                ? "Reactivate student"
                                : "Suspend student"
                            }
                            aria-label={
                              isSuspended(row.status)
                                ? "Reactivate student"
                                : "Suspend student"
                            }
                          >
                            {isSuspended(row.status) ? (
                              <ShieldCheck size={19} />
                            ) : (
                              <ShieldBan size={19} />
                            )}
                          </button>

                          <button
                            className={styles.deleteAction}
                            onClick={() => void deleteStudent(row)}
                            title="Delete student"
                            aria-label="Delete student"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}

                {!loading && visible.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <div className={styles.emptyState}>
                        <span className={styles.emptyIcon}>
                          <GraduationCap size={32} />
                        </span>
                        <strong>
                          {query || statusFilter !== "all"
                            ? "No matching admissions"
                            : "No admissions yet"}
                        </strong>
                        <small>
                          {query || statusFilter !== "all"
                            ? "Try a different search or filter."
                            : "Add the first admission. Student and parent details will be saved together."}
                        </small>

                        <button onClick={openAdd}>
                          <Plus size={18} />
                          Add first admission
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <footer className={styles.pagination}>
          <span>
            Showing{" "}
            <b>
              {filtered.length
                ? (page - 1) * pageSize + 1
                : 0}
              –{Math.min(page * pageSize, filtered.length)}
            </b>{" "}
            of <b>{filtered.length}</b> students
          </span>

          <div>
            <button
              disabled={page <= 1}
              onClick={() =>
                setPage((p) => Math.max(1, p - 1))
              }
            >
              <ChevronLeft size={17} />
              Previous
            </button>

            <strong>
              {page} / {totalPages}
            </strong>

            <button
              disabled={page >= totalPages}
              onClick={() =>
                setPage((p) => Math.min(totalPages, p + 1))
              }
            >
              Next
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>

      {/* ADMISSION / EDIT MODAL — UNCHANGED */}
      {modalOpen && (
        <div
          className={styles.modalBackdrop}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setModalOpen(false);
            }
          }}
        >
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="admissionTitle"
          >
            <header className={styles.modalHeader}>
              <div>
                <span className={styles.sectionKicker}>
                  {editing
                    ? "UPDATE STUDENT RECORD"
                    : "NEW STUDENT ENROLMENT"}
                </span>

                <h2 id="admissionTitle">
                  {editing
                    ? "Edit admission details"
                    : "Add new admission"}
                </h2>

                <p>
                  Student and parent information is stored together
                  in one admission.
                </p>
              </div>

              <button
                className={styles.closeButton}
                onClick={() => setModalOpen(false)}
                aria-label="Close"
              >
                <X size={22} />
              </button>
            </header>

            <form
              onSubmit={saveStudent}
              className={styles.admissionForm}
            >
              <div className={styles.formSection}>
                <div className={styles.formSectionTitle}>
                  <span className={styles.formIconPurple}>
                    <GraduationCap size={22} />
                  </span>

                  <div>
                    <h3>Student information</h3>
                    <p>Basic details of the learner</p>
                  </div>
                </div>

                <div className={styles.studentPhotoField}>
                  <div className={styles.studentPhotoPreview}>
                    {photoPreview ? (
                      <img src={photoPreview} alt="Student photo preview" />
                    ) : (
                      <ImagePlus size={32} />
                    )}
                  </div>
                  <div className={styles.studentPhotoControls}>
                    <strong>Student profile photo</strong>
                    <small>Upload a clear passport-size photo. JPG, PNG or WEBP, up to 3 MB.</small>
                    <div className={styles.studentPhotoButtons}>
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
                      <button type="button" className={styles.photoChooseButton} onClick={() => photoInputRef.current?.click()}>
                        <ImagePlus size={16} /> {photoPreview ? "Change photo" : "Choose photo"}
                      </button>
                      {photoPreview && (
                        <button type="button" className={styles.photoRemoveButton} onClick={() => {
                          setPhotoFile(null);
                          setPhotoPreview("");
                          setPhotoPath("");
                          if (photoInputRef.current) photoInputRef.current.value = "";
                        }}>
                          <X size={15} /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <label className={styles.span2}>
                    Admission number *
                    <input
                      required
                      value={form.admissionNo}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          admissionNo: e.target.value,
                        })
                      }
                      placeholder="e.g. SA-2026-001"
                    />
                  </label>

                  <label className={styles.span2}>
                    Student Login ID (auto-generated)
                    <input
                      value={`SA-${form.admissionNo.trim() || "AdmissionNumber"}`}
                      readOnly
                    />
                    <small>Student ID is generated automatically from the admission number.</small>
                  </label>

                  <label className={styles.span2}>
                    {editing ? "Set student password (optional)" : "Student password (optional)"}
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <input
                        type={showStudentPassword ? "text" : "password"}
                        value={form.studentPassword}
                        onChange={(e) => setForm({ ...form, studentPassword: e.target.value })}
                        placeholder={editing ? "Leave blank to keep current password" : "Leave blank to generate automatically"}
                        autoComplete="new-password"
                        style={{ flex: 1, minWidth: 0 }}
                      />
                      <button
                        type="button"
                        aria-label={showStudentPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowStudentPassword((value) => !value)}
                        style={{ border: "1px solid #d7e0ef", borderRadius: 9, padding: 10, background: "#fff", color: "#425675" }}
                      >
                        {showStudentPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    <small>
                      {editing
                        ? "Enter a new password only if you want to reset it. Leave blank to keep the current password."
                        : "Leave blank to generate a temporary password automatically. You can also set one manually."}
                    </small>
                  </label>

                  {editing && (
                    <div className={styles.span2} style={{ padding: 12, border: "1px solid #dbe4f2", borderRadius: 12, background: "#f8faff" }}>
                      <strong style={{ display: "block", marginBottom: 7, color: "#243452", fontSize: 13 }}>Current student password</strong>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input
                          type={showStudentPassword ? "text" : "password"}
                          value={form.studentPassword || editing.loginPassword || ""}
                          readOnly
                          placeholder="Password not set"
                          style={{ flex: 1, minWidth: 0, background: "#fff" }}
                        />
                        <button type="button" onClick={() => setShowStudentPassword((value) => !value)} style={{ border: "1px solid #d7e0ef", borderRadius: 9, padding: 10, background: "#fff", color: "#425675" }}>
                          {showStudentPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                      <small style={{ display: "block", marginTop: 7, color: "#64748b" }}>
                        {editing.passwordUpdatedAt ? `Last updated: ${new Date(editing.passwordUpdatedAt).toLocaleString("en-IN")}` : "Initial / existing password"}
                      </small>
                    </div>
                  )}

                  <label>
                    First name *
                    <input
                      required
                      value={form.firstName}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          firstName: e.target.value,
                        })
                      }
                      placeholder="First name"
                    />
                  </label>

                  <label>
                    Middle name
                    <input
                      value={form.middleName}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          middleName: e.target.value,
                        })
                      }
                      placeholder="Middle name"
                    />
                  </label>

                  <label>
                    Last name
                    <input
                      value={form.lastName}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          lastName: e.target.value,
                        })
                      }
                      placeholder="Last name"
                    />
                  </label>

                  <label>
                    Student phone
                    <input
                      type="tel"
                      value={form.studentPhone}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          studentPhone: e.target.value,
                        })
                      }
                      placeholder="Student contact number"
                    />
                  </label>

                  <label>
                    Class / Batch
                    <select
                      value={form.batchId}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          batchId: e.target.value,
                        })
                      }
                    >
                      <option value="">Select class or batch</option>
                      {batches.map((batch) => (
                        <option key={batch.id} value={batch.id}>
                          {batch.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Admission status
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          status: e.target.value,
                        })
                      }
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Suspended</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className={styles.formDivider} />

              <div className={styles.formSection}>
                <div className={styles.formSectionTitle}>
                  <span className={styles.formIconOrange}>
                    <UsersRound size={22} />
                  </span>

                  <div>
                    <h3>Parent & family information</h3>
                    <p>Guardian and parent contact details</p>
                  </div>
                </div>

                <div className={styles.formGrid}>
                  

                  <label>
                    Father&apos;s name
                    <input
                      value={form.fatherName}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          fatherName: e.target.value,
                        })
                      }
                      placeholder="Father full name"
                    />
                  </label>

                  <label>
                    Mother&apos;s name
                    <input
                      value={form.motherName}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          motherName: e.target.value,
                        })
                      }
                      placeholder="Mother full name"
                    />
                  </label>

                  <label>
                    Primary guardian
                    <input
                      value={form.guardianName}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          guardianName: e.target.value,
                        })
                      }
                      placeholder="Guardian full name"
                    />
                  </label>

                  <label>
                    Parent phone
                    <input
                      type="tel"
                      value={form.parentPhone}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          parentPhone: e.target.value,
                        })
                      }
                      placeholder="Parent contact number"
                    />
                  </label>

                  <label className={styles.span2}>
                    Parent email
                    <input
                      type="email"
                      value={form.parentEmail}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          parentEmail: e.target.value,
                        })
                      }
                      placeholder="parent@example.com"
                    />
                  </label>
                </div>
              </div>

              {error && (
                <div className={styles.formError}>
                  <AlertCircle size={18} />
                  {error}
                </div>
              )}

              <footer className={styles.formFooter}>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editing
                      ? "Save changes"
                      : "Complete admission"}
                  <CheckCircle2 size={19} />
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

/* MAIN ACADEMIC MANAGEMENT ROUTE */

export default function AcademicManagementPage() {
  const [activeTab, setActiveTab] =
    useState<AcademicMode>("admissions");

  return (
    <div className={styles.workspace}>
      <header className={styles.workspaceHeader}>
        <div>
          <div className={styles.workspaceEyebrow}>
            STUDY ARENA <span>/</span> INSTITUTION MANAGEMENT
          </div>

          <h1>Academic Management</h1>

          <p>
            Manage student admissions and enrolled student records
            in one academic workspace.
          </p>
        </div>

        <span className={styles.workspaceCount}>
          2 work areas
        </span>
      </header>

      <nav
        className={styles.workspaceTabs}
        aria-label="Academic Management sections"
        role="tablist"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "admissions"}
          className={
            activeTab === "admissions"
              ? styles.workspaceTabActive
              : styles.workspaceTab
          }
          onClick={() => setActiveTab("admissions")}
        >
          <UserPlus size={19} />
          Admissions
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "students"}
          className={
            activeTab === "students"
              ? styles.workspaceTabActive
              : styles.workspaceTab
          }
          onClick={() => setActiveTab("students")}
        >
          <GraduationCap size={20} />
          Students
        </button>
      </nav>

      <section
        className={styles.workspacePanel}
        role="tabpanel"
      >
        <AcademicRecords
          key={activeTab}
          mode={activeTab}
        />
      </section>
    </div>
  );
}