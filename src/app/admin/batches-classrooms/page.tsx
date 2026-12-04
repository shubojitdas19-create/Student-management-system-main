"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  IndianRupee,
  Layers,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  X,
  XCircle,
} from "lucide-react";

import { readRecords, writeCacheOnly } from "@/lib/store";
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
   TYPES
===================================================== */

type Student = DataRecord & {
  name?: string;
  studentName?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  admissionNo?: string;
  admissionNumber?: string;
  class?: string;
  course?: string;
  subject?: string;
  phone?: string;
  mobile?: string;
  status?: string;
  batchId?: string;
  classBatch?: string;
};

type Staff = DataRecord & {
  name?: string;
  firstName?: string;
  lastName?: string;
  employeeName?: string;
  designation?: string;
  role?: string;
  status?: string;
};

type Batch = DataRecord & {
  batchName?: string;
  name?: string;
  batchCode?: string;
  course?: string;
  className?: string;
  subject?: string;
  teacherId?: string;
  teacherName?: string;
  timing?: string;
  startTime?: string;
  endTime?: string;
  days?: string;
  weeklySchedule?: Record<string, { startTime?: string; endTime?: string }>;
  classroom?: string;
  capacity?: number | string;
  studentIds?: string[];
  fee?: number | string;
  admissionFee?: number | string;
  lateFeeType?: "fixed" | "daily";
  lateFeeAmount?: number | string;
  graceDays?: number | string;
  dueDay?: number | string;
  startDate?: string;
  endDate?: string;
  academicYear?: string;
  status?: string;
};

type AttendanceRecord = DataRecord & {
  batchId?: string;
  studentId?: string;
  date?: string;
  status?: "Present" | "Absent";
};

type BatchForm = {
  batchName: string;
  batchCode: string;
  course: string;
  className: string;
  subject: string;
  teacherId: string;
  teacherName: string;
  timing: string;
  days: string;
  weeklySchedule: Record<string, { startTime: string; endTime: string }>;
  classroom: string;
  capacity: string;
  fee: string;
  admissionFee: string;
  lateFeeType: "fixed" | "daily";
  lateFeeAmount: string;
  graceDays: string;
  dueDay: string;
  startDate: string;
  endDate: string;
  academicYear: string;
  status: string;
};

type StatusFilter = "All" | "Active" | "Inactive" | "Completed";
type DetailTab = "overview" | "students" | "attendance";

const WEEK_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const emptyForm: BatchForm = {
  batchName: "",
  batchCode: "",
  course: "",
  className: "",
  subject: "",
  teacherId: "",
  teacherName: "",
  timing: "",
  days: "Monday, Wednesday, Friday",
  weeklySchedule: {},
  classroom: "",
  capacity: "30",
  fee: "0",
  admissionFee: "0",
  lateFeeType: "fixed",
  lateFeeAmount: "0",
  graceDays: "0",
  dueDay: "10",
  startDate: "",
  endDate: "",
  academicYear: "",
  status: "Active",
};

const INPUT_CLASS =
  "h-[42px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const LABEL_CLASS =
  "flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)]";

/* =====================================================
   HELPERS
===================================================== */

function studentName(student: Student): string {
  const direct = student.name || student.studentName;
  if (direct) return String(direct);

  return (
    [student.firstName, student.middleName, student.lastName]
      .filter(Boolean)
      .join(" ") || "Unnamed Student"
  );
}

function staffName(staff: Staff): string {
  return String(
    staff.name ||
      staff.employeeName ||
      [staff.firstName, staff.lastName].filter(Boolean).join(" ") ||
      "Staff Member"
  );
}

function batchName(batch: Batch): string {
  return String(batch.batchName || batch.name || "Untitled Batch");
}

function money(value: unknown): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function dateLabel(value?: string): string {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function localDate(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10);
}

function getBatchStatusTone(
  status?: string
): "success" | "info" | "neutral" {
  if (status === "Completed") return "info";
  if (status === "Inactive") return "neutral";
  return "success";
}

function formatScheduleSummary(batch: Batch): {
  primary: string;
  secondary?: string;
} {
  const entries = Object.entries(batch.weeklySchedule || {}).filter(
    ([, slot]) => slot?.startTime || slot?.endTime
  );
  if (entries.length > 0) {
    const shortDays = entries.map(([day]) => day.slice(0, 3)).join(", ");
    const firstSlot = entries[0][1];
    const timeRange =
      firstSlot?.startTime || firstSlot?.endTime
        ? `${firstSlot.startTime || "—"}–${firstSlot.endTime || "—"}`
        : undefined;
    return { primary: shortDays, secondary: timeRange };
  }

  if (batch.timing || batch.days) {
    return {
      primary: batch.timing || batch.days || "Schedule not set",
      secondary: batch.timing && batch.days ? batch.days : undefined,
    };
  }

  return { primary: "Schedule not set" };
}

/* =====================================================
   MAIN PAGE
===================================================== */

export default function BatchesClassroomsPage() {
  const toast = useAdminToast();
  const confirm = useAdminConfirm();

  const [batches, setBatches] = useState<Batch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);

  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");

  const [showBatchForm, setShowBatchForm] = useState(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);
  const [form, setForm] = useState<BatchForm>(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [showStudentPicker, setShowStudentPicker] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  const [attendanceDate, setAttendanceDate] = useState(localDate);

  const loadData = useCallback(async () => {
    try {
      const [batRes, stuRes, staffRes, attRes] = await Promise.all([
        fetch("/api/admin/batches", { cache: "no-store" }),
        fetch("/api/admin/students", { cache: "no-store" }),
        fetch("/api/admin/staff", { cache: "no-store" }),
        fetch("/api/admin/attendance?all=1", { cache: "no-store" }),
      ]);

      if (batRes.ok) {
        const bd = await batRes.json().catch(() => null);
        if (Array.isArray(bd?.batches)) {
          const mappedBatches = bd.batches.map((b: Record<string, unknown>) => ({
            id: `BAT-${b.id}`,
            dbId: b.id,
            name: String(b.name || ""),
            batchName: String(b.name || ""),
            code: String(b.code || ""),
            batchCode: String(b.code || ""),
            course: String(b.course || ""),
            className: String(b.class_name || ""),
            subject: String(b.subject || ""),
            teacherId: String(b.teacher_id || ""),
            teacher: String(b.teacher_name || ""),
            teacherName: String(b.teacher_name || ""),
            schedule: String(b.schedule_timing || ""),
            timing: String(b.schedule_timing || ""),
            days: String(b.days || b.schedule_timing || ""),
            weeklySchedule: (b.weekly_schedule_obj as Record<string, unknown>) || {},
            room: String(b.room || ""),
            classroom: String(b.room || ""),
            capacity: Number(b.capacity || 40),
            fee: Number(b.fee || 0),
            admissionFee: Number(b.admission_fee || 0),
            lateFeeType: String(b.late_fee_type || "fixed"),
            lateFeeAmount: Number(b.late_fee_amount || 0),
            graceDays: Number(b.grace_days || 0),
            dueDay: Number(b.due_day || 10),
            startDate: String(b.start_date || ""),
            endDate: String(b.end_date || ""),
            academicYear: String(b.academic_year || ""),
            studentIds: Array.isArray(b.student_ids) ? b.student_ids : [],
            status: String(b.status || "Active"),
            createdAt: String(b.created_at || new Date().toISOString()),
            updatedAt: String(b.created_at || new Date().toISOString()),
          }));
          setBatches(mappedBatches as Batch[]);
          writeCacheOnly("batches", mappedBatches as DataRecord[]);
        }
      }

      if (stuRes.ok) {
        const sd0 = await stuRes.json().catch(() => null);
        if (Array.isArray(sd0?.students)) {
          const mappedStudents = sd0.students.map((s: Record<string, unknown>) => ({
            id: `STU-${s.id}`,
            dbId: s.id,
            admissionNo: String(s.admission_no || ""),
            name: String(s.full_name || ""),
            batchId: s.batch_id ? `BAT-${s.batch_id}` : "",
            classBatch: String(s.batch_name || ""),
            phone: String(s.phone || ""),
            status: String(s.status || "Active"),
            createdAt: String(s.created_at || new Date().toISOString()),
            updatedAt: String(s.created_at || new Date().toISOString()),
          }));
          setStudents(mappedStudents as Student[]);
          writeCacheOnly("students", mappedStudents as DataRecord[]);
        }
      }

      if (staffRes.ok) {
        const sd = await staffRes.json().catch(() => null);
        if (Array.isArray(sd?.staff)) {
          const mappedStaff = sd.staff.map((st: Record<string, unknown>) => ({
            ...st,
            id: String(st.id),
            name: String(st.name || ""),
          }));
          setStaff(mappedStaff as Staff[]);
          writeCacheOnly("staff", mappedStaff as DataRecord[]);
        } else {
          setStaff(readRecords("staff") as Staff[]);
        }
      } else {
        setStaff(readRecords("staff") as Staff[]);
      }

      if (attRes.ok) {
        const ad = await attRes.json().catch(() => null);
        if (Array.isArray(ad?.records)) {
          const mappedAtt: AttendanceRecord[] = ad.records.map(
            (r: Record<string, unknown>) => ({
              id: String(r.id),
              createdAt: String(r.date || new Date().toISOString()),
              updatedAt: String(r.date || new Date().toISOString()),
              batchId: r.batch_id ? `BAT-${r.batch_id}` : "",
              batchName: String(r.batch_name || ""),
              studentId: `STU-${r.student_id}`,
              studentName: String(r.student_name || ""),
              date: String(r.date || "").slice(0, 10),
              status: (r.status as "Present" | "Absent") || "Present",
            })
          );
          setAttendance(mappedAtt);
          writeCacheOnly("attendance", mappedAtt as DataRecord[]);
        } else {
          setAttendance(readRecords("attendance") as AttendanceRecord[]);
        }
      } else {
        setAttendance(readRecords("attendance") as AttendanceRecord[]);
      }
    } catch {
      setStaff(readRecords("staff") as Staff[]);
      setAttendance(readRecords("attendance") as AttendanceRecord[]);
    }

    setLoaded(true);
  }, []);

  useEffect(() => {
    void loadData();
    const refresh = () => {
      setBatches(readRecords("batches") as Batch[]);
      setStudents(readRecords("students") as Student[]);
    };
    window.addEventListener("studentflow-data", refresh);
    return () => {
      window.removeEventListener("studentflow-data", refresh);
    };
  }, [loadData]);

  const selectedBatch = useMemo(
    () => batches.find((b) => b.id === selectedBatchId) || null,
    [batches, selectedBatchId]
  );

  const stats = useMemo(() => {
    const active = batches.filter(
      (b) => (b.status || "Active") === "Active"
    ).length;
    const inactive = batches.filter((b) => b.status === "Inactive").length;
    const completed = batches.filter((b) => b.status === "Completed").length;
    const assigned = batches.reduce(
      (sum, b) => sum + (b.studentIds?.length || 0),
      0
    );
    const totalCapacity = batches.reduce(
      (sum, b) => sum + (Number(b.capacity) || 0),
      0
    );
    return {
      total: batches.length,
      active,
      inactive,
      completed,
      assigned,
      totalCapacity,
    };
  }, [batches]);

  const kpiItems: KpiItem[] = useMemo(() => {
    const fillPct =
      stats.totalCapacity > 0
        ? Math.min(100, Math.round((stats.assigned / stats.totalCapacity) * 100))
        : 0;

    return [
      {
        id: "total",
        label: "Total batches",
        value: stats.total,
        hint: `${stats.completed} completed · ${stats.inactive} inactive`,
        icon: <Layers className="h-4 w-4" />,
        tone: "default",
      },
      {
        id: "active",
        label: "Active batches",
        value: stats.active,
        hint: "Running cohorts",
        icon: <GraduationCap className="h-4 w-4" />,
        tone: "accent",
      },
      {
        id: "registered",
        label: "Registered students",
        value: students.length,
        hint: "Institute directory",
        icon: <Users className="h-4 w-4" />,
        tone: "default",
      },
      {
        id: "assigned",
        label: "Assigned students",
        value: stats.assigned,
        hint:
          stats.totalCapacity > 0
            ? `${fillPct}% of ${stats.totalCapacity} seats filled`
            : "Enrolled in batches",
        icon: <ClipboardCheck className="h-4 w-4" />,
        tone: "success",
      },
    ];
  }, [stats, students.length]);

  const statusTabs: TabOption<StatusFilter>[] = useMemo(
    () => [
      { id: "All", label: "All", count: stats.total },
      { id: "Active", label: "Active", count: stats.active },
      { id: "Inactive", label: "Inactive", count: stats.inactive },
      { id: "Completed", label: "Completed", count: stats.completed },
    ],
    [stats]
  );

  const filteredBatches = useMemo(() => {
    const query = search.toLowerCase().trim();

    return batches.filter((batch) => {
      const text = [
        batchName(batch),
        batch.batchCode || "",
        batch.course || "",
        batch.className || "",
        batch.subject || "",
        batch.teacherName || "",
        batch.classroom || "",
      ]
        .join(" ")
        .toLowerCase();

      return (
        (!query || text.includes(query)) &&
        (statusFilter === "All" || (batch.status || "Active") === statusFilter)
      );
    });
  }, [batches, search, statusFilter]);

  const selectedStudents = useMemo(() => {
    if (!selectedBatch) return [];
    const ids = selectedBatch.studentIds || [];
    return students.filter((student) => ids.includes(student.id));
  }, [selectedBatch, students]);

  const availableStudents = useMemo(() => {
    if (!selectedBatch) return [];
    const assigned = selectedBatch.studentIds || [];
    const query = studentSearch.toLowerCase().trim();

    return students.filter((student) => {
      const name = studentName(student).toLowerCase();
      const admission = String(
        student.admissionNo || student.admissionNumber || ""
      ).toLowerCase();

      const matches = !query || name.includes(query) || admission.includes(query);
      return matches && !assigned.includes(student.id);
    });
  }, [students, selectedBatch, studentSearch]);

  const getAttendanceStatus = useCallback(
    (studentId: string): string => {
      const row = attendance.find(
        (item) =>
          item.batchId === selectedBatch?.id &&
          item.studentId === studentId &&
          item.date === attendanceDate
      );
      return row?.status || "";
    },
    [attendance, selectedBatch?.id, attendanceDate]
  );

  const presentCount = useMemo(
    () =>
      selectedStudents.filter(
        (student) => getAttendanceStatus(student.id) === "Present"
      ).length,
    [selectedStudents, getAttendanceStatus]
  );

  const absentCount = useMemo(
    () =>
      selectedStudents.filter(
        (student) => getAttendanceStatus(student.id) === "Absent"
      ).length,
    [selectedStudents, getAttendanceStatus]
  );

  const detailTabs: TabOption<DetailTab>[] = useMemo(
    () => [
      { id: "overview", label: "Overview & Schedule" },
      { id: "students", label: "Enrolled Students", count: selectedStudents.length },
      { id: "attendance", label: "Daily Attendance", count: presentCount },
    ],
    [selectedStudents.length, presentCount]
  );

  /* =====================================================
     FORM & CRUD HANDLERS
  ===================================================== */

  function updateForm<K extends keyof BatchForm>(key: K, value: BatchForm[K]) {
    setForm((old) => ({ ...old, [key]: value }));
  }

  function updateDaySchedule(
    day: string,
    field: "startTime" | "endTime",
    value: string
  ) {
    setForm((old) => ({
      ...old,
      weeklySchedule: {
        ...old.weeklySchedule,
        [day]: {
          ...(old.weeklySchedule?.[day] || { startTime: "", endTime: "" }),
          [field]: value,
        },
      },
    }));
  }

  function openAddBatch() {
    setEditingBatch(null);
    setForm(emptyForm);
    setFormError("");
    setShowBatchForm(true);
  }

  function openEditBatch(batch: Batch) {
    setEditingBatch(batch);
    setFormError("");

    setForm({
      ...emptyForm,
      batchName: batchName(batch),
      batchCode: batch.batchCode || "",
      course: batch.course || "",
      className: batch.className || "",
      subject: batch.subject || "",
      teacherId: batch.teacherId || "",
      teacherName: batch.teacherName || "",
      timing: batch.timing || "",
      days: batch.days || "",
      weeklySchedule: Object.fromEntries(
        Object.entries(batch.weeklySchedule || {}).map(([day, slot]) => [
          day,
          {
            startTime: String(slot?.startTime ?? ""),
            endTime: String(slot?.endTime ?? ""),
          },
        ])
      ),
      classroom: batch.classroom || "",
      capacity: String(batch.capacity ?? 30),
      fee: String(batch.fee ?? 0),
      admissionFee: String(batch.admissionFee ?? 0),
      lateFeeType: batch.lateFeeType || "fixed",
      lateFeeAmount: String(batch.lateFeeAmount ?? 0),
      graceDays: String(batch.graceDays ?? 0),
      dueDay: String(batch.dueDay ?? 10),
      startDate: batch.startDate || "",
      endDate: batch.endDate || "",
      academicYear: batch.academicYear || "",
      status: batch.status || "Active",
    });

    setShowBatchForm(true);
  }

  async function saveBatch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    if (!form.batchName.trim()) {
      setFormError("Please enter a batch name.");
      return;
    }

    if (Number(form.capacity) < (editingBatch?.studentIds?.length || 0)) {
      setFormError("Capacity cannot be less than assigned students.");
      return;
    }

    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setFormError("End date cannot be before start date.");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      const teacher = staff.find((item) => item.id === form.teacherId);

      const activeScheduleEntries = Object.entries(
        form.weeklySchedule || {}
      ).filter(([, slot]) => slot?.startTime || slot?.endTime);

      const batchDbId =
        editingBatch?.dbId ||
        Number(String(editingBatch?.id || "").replace("BAT-", "")) ||
        undefined;

      const payload: Record<string, unknown> = {
        ...(batchDbId ? { id: batchDbId } : {}),
        name: form.batchName.trim(),
        code: form.batchCode.trim(),
        course: form.course.trim(),
        class_name: form.className.trim(),
        subject: form.subject.trim(),
        teacher_id: form.teacherId || null,
        teacher_name: teacher ? staffName(teacher) : form.teacherName.trim(),
        room: form.classroom.trim(),
        weekly_schedule: Object.fromEntries(activeScheduleEntries),
        days: activeScheduleEntries.map(([day]) => day).join(", "),
        schedule_timing: activeScheduleEntries.map(([day]) => day).join(", "),
        capacity: Number(form.capacity) || 40,
        fee: Number(form.fee) || 0,
        admission_fee: Number(form.admissionFee) || 0,
        late_fee_type: form.lateFeeType || "fixed",
        late_fee_amount: Number(form.lateFeeAmount) || 0,
        grace_days: Number(form.graceDays) || 0,
        due_day: Number(form.dueDay) || 10,
        start_date: form.startDate || null,
        end_date: form.endDate || null,
        academic_year: form.academicYear.trim(),
        status: form.status || "Active",
      };

      const res = await fetch("/api/admin/batches", {
        method: batchDbId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to save batch to database.");
      }

      setShowBatchForm(false);
      setEditingBatch(null);
      toast.success(
        editingBatch ? "Batch updated" : "Batch created",
        `"${form.batchName.trim()}" saved to database.`
      );
      await loadData();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unable to save batch. Please try again.";
      setFormError(msg);
      toast.error("Save failed", msg);
    } finally {
      setSaving(false);
    }
  }

  async function deleteBatch(batch: Batch) {
    if ((batch.studentIds || []).length > 0) {
      toast.warning(
        "Batch has assigned students",
        "Remove assigned students before deleting this batch."
      );
      return;
    }

    const confirmed = await confirm({
      title: `Delete ${batchName(batch)}?`,
      description: "This batch configuration will be permanently removed.",
      confirmLabel: "Delete Batch",
      cancelLabel: "Cancel",
      tone: "danger",
    });

    if (!confirmed) return;

    try {
      const batchDbId =
        batch.dbId || Number(String(batch.id).replace("BAT-", "")) || 0;
      if (batchDbId) {
        const res = await fetch(`/api/admin/batches?id=${batchDbId}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || "Unable to delete batch.");
        }
      }
      if (selectedBatchId === batch.id) setSelectedBatchId(null);
      toast.success("Batch deleted", `"${batchName(batch)}" was removed.`);
      await loadData();
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof Error ? err.message : "Unable to delete batch."
      );
    }
  }

  function openBatchDetails(batch: Batch, initialTab: DetailTab = "overview") {
    setSelectedBatchId(batch.id);
    setDetailTab(initialTab);
    setAttendanceDate(localDate());
    setShowStudentPicker(false);
    setStudentSearch("");
    setSelectedStudentIds([]);
  }

  function openStudentPicker() {
    if (!selectedBatch) return;
    setSelectedStudentIds([]);
    setStudentSearch("");
    setShowStudentPicker(true);
  }

  function toggleStudent(id: string) {
    setSelectedStudentIds((old) =>
      old.includes(id) ? old.filter((item) => item !== id) : [...old, id]
    );
  }

  async function assignStudents() {
    if (!selectedBatch || selectedStudentIds.length === 0) return;

    const currentIds = selectedBatch.studentIds || [];
    const capacity = Number(selectedBatch.capacity) || 0;

    if (
      capacity > 0 &&
      currentIds.length + selectedStudentIds.length > capacity
    ) {
      toast.warning(
        "Capacity exceeded",
        "Selected students exceed this batch's capacity."
      );
      return;
    }

    try {
      const batchDbId =
        selectedBatch.dbId || Number(String(selectedBatch.id).replace("BAT-", "")) || 0;
      const res = await fetch("/api/admin/batches", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: batchDbId,
          action: "assign_students",
          studentIds: selectedStudentIds,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to assign students.");
      }

      setShowStudentPicker(false);
      toast.success(
        "Students assigned",
        `${selectedStudentIds.length} student(s) added to ${batchName(selectedBatch)}.`
      );
      setSelectedStudentIds([]);
      await loadData();
    } catch (err) {
      toast.error(
        "Assignment failed",
        err instanceof Error ? err.message : "Unable to assign students."
      );
    }
  }

  async function removeStudentFromBatch(student: Student) {
    if (!selectedBatch) return;

    const confirmed = await confirm({
      title: `Remove ${studentName(student)}?`,
      description: `Remove this student from ${batchName(selectedBatch)}? Their student profile will remain intact.`,
      confirmLabel: "Remove",
      cancelLabel: "Cancel",
      tone: "danger",
    });

    if (!confirmed) return;

    try {
      const batchDbId =
        selectedBatch.dbId || Number(String(selectedBatch.id).replace("BAT-", "")) || 0;
      const res = await fetch("/api/admin/batches", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: batchDbId,
          action: "remove_student",
          studentId: student.id,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to remove student.");
      }

      toast.success(
        "Student removed",
        `${studentName(student)} removed from ${batchName(selectedBatch)}.`
      );
      await loadData();
    } catch (err) {
      toast.error(
        "Removal failed",
        err instanceof Error ? err.message : "Unable to remove student."
      );
    }
  }

  async function markAttendance(student: Student, status: "Present" | "Absent") {
    if (!selectedBatch) return;

    const batchDbId =
      selectedBatch.dbId || Number(String(selectedBatch.id).replace("BAT-", "")) || null;
    const studentDbId =
      student.dbId || Number(String(student.id).replace("STU-", "")) || null;

    if (!studentDbId) {
      toast.error("Sync required", "Student is not synced with MySQL yet.");
      return;
    }

    try {
      const res = await fetch("/api/admin/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: attendanceDate,
          batch_id: batchDbId,
          attendances: [{ student_id: studentDbId, status }],
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to save attendance.");
      }

      setAttendance((prev) => {
        const filtered = prev.filter(
          (item) =>
            !(
              item.batchId === selectedBatch.id &&
              item.studentId === student.id &&
              item.date === attendanceDate
            )
        );
        const nextRow: AttendanceRecord = {
          id: `${batchDbId || 0}-${studentDbId}-${attendanceDate}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          batchId: selectedBatch.id,
          batchName: batchName(selectedBatch),
          studentId: student.id,
          studentName: studentName(student),
          date: attendanceDate,
          status,
        };
        const updated = [nextRow, ...filtered];
        writeCacheOnly("attendance", updated as DataRecord[]);
        return updated;
      });
    } catch (err) {
      toast.error(
        "Attendance save failed",
        err instanceof Error ? err.message : "Unable to save attendance."
      );
    }
  }

  const lateFeeDescription = (batch: Batch) => {
    const amount = Number(batch.lateFeeAmount) || 0;
    const grace = Number(batch.graceDays) || 0;

    if (!amount) return "No late fee";

    return batch.lateFeeType === "daily"
      ? `${money(amount)} / day after ${grace} grace day(s)`
      : `${money(amount)} fixed after ${grace} grace day(s)`;
  };

  const hasActiveFilters = Boolean(search.trim()) || statusFilter !== "All";

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Batches & Classrooms"
        subtitle="Organise cohorts, assign teachers and students, configure fees, and track daily attendance."
        actions={
          <>
            <ActionButton
              variant="secondary"
              type="button"
              onClick={loadData}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </ActionButton>
            <ActionButton
              variant="primary"
              type="button"
              onClick={openAddBatch}
              icon={<Plus className="h-4 w-4" />}
            >
              Add Batch
            </ActionButton>
          </>
        }
      />

      <KpiStrip items={kpiItems} columns={4} />

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search batch, code, course, teacher..."
        filters={
          <SegmentedTabs
            options={statusTabs}
            value={statusFilter}
            onChange={setStatusFilter}
            layoutId="sa-batch-status-filter"
          />
        }
        rightSlot={
          <div className="flex items-center gap-3">
            <span>
              <strong className="sa-num font-semibold text-[var(--sa-text)]">
                {filteredBatches.length}
              </strong>{" "}
              {filteredBatches.length === 1 ? "batch" : "batches"}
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
        <AdminTabPanel tabKey={statusFilter}>
          {!loaded ? (
            <div className="divide-y divide-[var(--sa-border)]">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 px-4 py-3.5 md:px-5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="sa-skeleton h-9 w-9 shrink-0 rounded-lg" />
                    <div className="space-y-2">
                      <div className="sa-skeleton h-3.5 w-44 rounded" />
                      <div className="sa-skeleton h-3 w-28 rounded" />
                    </div>
                  </div>
                  <div className="sa-skeleton hidden h-3.5 w-32 rounded md:block" />
                  <div className="sa-skeleton hidden h-3.5 w-24 rounded lg:block" />
                  <div className="sa-skeleton h-8 w-24 rounded-lg" />
                </div>
              ))}
            </div>
          ) : filteredBatches.length === 0 ? (
            <EmptyState
              icon={<Layers className="h-5 w-5" />}
              title={
                hasActiveFilters ? "No matching batches" : "No batches created yet"
              }
              description={
                hasActiveFilters
                  ? "Try adjusting your search or switching status filters."
                  : "Create your first batch to assign teachers, set fee rules, and enroll registered students."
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
                    onClick={openAddBatch}
                    icon={<Plus className="h-4 w-4" />}
                  >
                    Create First Batch
                  </ActionButton>
                )
              }
            />
          ) : (
            <>
              {/* Desktop Full-Width Directory Table */}
              <div className="hidden w-full overflow-x-auto md:block">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[11.5px] font-semibold text-[var(--sa-text-muted)]">
                      <th className="py-2.5 pl-5 pr-3">Batch</th>
                      <th className="px-3 py-2.5">Teacher & room</th>
                      <th className="px-3 py-2.5">Schedule</th>
                      <th className="px-3 py-2.5">Capacity</th>
                      <th className="px-3 py-2.5 text-right">Fee</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--sa-border)]">
                    {filteredBatches.map((batch) => {
                      const count = batch.studentIds?.length || 0;
                      const capacity = Number(batch.capacity) || 0;
                      const fillPct = capacity
                        ? Math.min(100, Math.round((count / capacity) * 100))
                        : 0;
                      const schedule = formatScheduleSummary(batch);

                      return (
                        <tr
                          key={batch.id}
                          onClick={() => openBatchDetails(batch, "overview")}
                          className="cursor-pointer transition-colors hover:bg-[var(--sa-surface-hover)]"
                        >
                          <td className="py-3 pl-5 pr-3">
                            <div className="flex items-start gap-3">
                              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-text-secondary)]">
                                <GraduationCap className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                                  {batchName(batch)}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[var(--sa-text-muted)]">
                                  <span className="sa-num">
                                    {batch.batchCode || batch.id}
                                  </span>
                                  {batch.course && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="truncate">
                                        {batch.course}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-3 py-3 text-[13px]">
                            <div className="font-medium text-[var(--sa-text)]">
                              {batch.teacherName || "Unassigned"}
                            </div>
                            <div className="text-[12px] text-[var(--sa-text-muted)]">
                              {batch.classroom || "No room assigned"}
                            </div>
                          </td>

                          <td className="px-3 py-3 text-[12.5px]">
                            <div className="font-medium text-[var(--sa-text)]">
                              {schedule.primary}
                            </div>
                            {schedule.secondary && (
                              <div className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                                {schedule.secondary}
                              </div>
                            )}
                          </td>

                          <td className="px-3 py-3">
                            <div className="flex w-[132px] flex-col gap-1">
                              <div className="sa-num flex items-center justify-between text-[12px] font-medium text-[var(--sa-text)]">
                                <span>
                                  {count} / {capacity || "∞"}
                                </span>
                                {capacity > 0 && (
                                  <span className="text-[11px] text-[var(--sa-text-muted)]">
                                    {fillPct}%
                                  </span>
                                )}
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--sa-surface-subtle)]">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${fillPct}%`,
                                    backgroundColor:
                                      fillPct >= 95
                                        ? "var(--sa-warning)"
                                        : "var(--sa-accent)",
                                  }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="px-3 py-3 text-right">
                            <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                              {money(batch.fee)}
                            </div>
                            <div className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                              Due day {batch.dueDay || 10}
                            </div>
                          </td>

                          <td className="px-3 py-3">
                            <StatusIndicator
                              label={batch.status || "Active"}
                              tone={getBatchStatusTone(batch.status)}
                            />
                          </td>

                          <td
                            className="py-3 pl-3 pr-5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <ActionButton
                                variant="secondary"
                                type="button"
                                onClick={() =>
                                  openBatchDetails(batch, "attendance")
                                }
                                icon={<ClipboardCheck className="h-3.5 w-3.5" />}
                              >
                                Attendance
                              </ActionButton>
                              <button
                                type="button"
                                title="Edit batch"
                                aria-label={`Edit ${batchName(batch)}`}
                                onClick={() => openEditBatch(batch)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-text)]"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                title="Delete batch"
                                aria-label={`Delete ${batchName(batch)}`}
                                onClick={() => void deleteBatch(batch)}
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

              {/* Mobile Stacked Batch Cards */}
              <div className="divide-y divide-[var(--sa-border)] md:hidden">
                {filteredBatches.map((batch) => {
                  const count = batch.studentIds?.length || 0;
                  const capacity = Number(batch.capacity) || 0;
                  const fillPct = capacity
                    ? Math.min(100, Math.round((count / capacity) * 100))
                    : 0;
                  const schedule = formatScheduleSummary(batch);

                  return (
                    <article
                      key={batch.id}
                      onClick={() => openBatchDetails(batch, "overview")}
                      className="flex flex-col gap-3 px-4 py-3.5 transition-colors active:bg-[var(--sa-surface-hover)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-text-secondary)]">
                            <GraduationCap className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                              {batchName(batch)}
                            </h3>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--sa-text-muted)]">
                              <span className="sa-num">
                                {batch.batchCode || batch.id}
                              </span>
                              {batch.course && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{batch.course}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <StatusIndicator
                          label={batch.status || "Active"}
                          tone={getBatchStatusTone(batch.status)}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--sa-text-secondary)]">
                        <span className="inline-flex items-center gap-1">
                          <UserRound className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                          {batch.teacherName || "No teacher"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                          {batch.classroom || "No room"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                          {schedule.primary}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div className="flex flex-1 flex-col gap-1">
                          <div className="sa-num flex items-center justify-between text-[12px] text-[var(--sa-text-secondary)]">
                            <span>Capacity</span>
                            <strong className="font-semibold text-[var(--sa-text)]">
                              {count} / {capacity || "∞"}
                            </strong>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--sa-surface-subtle)]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${fillPct}%`,
                                backgroundColor: "var(--sa-accent)",
                              }}
                            />
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-[11px] text-[var(--sa-text-muted)]">
                            Monthly fee
                          </div>
                          <div className="sa-num text-[14px] font-bold text-[var(--sa-text)]">
                            {money(batch.fee)}
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-2 pt-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ActionButton
                          variant="secondary"
                          type="button"
                          onClick={() => openBatchDetails(batch, "overview")}
                          className="min-h-[44px] flex-1"
                        >
                          Manage
                        </ActionButton>
                        <ActionButton
                          variant="primary"
                          type="button"
                          onClick={() => openBatchDetails(batch, "attendance")}
                          icon={<ClipboardCheck className="h-4 w-4" />}
                          className="min-h-[44px] flex-1"
                        >
                          Roll call
                        </ActionButton>
                        <button
                          type="button"
                          aria-label="Edit batch"
                          onClick={() => openEditBatch(batch)}
                          className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] active:scale-[0.98]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete batch"
                          onClick={() => void deleteBatch(batch)}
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

      {/* ADD / EDIT BATCH ADAPTIVE SHEET */}
      <AdaptiveSheet
        open={showBatchForm}
        onClose={() => {
          if (!saving) setShowBatchForm(false);
        }}
        title={editingBatch ? "Edit Batch" : "Create New Batch"}
        subtitle="Configure batch identity, teacher, weekly schedule, and fee rules."
        width="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <ActionButton
              variant="secondary"
              type="button"
              onClick={() => setShowBatchForm(false)}
              disabled={saving}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              Cancel
            </ActionButton>
            <ActionButton
              variant="primary"
              type="submit"
              form="batch-editor-form"
              loading={saving}
              icon={<CheckCircle2 className="h-4 w-4" />}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              {saving
                ? "Saving..."
                : editingBatch
                  ? "Update Batch"
                  : "Create Batch"}
            </ActionButton>
          </div>
        }
      >
        <form
          id="batch-editor-form"
          onSubmit={saveBatch}
          className="flex flex-col gap-5"
        >
          {formError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-danger-soft)] px-3.5 py-3 text-[13px] text-[var(--sa-danger)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Section 1: Batch Details */}
          <section className="flex flex-col gap-3.5">
            <div className="flex items-center gap-2 border-b border-[var(--sa-border)] pb-2 text-[13.5px] font-semibold text-[var(--sa-text)]">
              <GraduationCap className="h-4 w-4 text-[var(--sa-text-muted)]" />
              <span>Batch identity & assignment</span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className={LABEL_CLASS}>
                <span>
                  Batch name <span className="text-[var(--sa-danger)]">*</span>
                </span>
                <input
                  required
                  value={form.batchName}
                  onChange={(e) => updateForm("batchName", e.target.value)}
                  placeholder="e.g. Primary III - Morning"
                  className={INPUT_CLASS}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Batch code</span>
                <input
                  value={form.batchCode}
                  onChange={(e) => updateForm("batchCode", e.target.value)}
                  placeholder="e.g. PRI-III-A"
                  className={`${INPUT_CLASS} sa-num`}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Course</span>
                <input
                  value={form.course}
                  onChange={(e) => updateForm("course", e.target.value)}
                  placeholder="Drawing / Music / Dance"
                  className={INPUT_CLASS}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Class / grade</span>
                <input
                  value={form.className}
                  onChange={(e) => updateForm("className", e.target.value)}
                  placeholder="Primary III"
                  className={INPUT_CLASS}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Subject</span>
                <input
                  value={form.subject}
                  onChange={(e) => updateForm("subject", e.target.value)}
                  placeholder="Drawing"
                  className={INPUT_CLASS}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Assigned teacher</span>
                <select
                  value={form.teacherId}
                  onChange={(e) => {
                    const selected = staff.find(
                      (item) => item.id === e.target.value
                    );
                    updateForm("teacherId", e.target.value);
                    updateForm("teacherName", selected ? staffName(selected) : "");
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="">Select teacher</option>
                  {staff.map((person) => (
                    <option key={person.id} value={person.id}>
                      {staffName(person)}
                    </option>
                  ))}
                </select>
              </label>

              <label className={LABEL_CLASS}>
                <span>Classroom / room</span>
                <input
                  value={form.classroom}
                  onChange={(e) => updateForm("classroom", e.target.value)}
                  placeholder="Room 01"
                  className={INPUT_CLASS}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Student capacity</span>
                <input
                  type="number"
                  min="1"
                  value={form.capacity}
                  onChange={(e) => updateForm("capacity", e.target.value)}
                  className={`${INPUT_CLASS} sa-num`}
                />
              </label>
            </div>
          </section>

          {/* Section 2: Weekly Class Schedule */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--sa-border)] pb-2">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--sa-text)]">
                <Clock className="h-4 w-4 text-[var(--sa-text-muted)]" />
                <span>Weekly class schedule</span>
              </div>
              <span className="text-[11.5px] text-[var(--sa-text-muted)]">
                Toggle active days & timings
              </span>
            </div>

            <div className="divide-y divide-[var(--sa-border)] overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)]">
              {WEEK_DAYS.map((day) => {
                const slot = form.weeklySchedule?.[day];
                const enabled = Boolean(slot?.startTime || slot?.endTime);

                return (
                  <div
                    key={day}
                    className={`flex flex-col gap-2.5 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between ${
                      enabled ? "bg-[var(--sa-surface)]" : "bg-[var(--sa-surface-subtle)]/50"
                    }`}
                  >
                    <label className="inline-flex min-w-[120px] cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[var(--sa-text)]">
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={(event) => {
                          if (!event.target.checked) {
                            setForm((old) => {
                              const next = { ...old.weeklySchedule };
                              delete next[day];
                              return { ...old, weeklySchedule: next };
                            });
                          } else {
                            setForm((old) => ({
                              ...old,
                              weeklySchedule: {
                                ...old.weeklySchedule,
                                [day]: { startTime: "08:00", endTime: "09:30" },
                              },
                            }));
                          }
                        }}
                        className="h-4 w-4 accent-[var(--sa-accent)]"
                      />
                      <span>{day}</span>
                    </label>

                    <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                      <label className="flex items-center gap-1.5 text-[12px] text-[var(--sa-text-muted)]">
                        <span>From</span>
                        <input
                          type="time"
                          disabled={!enabled}
                          value={slot?.startTime || ""}
                          onChange={(e) =>
                            updateDaySchedule(day, "startTime", e.target.value)
                          }
                          className="sa-num h-[34px] w-full rounded-md border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2 text-[12.5px] text-[var(--sa-text)] disabled:opacity-45 sm:w-[116px]"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[12px] text-[var(--sa-text-muted)]">
                        <span>To</span>
                        <input
                          type="time"
                          disabled={!enabled}
                          value={slot?.endTime || ""}
                          onChange={(e) =>
                            updateDaySchedule(day, "endTime", e.target.value)
                          }
                          className="sa-num h-[34px] w-full rounded-md border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2 text-[12.5px] text-[var(--sa-text)] disabled:opacity-45 sm:w-[116px]"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 3: Fees & Late Fine Rules */}
          <section className="flex flex-col gap-3.5">
            <div className="flex items-center gap-2 border-b border-[var(--sa-border)] pb-2 text-[13.5px] font-semibold text-[var(--sa-text)]">
              <IndianRupee className="h-4 w-4 text-[var(--sa-text-muted)]" />
              <span>Fees & late fine configuration</span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className={LABEL_CLASS}>
                <span>Monthly / batch fee (₹)</span>
                <input
                  type="number"
                  min="0"
                  value={form.fee}
                  onChange={(e) => updateForm("fee", e.target.value)}
                  className={`${INPUT_CLASS} sa-num`}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Admission fee (₹)</span>
                <input
                  type="number"
                  min="0"
                  value={form.admissionFee}
                  onChange={(e) => updateForm("admissionFee", e.target.value)}
                  className={`${INPUT_CLASS} sa-num`}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Late fee type</span>
                <select
                  value={form.lateFeeType}
                  onChange={(e) =>
                    updateForm(
                      "lateFeeType",
                      e.target.value as "fixed" | "daily"
                    )
                  }
                  className={INPUT_CLASS}
                >
                  <option value="fixed">Fixed one-time fine</option>
                  <option value="daily">Daily fine</option>
                </select>
              </label>

              <label className={LABEL_CLASS}>
                <span>
                  {form.lateFeeType === "daily"
                    ? "Late fee per day (₹)"
                    : "Fixed late fee (₹)"}
                </span>
                <input
                  type="number"
                  min="0"
                  value={form.lateFeeAmount}
                  onChange={(e) => updateForm("lateFeeAmount", e.target.value)}
                  className={`${INPUT_CLASS} sa-num`}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Grace period (days)</span>
                <input
                  type="number"
                  min="0"
                  value={form.graceDays}
                  onChange={(e) => updateForm("graceDays", e.target.value)}
                  className={`${INPUT_CLASS} sa-num`}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Monthly fee due day</span>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={form.dueDay}
                  onChange={(e) => updateForm("dueDay", e.target.value)}
                  className={`${INPUT_CLASS} sa-num`}
                />
              </label>
            </div>
          </section>

          {/* Section 4: Duration & Status */}
          <section className="flex flex-col gap-3.5">
            <div className="flex items-center gap-2 border-b border-[var(--sa-border)] pb-2 text-[13.5px] font-semibold text-[var(--sa-text)]">
              <CalendarDays className="h-4 w-4 text-[var(--sa-text-muted)]" />
              <span>Duration & status</span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className={LABEL_CLASS}>
                <span>Start date</span>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => updateForm("startDate", e.target.value)}
                  className={`${INPUT_CLASS} sa-num`}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>End date</span>
                <input
                  type="date"
                  value={form.endDate}
                  onChange={(e) => updateForm("endDate", e.target.value)}
                  className={`${INPUT_CLASS} sa-num`}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Academic year</span>
                <input
                  value={form.academicYear}
                  onChange={(e) => updateForm("academicYear", e.target.value)}
                  placeholder="2026-2027"
                  className={`${INPUT_CLASS} sa-num`}
                />
              </label>

              <label className={LABEL_CLASS}>
                <span>Batch status</span>
                <select
                  value={form.status}
                  onChange={(e) => updateForm("status", e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                  <option>Completed</option>
                </select>
              </label>
            </div>
          </section>
        </form>
      </AdaptiveSheet>

      {/* 3-TAB BATCH DETAIL WORKSPACE SHEET */}
      <AdaptiveSheet
        open={Boolean(selectedBatch)}
        onClose={() => {
          setSelectedBatchId(null);
          setShowStudentPicker(false);
        }}
        title={selectedBatch ? batchName(selectedBatch) : "Batch Workspace"}
        subtitle={
          selectedBatch
            ? `${selectedBatch.batchCode || selectedBatch.id} · ${
                selectedBatch.course || "Course not set"
              }`
            : undefined
        }
        width="lg"
        footer={
          selectedBatch && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ActionButton
                variant="secondary"
                type="button"
                onClick={() => openEditBatch(selectedBatch)}
                icon={<Pencil className="h-3.5 w-3.5" />}
              >
                Edit Batch
              </ActionButton>
              <ActionButton
                variant="secondary"
                type="button"
                onClick={() => {
                  setSelectedBatchId(null);
                  setShowStudentPicker(false);
                }}
              >
                Close
              </ActionButton>
            </div>
          )
        }
      >
        {selectedBatch && (
          <div className="flex flex-col gap-4">
            {/* Compact Detail Summary Strip */}
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-border)] sm:grid-cols-4">
              <div className="bg-[var(--sa-surface)] px-3.5 py-2.5">
                <div className="text-[11px] font-medium text-[var(--sa-text-muted)]">
                  Enrolled
                </div>
                <div className="sa-num mt-0.5 text-[18px] font-bold text-[var(--sa-text)]">
                  {selectedStudents.length}
                  <span className="text-[12px] font-normal text-[var(--sa-text-muted)]">
                    /{Number(selectedBatch.capacity) || "∞"}
                  </span>
                </div>
              </div>
              <div className="bg-[var(--sa-surface)] px-3.5 py-2.5">
                <div className="text-[11px] font-medium text-[var(--sa-text-muted)]">
                  Present
                </div>
                <div className="sa-num mt-0.5 text-[18px] font-bold text-[var(--sa-success)]">
                  {presentCount}
                </div>
              </div>
              <div className="bg-[var(--sa-surface)] px-3.5 py-2.5">
                <div className="text-[11px] font-medium text-[var(--sa-text-muted)]">
                  Absent
                </div>
                <div className="sa-num mt-0.5 text-[18px] font-bold text-[var(--sa-danger)]">
                  {absentCount}
                </div>
              </div>
              <div className="bg-[var(--sa-surface)] px-3.5 py-2.5">
                <div className="text-[11px] font-medium text-[var(--sa-text-muted)]">
                  Batch fee
                </div>
                <div className="sa-num mt-0.5 text-[18px] font-bold text-[var(--sa-text)]">
                  {money(selectedBatch.fee)}
                </div>
              </div>
            </div>

            {/* 3-Tab Switcher inside Sheet */}
            <div className="-mx-5 border-t border-[var(--sa-border)]">
              <UnderlineTabs
                tabs={detailTabs}
                active={detailTab}
                onChange={(next) => {
                  setDetailTab(next);
                  if (next !== "students") setShowStudentPicker(false);
                }}
                layoutId="sa-batch-detail-tab"
              />
            </div>

            <AdminTabPanel tabKey={detailTab}>
              {/* TAB 1: OVERVIEW & SCHEDULE */}
              {detailTab === "overview" && (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-border)] sm:grid-cols-2">
                    <div className="bg-[var(--sa-surface)] p-3.5">
                      <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                        Assigned teacher
                      </div>
                      <div className="mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                        {selectedBatch.teacherName || "Not assigned"}
                      </div>
                    </div>
                    <div className="bg-[var(--sa-surface)] p-3.5">
                      <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                        Classroom
                      </div>
                      <div className="mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                        {selectedBatch.classroom || "—"}
                      </div>
                    </div>
                    <div className="bg-[var(--sa-surface)] p-3.5">
                      <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                        Class / grade & subject
                      </div>
                      <div className="mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                        {[selectedBatch.className, selectedBatch.subject]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </div>
                    </div>
                    <div className="bg-[var(--sa-surface)] p-3.5">
                      <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                        Academic year
                      </div>
                      <div className="sa-num mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                        {selectedBatch.academicYear || "—"}
                      </div>
                    </div>
                    <div className="bg-[var(--sa-surface)] p-3.5">
                      <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                        Monthly & admission fee
                      </div>
                      <div className="sa-num mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                        {money(selectedBatch.fee)} · Admission{" "}
                        {money(selectedBatch.admissionFee)}
                      </div>
                    </div>
                    <div className="bg-[var(--sa-surface)] p-3.5">
                      <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                        Late fee & due day
                      </div>
                      <div className="sa-num mt-1 text-[13px] font-semibold text-[var(--sa-text)]">
                        Due day {selectedBatch.dueDay || 10} ·{" "}
                        {lateFeeDescription(selectedBatch)}
                      </div>
                    </div>
                    <div className="bg-[var(--sa-surface)] p-3.5">
                      <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                        Duration
                      </div>
                      <div className="sa-num mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                        {dateLabel(selectedBatch.startDate)} –{" "}
                        {dateLabel(selectedBatch.endDate)}
                      </div>
                    </div>
                    <div className="bg-[var(--sa-surface)] p-3.5">
                      <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                        Status
                      </div>
                      <div className="mt-1">
                        <StatusIndicator
                          label={selectedBatch.status || "Active"}
                          tone={getBatchStatusTone(selectedBatch.status)}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Weekly Schedule List */}
                  <div className="overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)]">
                    <div className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3.5 py-2.5 text-[12px] font-semibold text-[var(--sa-text-secondary)]">
                      Weekly class schedule
                    </div>
                    {Object.entries(selectedBatch.weeklySchedule || {}).filter(
                      ([, slot]) => slot?.startTime || slot?.endTime
                    ).length > 0 ? (
                      <div className="divide-y divide-[var(--sa-border)]">
                        {Object.entries(selectedBatch.weeklySchedule || {})
                          .filter(([, slot]) => slot?.startTime || slot?.endTime)
                          .map(([day, slot]) => (
                            <div
                              key={day}
                              className="flex items-center justify-between px-3.5 py-2.5 text-[13px]"
                            >
                              <span className="font-medium text-[var(--sa-text)]">
                                {day}
                              </span>
                              <span className="sa-num text-[var(--sa-text-secondary)]">
                                {slot?.startTime || "—"} – {slot?.endTime || "—"}
                              </span>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <div className="px-3.5 py-3 text-[12.5px] text-[var(--sa-text-muted)]">
                        {selectedBatch.days || selectedBatch.timing
                          ? `${selectedBatch.days || ""} ${
                              selectedBatch.timing || ""
                            }`.trim()
                          : "No weekly schedule configured yet."}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: ENROLLED STUDENTS & PICKER */}
              {detailTab === "students" && (
                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[13px] text-[var(--sa-text-secondary)]">
                      <strong className="sa-num font-semibold text-[var(--sa-text)]">
                        {selectedStudents.length}
                      </strong>{" "}
                      enrolled student{selectedStudents.length === 1 ? "" : "s"}
                    </div>
                    <ActionButton
                      variant={showStudentPicker ? "secondary" : "primary"}
                      type="button"
                      onClick={() =>
                        showStudentPicker
                          ? setShowStudentPicker(false)
                          : openStudentPicker()
                      }
                      icon={
                        showStudentPicker ? (
                          <X className="h-3.5 w-3.5" />
                        ) : (
                          <UserPlus className="h-3.5 w-3.5" />
                        )
                      }
                    >
                      {showStudentPicker ? "Close Picker" : "Add Students"}
                    </ActionButton>
                  </div>

                  {showStudentPicker && (
                    <div className="flex flex-col gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] p-3.5">
                      <div>
                        <div className="text-[13.5px] font-semibold text-[var(--sa-text)]">
                          Select registered students
                        </div>
                        <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                          Assign existing student profiles to this batch without creating duplicates.
                        </p>
                      </div>

                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sa-text-muted)]" />
                        <input
                          type="search"
                          value={studentSearch}
                          onChange={(e) => setStudentSearch(e.target.value)}
                          placeholder="Search student name or registration number..."
                          className="h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] pl-9 pr-3 text-[13px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none focus:border-[var(--sa-accent)]"
                        />
                      </div>

                      <div className="sa-scroll max-h-[240px] divide-y divide-[var(--sa-border)] overflow-y-auto rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)]">
                        {availableStudents.length === 0 ? (
                          <div className="px-4 py-6 text-center text-[12.5px] text-[var(--sa-text-muted)]">
                            No unassigned matching students found.
                          </div>
                        ) : (
                          availableStudents.map((student) => {
                            const checked = selectedStudentIds.includes(
                              student.id
                            );
                            return (
                              <label
                                key={student.id}
                                className={`flex min-h-[46px] cursor-pointer items-center gap-3 px-3 py-2 transition-colors ${
                                  checked
                                    ? "bg-[var(--sa-accent-soft)]"
                                    : "hover:bg-[var(--sa-surface-hover)]"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleStudent(student.id)}
                                  className="h-4 w-4 shrink-0 accent-[var(--sa-accent)]"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-[13px] font-semibold text-[var(--sa-text)]">
                                    {studentName(student)}
                                  </div>
                                  <div className="sa-num truncate text-[11.5px] text-[var(--sa-text-muted)]">
                                    {student.admissionNo ||
                                      student.admissionNumber ||
                                      "No registration no."}{" "}
                                    ·{" "}
                                    {student.class ||
                                      student.classBatch ||
                                      "Class not set"}
                                  </div>
                                </div>
                              </label>
                            );
                          })
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="sa-num text-[12.5px] text-[var(--sa-text-secondary)]">
                          {selectedStudentIds.length} selected
                        </span>
                        <ActionButton
                          variant="primary"
                          type="button"
                          disabled={selectedStudentIds.length === 0}
                          onClick={assignStudents}
                          icon={<UserPlus className="h-3.5 w-3.5" />}
                        >
                          Assign Selected
                        </ActionButton>
                      </div>
                    </div>
                  )}

                  {selectedStudents.length === 0 ? (
                    <EmptyState
                      icon={<Users className="h-5 w-5" />}
                      title="No students enrolled yet"
                      description="Use Add Students to assign registered learners to this batch."
                      action={
                        !showStudentPicker ? (
                          <ActionButton
                            variant="primary"
                            type="button"
                            onClick={openStudentPicker}
                            icon={<UserPlus className="h-4 w-4" />}
                          >
                            Add Students
                          </ActionButton>
                        ) : undefined
                      }
                    />
                  ) : (
                    <div className="divide-y divide-[var(--sa-border)] overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)]">
                      {selectedStudents.map((student, index) => (
                        <div
                          key={student.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="sa-num flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--sa-surface-subtle)] text-[12px] font-semibold text-[var(--sa-text-muted)]">
                              {index + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                                {studentName(student)}
                              </div>
                              <div className="truncate text-[12px] text-[var(--sa-text-muted)]">
                                <span className="sa-num">
                                  {student.admissionNo ||
                                    student.admissionNumber ||
                                    "No registration no."}
                                </span>
                                {" · "}
                                {student.class ||
                                  student.classBatch ||
                                  selectedBatch.className ||
                                  "Class not set"}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => void removeStudentFromBatch(student)}
                            aria-label={`Remove ${studentName(student)} from batch`}
                            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[var(--sa-border)] bg-transparent px-2.5 text-[12px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:border-[var(--sa-danger)] hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: DAILY ATTENDANCE SHEET */}
              {detailTab === "attendance" && (
                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3.5 py-2.5">
                    <label className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--sa-text-secondary)]">
                      <CalendarDays className="h-4 w-4 text-[var(--sa-text-muted)]" />
                      <span>Date</span>
                      <input
                        type="date"
                        value={attendanceDate}
                        onChange={(e) => setAttendanceDate(e.target.value)}
                        className="sa-num h-[36px] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-2.5 text-[13px] text-[var(--sa-text)] outline-none focus:border-[var(--sa-accent)]"
                      />
                    </label>

                    <div className="sa-num flex items-center gap-2 text-[12.5px] font-medium">
                      <span className="text-[var(--sa-success)]">
                        {presentCount} Present
                      </span>
                      <span className="text-[var(--sa-text-muted)]">·</span>
                      <span className="text-[var(--sa-danger)]">
                        {absentCount} Absent
                      </span>
                    </div>
                  </div>

                  {selectedStudents.length === 0 ? (
                    <EmptyState
                      icon={<BookOpen className="h-5 w-5" />}
                      title="No students to mark"
                      description="Enroll students in this batch first to take daily attendance."
                      action={
                        <ActionButton
                          variant="primary"
                          type="button"
                          onClick={() => {
                            setDetailTab("students");
                            openStudentPicker();
                          }}
                          icon={<UserPlus className="h-4 w-4" />}
                        >
                          Add Students
                        </ActionButton>
                      }
                    />
                  ) : (
                    <div className="divide-y divide-[var(--sa-border)] overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)]">
                      {selectedStudents.map((student, index) => {
                        const status = getAttendanceStatus(student.id);
                        const isPresent = status === "Present";
                        const isAbsent = status === "Absent";

                        return (
                          <div
                            key={student.id}
                            className="flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="sa-num flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--sa-surface-subtle)] text-[12px] font-semibold text-[var(--sa-text-muted)]">
                                {index + 1}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                                  {studentName(student)}
                                </div>
                                <div className="sa-num truncate text-[12px] text-[var(--sa-text-muted)]">
                                  {student.admissionNo ||
                                    student.admissionNumber ||
                                    "No registration no."}
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                              <button
                                type="button"
                                aria-pressed={isPresent}
                                onClick={() =>
                                  markAttendance(student, "Present")
                                }
                                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[13px] font-semibold transition-all active:scale-[0.98] sm:min-h-[36px] ${
                                  isPresent
                                    ? "border-transparent bg-[var(--sa-success)] text-white"
                                    : "border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                                }`}
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                <span>Present</span>
                              </button>
                              <button
                                type="button"
                                aria-pressed={isAbsent}
                                onClick={() => markAttendance(student, "Absent")}
                                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[13px] font-semibold transition-all active:scale-[0.98] sm:min-h-[36px] ${
                                  isAbsent
                                    ? "border-transparent bg-[var(--sa-danger)] text-white"
                                    : "border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                                }`}
                              >
                                <XCircle className="h-4 w-4" />
                                <span>Absent</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </AdminTabPanel>
          </div>
        )}
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}
