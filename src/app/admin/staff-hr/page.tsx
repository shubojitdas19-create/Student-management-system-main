"use client";

import React, { FormEvent, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LayoutGrid,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { readRecords, writeRecords, type DataRecord } from "@/lib/store";
import {
  ActionButton,
  AdaptiveSheet,
  AdminLoadingSkeleton,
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
import type { KpiItem, TabOption } from "@/components/admin/ui";

type BatchRate = { batchName: string; monthlyAmount: number };

type Staff = {
  id: string;
  name: string;
  role: string;
  phone: string;
  email: string;
  address: string;
  joiningDate: string;
  qualification: string;
  status: "Active" | "Inactive";
  batches: BatchRate[];
  loginId: string;
  loginPassword: string;
  portalEnabled: boolean;
  createdAt?: string;
  updatedAt?: string;
};

type Attendance = {
  id: string;
  staffId: string;
  date: string;
  status: "Present" | "Absent";
};

type Leave = {
  id: string;
  staffId: string;
  from: string;
  to: string;
  days: number;
  batchName: string;
  reason: string;
  status: "Pending" | "Approved" | "Rejected";
};

type Payroll = {
  id: string;
  staffId: string;
  month: string;
  batchName: string;
  payable: number;
  paid: number;
  paidDate: string;
  note: string;
};

type Tab = "overview" | "staff" | "leaves" | "payroll";
type StaffFilter = "all" | "Active" | "Inactive";
type LeaveFilter = "all" | "Pending" | "Approved" | "Rejected";
type PayrollFilter = "all" | "paid" | "pending";

const KEYS = {
  staff: "study_arena_staff_hr_staff_v1",
  attendance: "study_arena_staff_hr_attendance_v1",
  leaves: "study_arena_staff_hr_leaves_v1",
  payroll: "study_arena_staff_hr_payroll_v1",
};

const ROLES = [
  "Teacher",
  "Administrator",
  "Accountant",
  "Receptionist",
  "Support Staff",
  "Other",
];

const INPUT_CLASS =
  "h-[42px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const TEXTAREA_CLASS =
  "w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";

const LABEL_CLASS =
  "mb-1.5 block text-[12px] font-medium text-[var(--sa-text-secondary)]";

const today = () => new Date().toISOString().slice(0, 10);
const currentMonth = () => today().slice(0, 7);
const uid = () => `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const makeStaffLoginId = (name: string, id: string) => {
  const prefix =
    (name || "STAFF")
      .trim()
      .split(/\s+/)
      .map((part) => part[0] || "")
      .join("")
      .toUpperCase()
      .slice(0, 4) || "STAF";
  const suffix =
    String(id)
      .replace(/[^a-z0-9]/gi, "")
      .slice(-5)
      .toUpperCase() || Math.random().toString(36).slice(2, 7).toUpperCase();
  return `SA-${prefix}-${suffix}`;
};

const generateStaffPassword = () =>
  `SA@${Math.random().toString(36).slice(2, 8).toUpperCase()}${Math.floor(
    10 + Math.random() * 90
  )}`;

const money = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`;

function readStore<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveStore<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}

function daysBetween(from: string, to: string) {
  if (!from || !to) return 0;
  const a = new Date(`${from}T00:00:00`);
  const b = new Date(`${to}T00:00:00`);
  return Math.max(0, Math.floor((b.getTime() - a.getTime()) / 86400000) + 1);
}

function monthLabel(month: string) {
  if (!month) return "";
  return new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

function monthShortLabel(month: string) {
  if (!month) return "";
  return new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });
}

function toStaffRecord(item: Staff, now: string): DataRecord {
  return {
    ...item,
    id: String(item.id),
    createdAt: item.createdAt || now,
    updatedAt: item.updatedAt || now,
  };
}

export default function StaffHRManagementPage() {
  const toast = useAdminToast();
  const confirmAction = useAdminConfirm();

  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [payroll, setPayroll] = useState<Payroll[]>([]);

  const [tab, setTab] = useState<Tab>("overview");
  const [search, setSearch] = useState("");
  const [staffFilter, setStaffFilter] = useState<StaffFilter>("all");
  const [leaveFilter, setLeaveFilter] = useState<LeaveFilter>("all");
  const [payrollFilter, setPayrollFilter] = useState<PayrollFilter>("all");
  const [month, setMonth] = useState(currentMonth());
  const [date, setDate] = useState(today());

  const [staffModal, setStaffModal] = useState(false);
  const [leaveModal, setLeaveModal] = useState(false);
  const [payModal, setPayModal] = useState(false);
  const [detail, setDetail] = useState<Staff | null>(null);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [editingPayroll, setEditingPayroll] = useState<Payroll | null>(null);
  const [formError, setFormError] = useState("");
  const [showDetailPassword, setShowDetailPassword] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [staffForm, setStaffForm] = useState({
    name: "",
    role: "Teacher",
    phone: "",
    email: "",
    address: "",
    joiningDate: today(),
    qualification: "",
    status: "Active" as "Active" | "Inactive",
    loginId: "",
    loginPassword: "",
    portalEnabled: true,
    batches: [{ batchName: "", monthlyAmount: 0 }] as BatchRate[],
  });

  const [leaveForm, setLeaveForm] = useState({
    staffId: "",
    from: today(),
    to: today(),
    batchName: "",
    reason: "",
  });

  const [payForm, setPayForm] = useState({
    staffId: "",
    month: currentMonth(),
    batchName: "",
    payable: 0,
    paid: 0,
    paidDate: today(),
    note: "",
  });

  useEffect(() => {
    const legacyStaff = readStore<Staff[]>(KEYS.staff, []);
    const sharedStaff = readRecords("staff") as unknown as Staff[];
    const now = new Date().toISOString();

    const baseStaff = sharedStaff.length ? sharedStaff : legacyStaff;
    const merged = new Map<string, Staff>();
    baseStaff.forEach((item) =>
      merged.set(String(item.id), {
        ...item,
        loginId: item.loginId || makeStaffLoginId(item.name, item.id),
        loginPassword: item.loginPassword || generateStaffPassword(),
        portalEnabled: item.portalEnabled !== false,
        createdAt: item.createdAt || now,
        updatedAt: item.updatedAt || now,
        batches: Array.isArray(item.batches) ? item.batches : [],
      })
    );

    const batches = readRecords("batches");
    batches.forEach((batch) => {
      const teacherId = String(batch.teacherId || "").trim();
      const teacherName = String(batch.teacherName || "").trim();
      if (!teacherName) return;
      const existing = teacherId
        ? merged.get(teacherId)
        : Array.from(merged.values()).find(
            (item) => item.name.toLowerCase() === teacherName.toLowerCase()
          );
      if (existing) {
        const batchName = String(batch.batchName || batch.name || "").trim();
        if (
          batchName &&
          !(existing.batches || []).some(
            (item) => item.batchName.toLowerCase() === batchName.toLowerCase()
          )
        ) {
          existing.batches = [
            ...(existing.batches || []),
            { batchName, monthlyAmount: 0 },
          ];
        }
        return;
      }
      const id = teacherId || uid();
      merged.set(id, {
        id,
        name: teacherName,
        role: "Teacher",
        phone: "",
        email: "",
        address: "",
        joiningDate: today(),
        qualification: "",
        status: "Active",
        batches: [
          {
            batchName: String(batch.batchName || batch.name || "Assigned batch"),
            monthlyAmount: 0,
          },
        ],
        loginId: makeStaffLoginId(teacherName, id),
        loginPassword: generateStaffPassword(),
        portalEnabled: true,
        createdAt: now,
        updatedAt: now,
      });
    });

    const sourceStaff = Array.from(merged.values());
    setStaff(sourceStaff);
    if (sourceStaff.length) {
      writeRecords(
        "staff",
        sourceStaff.map((item) => toStaffRecord(item, now))
      );
      saveStore(KEYS.staff, sourceStaff);
    }
    setAttendance(readStore(KEYS.attendance, []));
    setLeaves(readStore(KEYS.leaves, []));
    setPayroll(readStore(KEYS.payroll, []));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const now = new Date().toISOString();
    const shared: Staff[] = staff.map((item) => ({
      ...item,
      loginId: item.loginId || makeStaffLoginId(item.name, item.id),
      loginPassword: item.loginPassword || "",
      portalEnabled: item.portalEnabled !== false,
      createdAt: item.createdAt || now,
      updatedAt: now,
    }));
    saveStore(KEYS.staff, shared);
    writeRecords(
      "staff",
      shared.map((item) => toStaffRecord(item, now))
    );
    saveStore(KEYS.attendance, attendance);
    saveStore(KEYS.leaves, leaves);
    saveStore(KEYS.payroll, payroll);
  }, [ready, staff, attendance, leaves, payroll]);

  const activeStaff = useMemo(
    () => staff.filter((s) => s.status === "Active"),
    [staff]
  );

  const todayAttendance = useMemo(
    () => attendance.filter((a) => a.date === date),
    [attendance, date]
  );

  const presentToday = todayAttendance.filter(
    (a) => a.status === "Present"
  ).length;
  const absentToday = todayAttendance.filter(
    (a) => a.status === "Absent"
  ).length;

  const onLeaveToday = useMemo(
    () =>
      leaves.filter(
        (l) => l.status === "Approved" && l.from <= date && l.to >= date
      ).length,
    [leaves, date]
  );

  const monthPayroll = useMemo(
    () => payroll.filter((p) => p.month === month),
    [payroll, month]
  );

  const payableTotal = monthPayroll.reduce((sum, p) => sum + p.payable, 0);
  const paidTotal = monthPayroll.reduce((sum, p) => sum + p.paid, 0);
  const pendingTotal = Math.max(0, payableTotal - paidTotal);
  const payCompletionPct = payableTotal
    ? Math.min(100, Math.round((paidTotal / payableTotal) * 100))
    : 0;

  const pendingLeavesCount = leaves.filter(
    (l) => l.status === "Pending"
  ).length;
  const approvedLeavesCount = leaves.filter(
    (l) => l.status === "Approved"
  ).length;
  const rejectedLeavesCount = leaves.filter(
    (l) => l.status === "Rejected"
  ).length;

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((s) => {
      const matchesStatus = staffFilter === "all" || s.status === staffFilter;
      const matchesSearch =
        !q ||
        `${s.name} ${s.role} ${s.phone} ${s.email} ${s.loginId}`
          .toLowerCase()
          .includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [staff, search, staffFilter]);

  const filteredLeaves = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...leaves]
      .reverse()
      .filter((l) => {
        const matchesStatus =
          leaveFilter === "all" || l.status === leaveFilter;
        const name = staff.find((s) => s.id === l.staffId)?.name || "";
        const matchesSearch =
          !q ||
          `${name} ${l.batchName} ${l.reason}`.toLowerCase().includes(q);
        return matchesStatus && matchesSearch;
      });
  }, [leaves, leaveFilter, search, staff]);

  const filteredPayroll = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthPayroll.filter((p) => {
      const isPaid = p.paid >= p.payable && p.payable > 0;
      const matchesStatus =
        payrollFilter === "all" ||
        (payrollFilter === "paid" ? isPaid : !isPaid);
      const name = staff.find((s) => s.id === p.staffId)?.name || "";
      const matchesSearch =
        !q ||
        `${name} ${p.batchName} ${p.note}`.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [monthPayroll, payrollFilter, search, staff]);

  const activeDetail = useMemo(
    () => (detail ? staff.find((s) => s.id === detail.id) || detail : null),
    [detail, staff]
  );

  function setAttendanceStatus(staffId: string, status: "Present" | "Absent") {
    setAttendance((prev) => {
      const existing = prev.find((a) => a.staffId === staffId && a.date === date);
      if (existing) {
        return prev.map((a) => (a.id === existing.id ? { ...a, status } : a));
      }
      return [...prev, { id: uid(), staffId, date, status }];
    });
  }

  function openAddStaff() {
    setFormError("");
    setEditing(null);
    setStaffForm({
      name: "",
      role: "Teacher",
      phone: "",
      email: "",
      address: "",
      joiningDate: today(),
      qualification: "",
      status: "Active",
      loginId: makeStaffLoginId("STAFF", uid()),
      loginPassword: generateStaffPassword(),
      portalEnabled: true,
      batches: [{ batchName: "", monthlyAmount: 0 }],
    });
    setStaffModal(true);
  }

  function openEditStaff(s: Staff) {
    setFormError("");
    setEditing(s);
    setStaffForm({
      ...s,
      loginId: s.loginId || makeStaffLoginId(s.name, s.id),
      loginPassword: s.loginPassword || "",
      portalEnabled: s.portalEnabled !== false,
      batches: s.batches.length
        ? s.batches
        : [{ batchName: "", monthlyAmount: 0 }],
    });
    setStaffModal(true);
  }

  function submitStaff(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!staffForm.name.trim()) {
      setFormError("Staff name is required.");
      return;
    }

    const cleanBatches = staffForm.batches
      .filter((b) => b.batchName.trim())
      .map((b) => ({
        batchName: b.batchName.trim(),
        monthlyAmount: Math.max(0, Number(b.monthlyAmount) || 0),
      }));

    const finalLoginId =
      staffForm.loginId.trim() ||
      makeStaffLoginId(staffForm.name, editing?.id || uid());

    const duplicate = staff.some(
      (item) =>
        item.id !== editing?.id &&
        item.loginId?.toLowerCase() === finalLoginId.toLowerCase()
    );
    if (duplicate) {
      setFormError("This Staff Login ID already exists. Please use another ID.");
      return;
    }

    if (!staffForm.loginPassword.trim()) {
      setFormError("Set a password for this staff account.");
      return;
    }

    if (editing) {
      setStaff((prev) =>
        prev.map((s) =>
          s.id === editing.id
            ? {
                ...s,
                ...staffForm,
                name: staffForm.name.trim(),
                loginId: finalLoginId,
                portalEnabled: staffForm.portalEnabled,
                batches: cleanBatches,
                updatedAt: new Date().toISOString(),
              }
            : s
        )
      );
      toast.success(
        "Staff profile updated",
        `${staffForm.name.trim()} · ${finalLoginId}`
      );
    } else {
      const id = uid();
      const now = new Date().toISOString();
      setStaff((prev) => [
        ...prev,
        {
          id,
          ...staffForm,
          name: staffForm.name.trim(),
          loginId: finalLoginId,
          portalEnabled: staffForm.portalEnabled,
          batches: cleanBatches,
          createdAt: now,
          updatedAt: now,
        },
      ]);
      toast.success("Staff member added", `Login ID: ${finalLoginId}`);
    }
    setStaffModal(false);
  }

  async function deleteStaff(s: Staff) {
    const ok = await confirmAction({
      title: `Delete ${s.name}?`,
      description:
        "Their attendance, leave requests, and payroll history will also be removed.",
      confirmLabel: "Delete staff",
      tone: "danger",
    });
    if (!ok) return;

    setStaff((prev) => prev.filter((x) => x.id !== s.id));
    setAttendance((prev) => prev.filter((x) => x.staffId !== s.id));
    setLeaves((prev) => prev.filter((x) => x.staffId !== s.id));
    setPayroll((prev) => prev.filter((x) => x.staffId !== s.id));
    if (detail?.id === s.id) setDetail(null);
    toast.success("Staff member deleted", s.name);
  }

  function openLeaveSheet() {
    setFormError("");
    setLeaveForm({
      staffId: staff[0]?.id || "",
      from: today(),
      to: today(),
      batchName: "",
      reason: "",
    });
    setLeaveModal(true);
  }

  function submitLeave(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    const selected = staff.find((s) => s.id === leaveForm.staffId);
    if (!selected) {
      setFormError("Please select a staff member.");
      return;
    }
    const days = daysBetween(leaveForm.from, leaveForm.to);
    if (!days) {
      setFormError("End date must be on or after the start date.");
      return;
    }

    setLeaves((prev) => [
      ...prev,
      { id: uid(), ...leaveForm, days, status: "Pending" },
    ]);
    setLeaveModal(false);
    setLeaveForm({
      staffId: "",
      from: today(),
      to: today(),
      batchName: "",
      reason: "",
    });
    toast.success(
      "Leave request submitted",
      `${selected.name} · ${days} day(s)`
    );
  }

  function updateLeaveStatus(id: string, status: Leave["status"]) {
    setLeaves((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
    toast.success(`Leave ${status.toLowerCase()}`);
  }

  function openPayroll(p?: Payroll) {
    setFormError("");
    setEditingPayroll(p || null);
    setPayForm(
      p
        ? {
            staffId: p.staffId,
            month: p.month,
            batchName: p.batchName,
            payable: p.payable,
            paid: p.paid,
            paidDate: p.paidDate || today(),
            note: p.note,
          }
        : {
            staffId: "",
            month,
            batchName: "",
            payable: 0,
            paid: 0,
            paidDate: today(),
            note: "",
          }
    );
    setPayModal(true);
  }

  function submitPayroll(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!payForm.staffId || !payForm.batchName.trim()) {
      setFormError("Select a staff member and batch.");
      return;
    }

    const payable = Math.max(0, Number(payForm.payable) || 0);
    const paid = Math.min(Math.max(0, Number(payForm.paid) || 0), payable);
    const item: Payroll = {
      id: editingPayroll?.id || uid(),
      ...payForm,
      batchName: payForm.batchName.trim(),
      payable,
      paid,
    };

    setPayroll((prev) =>
      editingPayroll
        ? prev.map((p) => (p.id === item.id ? item : p))
        : [...prev, item]
    );
    setPayModal(false);
    toast.success(
      editingPayroll ? "Payroll record updated" : "Payroll record added",
      `${staffName(item.staffId)} · ${money(item.paid)} / ${money(item.payable)}`
    );
  }

  function addPayrollFromBatch(s: Staff, batch: BatchRate) {
    setFormError("");
    setPayForm({
      staffId: s.id,
      month,
      batchName: batch.batchName,
      payable: batch.monthlyAmount,
      paid: 0,
      paidDate: today(),
      note: "",
    });
    setEditingPayroll(null);
    setPayModal(true);
  }

  function staffName(id: string) {
    return staff.find((s) => s.id === id)?.name || "Deleted staff";
  }

  function staffAttendanceCount(id: string) {
    const rows = attendance.filter((a) => a.staffId === id);
    return {
      present: rows.filter((a) => a.status === "Present").length,
      absent: rows.filter((a) => a.status === "Absent").length,
      total: rows.length,
    };
  }

  function exportPayroll() {
    const rows = [
      [
        "Staff",
        "Month",
        "Batch",
        "Payable",
        "Paid",
        "Pending",
        "Payment Date",
        "Note",
      ],
      ...monthPayroll.map((p) => [
        staffName(p.staffId),
        p.month,
        p.batchName,
        p.payable,
        p.paid,
        p.payable - p.paid,
        p.paidDate,
        p.note,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8;" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `staff-payroll-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(
      "Payroll exported",
      `${monthPayroll.length} records saved to CSV`
    );
  }

  function handleRefresh() {
    setStaff(readStore(KEYS.staff, []));
    setAttendance(readStore(KEYS.attendance, []));
    setLeaves(readStore(KEYS.leaves, []));
    setPayroll(readStore(KEYS.payroll, []));
    toast.info("Staff & HR data refreshed");
  }

  async function copyValue(label: string, value: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      toast.success(`${label} copied`);
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      toast.info("Select and copy manually");
    }
  }

  const kpiItems: KpiItem[] = [
    {
      id: "staff",
      label: "Total staff",
      value: staff.length,
      hint: `${activeStaff.length} active · ${staff.length - activeStaff.length} inactive`,
      icon: <Users className="h-4 w-4" />,
      tone: "accent",
    },
    {
      id: "attendance",
      label: "Present today",
      value: `${presentToday}/${activeStaff.length}`,
      hint: `${absentToday} absent · ${onLeaveToday} on leave`,
      icon: <CalendarCheck className="h-4 w-4" />,
      tone: "success",
    },
    {
      id: "leaves",
      label: "Pending leaves",
      value: pendingLeavesCount,
      hint: `${approvedLeavesCount} approved · ${leaves.length} total`,
      icon: <CalendarDays className="h-4 w-4" />,
      tone: "warning",
    },
    {
      id: "payroll",
      label: `Payroll (${monthShortLabel(month)})`,
      value: money(payableTotal),
      hint: `Paid ${money(paidTotal)} · Due ${money(pendingTotal)}`,
      icon: <Wallet className="h-4 w-4" />,
      tone: pendingTotal > 0 ? "danger" : "default",
    },
  ];

  const tabs: TabOption<Tab>[] = [
    {
      id: "overview",
      label: "Overview",
      icon: <LayoutGrid className="h-4 w-4" />,
    },
    {
      id: "staff",
      label: "Staff Directory",
      count: staff.length,
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "leaves",
      label: "Leave Manager",
      count: leaves.length,
      icon: <CalendarDays className="h-4 w-4" />,
    },
    {
      id: "payroll",
      label: "Payroll",
      count: monthPayroll.length,
      icon: <Wallet className="h-4 w-4" />,
    },
  ];

  if (!ready) {
    return <AdminLoadingSkeleton variant="table" />;
  }

  const selectedPayStaff = staff.find((s) => s.id === payForm.staffId);
  const selectedPayBatches = selectedPayStaff?.batches || [];
  const batchPayrollEntries = activeStaff.flatMap((s) =>
    s.batches.map((b, idx) => ({ staff: s, batch: b, key: `${s.id}_${idx}` }))
  );

  return (
    <AdminWorkspace>
      {/* Top Flush Toolbar */}
      <PageToolbar
        title="Staff & HR"
        subtitle="Manage your team directory, daily attendance, leave approvals, and batch-wise payroll"
        actions={
          <>
            <ActionButton
              variant="secondary"
              onClick={handleRefresh}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              aria-label="Refresh Staff & HR"
            >
              <span className="hidden sm:inline">Refresh</span>
            </ActionButton>
            {tab === "leaves" ? (
              <ActionButton
                variant="primary"
                onClick={openLeaveSheet}
                icon={<Plus className="h-4 w-4" />}
              >
                Apply leave
              </ActionButton>
            ) : tab === "payroll" ? (
              <ActionButton
                variant="primary"
                onClick={() => openPayroll()}
                icon={<Plus className="h-4 w-4" />}
              >
                Add payment
              </ActionButton>
            ) : (
              <ActionButton
                variant="primary"
                onClick={openAddStaff}
                icon={<UserPlus className="h-4 w-4" />}
              >
                Add staff
              </ActionButton>
            )}
          </>
        }
      />

      {/* Flush 4-Metric HR KPI Strip */}
      <KpiStrip items={kpiItems} columns={4} />

      {/* Animated 4-Tab Navigation */}
      <UnderlineTabs
        tabs={tabs}
        active={tab}
        layoutId="staff-hr-workspace-tabs"
        onChange={(next) => {
          setTab(next);
          setSearch("");
        }}
      />

      {/* Tab Content */}
      <AdminTabPanel tabKey={tab} className="flex flex-1 flex-col">
        {/* ================================================================
            TAB 1: OVERVIEW (DAILY ATTENDANCE + LEAVES + PAYROLL SNAPSHOT)
            ================================================================ */}
        {tab === "overview" && (
          <div className="flex flex-1 flex-col divide-y divide-[var(--sa-border)]">
            {/* Daily Staff Attendance Quick-Marking Strip */}
            <section className="bg-[var(--sa-surface)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sa-border)] px-4 py-3 md:px-5">
                <div>
                  <h2 className="text-[15px] font-semibold text-[var(--sa-text)]">
                    Daily staff attendance
                  </h2>
                  <p className="text-[12px] text-[var(--sa-text-muted)]">
                    One-tap roll call saved automatically to each staff profile
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="sa-num hidden items-center gap-3 text-[12px] sm:flex">
                    <span style={{ color: "var(--sa-success)" }}>
                      {presentToday} present
                    </span>
                    <span style={{ color: "var(--sa-danger)" }}>
                      {absentToday} absent
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-[12px] font-medium text-[var(--sa-text-secondary)]">
                    <span>Date</span>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="sa-num h-[38px] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 text-[13px] text-[var(--sa-text)] outline-none focus:border-[var(--sa-accent)] md:h-[34px]"
                    />
                  </label>
                </div>
              </div>

              {activeStaff.length === 0 ? (
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="No active staff members yet"
                  description="Add teachers or administrative staff to start marking daily attendance."
                  action={
                    <ActionButton
                      variant="primary"
                      onClick={openAddStaff}
                      icon={<UserPlus className="h-4 w-4" />}
                    >
                      Add staff member
                    </ActionButton>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 divide-y divide-[var(--sa-border)] md:grid-cols-2 md:divide-y-0 xl:grid-cols-3">
                  {activeStaff.map((s) => {
                    const record = attendance.find(
                      (a) => a.staffId === s.id && a.date === date
                    );
                    const isPresent = record?.status === "Present";
                    const isAbsent = record?.status === "Absent";
                    return (
                      <article
                        key={s.id}
                        className="flex items-center justify-between gap-3 border-[var(--sa-border)] px-4 py-3 transition-colors hover:bg-[var(--sa-surface-hover)] md:border-b md:border-r md:px-5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setShowDetailPassword(false);
                            setDetail(s);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 border-0 bg-transparent p-0 text-left"
                        >
                          <StaffAvatar name={s.name} />
                          <div className="min-w-0">
                            <div className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                              {s.name}
                            </div>
                            <div className="truncate text-[12px] text-[var(--sa-text-muted)]">
                              {s.role}
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setAttendanceStatus(s.id, "Present")}
                            className={`inline-flex min-h-[44px] items-center gap-1 rounded-lg border px-2.5 text-[12.5px] font-medium transition-all active:scale-[0.98] md:min-h-[34px] ${
                              isPresent
                                ? "border-[var(--sa-success)] bg-[var(--sa-success)] text-white"
                                : "border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] hover:border-[var(--sa-success)]/50 hover:text-[var(--sa-success)]"
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Present</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAttendanceStatus(s.id, "Absent")}
                            className={`inline-flex min-h-[44px] items-center gap-1 rounded-lg border px-2.5 text-[12.5px] font-medium transition-all active:scale-[0.98] md:min-h-[34px] ${
                              isAbsent
                                ? "border-[var(--sa-danger)] bg-[var(--sa-danger)] text-white"
                                : "border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] hover:border-[var(--sa-danger)]/50 hover:text-[var(--sa-danger)]"
                            }`}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Absent</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Bottom Split: Recent Leave Requests + Payroll Snapshot */}
            <div className="grid flex-1 grid-cols-1 divide-y divide-[var(--sa-border)] bg-[var(--sa-surface)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              {/* Left 7 cols: Recent Leave Requests */}
              <section className="flex flex-col lg:col-span-7">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--sa-border)] px-4 py-3 md:px-5">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[var(--sa-text)]">
                      Recent leave requests
                    </h2>
                    <p className="text-[12px] text-[var(--sa-text-muted)]">
                      Review and approve pending staff leave applications
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("leaves")}
                    className="inline-flex min-h-[32px] items-center gap-1 border-0 bg-transparent px-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:text-[var(--sa-accent)]"
                  >
                    <span>View all</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {leaves.length > 0 ? (
                  <div className="divide-y divide-[var(--sa-border)]">
                    {leaves
                      .slice(-5)
                      .reverse()
                      .map((l) => (
                        <div
                          key={l.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--sa-surface-hover)] md:px-5"
                        >
                          <div className="min-w-0">
                            <div className="text-[13.5px] font-medium text-[var(--sa-text)]">
                              {staffName(l.staffId)}
                            </div>
                            <div className="sa-num mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                              {l.from} to {l.to} ({l.days}d) ·{" "}
                              {l.batchName || "General"}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {l.status === "Pending" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateLeaveStatus(l.id, "Approved")
                                  }
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--sa-success)]/40 bg-[var(--sa-success-soft)] px-2.5 text-[12px] font-medium text-[var(--sa-success)] transition-colors hover:bg-[var(--sa-success)] hover:text-white md:min-h-[30px]"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateLeaveStatus(l.id, "Rejected")
                                  }
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--sa-danger)]/40 bg-[var(--sa-danger-soft)] px-2.5 text-[12px] font-medium text-[var(--sa-danger)] transition-colors hover:bg-[var(--sa-danger)] hover:text-white md:min-h-[30px]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                  Reject
                                </button>
                              </>
                            ) : (
                              <StatusIndicator
                                label={l.status}
                                tone={leaveTone(l.status)}
                              />
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <EmptyState
                    icon={<CalendarDays className="h-5 w-5" />}
                    title="No leave requests yet"
                    description="Submitted staff leave requests will appear here for quick approval."
                    action={
                      <ActionButton
                        variant="secondary"
                        onClick={openLeaveSheet}
                        icon={<Plus className="h-3.5 w-3.5" />}
                      >
                        Apply leave
                      </ActionButton>
                    }
                  />
                )}
              </section>

              {/* Right 5 cols: Payroll Snapshot */}
              <section className="flex flex-col justify-between p-4 md:p-5 lg:col-span-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[var(--sa-text)]">
                        Payroll snapshot
                      </h2>
                      <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                        {monthLabel(month)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("payroll")}
                      className="inline-flex min-h-[32px] items-center gap-1 border-0 bg-transparent px-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:text-[var(--sa-accent)]"
                    >
                      <span>Open payroll</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between">
                    <span className="text-[12.5px] text-[var(--sa-text-muted)]">
                      Disbursement progress
                    </span>
                    <span className="sa-num text-[18px] font-bold text-[var(--sa-text)]">
                      {payCompletionPct}%
                    </span>
                  </div>

                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--sa-surface-subtle)]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${payCompletionPct}%` }}
                      transition={{ duration: 0.45, ease: SA_EASE }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: "var(--sa-accent)" }}
                    />
                  </div>

                  <dl className="mt-5 space-y-2.5 text-[13.5px]">
                    <div className="flex items-center justify-between">
                      <dt className="text-[var(--sa-text-muted)]">
                        Total monthly payable
                      </dt>
                      <dd className="sa-num font-semibold text-[var(--sa-text)]">
                        {money(payableTotal)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-[var(--sa-text-muted)]">
                        Amount paid
                      </dt>
                      <dd
                        className="sa-num font-semibold"
                        style={{ color: "var(--sa-success)" }}
                      >
                        {money(paidTotal)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-t border-[var(--sa-border)] pt-2.5">
                      <dt className="text-[var(--sa-text-muted)]">
                        Pending balance
                      </dt>
                      <dd
                        className="sa-num font-semibold"
                        style={{
                          color:
                            pendingTotal > 0
                              ? "var(--sa-danger)"
                              : "var(--sa-text-muted)",
                        }}
                      >
                        {money(pendingTotal)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--sa-border)] pt-3.5">
                  <span className="sa-num text-[12px] text-[var(--sa-text-muted)]">
                    {monthPayroll.length} payroll record(s)
                  </span>
                  <ActionButton
                    variant="secondary"
                    onClick={() => openPayroll()}
                    icon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Add payment
                  </ActionButton>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ================================================================
            TAB 2: STAFF DIRECTORY
            ================================================================ */}
        {tab === "staff" && (
          <div className="flex flex-1 flex-col bg-[var(--sa-surface)]">
            <FilterBar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search name, role, phone, email, or Login ID..."
              filters={
                <SegmentedTabs
                  layoutId="staff-status-filter"
                  value={staffFilter}
                  onChange={setStaffFilter}
                  options={[
                    { id: "all", label: "All", count: staff.length },
                    {
                      id: "Active",
                      label: "Active",
                      count: activeStaff.length,
                    },
                    {
                      id: "Inactive",
                      label: "Inactive",
                      count: staff.length - activeStaff.length,
                    },
                  ]}
                />
              }
              rightSlot={
                <span className="sa-num">
                  {filteredStaff.length} of {staff.length} staff
                </span>
              }
            />

            {filteredStaff.length === 0 ? (
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No staff members found"
                description={
                  search || staffFilter !== "all"
                    ? "Try adjusting your search or status filter."
                    : "Add your first teacher or team member to configure portal access and payroll."
                }
                action={
                  search || staffFilter !== "all" ? (
                    <ActionButton
                      variant="secondary"
                      onClick={() => {
                        setSearch("");
                        setStaffFilter("all");
                      }}
                    >
                      Clear filters
                    </ActionButton>
                  ) : (
                    <ActionButton
                      variant="primary"
                      onClick={openAddStaff}
                      icon={<UserPlus className="h-4 w-4" />}
                    >
                      Add staff member
                    </ActionButton>
                  )
                }
              />
            ) : (
              <>
                {/* Desktop Full-Width Directory Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                        <th className="px-5 py-3">Staff member</th>
                        <th className="px-4 py-3">Contact</th>
                        <th className="px-4 py-3">Portal ID</th>
                        <th className="px-4 py-3 text-right">Attendance</th>
                        <th className="px-4 py-3 text-right">Batches / Rate</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
                      {filteredStaff.map((s) => {
                        const counts = staffAttendanceCount(s.id);
                        const assigned = s.batches.reduce(
                          (sum, b) => sum + b.monthlyAmount,
                          0
                        );
                        return (
                          <tr
                            key={s.id}
                            className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                          >
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                <StaffAvatar name={s.name} />
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setShowDetailPassword(false);
                                      setDetail(s);
                                    }}
                                    className="truncate border-0 bg-transparent p-0 text-left font-semibold text-[var(--sa-text)] hover:text-[var(--sa-accent)]"
                                  >
                                    {s.name}
                                  </button>
                                  <div className="text-[12px] text-[var(--sa-text-muted)]">
                                    {s.role}
                                    {s.qualification
                                      ? ` · ${s.qualification}`
                                      : ""}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="sa-num text-[12.5px] text-[var(--sa-text)]">
                                {s.phone || "—"}
                              </div>
                              <div className="max-w-[200px] truncate text-[12px] text-[var(--sa-text-muted)]">
                                {s.email || "No email"}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="sa-num text-[12.5px] font-medium text-[var(--sa-text)]">
                                {s.loginId || "Not generated"}
                              </div>
                              <div className="text-[11.5px] text-[var(--sa-text-muted)]">
                                Portal{" "}
                                {s.portalEnabled !== false
                                  ? "enabled"
                                  : "disabled"}
                              </div>
                            </td>
                            <td className="sa-num px-4 py-3 text-right">
                              <div className="font-medium text-[var(--sa-text)]">
                                {counts.present} present
                              </div>
                              <div className="text-[11.5px] text-[var(--sa-text-muted)]">
                                {counts.total} marked
                              </div>
                            </td>
                            <td className="sa-num px-4 py-3 text-right">
                              <div className="font-semibold text-[var(--sa-text)]">
                                {money(assigned)}
                              </div>
                              <div className="text-[11.5px] text-[var(--sa-text-muted)]">
                                {s.batches.length} batch
                                {s.batches.length === 1 ? "" : "es"}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <StatusIndicator
                                label={s.status}
                                tone={
                                  s.status === "Active" ? "success" : "neutral"
                                }
                              />
                            </td>
                            <td className="px-5 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <ActionButton
                                  variant="secondary"
                                  onClick={() => {
                                    setShowDetailPassword(false);
                                    setDetail(s);
                                  }}
                                  icon={<Eye className="h-3.5 w-3.5" />}
                                  className="px-2.5 text-[12px]"
                                >
                                  Profile
                                </ActionButton>
                                <button
                                  type="button"
                                  onClick={() => openEditStaff(s)}
                                  title="Edit staff"
                                  aria-label={`Edit ${s.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteStaff(s)}
                                  title="Delete staff"
                                  aria-label={`Delete ${s.name}`}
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

                {/* Mobile Full-Bleed Staff Cards */}
                <div className="divide-y divide-[var(--sa-border)] md:hidden">
                  {filteredStaff.map((s) => {
                    const counts = staffAttendanceCount(s.id);
                    const assigned = s.batches.reduce(
                      (sum, b) => sum + b.monthlyAmount,
                      0
                    );
                    return (
                      <article key={s.id} className="space-y-3 px-4 py-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-3">
                            <StaffAvatar name={s.name} />
                            <div className="min-w-0">
                              <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                                {s.name}
                              </h3>
                              <p className="truncate text-[12px] text-[var(--sa-text-muted)]">
                                {s.role} ·{" "}
                                <span className="sa-num">{s.loginId}</span>
                              </p>
                            </div>
                          </div>
                          <StatusIndicator
                            label={s.status}
                            tone={s.status === "Active" ? "success" : "neutral"}
                          />
                        </div>

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[var(--sa-text-secondary)]">
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                            <span className="sa-num">
                              {s.phone || "No phone"}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Mail className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                            <span className="truncate">
                              {s.email || "No email"}
                            </span>
                          </span>
                        </div>

                        <div className="grid grid-cols-3 divide-x divide-[var(--sa-border)] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60">
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Present
                            </div>
                            <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                              {counts.present}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Batches
                            </div>
                            <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                              {s.batches.length}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Monthly
                            </div>
                            <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                              {money(assigned)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <ActionButton
                            variant="secondary"
                            onClick={() => {
                              setShowDetailPassword(false);
                              setDetail(s);
                            }}
                            icon={<Eye className="h-4 w-4" />}
                            className="min-h-[44px] flex-1"
                          >
                            View profile
                          </ActionButton>
                          <ActionButton
                            variant="secondary"
                            onClick={() => openEditStaff(s)}
                            aria-label={`Edit ${s.name}`}
                            className="min-h-[44px] min-w-[44px] px-0"
                          >
                            <Pencil className="h-4 w-4" />
                          </ActionButton>
                          <ActionButton
                            variant="secondary"
                            onClick={() => deleteStaff(s)}
                            aria-label={`Delete ${s.name}`}
                            className="min-h-[44px] min-w-[44px] px-0 text-[var(--sa-danger)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </ActionButton>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* ================================================================
            TAB 3: LEAVE MANAGER
            ================================================================ */}
        {tab === "leaves" && (
          <div className="flex flex-1 flex-col divide-y divide-[var(--sa-border)] bg-[var(--sa-surface)]">
            <FilterBar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search staff member, batch, or leave reason..."
              filters={
                <SegmentedTabs
                  layoutId="staff-leave-filter"
                  value={leaveFilter}
                  onChange={setLeaveFilter}
                  options={[
                    { id: "all", label: "All", count: leaves.length },
                    {
                      id: "Pending",
                      label: "Pending",
                      count: pendingLeavesCount,
                    },
                    {
                      id: "Approved",
                      label: "Approved",
                      count: approvedLeavesCount,
                    },
                    {
                      id: "Rejected",
                      label: "Rejected",
                      count: rejectedLeavesCount,
                    },
                  ]}
                />
              }
              rightSlot={
                <span className="sa-num">{filteredLeaves.length} requests</span>
              }
            />

            {filteredLeaves.length === 0 ? (
              <EmptyState
                icon={<CalendarDays className="h-5 w-5" />}
                title="No leave requests found"
                description={
                  search || leaveFilter !== "all"
                    ? "Try switching the status filter or clearing your search."
                    : "Record or review staff leave applications here."
                }
                action={
                  <ActionButton
                    variant="primary"
                    onClick={openLeaveSheet}
                    icon={<Plus className="h-4 w-4" />}
                  >
                    Apply leave
                  </ActionButton>
                }
              />
            ) : (
              <>
                {/* Desktop Leaves Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                        <th className="px-5 py-3">Staff</th>
                        <th className="px-4 py-3">Leave dates</th>
                        <th className="px-4 py-3 text-right">Days</th>
                        <th className="px-4 py-3">Batch</th>
                        <th className="px-4 py-3">Reason</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
                      {filteredLeaves.map((l) => (
                        <tr
                          key={l.id}
                          className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                        >
                          <td className="px-5 py-3 font-medium text-[var(--sa-text)]">
                            {staffName(l.staffId)}
                          </td>
                          <td className="sa-num px-4 py-3 text-[12.5px] text-[var(--sa-text-secondary)]">
                            {l.from} – {l.to}
                          </td>
                          <td className="sa-num px-4 py-3 text-right font-semibold text-[var(--sa-text)]">
                            {l.days}
                          </td>
                          <td className="px-4 py-3 text-[var(--sa-text-secondary)]">
                            {l.batchName || "—"}
                          </td>
                          <td className="max-w-[260px] truncate px-4 py-3 text-[var(--sa-text-secondary)]">
                            {l.reason || "—"}
                          </td>
                          <td className="px-4 py-3">
                            <StatusIndicator
                              label={l.status}
                              tone={leaveTone(l.status)}
                            />
                          </td>
                          <td className="px-5 py-3 text-right">
                            {l.status === "Pending" ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateLeaveStatus(l.id, "Approved")
                                  }
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--sa-success)]/40 bg-[var(--sa-success-soft)] px-2.5 text-[12px] font-medium text-[var(--sa-success)] transition-colors hover:bg-[var(--sa-success)] hover:text-white"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateLeaveStatus(l.id, "Rejected")
                                  }
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--sa-danger)]/40 bg-[var(--sa-danger-soft)] px-2.5 text-[12px] font-medium text-[var(--sa-danger)] transition-colors hover:bg-[var(--sa-danger)] hover:text-white"
                                >
                                  <X className="h-3.5 w-3.5" />
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[12px] text-[var(--sa-text-muted)]">
                                Reviewed
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Leave Cards */}
                <div className="divide-y divide-[var(--sa-border)] md:hidden">
                  {filteredLeaves.map((l) => (
                    <article key={l.id} className="space-y-2.5 px-4 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-[14px] font-semibold text-[var(--sa-text)]">
                            {staffName(l.staffId)}
                          </h3>
                          <p className="sa-num mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                            {l.from} – {l.to} ({l.days} day
                            {l.days === 1 ? "" : "s"})
                          </p>
                        </div>
                        <StatusIndicator
                          label={l.status}
                          tone={leaveTone(l.status)}
                        />
                      </div>
                      <p className="text-[12.5px] text-[var(--sa-text-secondary)]">
                        {l.batchName ? `${l.batchName} · ` : ""}
                        {l.reason || "No reason specified"}
                      </p>
                      {l.status === "Pending" && (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => updateLeaveStatus(l.id, "Approved")}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--sa-success)]/40 bg-[var(--sa-success-soft)] text-[13px] font-medium text-[var(--sa-success)]"
                          >
                            <Check className="h-4 w-4" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => updateLeaveStatus(l.id, "Rejected")}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--sa-danger)]/40 bg-[var(--sa-danger-soft)] text-[13px] font-medium text-[var(--sa-danger)]"
                          >
                            <X className="h-4 w-4" />
                            Reject
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}

            {/* Staff-wise Leave Summary */}
            {staff.length > 0 && (
              <section>
                <div className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/50 px-4 py-2.5 md:px-5">
                  <h3 className="text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                    Staff-wise leave summary
                  </h3>
                </div>
                <div className="grid grid-cols-1 divide-y divide-[var(--sa-border)] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
                  {staff.map((s) => {
                    const rows = leaves.filter((l) => l.staffId === s.id);
                    const totalDays = rows.reduce((n, l) => n + l.days, 0);
                    const approvedDays = rows
                      .filter((l) => l.status === "Approved")
                      .reduce((n, l) => n + l.days, 0);
                    const pendingCount = rows.filter(
                      (l) => l.status === "Pending"
                    ).length;

                    return (
                      <div
                        key={s.id}
                        className="flex flex-col gap-1 border-[var(--sa-border)] px-4 py-3 sm:border-b sm:border-r md:px-5"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                            {s.name}
                          </span>
                          <span className="sa-num shrink-0 text-[12.5px] font-semibold text-[var(--sa-text)]">
                            {totalDays}d
                          </span>
                        </div>
                        <span className="text-[12px] text-[var(--sa-text-muted)]">
                          {approvedDays} approved · {pendingCount} pending
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}

        {/* ================================================================
            TAB 4: BATCH-WISE PAYROLL
            ================================================================ */}
        {tab === "payroll" && (
          <div className="flex flex-1 flex-col divide-y divide-[var(--sa-border)] bg-[var(--sa-surface)]">
            <FilterBar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search teacher, batch, or note..."
              filters={
                <>
                  <label className="inline-flex items-center gap-2 text-[12px] font-medium text-[var(--sa-text-secondary)]">
                    <span className="hidden sm:inline">Month</span>
                    <input
                      type="month"
                      value={month}
                      onChange={(e) => setMonth(e.target.value)}
                      className="sa-num h-[40px] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 text-[13px] text-[var(--sa-text)] outline-none focus:border-[var(--sa-accent)] md:h-[36px]"
                    />
                  </label>
                  <SegmentedTabs
                    layoutId="staff-payroll-filter"
                    value={payrollFilter}
                    onChange={setPayrollFilter}
                    options={[
                      { id: "all", label: "All", count: monthPayroll.length },
                      {
                        id: "paid",
                        label: "Paid",
                        count: monthPayroll.filter(
                          (p) => p.paid >= p.payable && p.payable > 0
                        ).length,
                      },
                      {
                        id: "pending",
                        label: "Pending",
                        count: monthPayroll.filter(
                          (p) => p.paid < p.payable || p.payable === 0
                        ).length,
                      },
                    ]}
                  />
                </>
              }
              rightSlot={
                <ActionButton
                  variant="secondary"
                  onClick={exportPayroll}
                  icon={<Download className="h-3.5 w-3.5" />}
                >
                  Export CSV
                </ActionButton>
              }
            />

            {/* Month Totals Summary Strip */}
            <div className="grid grid-cols-2 bg-[var(--sa-surface-subtle)]/40 md:grid-cols-4">
              <div className="flex items-baseline justify-between gap-2 border-b border-r border-[var(--sa-border)] px-4 py-2.5 md:border-b-0 md:px-5">
                <span className="text-[12px] text-[var(--sa-text-muted)]">
                  Total payable
                </span>
                <span className="sa-num text-[13.5px] font-semibold text-[var(--sa-text)]">
                  {money(payableTotal)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 border-b border-[var(--sa-border)] px-4 py-2.5 md:border-b-0 md:border-r md:px-5">
                <span className="text-[12px] text-[var(--sa-text-muted)]">
                  Paid amount
                </span>
                <span
                  className="sa-num text-[13.5px] font-semibold"
                  style={{ color: "var(--sa-success)" }}
                >
                  {money(paidTotal)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 border-r border-[var(--sa-border)] px-4 py-2.5 md:px-5">
                <span className="text-[12px] text-[var(--sa-text-muted)]">
                  Pending balance
                </span>
                <span
                  className="sa-num text-[13.5px] font-semibold"
                  style={{
                    color:
                      pendingTotal > 0
                        ? "var(--sa-danger)"
                        : "var(--sa-text-muted)",
                  }}
                >
                  {money(pendingTotal)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 px-4 py-2.5 md:px-5">
                <span className="text-[12px] text-[var(--sa-text-muted)]">
                  {monthShortLabel(month)}
                </span>
                <span className="sa-num text-[13.5px] font-semibold text-[var(--sa-text)]">
                  {monthPayroll.length} records
                </span>
              </div>
            </div>

            {filteredPayroll.length === 0 ? (
              <EmptyState
                icon={<Wallet className="h-5 w-5" />}
                title={`No payroll records for ${monthLabel(month)}`}
                description="Add a payment record manually or create one directly from the batch salary rates below."
                action={
                  <ActionButton
                    variant="primary"
                    onClick={() => openPayroll()}
                    icon={<Plus className="h-4 w-4" />}
                  >
                    Add payment record
                  </ActionButton>
                }
              />
            ) : (
              <>
                {/* Desktop Payroll Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                        <th className="px-5 py-3">Teacher / Staff</th>
                        <th className="px-4 py-3">Batch</th>
                        <th className="px-4 py-3 text-right">Monthly payable</th>
                        <th className="px-4 py-3 text-right">Paid</th>
                        <th className="px-4 py-3 text-right">Pending</th>
                        <th className="px-4 py-3">Payment date</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
                      {filteredPayroll.map((p) => {
                        const pending = Math.max(0, p.payable - p.paid);
                        const status =
                          pending === 0
                            ? "Paid"
                            : p.paid > 0
                              ? "Partial"
                              : "Pending";
                        const tone =
                          pending === 0
                            ? "success"
                            : p.paid > 0
                              ? "info"
                              : "warning";

                        return (
                          <tr
                            key={p.id}
                            className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                          >
                            <td className="px-5 py-3">
                              <div className="font-medium text-[var(--sa-text)]">
                                {staffName(p.staffId)}
                              </div>
                              {p.note && (
                                <div className="max-w-[220px] truncate text-[12px] text-[var(--sa-text-muted)]">
                                  {p.note}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-[var(--sa-text-secondary)]">
                              {p.batchName}
                            </td>
                            <td className="sa-num px-4 py-3 text-right font-medium text-[var(--sa-text)]">
                              {money(p.payable)}
                            </td>
                            <td
                              className="sa-num px-4 py-3 text-right font-medium"
                              style={{ color: "var(--sa-success)" }}
                            >
                              {money(p.paid)}
                            </td>
                            <td
                              className="sa-num px-4 py-3 text-right font-semibold"
                              style={{
                                color:
                                  pending > 0
                                    ? "var(--sa-danger)"
                                    : "var(--sa-text-muted)",
                              }}
                            >
                              {money(pending)}
                            </td>
                            <td className="sa-num px-4 py-3 text-[12.5px] text-[var(--sa-text-secondary)]">
                              {p.paidDate || "—"}
                            </td>
                            <td className="px-4 py-3">
                              <StatusIndicator label={status} tone={tone} />
                            </td>
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => openPayroll(p)}
                                title="Edit payment"
                                aria-label={`Edit payroll for ${staffName(p.staffId)}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Payroll Cards */}
                <div className="divide-y divide-[var(--sa-border)] md:hidden">
                  {filteredPayroll.map((p) => {
                    const pending = Math.max(0, p.payable - p.paid);
                    const status =
                      pending === 0
                        ? "Paid"
                        : p.paid > 0
                          ? "Partial"
                          : "Pending";
                    const tone =
                      pending === 0
                        ? "success"
                        : p.paid > 0
                          ? "info"
                          : "warning";

                    return (
                      <article key={p.id} className="space-y-3 px-4 py-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                              {staffName(p.staffId)}
                            </h3>
                            <p className="mt-0.5 truncate text-[12px] text-[var(--sa-text-muted)]">
                              {p.batchName}
                              {p.note ? ` · ${p.note}` : ""}
                            </p>
                          </div>
                          <StatusIndicator label={status} tone={tone} />
                        </div>

                        <div className="grid grid-cols-3 divide-x divide-[var(--sa-border)] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60">
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Payable
                            </div>
                            <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                              {money(p.payable)}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Paid
                            </div>
                            <div
                              className="sa-num text-[13px] font-semibold"
                              style={{ color: "var(--sa-success)" }}
                            >
                              {money(p.paid)}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Pending
                            </div>
                            <div
                              className="sa-num text-[13px] font-semibold"
                              style={{
                                color:
                                  pending > 0
                                    ? "var(--sa-danger)"
                                    : "var(--sa-text-muted)",
                              }}
                            >
                              {money(pending)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="sa-num text-[12px] text-[var(--sa-text-muted)]">
                            {p.paidDate ? `Paid ${p.paidDate}` : "Unpaid"}
                          </span>
                          <ActionButton
                            variant="secondary"
                            onClick={() => openPayroll(p)}
                            icon={<Pencil className="h-3.5 w-3.5" />}
                            className="min-h-[44px] px-3"
                          >
                            Edit
                          </ActionButton>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}

            {/* Staff Batch Salary Setup */}
            <section>
              <div className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/50 px-4 py-3 md:px-5">
                <h3 className="text-[14px] font-semibold text-[var(--sa-text)]">
                  Staff batch salary setup
                </h3>
                <p className="text-[12px] text-[var(--sa-text-muted)]">
                  Generate a {monthLabel(month)} payroll entry using each
                  teacher&apos;s agreed monthly batch rate
                </p>
              </div>
              {batchPayrollEntries.length === 0 ? (
                <EmptyState
                  icon={<Wallet className="h-5 w-5" />}
                  title="No batch salary rates configured"
                  description="Assign teaching batches and monthly rates inside a staff profile to generate payroll in one click."
                />
              ) : (
                <div className="grid grid-cols-1 divide-y divide-[var(--sa-border)] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
                  {batchPayrollEntries.map(({ staff: s, batch: b, key }) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-3 border-[var(--sa-border)] px-4 py-3 transition-colors hover:bg-[var(--sa-surface-hover)] sm:border-b sm:border-r md:px-5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                          {s.name}
                        </div>
                        <div className="truncate text-[12px] text-[var(--sa-text-muted)]">
                          {b.batchName}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <div className="text-right">
                          <div className="sa-num text-[13.5px] font-semibold text-[var(--sa-text)]">
                            {money(b.monthlyAmount)}
                          </div>
                          <div className="text-[11px] text-[var(--sa-text-muted)]">
                            / month
                          </div>
                        </div>
                        <ActionButton
                          variant="secondary"
                          onClick={() => addPayrollFromBatch(s, b)}
                          className="px-2.5 text-[12px]"
                        >
                          Create
                        </ActionButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </AdminTabPanel>

      {/* ==================================================================
          SHEET 1: STAFF PROFILE & PORTAL CREDENTIALS DRAWER
          ================================================================== */}
      <AdaptiveSheet
        open={Boolean(activeDetail)}
        onClose={() => setDetail(null)}
        title={activeDetail?.name || "Staff profile"}
        subtitle={
          activeDetail
            ? `${activeDetail.role} · Joined ${activeDetail.joiningDate || "—"}`
            : undefined
        }
        width="lg"
        footer={
          activeDetail && (
            <div className="flex items-center justify-between gap-2">
              <ActionButton
                variant="secondary"
                onClick={() => deleteStaff(activeDetail)}
                icon={<Trash2 className="h-3.5 w-3.5" />}
                className="text-[var(--sa-danger)]"
              >
                Delete
              </ActionButton>
              <div className="flex items-center gap-2">
                <ActionButton
                  variant="secondary"
                  onClick={() => setDetail(null)}
                >
                  Close
                </ActionButton>
                <ActionButton
                  variant="primary"
                  onClick={() => {
                    const target = activeDetail;
                    setDetail(null);
                    openEditStaff(target);
                  }}
                  icon={<Pencil className="h-3.5 w-3.5" />}
                >
                  Edit profile
                </ActionButton>
              </div>
            </div>
          )
        }
      >
        {activeDetail && (() => {
          const counts = staffAttendanceCount(activeDetail.id);
          const pct = counts.total
            ? Math.round((counts.present / counts.total) * 100)
            : 0;
          const staffLeaves = leaves.filter(
            (l) => l.staffId === activeDetail.id
          );

          return (
            <div className="space-y-5">
              {/* Identity Header */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60 p-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  <StaffAvatar name={activeDetail.name} size="lg" />
                  <div className="min-w-0">
                    <h3 className="truncate text-[16px] font-semibold text-[var(--sa-text)]">
                      {activeDetail.name}
                    </h3>
                    <p className="text-[12.5px] text-[var(--sa-text-muted)]">
                      {activeDetail.role} · Joined{" "}
                      <span className="sa-num">
                        {activeDetail.joiningDate || "—"}
                      </span>
                    </p>
                  </div>
                </div>
                <StatusIndicator
                  label={activeDetail.status}
                  tone={activeDetail.status === "Active" ? "success" : "neutral"}
                />
              </div>

              {/* Staff Portal Credentials Card */}
              <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--sa-text)]">
                    <KeyRound className="h-4 w-4 text-[var(--sa-accent)]" />
                    <span>Staff portal credentials</span>
                  </div>
                  <StatusIndicator
                    label={
                      activeDetail.portalEnabled !== false
                        ? "Portal enabled"
                        : "Portal disabled"
                    }
                    tone={
                      activeDetail.portalEnabled !== false
                        ? "success"
                        : "neutral"
                    }
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-[11px] text-[var(--sa-text-muted)]">
                        Login ID
                      </div>
                      <div className="sa-num truncate text-[13px] font-semibold text-[var(--sa-text)]">
                        {activeDetail.loginId || "Not generated"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyValue("Login ID", activeDetail.loginId)
                      }
                      aria-label="Copy Login ID"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-[var(--sa-text-muted)] hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                    >
                      {copiedField === "Login ID" ? (
                        <Check className="h-4 w-4 text-[var(--sa-success)]" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-[11px] text-[var(--sa-text-muted)]">
                        Password
                      </div>
                      <div className="sa-num truncate text-[13px] font-semibold text-[var(--sa-text)]">
                        {showDetailPassword
                          ? activeDetail.loginPassword || "—"
                          : "••••••••••"}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setShowDetailPassword((v) => !v)}
                        aria-label={
                          showDetailPassword ? "Hide password" : "Show password"
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-md border-0 bg-transparent text-[var(--sa-text-muted)] hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                      >
                        {showDetailPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyValue("Password", activeDetail.loginPassword)
                        }
                        aria-label="Copy password"
                        className="flex h-8 w-8 items-center justify-center rounded-md border-0 bg-transparent text-[var(--sa-text-muted)] hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                      >
                        {copiedField === "Password" ? (
                          <Check className="h-4 w-4 text-[var(--sa-success)]" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Contact & Bio Details */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ProfileInfoItem
                  icon={<Phone className="h-4 w-4" />}
                  label="Phone"
                  value={activeDetail.phone}
                  mono
                />
                <ProfileInfoItem
                  icon={<Mail className="h-4 w-4" />}
                  label="Email"
                  value={activeDetail.email}
                />
                <ProfileInfoItem
                  icon={<GraduationCap className="h-4 w-4" />}
                  label="Qualification"
                  value={activeDetail.qualification}
                />
                <ProfileInfoItem
                  icon={<Building2 className="h-4 w-4" />}
                  label="Address"
                  value={activeDetail.address}
                />
              </div>

              {/* Attendance Summary */}
              <div>
                <h4 className="mb-2.5 text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                  Attendance summary
                </h4>
                <div className="grid grid-cols-2 divide-x divide-[var(--sa-border)] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/50 sm:grid-cols-4">
                  <div className="border-b border-[var(--sa-border)] px-3 py-2.5 sm:border-b-0">
                    <div className="text-[11px] text-[var(--sa-text-muted)]">
                      Days marked
                    </div>
                    <div className="sa-num text-[16px] font-bold text-[var(--sa-text)]">
                      {counts.total}
                    </div>
                  </div>
                  <div className="border-b border-[var(--sa-border)] px-3 py-2.5 sm:border-b-0">
                    <div className="text-[11px] text-[var(--sa-text-muted)]">
                      Present
                    </div>
                    <div
                      className="sa-num text-[16px] font-bold"
                      style={{ color: "var(--sa-success)" }}
                    >
                      {counts.present}
                    </div>
                  </div>
                  <div className="px-3 py-2.5">
                    <div className="text-[11px] text-[var(--sa-text-muted)]">
                      Absent
                    </div>
                    <div
                      className="sa-num text-[16px] font-bold"
                      style={{ color: "var(--sa-danger)" }}
                    >
                      {counts.absent}
                    </div>
                  </div>
                  <div className="px-3 py-2.5">
                    <div className="text-[11px] text-[var(--sa-text-muted)]">
                      Attendance
                    </div>
                    <div className="sa-num text-[16px] font-bold text-[var(--sa-accent)]">
                      {pct}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Assigned Batches & Monthly Payroll */}
              <div>
                <h4 className="mb-2.5 text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                  Assigned batches ({monthShortLabel(month)})
                </h4>
                {activeDetail.batches.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg border border-[var(--sa-border)]">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 text-[11px] font-semibold uppercase text-[var(--sa-text-muted)]">
                          <th className="px-3 py-2">Batch</th>
                          <th className="px-3 py-2 text-right">Monthly</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2 text-right">Paid</th>
                          <th className="px-3 py-2 text-right">Pending</th>
                          <th className="px-3 py-2 text-right" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--sa-border)]">
                        {activeDetail.batches.map((b, i) => {
                          const p = payroll.find(
                            (x) =>
                              x.staffId === activeDetail.id &&
                              x.month === month &&
                              x.batchName === b.batchName
                          );
                          const statusText = p
                            ? p.paid >= p.payable
                              ? "Paid"
                              : p.paid > 0
                                ? "Partial"
                                : "Pending"
                            : "Not created";
                          const statusTone = p
                            ? p.paid >= p.payable
                              ? "success"
                              : p.paid > 0
                                ? "info"
                                : "warning"
                            : "neutral";
                          const pendingAmt = Math.max(
                            0,
                            (p?.payable ?? b.monthlyAmount) - (p?.paid || 0)
                          );

                          return (
                            <tr key={i}>
                              <td className="px-3 py-2.5 font-medium text-[var(--sa-text)]">
                                {b.batchName}
                              </td>
                              <td className="sa-num px-3 py-2.5 text-right">
                                {money(b.monthlyAmount)}
                              </td>
                              <td className="px-3 py-2.5">
                                <StatusIndicator
                                  label={statusText}
                                  tone={statusTone}
                                />
                              </td>
                              <td
                                className="sa-num px-3 py-2.5 text-right"
                                style={{ color: "var(--sa-success)" }}
                              >
                                {money(p?.paid || 0)}
                              </td>
                              <td className="sa-num px-3 py-2.5 text-right">
                                {money(pendingAmt)}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <ActionButton
                                  variant="secondary"
                                  onClick={() =>
                                    addPayrollFromBatch(activeDetail, b)
                                  }
                                  className="min-h-[30px] px-2 text-[12px]"
                                >
                                  Create
                                </ActionButton>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-[var(--sa-border)] px-3 py-4 text-center text-[12.5px] text-[var(--sa-text-muted)]">
                    No teaching batches assigned yet.
                  </p>
                )}
              </div>

              {/* Leave History */}
              <div>
                <h4 className="mb-2.5 text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                  Leave history ({staffLeaves.length})
                </h4>
                {staffLeaves.length > 0 ? (
                  <div className="divide-y divide-[var(--sa-border)] rounded-lg border border-[var(--sa-border)]">
                    {staffLeaves.map((l) => (
                      <div
                        key={l.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="sa-num text-[13px] font-medium text-[var(--sa-text)]">
                            {l.from} – {l.to} ({l.days} days)
                          </div>
                          <div className="truncate text-[12px] text-[var(--sa-text-muted)]">
                            {l.batchName || "General"} ·{" "}
                            {l.reason || "No reason"}
                          </div>
                        </div>
                        <StatusIndicator
                          label={l.status}
                          tone={leaveTone(l.status)}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-[var(--sa-border)] px-3 py-4 text-center text-[12.5px] text-[var(--sa-text-muted)]">
                    No leave history recorded.
                  </p>
                )}
              </div>
            </div>
          );
        })()}
      </AdaptiveSheet>

      {/* ==================================================================
          SHEET 2: ADD / EDIT STAFF PROFILE
          ================================================================== */}
      <AdaptiveSheet
        open={staffModal}
        onClose={() => setStaffModal(false)}
        title={editing ? "Edit staff profile" : "Add new staff"}
        subtitle="Configure staff details, Staff Portal credentials, and batch salary rates"
        width="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setStaffModal(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="staff-profile-form"
              variant="primary"
            >
              {editing ? "Save changes" : "Add staff"}
            </ActionButton>
          </div>
        }
      >
        <form
          id="staff-profile-form"
          onSubmit={submitStaff}
          className="space-y-5"
        >
          {formError && <FormErrorBanner message={formError} />}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Full name *</label>
              <input
                required
                className={INPUT_CLASS}
                value={staffForm.name}
                onChange={(e) =>
                  setStaffForm({ ...staffForm, name: e.target.value })
                }
                placeholder="Enter staff name"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Role</label>
              <select
                className={INPUT_CLASS}
                value={staffForm.role}
                onChange={(e) =>
                  setStaffForm({ ...staffForm, role: e.target.value })
                }
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Phone</label>
              <input
                className={`${INPUT_CLASS} sa-num`}
                value={staffForm.phone}
                onChange={(e) =>
                  setStaffForm({ ...staffForm, phone: e.target.value })
                }
                placeholder="Phone number"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Email</label>
              <input
                type="email"
                className={INPUT_CLASS}
                value={staffForm.email}
                onChange={(e) =>
                  setStaffForm({ ...staffForm, email: e.target.value })
                }
                placeholder="Email address"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Joining date</label>
              <input
                type="date"
                className={`${INPUT_CLASS} sa-num`}
                value={staffForm.joiningDate}
                onChange={(e) =>
                  setStaffForm({ ...staffForm, joiningDate: e.target.value })
                }
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Qualification</label>
              <input
                className={INPUT_CLASS}
                value={staffForm.qualification}
                onChange={(e) =>
                  setStaffForm({ ...staffForm, qualification: e.target.value })
                }
                placeholder="e.g. M.Sc Mathematics, B.Ed"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Employment status</label>
              <select
                className={INPUT_CLASS}
                value={staffForm.status}
                onChange={(e) =>
                  setStaffForm({
                    ...staffForm,
                    status: e.target.value as "Active" | "Inactive",
                  })
                }
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Staff portal access</label>
              <select
                className={INPUT_CLASS}
                value={staffForm.portalEnabled ? "Enabled" : "Disabled"}
                onChange={(e) =>
                  setStaffForm({
                    ...staffForm,
                    portalEnabled: e.target.value === "Enabled",
                  })
                }
              >
                <option value="Enabled">Enabled</option>
                <option value="Disabled">Disabled</option>
              </select>
            </div>
          </div>

          {/* Portal Credentials Section */}
          <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/50 p-3.5">
            <div className="mb-3 flex items-center gap-2 text-[12.5px] font-semibold text-[var(--sa-text)]">
              <ShieldCheck className="h-4 w-4 text-[var(--sa-accent)]" />
              <span>Staff portal login credentials</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Staff Login ID *</label>
                <input
                  required
                  className={`${INPUT_CLASS} sa-num`}
                  value={staffForm.loginId}
                  onChange={(e) =>
                    setStaffForm({
                      ...staffForm,
                      loginId: e.target.value.toUpperCase().replace(/\s+/g, "-"),
                    })
                  }
                  placeholder="e.g. SA-TEA-1001"
                />
                <p className="mt-1 text-[11px] text-[var(--sa-text-muted)]">
                  Used to sign in to the Staff Portal.
                </p>
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-[12px] font-medium text-[var(--sa-text-secondary)]">
                    Staff Password *
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setStaffForm({
                        ...staffForm,
                        loginPassword: generateStaffPassword(),
                      })
                    }
                    className="border-0 bg-transparent p-0 text-[11.5px] font-medium text-[var(--sa-accent)] hover:underline"
                  >
                    Generate new
                  </button>
                </div>
                <input
                  required
                  className={`${INPUT_CLASS} sa-num`}
                  value={staffForm.loginPassword}
                  onChange={(e) =>
                    setStaffForm({
                      ...staffForm,
                      loginPassword: e.target.value,
                    })
                  }
                  placeholder="Set staff password"
                />
                <p className="mt-1 text-[11px] text-[var(--sa-text-muted)]">
                  Admin can reset this password anytime.
                </p>
              </div>
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Address</label>
            <textarea
              rows={2}
              className={TEXTAREA_CLASS}
              value={staffForm.address}
              onChange={(e) =>
                setStaffForm({ ...staffForm, address: e.target.value })
              }
              placeholder="Full residential address"
            />
          </div>

          {/* Teaching Batches & Monthly Rates */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-[13px] font-semibold text-[var(--sa-text)]">
                  Teaching batches &amp; monthly amount
                </h4>
                <p className="text-[11.5px] text-[var(--sa-text-muted)]">
                  Enter each batch handled and its agreed monthly pay.
                </p>
              </div>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() =>
                  setStaffForm({
                    ...staffForm,
                    batches: [
                      ...staffForm.batches,
                      { batchName: "", monthlyAmount: 0 },
                    ],
                  })
                }
                icon={<Plus className="h-3.5 w-3.5" />}
                className="px-2.5 text-[12px]"
              >
                Add batch
              </ActionButton>
            </div>

            <div className="space-y-2">
              {staffForm.batches.map((b, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    aria-label="Batch name"
                    placeholder="Batch name"
                    className={`${INPUT_CLASS} flex-1`}
                    value={b.batchName}
                    onChange={(e) =>
                      setStaffForm({
                        ...staffForm,
                        batches: staffForm.batches.map((x, j) =>
                          j === i ? { ...x, batchName: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <input
                    aria-label="Monthly amount"
                    type="number"
                    min="0"
                    placeholder="₹ / month"
                    className={`${INPUT_CLASS} sa-num w-[135px] shrink-0`}
                    value={b.monthlyAmount || ""}
                    onChange={(e) =>
                      setStaffForm({
                        ...staffForm,
                        batches: staffForm.batches.map((x, j) =>
                          j === i
                            ? { ...x, monthlyAmount: Number(e.target.value) }
                            : x
                        ),
                      })
                    }
                  />
                  {staffForm.batches.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setStaffForm({
                          ...staffForm,
                          batches: staffForm.batches.filter((_, j) => j !== i),
                        })
                      }
                      aria-label="Remove batch row"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-transparent text-[var(--sa-danger)] hover:bg-[var(--sa-danger-soft)] md:h-[38px] md:w-[38px]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </form>
      </AdaptiveSheet>

      {/* ==================================================================
          SHEET 3: APPLY FOR STAFF LEAVE
          ================================================================== */}
      <AdaptiveSheet
        open={leaveModal}
        onClose={() => setLeaveModal(false)}
        title="Apply for staff leave"
        subtitle="Record a leave request for approval"
        width="sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setLeaveModal(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="staff-leave-form"
              variant="primary"
            >
              Submit request
            </ActionButton>
          </div>
        }
      >
        <form
          id="staff-leave-form"
          onSubmit={submitLeave}
          className="space-y-4"
        >
          {formError && <FormErrorBanner message={formError} />}

          <div>
            <label className={LABEL_CLASS}>Staff member *</label>
            <select
              required
              className={INPUT_CLASS}
              value={leaveForm.staffId}
              onChange={(e) =>
                setLeaveForm({
                  ...leaveForm,
                  staffId: e.target.value,
                  batchName: "",
                })
              }
            >
              <option value="">Select staff</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.role}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>From date *</label>
              <input
                type="date"
                required
                className={`${INPUT_CLASS} sa-num`}
                value={leaveForm.from}
                onChange={(e) =>
                  setLeaveForm({ ...leaveForm, from: e.target.value })
                }
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>To date *</label>
              <input
                type="date"
                min={leaveForm.from}
                required
                className={`${INPUT_CLASS} sa-num`}
                value={leaveForm.to}
                onChange={(e) =>
                  setLeaveForm({ ...leaveForm, to: e.target.value })
                }
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Affected batch</label>
            <select
              className={INPUT_CLASS}
              value={leaveForm.batchName}
              onChange={(e) =>
                setLeaveForm({ ...leaveForm, batchName: e.target.value })
              }
            >
              <option value="">Select affected batch</option>
              {(staff.find((s) => s.id === leaveForm.staffId)?.batches || []).map(
                (b, i) => (
                  <option key={i} value={b.batchName}>
                    {b.batchName}
                  </option>
                )
              )}
            </select>
          </div>

          <div>
            <label className={LABEL_CLASS}>Reason</label>
            <textarea
              rows={3}
              className={TEXTAREA_CLASS}
              value={leaveForm.reason}
              onChange={(e) =>
                setLeaveForm({ ...leaveForm, reason: e.target.value })
              }
              placeholder="Enter reason for leave"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3.5 py-2.5 text-[13px]">
            <span className="text-[var(--sa-text-muted)]">Total leave days</span>
            <strong className="sa-num text-[var(--sa-text)]">
              {daysBetween(leaveForm.from, leaveForm.to)} day(s)
            </strong>
          </div>
        </form>
      </AdaptiveSheet>

      {/* ==================================================================
          SHEET 4: ADD / EDIT PAYROLL RECORD
          ================================================================== */}
      <AdaptiveSheet
        open={payModal}
        onClose={() => setPayModal(false)}
        title={editingPayroll ? "Edit payroll record" : "Add payroll record"}
        subtitle="Track monthly teacher pay and disbursement status"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setPayModal(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="staff-payroll-form"
              variant="primary"
            >
              Save payroll
            </ActionButton>
          </div>
        }
      >
        <form
          id="staff-payroll-form"
          onSubmit={submitPayroll}
          className="space-y-4"
        >
          {formError && <FormErrorBanner message={formError} />}

          <div>
            <label className={LABEL_CLASS}>Staff member *</label>
            <select
              required
              className={INPUT_CLASS}
              value={payForm.staffId}
              onChange={(e) =>
                setPayForm({
                  ...payForm,
                  staffId: e.target.value,
                  batchName: "",
                })
              }
            >
              <option value="">Select staff</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Payroll month *</label>
              <input
                type="month"
                required
                className={`${INPUT_CLASS} sa-num`}
                value={payForm.month}
                onChange={(e) =>
                  setPayForm({ ...payForm, month: e.target.value })
                }
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Batch *</label>
              {selectedPayBatches.length > 0 ? (
                <select
                  required
                  className={INPUT_CLASS}
                  value={payForm.batchName}
                  onChange={(e) => {
                    const nextBatch = e.target.value;
                    const match = selectedPayBatches.find(
                      (b) => b.batchName === nextBatch
                    );
                    setPayForm({
                      ...payForm,
                      batchName: nextBatch,
                      payable:
                        !editingPayroll && match
                          ? match.monthlyAmount
                          : payForm.payable,
                    });
                  }}
                >
                  <option value="">Select batch</option>
                  {selectedPayBatches.map((b, i) => (
                    <option key={i} value={b.batchName}>
                      {b.batchName}
                    </option>
                  ))}
                  {payForm.batchName &&
                    !selectedPayBatches.some(
                      (b) => b.batchName === payForm.batchName
                    ) && (
                      <option value={payForm.batchName}>
                        {payForm.batchName}
                      </option>
                    )}
                </select>
              ) : (
                <input
                  required
                  className={INPUT_CLASS}
                  value={payForm.batchName}
                  onChange={(e) =>
                    setPayForm({ ...payForm, batchName: e.target.value })
                  }
                  placeholder="Enter batch or department"
                />
              )}
            </div>
            <div>
              <label className={LABEL_CLASS}>Monthly payable (₹) *</label>
              <input
                type="number"
                min="0"
                required
                className={`${INPUT_CLASS} sa-num`}
                value={payForm.payable}
                onChange={(e) =>
                  setPayForm({ ...payForm, payable: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-[12px] font-medium text-[var(--sa-text-secondary)]">
                  Amount paid (₹) *
                </label>
                {payForm.payable > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPayForm({ ...payForm, paid: payForm.payable })
                    }
                    className="border-0 bg-transparent p-0 text-[11.5px] font-medium text-[var(--sa-accent)] hover:underline"
                  >
                    Full paid
                  </button>
                )}
              </div>
              <input
                type="number"
                min="0"
                max={payForm.payable}
                required
                className={`${INPUT_CLASS} sa-num`}
                value={payForm.paid}
                onChange={(e) =>
                  setPayForm({ ...payForm, paid: Number(e.target.value) })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Payment date</label>
              <input
                type="date"
                className={`${INPUT_CLASS} sa-num`}
                value={payForm.paidDate}
                onChange={(e) =>
                  setPayForm({ ...payForm, paidDate: e.target.value })
                }
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Payment note / reference</label>
            <input
              className={INPUT_CLASS}
              value={payForm.note}
              onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
              placeholder="Cash, bank transfer, transaction reference..."
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3.5 py-2.5 text-[13px]">
            <span className="text-[var(--sa-text-muted)]">Pending balance</span>
            <strong
              className="sa-num text-[15px]"
              style={{
                color:
                  payForm.payable - payForm.paid > 0
                    ? "var(--sa-danger)"
                    : "var(--sa-success)",
              }}
            >
              {money(Math.max(0, payForm.payable - payForm.paid))}
            </strong>
          </div>
        </form>
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}

/* ============================================================================
   SUB-COMPONENTS
   ============================================================================ */

function leaveTone(status: Leave["status"]) {
  if (status === "Approved") return "success";
  if (status === "Rejected") return "danger";
  return "warning";
}

function StaffAvatar({
  name,
  size = "md",
}: {
  name: string;
  size?: "md" | "lg";
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-accent-soft)] font-semibold text-[var(--sa-accent)] ${
        size === "lg" ? "h-12 w-12 text-[15px]" : "h-9 w-9 text-[12px]"
      }`}
    >
      {initials || "ST"}
    </div>
  );
}

function ProfileInfoItem({
  icon,
  label,
  value,
  mono = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/40 px-3 py-2.5">
      <span className="mt-0.5 shrink-0 text-[var(--sa-text-muted)]">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-[11px] text-[var(--sa-text-muted)]">{label}</div>
        <div
          className={`mt-0.5 break-words text-[13px] font-medium text-[var(--sa-text)] ${
            mono ? "sa-num" : ""
          }`}
        >
          {value || "—"}
        </div>
      </div>
    </div>
  );
}

function FormErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-2 rounded-lg border border-[var(--sa-danger)]/30 bg-[var(--sa-danger-soft)] px-3 py-2.5 text-[12.5px] font-medium text-[var(--sa-danger)]"
    >
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
