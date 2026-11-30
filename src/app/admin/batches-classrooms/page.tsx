
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus, Search, RefreshCw, Users, GraduationCap, Clock,
  CalendarDays, BookOpen, UserRound, MapPin, IndianRupee,
  Pencil, Trash2, Eye, X, UserPlus, CheckCircle2,
  XCircle, Filter, ClipboardCheck, Layers, Settings2,
} from "lucide-react";
import {
  readRecords,
  upsertRecord,
  removeRecord,
} from "@/lib/store";
import type { DataRecord } from "@/lib/store";
import styles from "./batches-classrooms.module.css";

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
  weeklySchedule?: Record<string, { startTime?: string; endTime?: string }> ;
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

function studentName(student: Student): string {
  const direct = student.name || student.studentName;
  if (direct) return String(direct);

  return [
    student.firstName,
    student.middleName,
    student.lastName,
  ].filter(Boolean).join(" ") || "Unnamed Student";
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
  return new Date(now.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
}

export default function BatchesClassroomsPage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);

  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showBatchForm, setShowBatchForm] = useState(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);
  const [form, setForm] = useState<BatchForm>(emptyForm);
  const [saving, setSaving] = useState(false);

  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);
  const [showStudentPicker, setShowStudentPicker] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  const [attendanceDate, setAttendanceDate] = useState(localDate());
  const [message, setMessage] = useState("");

  const loadData = useCallback(() => {
    setBatches(readRecords("batches") as Batch[]);
    setStudents(readRecords("students") as Student[]);
    setStaff(readRecords("staff") as Staff[]);
    setAttendance(readRecords("attendance") as AttendanceRecord[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    loadData();

    const refresh = () => loadData();
    window.addEventListener("studentflow-data", refresh);

    return () => {
      window.removeEventListener("studentflow-data", refresh);
    };
  }, [loadData]);

  const activeBatches = batches.filter(
    (batch) => (batch.status || "Active") === "Active"
  );

  const totalAssigned = batches.reduce(
    (sum, batch) => sum + (batch.studentIds?.length || 0),
    0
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
      ].join(" ").toLowerCase();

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

  function updateForm<K extends keyof BatchForm>(
    key: K,
    value: BatchForm[K]
  ) {
    setForm((old) => ({ ...old, [key]: value }));
  }

  function updateDaySchedule(day: string, field: "startTime" | "endTime", value: string) {
    setForm((old) => ({
      ...old,
      weeklySchedule: {
        ...old.weeklySchedule,
        [day]: { ...(old.weeklySchedule?.[day] || { startTime: "", endTime: "" }), [field]: value },
      },
    }));
  }

  function openAddBatch() {
    setEditingBatch(null);
    setForm(emptyForm);
    setShowBatchForm(true);
  }

  function openEditBatch(batch: Batch) {
    setEditingBatch(batch);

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

  function saveBatch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    if (!form.batchName.trim()) {
      setMessage("Please enter a batch name.");
      return;
    }

    if (Number(form.capacity) < (editingBatch?.studentIds?.length || 0)) {
      setMessage("Capacity cannot be less than assigned students.");
      return;
    }

    if (
      form.startDate &&
      form.endDate &&
      form.endDate < form.startDate
    ) {
      setMessage("End date cannot be before start date.");
      return;
    }

    setSaving(true);

    try {
      const teacher = staff.find((item) => item.id === form.teacherId);

      const values: Record<string, unknown> = {
        ...form,
        batchName: form.batchName.trim(),
        weeklySchedule: Object.fromEntries(
          Object.entries(form.weeklySchedule || {}).filter(([, slot]) => slot?.startTime || slot?.endTime)
        ),
        days: Object.entries(form.weeklySchedule || {}).filter(([, slot]) => slot?.startTime || slot?.endTime).map(([day]) => day).join(", "),
        timing: "",
        teacherName: teacher ? staffName(teacher) : form.teacherName,
        capacity: Number(form.capacity) || 0,
        fee: Number(form.fee) || 0,
        admissionFee: Number(form.admissionFee) || 0,
        lateFeeAmount: Number(form.lateFeeAmount) || 0,
        graceDays: Number(form.graceDays) || 0,
        dueDay: Number(form.dueDay) || 1,
        studentIds: editingBatch?.studentIds || [],
      };

      upsertRecord(
        "batches",
        values,
        editingBatch?.id
      );

      setShowBatchForm(false);
      setEditingBatch(null);
      setMessage(editingBatch ? "Batch updated successfully." : "Batch created successfully.");
      loadData();
    } catch (error) {
      console.error(error);
      setMessage("Unable to save batch. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function deleteBatch(batch: Batch) {
    if ((batch.studentIds || []).length > 0) {
      setMessage("Remove assigned students before deleting this batch.");
      return;
    }

    if (!window.confirm(`Delete ${batchName(batch)}?`)) return;

    removeRecord("batches", batch.id);
    setSelectedBatch(null);
    setMessage("Batch deleted successfully.");
    loadData();
  }

  function openBatchDetails(batch: Batch) {
    setSelectedBatch(batch);
    setAttendanceDate(localDate());
    setShowStudentPicker(false);
    setStudentSearch("");
  }

  function openStudentPicker() {
    if (!selectedBatch) return;
    setSelectedStudentIds([]);
    setStudentSearch("");
    setShowStudentPicker(true);
  }

  function toggleStudent(id: string) {
    setSelectedStudentIds((old) =>
      old.includes(id)
        ? old.filter((item) => item !== id)
        : [...old, id]
    );
  }

  function assignStudents() {
    if (!selectedBatch || selectedStudentIds.length === 0) return;

    const currentIds = selectedBatch.studentIds || [];
    const capacity = Number(selectedBatch.capacity) || 0;

    if (capacity > 0 && currentIds.length + selectedStudentIds.length > capacity) {
      setMessage("Selected students exceed this batch's capacity.");
      return;
    }

    const nextIds = Array.from(new Set([...currentIds, ...selectedStudentIds]));

    upsertRecord("batches", { studentIds: nextIds }, selectedBatch.id);

    setSelectedBatch({ ...selectedBatch, studentIds: nextIds });
    setShowStudentPicker(false);
    setSelectedStudentIds([]);
    setMessage(`${selectedStudentIds.length} student(s) assigned to batch.`);
    loadData();
  }

  function removeStudentFromBatch(student: Student) {
    if (!selectedBatch) return;

    if (!window.confirm(`Remove ${studentName(student)} from this batch?`)) {
      return;
    }

    const nextIds = (selectedBatch.studentIds || []).filter(
      (id) => id !== student.id
    );

    upsertRecord("batches", { studentIds: nextIds }, selectedBatch.id);

    // Keep the student record, but clear its batch reference only if it points here.
    const currentStudent = readRecords("students").find(
      (item) => item.id === student.id
    );

    if (
      currentStudent &&
      (currentStudent.batchId === selectedBatch.id ||
        currentStudent.classBatch === batchName(selectedBatch))
    ) {
      upsertRecord("students", {
        batchId: "",
        classBatch: "",
      }, student.id);
    }

    setSelectedBatch({ ...selectedBatch, studentIds: nextIds });
    setMessage("Student removed from batch.");
    loadData();
  }

  function markAttendance(student: Student, status: "Present" | "Absent") {
    if (!selectedBatch) return;

    const existing = readRecords("attendance") as AttendanceRecord[];

    const match = existing.find(
      (item) =>
        item.batchId === selectedBatch.id &&
        item.studentId === student.id &&
        item.date === attendanceDate
    );

    const values = {
      batchId: selectedBatch.id,
      batchName: batchName(selectedBatch),
      studentId: student.id,
      studentName: studentName(student),
      date: attendanceDate,
      status,
      markedAt: new Date().toISOString(),
    };

    upsertRecord("attendance", values, match?.id);
    setAttendance(readRecords("attendance") as AttendanceRecord[]);
  }

  function getAttendanceStatus(studentId: string): string {
    const row = attendance.find(
      (item) =>
        item.batchId === selectedBatch?.id &&
        item.studentId === studentId &&
        item.date === attendanceDate
    );

    return row?.status || "";
  }

  const presentCount = selectedStudents.filter(
    (student) => getAttendanceStatus(student.id) === "Present"
  ).length;

  const absentCount = selectedStudents.filter(
    (student) => getAttendanceStatus(student.id) === "Absent"
  ).length;

  const lateFeeDescription = (batch: Batch) => {
    const amount = Number(batch.lateFeeAmount) || 0;
    const grace = Number(batch.graceDays) || 0;

    if (!amount) return "No late fee";

    return batch.lateFeeType === "daily"
      ? `${money(amount)} per day after ${grace} grace day(s)`
      : `${money(amount)} fixed after ${grace} grace day(s)`;
  };

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div>
          <div className={styles.breadcrumb}>
            STUDY ARENA / ACADEMIC OPERATIONS / BATCHES
          </div>
          <h1>Batches & Classroom <em>Management</em></h1>
          <p>
            Manage batches, assign registered students, configure teachers,
            class schedules, fees and daily attendance in one workspace.
          </p>
        </div>

        <div className={styles.heroActions}>
          <button type="button" className={styles.refreshButton} onClick={loadData}>
            <RefreshCw size={16} /> Refresh
          </button>
          <button type="button" className={styles.primaryButton} onClick={openAddBatch}>
            <Plus size={18} /> Add Batch
          </button>
        </div>
      </header>

      {message && (
        <div className={styles.notice}>
          <CheckCircle2 size={17} />
          <span>{message}</span>
          <button type="button" onClick={() => setMessage("")}><X size={16} /></button>
        </div>
      )}

      <section className={styles.stats}>
        <div className={styles.statCard}>
          <span className={styles.statIcon}><Layers size={22} /></span>
          <div><small>Total Batches</small><strong>{batches.length}</strong></div>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statIconBlue}><GraduationCap size={22} /></span>
          <div><small>Active Batches</small><strong>{activeBatches.length}</strong></div>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statIconGreen}><Users size={22} /></span>
          <div><small>Registered Students</small><strong>{students.length}</strong></div>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statIconOrange}><ClipboardCheck size={22} /></span>
          <div><small>Assigned Students</small><strong>{totalAssigned}</strong></div>
        </div>
      </section>

      <section className={styles.workspace}>
        <div className={styles.sectionHeader}>
          <div>
            <span className={styles.eyebrow}>BATCH DIRECTORY</span>
            <h2>Manage Your Batches</h2>
            <p>Select a batch to assign students, view details and mark attendance.</p>
          </div>
          <button type="button" className={styles.addSmall} onClick={openAddBatch}>
            <Plus size={16} /> Add Batch
          </button>
        </div>

        <div className={styles.filters}>
          <label className={styles.search}>
            <Search size={18} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search batch, course, teacher..."
            />
          </label>

          <label className={styles.filterSelect}>
            <Filter size={16} />
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="All">All Batches</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Completed">Completed</option>
            </select>
          </label>

          <span className={styles.resultCount}>{filteredBatches.length} batches</span>
        </div>

        {!loaded ? (
          <div className={styles.emptyState}>Loading batches...</div>
        ) : filteredBatches.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Layers size={35} /></div>
            <h3>No batches found</h3>
            <p>Create your first batch and start assigning registered students.</p>
            <button type="button" className={styles.primaryButton} onClick={openAddBatch}>
              <Plus size={17} /> Create First Batch
            </button>
          </div>
        ) : (
          <div className={styles.batchGrid}>
            {filteredBatches.map((batch) => {
              const count = batch.studentIds?.length || 0;
              const capacity = Number(batch.capacity) || 0;

              return (
                <article className={styles.batchCard} key={batch.id}>
                  <div className={styles.batchCardTop}>
                    <div className={styles.batchSymbol}><GraduationCap size={23} /></div>
                    <span className={`${styles.status} ${
                      batch.status === "Inactive" ? styles.inactive :
                      batch.status === "Completed" ? styles.completed : styles.active
                    }`}>
                      {batch.status || "Active"}
                    </span>
                  </div>

                  <div className={styles.batchIdentity}>
                    <h3>{batchName(batch)}</h3>
                    <span>{batch.batchCode || batch.id}</span>
                  </div>

                  <div className={styles.batchInfo}>
                    <span><BookOpen size={15} /> {batch.course || "Course not set"}</span>
                    <span><UserRound size={15} /> {batch.teacherName || "Teacher not assigned"}</span>
                    <span><Clock size={15} /> {batch.timing || "Timing not set"}</span>
                    <span><MapPin size={15} /> {batch.classroom || "Room not assigned"}</span>
                  </div>

                  <div className={styles.capacityBlock}>
                    <div><span>Students</span><strong>{count} / {capacity || "∞"}</strong></div>
                    <div className={styles.progressTrack}>
                      <span style={{ width: `${capacity ? Math.min(100, count / capacity * 100) : 0}%` }} />
                    </div>
                  </div>

                  <div className={styles.batchFee}>
                    <span>Monthly / Batch Fee</span>
                    <strong>{money(batch.fee)}</strong>
                  </div>

                  <div className={styles.batchActions}>
                    <button type="button" className={styles.detailsButton} onClick={() => openBatchDetails(batch)}>
                      <Eye size={16} /> Batch Details
                    </button>
                    <button type="button" title="Edit Batch" onClick={() => openEditBatch(batch)}>
                      <Pencil size={16} />
                    </button>
                    <button type="button" title="Delete Batch" className={styles.deleteButton} onClick={() => deleteBatch(batch)}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ADD / EDIT BATCH MODAL */}

      {showBatchForm && (
        <div className={styles.overlay} onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) setShowBatchForm(false);
        }}>
          <section className={styles.modal}>
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.eyebrow}>{editingBatch ? "UPDATE BATCH" : "NEW BATCH"}</span>
                <h2>{editingBatch ? "Edit Batch" : "Create New Batch"}</h2>
                <p>Configure batch details, teacher, schedule and fee rules.</p>
              </div>
              <button type="button" className={styles.closeButton} onClick={() => setShowBatchForm(false)}><X /></button>
            </div>

            <form onSubmit={saveBatch}>
              <div className={styles.formGrid}>
                <label>Batch Name *
                  <input required value={form.batchName} onChange={(e) => updateForm("batchName", e.target.value)} placeholder="e.g. Primary III - Morning" />
                </label>
                <label>Batch Code
                  <input value={form.batchCode} onChange={(e) => updateForm("batchCode", e.target.value)} placeholder="e.g. PRI-III-A" />
                </label>
                <label>Course
                  <input value={form.course} onChange={(e) => updateForm("course", e.target.value)} placeholder="Drawing / Music / Dance" />
                </label>
                <label>Class / Grade
                  <input value={form.className} onChange={(e) => updateForm("className", e.target.value)} placeholder="Primary III" />
                </label>
                <label>Subject
                  <input value={form.subject} onChange={(e) => updateForm("subject", e.target.value)} placeholder="Drawing" />
                </label>
                <label>Assigned Teacher
                  <select value={form.teacherId} onChange={(e) => {
                    const selected = staff.find((item) => item.id === e.target.value);
                    updateForm("teacherId", e.target.value);
                    updateForm("teacherName", selected ? staffName(selected) : "");
                  }}>
                    <option value="">Select teacher</option>
                    {staff.map((person) => (
                      <option key={person.id} value={person.id}>{staffName(person)}</option>
                    ))}
                  </select>
                </label>
                <div className={styles.weeklyScheduleEditor}>
                  <div className={styles.weeklyScheduleHeading}>
                    <strong>WEEKLY CLASS SCHEDULE</strong>
                    <span>Set a separate start and end time for each class day.</span>
                  </div>
                  {[
                    "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
                  ].map((day) => (
                    <div className={styles.weeklyScheduleRow} key={day}>
                      <label className={styles.weeklyDayToggle}>
                        <input
                          type="checkbox"
                          checked={Boolean(form.weeklySchedule?.[day]?.startTime || form.weeklySchedule?.[day]?.endTime)}
                          onChange={(event) => {
                            if (!event.target.checked) {
                              setForm((old) => {
                                const next = { ...old.weeklySchedule };
                                delete next[day];
                                return { ...old, weeklySchedule: next };
                              });
                            } else {
                              setForm((old) => ({ ...old, weeklySchedule: { ...old.weeklySchedule, [day]: { startTime: "08:00", endTime: "09:30" } } }));
                            }
                          }}
                        />
                        <b>{day}</b>
                      </label>
                      <label>From
                        <input type="time" disabled={!form.weeklySchedule?.[day]} value={form.weeklySchedule?.[day]?.startTime || ""} onChange={(e) => updateDaySchedule(day, "startTime", e.target.value)} />
                      </label>
                      <label>To
                        <input type="time" disabled={!form.weeklySchedule?.[day]} value={form.weeklySchedule?.[day]?.endTime || ""} onChange={(e) => updateDaySchedule(day, "endTime", e.target.value)} />
                      </label>
                    </div>
                  ))}
                </div>
                <label>Classroom / Room
                  <input value={form.classroom} onChange={(e) => updateForm("classroom", e.target.value)} placeholder="Room 01" />
                </label>
                <label>Student Capacity
                  <input type="number" min="1" value={form.capacity} onChange={(e) => updateForm("capacity", e.target.value)} />
                </label>
                <label>Batch Fee (₹)
                  <input type="number" min="0" value={form.fee} onChange={(e) => updateForm("fee", e.target.value)} />
                </label>
                <label>Admission Fee (₹)
                  <input type="number" min="0" value={form.admissionFee} onChange={(e) => updateForm("admissionFee", e.target.value)} />
                </label>

                <div className={styles.formDivider}>LATE FEE CONFIGURATION</div>

                <label>Late Fee Type
                  <select value={form.lateFeeType} onChange={(e) => updateForm("lateFeeType", e.target.value as "fixed" | "daily")}>
                    <option value="fixed">Fixed One-time Fine</option>
                    <option value="daily">Daily Fine</option>
                  </select>
                </label>
                <label>{form.lateFeeType === "daily" ? "Late Fee Per Day (₹)" : "Fixed Late Fee (₹)"}
                  <input type="number" min="0" value={form.lateFeeAmount} onChange={(e) => updateForm("lateFeeAmount", e.target.value)} />
                </label>
                <label>Grace Period (Days)
                  <input type="number" min="0" value={form.graceDays} onChange={(e) => updateForm("graceDays", e.target.value)} />
                </label>
                <label>Monthly Fee Due Day
                  <input type="number" min="1" max="31" value={form.dueDay} onChange={(e) => updateForm("dueDay", e.target.value)} />
                </label>

                <div className={styles.formDivider}>BATCH DURATION & STATUS</div>

                <label>Start Date
                  <input type="date" value={form.startDate} onChange={(e) => updateForm("startDate", e.target.value)} />
                </label>
                <label>End Date
                  <input type="date" value={form.endDate} onChange={(e) => updateForm("endDate", e.target.value)} />
                </label>
                <label>Academic Year
                  <input value={form.academicYear} onChange={(e) => updateForm("academicYear", e.target.value)} placeholder="2026-2027" />
                </label>
                <label>Batch Status
                  <select value={form.status} onChange={(e) => updateForm("status", e.target.value)}>
                    <option>Active</option>
                    <option>Inactive</option>
                    <option>Completed</option>
                  </select>
                </label>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.cancelButton} onClick={() => setShowBatchForm(false)}>Cancel</button>
                <button type="submit" className={styles.primaryButton} disabled={saving}>
                  <CheckCircle2 size={17} /> {saving ? "Saving..." : editingBatch ? "Update Batch" : "Create Batch"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* BATCH DETAILS */}

      {selectedBatch && (
        <div className={styles.overlay} onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            setSelectedBatch(null);
            setShowStudentPicker(false);
          }
        }}>
          <section className={`${styles.modal} ${styles.detailsModal}`}>
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.eyebrow}>BATCH PROFILE</span>
                <h2>{batchName(selectedBatch)}</h2>
                <p>{selectedBatch.batchCode || selectedBatch.id} · {selectedBatch.course || "Course not set"}</p>
              </div>
              <button type="button" className={styles.closeButton} onClick={() => {
                setSelectedBatch(null);
                setShowStudentPicker(false);
              }}><X /></button>
            </div>

            <div className={styles.detailStats}>
              <div><Users size={19} /><strong>{selectedStudents.length}</strong><span>Students</span></div>
              <div><CheckCircle2 size={19} /><strong>{presentCount}</strong><span>Present today</span></div>
              <div><XCircle size={19} /><strong>{absentCount}</strong><span>Absent today</span></div>
              <div><IndianRupee size={19} /><strong>{money(selectedBatch.fee)}</strong><span>Batch fee</span></div>
            </div>

            <div className={styles.detailsGrid}>
              <div><span>Teacher</span><strong>{selectedBatch.teacherName || "Not assigned"}</strong></div>
              <div><span>Class / Grade</span><strong>{selectedBatch.className || "—"}</strong></div>
              <div><span>Subject</span><strong>{selectedBatch.subject || "—"}</strong></div>
              <div><span>Timing</span><strong>{selectedBatch.timing || "—"}</strong></div>
              <div><span>Days</span><strong>{selectedBatch.days || "—"}</strong></div>
              <div><span>Classroom</span><strong>{selectedBatch.classroom || "—"}</strong></div>
              <div><span>Admission Fee</span><strong>{money(selectedBatch.admissionFee)}</strong></div>
              <div><span>Monthly / Batch Fee</span><strong>{money(selectedBatch.fee)}</strong></div>
              <div><span>Late Fee Rule</span><strong>{lateFeeDescription(selectedBatch)}</strong></div>
              <div><span>Due Day</span><strong>{selectedBatch.dueDay || 10} of every month</strong></div>
              <div><span>Grace Period</span><strong>{selectedBatch.graceDays || 0} day(s)</strong></div>
              <div><span>Academic Year</span><strong>{selectedBatch.academicYear || "—"}</strong></div>
            </div>

            <div className={styles.studentSection}>
              <div className={styles.studentHeader}>
                <div>
                  <span className={styles.eyebrow}>BATCH ROSTER</span>
                  <h3>Assigned Students ({selectedStudents.length})</h3>
                </div>
                <button type="button" className={styles.primaryButton} onClick={openStudentPicker}>
                  <UserPlus size={16} /> Add Students
                </button>
              </div>

              <div className={styles.attendanceToolbar}>
                <label>
                  <CalendarDays size={16} />
                  Attendance Date
                  <input type="date" value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value)} />
                </label>
                <span>{presentCount} Present · {absentCount} Absent</span>
              </div>

              {selectedStudents.length === 0 ? (
                <div className={styles.noStudents}>
                  <Users size={30} />
                  <strong>No students assigned</strong>
                  <span>Use Add Students to select registered students.</span>
                </div>
              ) : (
                <div className={styles.studentList}>
                  {selectedStudents.map((student, index) => {
                    const status = getAttendanceStatus(student.id);

                    return (
                      <div className={styles.studentRow} key={student.id}>
                        <div className={styles.studentNumber}>{index + 1}</div>
                        <div className={styles.studentIdentity}>
                          <strong>{studentName(student)}</strong>
                          <span>
                            {student.admissionNo || student.admissionNumber || "No admission no."}
                            {" · "}
                            {student.class || student.classBatch || selectedBatch.className || "Class not set"}
                          </span>
                          <small>{student.course || selectedBatch.course || "Course not set"} · {selectedBatch.subject || student.subject || "Subject not set"}</small>
                        </div>

                        <div className={styles.attendanceButtons}>
                          <button
                            type="button"
                            title="Mark Present"
                            aria-pressed={status === "Present"}
                            className={status === "Present" ? styles.presentSelected : styles.presentButton}
                            onClick={() => markAttendance(student, "Present")}
                          >P</button>
                          <button
                            type="button"
                            title="Mark Absent"
                            aria-pressed={status === "Absent"}
                            className={status === "Absent" ? styles.absentSelected : styles.absentButton}
                            onClick={() => markAttendance(student, "Absent")}
                          >A</button>
                        </div>

                        <button
                          type="button"
                          className={styles.removeStudent}
                          title="Remove from batch"
                          onClick={() => removeStudentFromBatch(student)}
                        >
                          <X size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {showStudentPicker && (
              <div className={styles.picker}>
                <div className={styles.pickerHeader}>
                  <div>
                    <h3>Add Registered Students</h3>
                    <p>Select existing student records. No duplicate student will be created.</p>
                  </div>
                  <button type="button" className={styles.closeButton} onClick={() => setShowStudentPicker(false)}><X /></button>
                </div>

                <label className={styles.search}>
                  <Search size={17} />
                  <input value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} placeholder="Search student name or admission number..." />
                </label>

                <div className={styles.pickerList}>
                  {availableStudents.length === 0 ? (
                    <p className={styles.noAvailable}>No unassigned matching students found.</p>
                  ) : availableStudents.map((student) => (
                    <label className={styles.pickerStudent} key={student.id}>
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.includes(student.id)}
                        onChange={() => toggleStudent(student.id)}
                      />
                      <span>
                        <strong>{studentName(student)}</strong>
                        <small>{student.admissionNo || student.admissionNumber || "No admission number"} · {student.class || student.classBatch || "Class not set"}</small>
                      </span>
                    </label>
                  ))}
                </div>

                <div className={styles.pickerFooter}>
                  <span>{selectedStudentIds.length} selected</span>
                  <button type="button" className={styles.primaryButton} disabled={!selectedStudentIds.length} onClick={assignStudents}>
                    <UserPlus size={16} /> Assign Selected
                  </button>
                </div>
              </div>
            )}

            <div className={styles.modalFooter}>
              <button type="button" className={styles.cancelButton} onClick={() => {
                setSelectedBatch(null);
                setShowStudentPicker(false);
              }}>Close Details</button>
              <button type="button" className={styles.primaryButton} onClick={() => openEditBatch(selectedBatch)}>
                <Pencil size={16} /> Edit Batch
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
