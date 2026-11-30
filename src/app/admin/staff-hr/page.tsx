"use client";

import React, { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Users, UserPlus, Search, RefreshCw, CalendarCheck, CalendarDays,
  Wallet, IndianRupee, Clock3, CheckCircle2, XCircle, Eye, Pencil,
  Trash2, Plus, Download, Filter, X, Phone, Mail, Briefcase,
  GraduationCap, Building2, ChevronDown, FileText, AlertCircle
} from "lucide-react";
import styles from "./staff-hr.module.css";
import { readRecords, writeRecords } from "@/lib/store";

type BatchRate = { batchName: string; monthlyAmount: number };
type Staff = {
  id: string; name: string; role: string; phone: string; email: string;
  address: string; joiningDate: string; qualification: string;
  status: "Active" | "Inactive"; batches: BatchRate[];
  loginId: string; loginPassword: string; portalEnabled: boolean;
  createdAt?: string; updatedAt?: string;
};
type Attendance = { id: string; staffId: string; date: string; status: "Present" | "Absent" };
type Leave = {
  id: string; staffId: string; from: string; to: string; days: number;
  batchName: string; reason: string; status: "Pending" | "Approved" | "Rejected";
};
type Payroll = {
  id: string; staffId: string; month: string; batchName: string;
  payable: number; paid: number; paidDate: string; note: string;
};
type Tab = "overview" | "staff" | "leaves" | "payroll";

const KEYS = {
  staff: "study_arena_staff_hr_staff_v1",
  attendance: "study_arena_staff_hr_attendance_v1",
  leaves: "study_arena_staff_hr_leaves_v1",
  payroll: "study_arena_staff_hr_payroll_v1",
};

const today = () => new Date().toISOString().slice(0, 10);
const currentMonth = () => today().slice(0, 7);
const uid = () => `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
const makeStaffLoginId = (name: string, id: string) => {
  const prefix = (name || "STAFF").trim().split(/\s+/).map((part) => part[0] || "").join("").toUpperCase().slice(0, 4) || "STAF";
  const suffix = String(id).replace(/[^a-z0-9]/gi, "").slice(-5).toUpperCase() || Math.random().toString(36).slice(2, 7).toUpperCase();
  return `SA-${prefix}-${suffix}`;
};
const generateStaffPassword = () => `SA@${Math.random().toString(36).slice(2, 8).toUpperCase()}${Math.floor(10 + Math.random() * 90)}`;
const money = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`;

function readStore<T,>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch { return fallback; }
}
function saveStore<T,>(key: string, value: T) {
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
  return new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export default function StaffHRManagementPage() {
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [payroll, setPayroll] = useState<Payroll[]>([]);
  const [tab, setTab] = useState<Tab>("overview");
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState(currentMonth());
  const [date, setDate] = useState(today());
  const [staffModal, setStaffModal] = useState(false);
  const [leaveModal, setLeaveModal] = useState(false);
  const [payModal, setPayModal] = useState(false);
  const [detail, setDetail] = useState<Staff | null>(null);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [editingPayroll, setEditingPayroll] = useState<Payroll | null>(null);
  const [notice, setNotice] = useState("");

  const [staffForm, setStaffForm] = useState({
    name: "", role: "Teacher", phone: "", email: "", address: "",
    joiningDate: today(), qualification: "", status: "Active" as "Active" | "Inactive",
    loginId: "", loginPassword: "", portalEnabled: true,
    batches: [{ batchName: "", monthlyAmount: 0 }] as BatchRate[],
  });
  const [leaveForm, setLeaveForm] = useState({
    staffId: "", from: today(), to: today(), batchName: "", reason: "",
  });
  const [payForm, setPayForm] = useState({
    staffId: "", month: currentMonth(), batchName: "", payable: 0, paid: 0, paidDate: today(), note: "",
  });

  useEffect(() => {
    const legacyStaff = readStore<Staff[]>(KEYS.staff, []);
    const sharedStaff = readRecords("staff") as Staff[];
    const now = new Date().toISOString();
    // Use the shared staff directory first, then migrate the old HR-only list.
    const baseStaff = sharedStaff.length ? sharedStaff : legacyStaff;
    const merged = new Map<string, Staff>();
    baseStaff.forEach((item) => merged.set(String(item.id), {
      ...item,
      loginId: item.loginId || makeStaffLoginId(item.name, item.id),
      loginPassword: item.loginPassword || generateStaffPassword(),
      portalEnabled: item.portalEnabled !== false,
      createdAt: item.createdAt || now,
      updatedAt: item.updatedAt || now,
      batches: Array.isArray(item.batches) ? item.batches : [],
    }));
    // If a batch already has a teacher assigned but no Staff directory row,
    // create the missing Teacher/Staff profile using that same teacherId.
    (readRecords("batches") as any[]).forEach((batch) => {
      const teacherId = String(batch.teacherId || "").trim();
      const teacherName = String(batch.teacherName || "").trim();
      if (!teacherName) return;
      const existing = teacherId ? merged.get(teacherId) :
        Array.from(merged.values()).find((item) => item.name.toLowerCase() === teacherName.toLowerCase());
      if (existing) {
        const batchName = String(batch.batchName || batch.name || "").trim();
        if (batchName && !(existing.batches || []).some((item) => item.batchName.toLowerCase() === batchName.toLowerCase())) {
          existing.batches = [...(existing.batches || []), { batchName, monthlyAmount: 0 }];
        }
        return;
      }
      const id = teacherId || uid();
      merged.set(id, {
        id, name: teacherName, role: "Teacher", phone: "", email: "", address: "",
        joiningDate: today(), qualification: "", status: "Active",
        batches: [{ batchName: String(batch.batchName || batch.name || "Assigned batch"), monthlyAmount: 0 }],
        loginId: makeStaffLoginId(teacherName, id),
        loginPassword: generateStaffPassword(), portalEnabled: true,
        createdAt: now, updatedAt: now,
      });
    });
    const sourceStaff = Array.from(merged.values());
    setStaff(sourceStaff);
    if (sourceStaff.length) {
      writeRecords("staff", sourceStaff as any);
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
    const shared = staff.map((item) => ({
      ...item, loginId: item.loginId || makeStaffLoginId(item.name, item.id),
      loginPassword: item.loginPassword || "", portalEnabled: item.portalEnabled !== false,
      createdAt: item.createdAt || now, updatedAt: now,
    }));
    saveStore(KEYS.staff, shared);
    writeRecords("staff", shared as any);
    saveStore(KEYS.attendance, attendance);
    saveStore(KEYS.leaves, leaves);
    saveStore(KEYS.payroll, payroll);
  }, [ready, staff, attendance, leaves, payroll]);

  const activeStaff = staff.filter(s => s.status === "Active");
  const todayAttendance = attendance.filter(a => a.date === date);
  const presentToday = todayAttendance.filter(a => a.status === "Present").length;
  const absentToday = todayAttendance.filter(a => a.status === "Absent").length;
  const onLeaveToday = leaves.filter(l => l.status === "Approved" && l.from <= date && l.to >= date).length;
  const monthPayroll = payroll.filter(p => p.month === month);
  const payableTotal = monthPayroll.reduce((sum, p) => sum + p.payable, 0);
  const paidTotal = monthPayroll.reduce((sum, p) => sum + p.paid, 0);
  const pendingTotal = Math.max(0, payableTotal - paidTotal);
  const filteredStaff = useMemo(() => staff.filter(s =>
    `${s.name} ${s.role} ${s.phone} ${s.email}`.toLowerCase().includes(search.toLowerCase())
  ), [staff, search]);

  function setAttendanceStatus(staffId: string, status: "Present" | "Absent") {
    setAttendance(prev => {
      const existing = prev.find(a => a.staffId === staffId && a.date === date);
      if (existing) return prev.map(a => a.id === existing.id ? { ...a, status } : a);
      return [...prev, { id: uid(), staffId, date, status }];
    });
  }
  function openAddStaff() {
    setEditing(null);
    setStaffForm({
      name: "", role: "Teacher", phone: "", email: "", address: "",
      joiningDate: today(), qualification: "", status: "Active",
      loginId: makeStaffLoginId("STAFF", uid()), loginPassword: generateStaffPassword(), portalEnabled: true,
      batches: [{ batchName: "", monthlyAmount: 0 }],
    });
    setStaffModal(true);
  }
  function openEditStaff(s: Staff) {
    setEditing(s);
    setStaffForm({ ...s, loginId: s.loginId || makeStaffLoginId(s.name, s.id), loginPassword: s.loginPassword || "", portalEnabled: s.portalEnabled !== false, batches: s.batches.length ? s.batches : [{ batchName: "", monthlyAmount: 0 }] });
    setStaffModal(true);
  }
  function submitStaff(e: FormEvent) {
    e.preventDefault();
    if (!staffForm.name.trim()) return setNotice("Staff name is required.");
    const cleanBatches = staffForm.batches.filter(b => b.batchName.trim()).map(b => ({
      batchName: b.batchName.trim(), monthlyAmount: Math.max(0, Number(b.monthlyAmount) || 0),
    }));
    const finalLoginId = staffForm.loginId.trim() || makeStaffLoginId(staffForm.name, editing?.id || uid());
    const duplicate = staff.some((item) => item.id !== editing?.id && item.loginId?.toLowerCase() === finalLoginId.toLowerCase());
    if (duplicate) return setNotice("This Staff Login ID already exists. Please use another ID.");
    if (!staffForm.loginPassword.trim()) return setNotice("Set a password for this staff account.");
    if (editing) {
      setStaff(prev => prev.map(s => s.id === editing.id ? { ...s, ...staffForm, loginId: finalLoginId, portalEnabled: staffForm.portalEnabled, batches: cleanBatches, updatedAt: new Date().toISOString() } : s));
      setNotice("Staff profile and portal credentials updated.");
    } else {
      const id = uid();
      const now = new Date().toISOString();
      setStaff(prev => [...prev, { id, ...staffForm, loginId: finalLoginId, portalEnabled: staffForm.portalEnabled, batches: cleanBatches, createdAt: now, updatedAt: now }]);
      setNotice(`Staff member added. Login ID: ${finalLoginId}`);
    }
    setStaffModal(false);
  }
  function deleteStaff(s: Staff) {
    if (!window.confirm(`Delete ${s.name}? Their attendance, leave and payroll history will also be removed.`)) return;
    setStaff(prev => prev.filter(x => x.id !== s.id));
    setAttendance(prev => prev.filter(x => x.staffId !== s.id));
    setLeaves(prev => prev.filter(x => x.staffId !== s.id));
    setPayroll(prev => prev.filter(x => x.staffId !== s.id));
    if (detail?.id === s.id) setDetail(null);
  }
  function submitLeave(e: FormEvent) {
    e.preventDefault();
    const selected = staff.find(s => s.id === leaveForm.staffId);
    if (!selected) return setNotice("Select a staff member.");
    const days = daysBetween(leaveForm.from, leaveForm.to);
    if (!days) return setNotice("Please check the leave dates.");
    setLeaves(prev => [...prev, { id: uid(), ...leaveForm, days, status: "Pending" }]);
    setLeaveModal(false);
    setLeaveForm({ staffId: "", from: today(), to: today(), batchName: "", reason: "" });
    setNotice("Leave request submitted.");
  }
  function updateLeaveStatus(id: string, status: Leave["status"]) {
    setLeaves(prev => prev.map(l => l.id === id ? { ...l, status } : l));
  }
  function openPayroll(p?: Payroll) {
    setEditingPayroll(p || null);
    setPayForm(p ? {
      staffId: p.staffId, month: p.month, batchName: p.batchName,
      payable: p.payable, paid: p.paid, paidDate: p.paidDate || today(), note: p.note,
    } : { staffId: "", month, batchName: "", payable: 0, paid: 0, paidDate: today(), note: "" });
    setPayModal(true);
  }
  function submitPayroll(e: FormEvent) {
    e.preventDefault();
    if (!payForm.staffId || !payForm.batchName.trim()) return setNotice("Select staff and enter batch.");
    const item: Payroll = {
      id: editingPayroll?.id || uid(), ...payForm,
      payable: Math.max(0, Number(payForm.payable) || 0),
      paid: Math.min(Math.max(0, Number(payForm.paid) || 0), Math.max(0, Number(payForm.payable) || 0)),
    };
    setPayroll(prev => editingPayroll ? prev.map(p => p.id === item.id ? item : p) : [...prev, item]);
    setPayModal(false);
    setNotice(editingPayroll ? "Payroll record updated." : "Payroll record added.");
  }
  function addPayrollFromBatch(s: Staff, batch: BatchRate) {
    setPayForm({ staffId: s.id, month, batchName: batch.batchName, payable: batch.monthlyAmount, paid: 0, paidDate: today(), note: "" });
    setEditingPayroll(null);
    setPayModal(true);
  }
  function staffName(id: string) { return staff.find(s => s.id === id)?.name || "Deleted staff"; }
  function staffAttendanceCount(id: string) {
    const rows = attendance.filter(a => a.staffId === id);
    return { present: rows.filter(a => a.status === "Present").length, absent: rows.filter(a => a.status === "Absent").length, total: rows.length };
  }
  function exportPayroll() {
    const rows = [["Staff", "Month", "Batch", "Payable", "Paid", "Pending", "Payment Date", "Note"],
      ...monthPayroll.map(p => [staffName(p.staffId), p.month, p.batchName, p.payable, p.paid, p.payable-p.paid, p.paidDate, p.note])];
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a"); a.href = url; a.download = `staff-payroll-${month}.csv`; a.click(); URL.revokeObjectURL(url);
  }
  if (!ready) return <div className={styles.loading}>Loading Staff & HR Management…</div>;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>STUDY ARENA • PEOPLE OPERATIONS</span>
          <h1>Staff <span>&amp; HR Management</span></h1>
          <p>Manage your team, daily attendance, leave requests and batch-wise payroll.</p>
        </div>
        <button className={styles.refreshButton} onClick={() => {
          setStaff(readStore(KEYS.staff, [])); setAttendance(readStore(KEYS.attendance, []));
          setLeaves(readStore(KEYS.leaves, [])); setPayroll(readStore(KEYS.payroll, []));
          setNotice("Data refreshed from this browser.");
        }}><RefreshCw size={16}/> Refresh</button>
      </header>

      {notice && <div className={styles.notice} role="status"><CheckCircle2 size={16}/>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15}/></button></div>}

      <section className={styles.statsGrid}>
        <Stat icon={<Users/>} label="Total Staff" value={staff.length} tone="purple" hint={`${activeStaff.length} active staff`}/>
        <Stat icon={<CalendarCheck/>} label="Present Today" value={presentToday} tone="green" hint={`Attendance date: ${date}`}/>
        <Stat icon={<XCircle/>} label="Absent Today" value={absentToday} tone="rose" hint="Marked absent"/>
        <Stat icon={<CalendarDays/>} label="On Leave Today" value={onLeaveToday} tone="amber" hint="Approved leave requests"/>
        <Stat icon={<Wallet/>} label="Monthly Payable" value={money(payableTotal)} tone="blue" hint={monthLabel(month)}/>
        <Stat icon={<CheckCircle2/>} label="Paid Amount" value={money(paidTotal)} tone="green" hint="Selected month"/>
        <Stat icon={<Clock3/>} label="Pending Payroll" value={money(pendingTotal)} tone="rose" hint="Remaining amount"/>
      </section>

      <nav className={styles.tabs}>
        {([
          ["overview", "Overview"], ["staff", "Staff Management"],
          ["leaves", "Leave Manager"], ["payroll", "Payroll"],
        ] as [Tab, string][]).map(([key, label]) => (
          <button key={key} className={tab === key ? styles.activeTab : ""} onClick={() => setTab(key)}>{label}</button>
        ))}
      </nav>

      {tab === "overview" && <>
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <div><h2>Daily Staff Attendance</h2><p>Mark present or absent here. Attendance is stored inside each staff profile.</p></div>
            <label className={styles.dateControl}>Attendance date <input type="date" value={date} onChange={e => setDate(e.target.value)}/></label>
          </div>
          {activeStaff.length === 0 ? <Empty text="No staff added yet. Add staff to start attendance."/> :
            <div className={styles.attendanceGrid}>{activeStaff.map(s => {
              const record = attendance.find(a => a.staffId === s.id && a.date === date);
              return <article className={styles.attendanceCard} key={s.id}>
                <Avatar name={s.name}/>
                <div className={styles.personInfo}><strong>{s.name}</strong><small>{s.role}</small></div>
                <div className={styles.attendanceActions}>
                  <button className={record?.status === "Present" ? styles.presentActive : styles.presentBtn} onClick={() => setAttendanceStatus(s.id, "Present")}><CheckCircle2 size={15}/> Present</button>
                  <button className={record?.status === "Absent" ? styles.absentActive : styles.absentBtn} onClick={() => setAttendanceStatus(s.id, "Absent")}><XCircle size={15}/> Absent</button>
                </div>
              </article>;
            })}</div>}
        </section>
        <section className={styles.twoCol}>
          <div className={styles.panel}>
            <div className={styles.panelHead}><div><h2>Recent Leave Requests</h2><p>Review and approve staff leave.</p></div><button className={styles.linkButton} onClick={() => setTab("leaves")}>View all</button></div>
            {leaves.slice(-5).reverse().length ? leaves.slice(-5).reverse().map(l => <div className={styles.listRow} key={l.id}><div><strong>{staffName(l.staffId)}</strong><small>{l.from} to {l.to} • {l.batchName || "No batch"}</small></div><Status value={l.status}/></div>) : <Empty text="No leave requests yet."/>}
          </div>
          <div className={styles.panel}>
            <div className={styles.panelHead}><div><h2>Payroll Snapshot</h2><p>{monthLabel(month)}</p></div><button className={styles.linkButton} onClick={() => setTab("payroll")}>Open payroll</button></div>
            <div className={styles.payProgress}><div><span>Payment completion</span><strong>{payableTotal ? Math.round(paidTotal/payableTotal*100) : 0}%</strong></div><div className={styles.progress}><i style={{width: `${payableTotal ? Math.min(100, paidTotal/payableTotal*100) : 0}%`}}/></div></div>
            <div className={styles.moneyRows}><div><span>Total payable</span><strong>{money(payableTotal)}</strong></div><div><span>Paid</span><strong className={styles.greenText}>{money(paidTotal)}</strong></div><div><span>Pending</span><strong className={styles.roseText}>{money(pendingTotal)}</strong></div></div>
          </div>
        </section>
      </>}

      {tab === "staff" && <section className={styles.panel}>
        <div className={styles.panelHead}>
          <div><h2>Staff Directory</h2><p>Add staff, maintain teacher batch assignments and open complete profiles.</p></div>
          <button className={styles.primaryButton} onClick={openAddStaff}><UserPlus size={16}/> Add Staff</button>
        </div>
        <div className={styles.toolbar}><div className={styles.search}><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, role, phone or email..."/></div><span className={styles.resultCount}>{filteredStaff.length} staff</span></div>
        {filteredStaff.length === 0 ? <Empty text="No staff found. Add your first staff member."/> :
          <div className={styles.staffGrid}>{filteredStaff.map(s => {
            const counts = staffAttendanceCount(s.id);
            const assigned = s.batches.reduce((sum, b) => sum + b.monthlyAmount, 0);
            return <article className={styles.staffCard} key={s.id}>
              <div className={styles.staffCardTop}><Avatar name={s.name}/><Status value={s.status}/></div>
              <h3>{s.name}</h3><p className={styles.role}>{s.role}</p>
              <div className={styles.contactLine}><Phone size={13}/>{s.phone || "No phone added"}</div>
              <div className={styles.contactLine}><Mail size={13}/>{s.email || "No email added"}</div>
              <div className={styles.contactLine}><strong>ID:</strong> {s.loginId || "Not generated"}</div>
              <div className={styles.cardMetrics}><div><strong>{counts.present}</strong><small>Present</small></div><div><strong>{s.batches.length}</strong><small>Batches</small></div><div><strong>{money(assigned)}</strong><small>Monthly total</small></div></div>
              <div className={styles.cardActions}><button className={styles.secondaryButton} onClick={() => setDetail(s)}><Eye size={14}/> View Details</button><button className={styles.iconButton} onClick={() => openEditStaff(s)} title="Edit"><Pencil size={15}/></button><button className={styles.iconButtonDanger} onClick={() => deleteStaff(s)} title="Delete"><Trash2 size={15}/></button></div>
            </article>;
          })}</div>}
      </section>}

      {tab === "leaves" && <section className={styles.panel}>
        <div className={styles.panelHead}><div><h2>Leave Manager</h2><p>Track leave days, assigned batches and approval status for every staff member.</p></div><button className={styles.primaryButton} onClick={() => {setLeaveForm({staffId: staff[0]?.id || "", from: today(), to: today(), batchName: "", reason: ""});setLeaveModal(true);}}><Plus size={16}/> Apply Leave</button></div>
        <div className={styles.miniStats}><Mini label="Total requests" value={leaves.length}/><Mini label="Pending" value={leaves.filter(l=>l.status==="Pending").length}/><Mini label="Approved" value={leaves.filter(l=>l.status==="Approved").length}/><Mini label="Rejected" value={leaves.filter(l=>l.status==="Rejected").length}/></div>
        <div className={styles.tableWrap}><table><thead><tr><th>Staff</th><th>Leave dates</th><th>Days</th><th>Batch</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead><tbody>
          {leaves.length ? [...leaves].reverse().map(l => <tr key={l.id}><td><strong>{staffName(l.staffId)}</strong></td><td>{l.from} – {l.to}</td><td>{l.days}</td><td>{l.batchName || "—"}</td><td className={styles.reasonCell}>{l.reason || "—"}</td><td><Status value={l.status}/></td><td>{l.status === "Pending" ? <div className={styles.rowActions}><button className={styles.approveBtn} onClick={() => updateLeaveStatus(l.id,"Approved")}>Approve</button><button className={styles.rejectBtn} onClick={() => updateLeaveStatus(l.id,"Rejected")}>Reject</button></div> : <span className={styles.muted}>Reviewed</span>}</td></tr>) : <tr><td colSpan={7}><Empty text="No leave requests recorded."/></td></tr>}
        </tbody></table></div>
        <h3 className={styles.subTitle}>Staff-wise leave summary</h3>
        <div className={styles.leaveSummaryGrid}>{staff.map(s => {
          const rows = leaves.filter(l => l.staffId === s.id);
          return <div className={styles.leaveSummary} key={s.id}><strong>{s.name}</strong><span>{rows.reduce((n,l)=>n+l.days,0)} total days</span><small>{rows.filter(l=>l.status==="Approved").reduce((n,l)=>n+l.days,0)} approved • {rows.filter(l=>l.status==="Pending").length} pending requests</small></div>;
        })}</div>
      </section>}

      {tab === "payroll" && <section className={styles.panel}>
        <div className={styles.panelHead}><div><h2>Batch-wise Payroll</h2><p>Track monthly payable, paid and pending amounts for every teacher and batch.</p></div><div className={styles.headerActions}><label className={styles.dateControl}>Payroll month <input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label><button className={styles.primaryButton} onClick={()=>openPayroll()}><Plus size={16}/> Add Payment</button></div></div>
        <div className={styles.payrollStats}><Mini label="Total payable" value={money(payableTotal)} tone="purple"/><Mini label="Paid amount" value={money(paidTotal)} tone="green"/><Mini label="Pending amount" value={money(pendingTotal)} tone="rose"/><Mini label="Payment records" value={monthPayroll.length}/></div>
        <div className={styles.toolbar}><span className={styles.resultCount}>{monthLabel(month)} • {monthPayroll.length} records</span><button className={styles.secondaryButton} onClick={exportPayroll}><Download size={15}/> Export CSV</button></div>
        <div className={styles.tableWrap}><table><thead><tr><th>Teacher / Staff</th><th>Batch</th><th>Monthly payable</th><th>Paid</th><th>Pending</th><th>Payment date</th><th>Status</th><th>Action</th></tr></thead><tbody>
          {monthPayroll.length ? monthPayroll.map(p => {const pending=Math.max(0,p.payable-p.paid);const status=pending===0?"Paid":p.paid>0?"Partial":"Pending";return <tr key={p.id}><td><strong>{staffName(p.staffId)}</strong></td><td>{p.batchName}</td><td>{money(p.payable)}</td><td className={styles.greenText}>{money(p.paid)}</td><td className={pending?styles.roseText:""}>{money(pending)}</td><td>{p.paidDate || "—"}</td><td><Status value={status}/></td><td><button className={styles.iconButton} onClick={()=>openPayroll(p)} title="Edit payment"><Pencil size={14}/></button></td></tr>}) : <tr><td colSpan={8}><Empty text="No payroll records for this month. Add a payment record or create one from a staff batch profile."/></td></tr>}
        </tbody></table></div>
        <h3 className={styles.subTitle}>Staff batch salary setup</h3>
        <p className={styles.helper}>Use the monthly amount assigned to each batch to create a payroll record for the selected month.</p>
        <div className={styles.batchPayrollGrid}>{staff.filter(s=>s.status==="Active").flatMap(s=>s.batches.map((b,i)=><div className={styles.batchPayrollCard} key={`${s.id}_${i}`}><div><strong>{s.name}</strong><small>{b.batchName}</small></div><b>{money(b.monthlyAmount)}<small>/ month</small></b><button className={styles.secondaryButton} onClick={()=>addPayrollFromBatch(s,b)}>Create payroll</button></div>))}</div>
      </section>}

      {staffModal && <Modal title={editing ? "Edit Staff Profile" : "Add New Staff"} onClose={()=>setStaffModal(false)}>
        <form className={styles.form} onSubmit={submitStaff}>
          <div className={styles.formGrid}>
            <Field label="Full name *"><input required value={staffForm.name} onChange={e=>setStaffForm({...staffForm,name:e.target.value})} placeholder="Enter staff name"/></Field>
            <Field label="Role"><select value={staffForm.role} onChange={e=>setStaffForm({...staffForm,role:e.target.value})}><option>Teacher</option><option>Administrator</option><option>Accountant</option><option>Receptionist</option><option>Support Staff</option><option>Other</option></select></Field>
            <Field label="Phone"><input value={staffForm.phone} onChange={e=>setStaffForm({...staffForm,phone:e.target.value})} placeholder="Phone number"/></Field>
            <Field label="Email"><input type="email" value={staffForm.email} onChange={e=>setStaffForm({...staffForm,email:e.target.value})} placeholder="Email address"/></Field>
            <Field label="Joining date"><input type="date" value={staffForm.joiningDate} onChange={e=>setStaffForm({...staffForm,joiningDate:e.target.value})}/></Field>
            <Field label="Qualification"><input value={staffForm.qualification} onChange={e=>setStaffForm({...staffForm,qualification:e.target.value})} placeholder="Qualification"/></Field>
            <Field label="Employment status"><select value={staffForm.status} onChange={e=>setStaffForm({...staffForm,status:e.target.value as "Active"|"Inactive"})}><option>Active</option><option>Inactive</option></select></Field>
            <Field label="Staff Login ID *"><input required value={staffForm.loginId} onChange={e=>setStaffForm({...staffForm,loginId:e.target.value.toUpperCase().replace(/\s+/g,"-")})} placeholder="e.g. SA-TEA-1001"/><small>Use this ID to sign in to Staff Portal.</small></Field>
            <Field label="Staff Password *"><input required value={staffForm.loginPassword} onChange={e=>setStaffForm({...staffForm,loginPassword:e.target.value})} placeholder="Set staff password"/><small>Admin can reset this password anytime.</small></Field>
            <Field label="Staff Portal Access"><select value={staffForm.portalEnabled ? "Enabled" : "Disabled"} onChange={e=>setStaffForm({...staffForm,portalEnabled:e.target.value === "Enabled"})}><option>Enabled</option><option>Disabled</option></select></Field>
          </div>
          <Field label="Address"><textarea rows={2} value={staffForm.address} onChange={e=>setStaffForm({...staffForm,address:e.target.value})} placeholder="Full address"/></Field>
          <div className={styles.batchFormHead}><div><strong>Teaching batches & monthly amount</strong><small>Enter each batch this teacher handles and the agreed monthly amount.</small></div><button type="button" className={styles.smallAdd} onClick={()=>setStaffForm({...staffForm,batches:[...staffForm.batches,{batchName:"",monthlyAmount:0}]})}><Plus size={14}/> Add batch</button></div>
          {staffForm.batches.map((b,i)=><div className={styles.batchFormRow} key={i}><input aria-label="Batch name" placeholder="Batch name" value={b.batchName} onChange={e=>setStaffForm({...staffForm,batches:staffForm.batches.map((x,j)=>j===i?{...x,batchName:e.target.value}:x)})}/><input aria-label="Monthly amount" type="number" min="0" placeholder="Monthly amount ₹" value={b.monthlyAmount || ""} onChange={e=>setStaffForm({...staffForm,batches:staffForm.batches.map((x,j)=>j===i?{...x,monthlyAmount:Number(e.target.value)}:x)})}/>{staffForm.batches.length>1&&<button type="button" className={styles.iconButtonDanger} onClick={()=>setStaffForm({...staffForm,batches:staffForm.batches.filter((_,j)=>j!==i)})}><X size={15}/></button>}</div>)}
          <div className={styles.modalActions}><button type="button" className={styles.secondaryButton} onClick={()=>setStaffModal(false)}>Cancel</button><button className={styles.primaryButton} type="submit">{editing?"Save Changes":"Add Staff"}</button></div>
        </form>
      </Modal>}

      {leaveModal && <Modal title="Apply for Staff Leave" onClose={()=>setLeaveModal(false)}>
        <form className={styles.form} onSubmit={submitLeave}>
          <Field label="Staff member *"><select required value={leaveForm.staffId} onChange={e=>setLeaveForm({...leaveForm,staffId:e.target.value,batchName:""})}><option value="">Select staff</option>{staff.map(s=><option key={s.id} value={s.id}>{s.name} — {s.role}</option>)}</select></Field>
          <div className={styles.formGrid}><Field label="From date"><input type="date" required value={leaveForm.from} onChange={e=>setLeaveForm({...leaveForm,from:e.target.value})}/></Field><Field label="To date"><input type="date" min={leaveForm.from} required value={leaveForm.to} onChange={e=>setLeaveForm({...leaveForm,to:e.target.value})}/></Field></div>
          <Field label="Affected batch"><select value={leaveForm.batchName} onChange={e=>setLeaveForm({...leaveForm,batchName:e.target.value})}><option value="">Select affected batch</option>{(staff.find(s=>s.id===leaveForm.staffId)?.batches||[]).map((b,i)=><option key={i}>{b.batchName}</option>)}</select></Field>
          <Field label="Reason"><textarea rows={3} value={leaveForm.reason} onChange={e=>setLeaveForm({...leaveForm,reason:e.target.value})} placeholder="Enter reason for leave"/></Field>
          <div className={styles.leaveDaysPreview}>Total leave days <strong>{daysBetween(leaveForm.from,leaveForm.to)} day(s)</strong></div>
          <div className={styles.modalActions}><button type="button" className={styles.secondaryButton} onClick={()=>setLeaveModal(false)}>Cancel</button><button type="submit" className={styles.primaryButton}>Submit Request</button></div>
        </form>
      </Modal>}

      {payModal && <Modal title={editingPayroll?"Edit Payroll Record":"Add Payroll Record"} onClose={()=>setPayModal(false)}>
        <form className={styles.form} onSubmit={submitPayroll}>
          <Field label="Staff member *"><select required value={payForm.staffId} onChange={e=>setPayForm({...payForm,staffId:e.target.value,batchName:""})}><option value="">Select staff</option>{staff.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <div className={styles.formGrid}><Field label="Payroll month"><input type="month" required value={payForm.month} onChange={e=>setPayForm({...payForm,month:e.target.value})}/></Field><Field label="Batch *"><select required value={payForm.batchName} onChange={e=>setPayForm({...payForm,batchName:e.target.value})}><option value="">Select batch</option>{(staff.find(s=>s.id===payForm.staffId)?.batches||[]).map((b,i)=><option key={i} value={b.batchName}>{b.batchName}</option>)}</select></Field><Field label="Monthly payable (₹)"><input type="number" min="0" required value={payForm.payable} onChange={e=>setPayForm({...payForm,payable:Number(e.target.value)})}/></Field><Field label="Amount paid (₹)"><input type="number" min="0" max={payForm.payable} required value={payForm.paid} onChange={e=>setPayForm({...payForm,paid:Number(e.target.value)})}/></Field><Field label="Payment date"><input type="date" value={payForm.paidDate} onChange={e=>setPayForm({...payForm,paidDate:e.target.value})}/></Field></div>
          <Field label="Payment note / reference"><input value={payForm.note} onChange={e=>setPayForm({...payForm,note:e.target.value})} placeholder="Cash, bank transfer, transaction reference..."/></Field>
          <div className={styles.payPreview}><span>Pending balance</span><strong>{money(Math.max(0,payForm.payable-payForm.paid))}</strong></div>
          <div className={styles.modalActions}><button type="button" className={styles.secondaryButton} onClick={()=>setPayModal(false)}>Cancel</button><button type="submit" className={styles.primaryButton}>Save Payroll</button></div>
        </form>
      </Modal>}

      {detail && <Modal title="Staff Profile Details" onClose={()=>setDetail(null)} wide>
        <div className={styles.profileHeader}><Avatar name={detail.name} large/><div><h3>{detail.name}</h3><p>{detail.role} • Joined {detail.joiningDate || "—"}</p><Status value={detail.status}/></div><button className={styles.secondaryButton} onClick={()=>{setDetail(null);openEditStaff(detail);}}><Pencil size={14}/> Edit</button></div>
        <div className={styles.profileInfoGrid}><Info icon={<Phone/>} label="Phone" value={detail.phone}/><Info icon={<Mail/>} label="Email" value={detail.email}/><Info icon={<GraduationCap/>} label="Qualification" value={detail.qualification}/><Info icon={<Building2/>} label="Address" value={detail.address}/></div>
        <h3 className={styles.subTitle}>Attendance summary</h3>
        {(()=>{const c=staffAttendanceCount(detail.id);const pct=c.total?Math.round(c.present/c.total*100):0;return <div className={styles.profileStats}><Mini label="Classes / days marked" value={c.total}/><Mini label="Present" value={c.present} tone="green"/><Mini label="Absent" value={c.absent} tone="rose"/><Mini label="Attendance" value={`${pct}%`} tone="purple"/></div>;})()}
        <h3 className={styles.subTitle}>Assigned batches & monthly amount</h3>
        <div className={styles.tableWrap}><table><thead><tr><th>Batch</th><th>Monthly amount</th><th>Payroll status ({monthLabel(month)})</th><th>Paid</th><th>Pending</th><th></th></tr></thead><tbody>{detail.batches.length?detail.batches.map((b,i)=>{const p=payroll.find(x=>x.staffId===detail.id&&x.month===month&&x.batchName===b.batchName);return <tr key={i}><td><strong>{b.batchName}</strong></td><td>{money(b.monthlyAmount)}</td><td><Status value={p?(p.paid>=p.payable?"Paid":p.paid>0?"Partial":"Pending"):"Not created"}/></td><td>{money(p?.paid||0)}</td><td>{money(Math.max(0,(p?.payable??b.monthlyAmount)-(p?.paid||0)))}</td><td><button className={styles.smallAdd} onClick={()=>addPayrollFromBatch(detail,b)}>Create</button></td></tr>;}) : <tr><td colSpan={6}>No batches assigned.</td></tr>}</tbody></table></div>
        <h3 className={styles.subTitle}>Leave history</h3>
        {leaves.filter(l=>l.staffId===detail.id).length?leaves.filter(l=>l.staffId===detail.id).map(l=><div className={styles.listRow} key={l.id}><div><strong>{l.from} – {l.to} ({l.days} days)</strong><small>{l.batchName||"No batch"} • {l.reason||"No reason"}</small></div><Status value={l.status}/></div>):<Empty text="No leave history."/>}
      </Modal>}
    </main>
  );
}

function Stat({icon,label,value,tone,hint}:{icon:React.ReactNode;label:string;value:React.ReactNode;tone:string;hint:string}) {
  return <article className={`${styles.statCard} ${styles[tone]}`}><div className={styles.statIcon}>{icon}</div><span>{label}</span><strong>{value}</strong><small>{hint}</small></article>;
}
function Mini({label,value,tone="purple"}:{label:string;value:React.ReactNode;tone?:string}) {
  return <div className={`${styles.miniCard} ${styles[`mini_${tone}`]}`}><span>{label}</span><strong>{value}</strong></div>;
}
function Avatar({name,large=false}:{name:string;large?:boolean}) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase();
  return <div className={`${styles.avatar} ${large?styles.avatarLarge:""}`}>{initials||"ST"}</div>;
}
function Status({value}:{value:string}) {
  const cls = value==="Present"||value==="Approved"||value==="Active"||value==="Paid" ? styles.statusGreen :
    value==="Absent"||value==="Rejected"||value==="Inactive"||value==="Pending" ? styles.statusRose :
    styles.statusAmber;
  return <span className={`${styles.status} ${cls}`}>{value}</span>;
}
function Empty({text}:{text:string}) { return <div className={styles.empty}><AlertCircle size={22}/><span>{text}</span></div>; }
function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className={styles.field}>{label}{children}</label>; }
function Info({icon,label,value}:{icon:React.ReactNode;label:string;value:string}) { return <div className={styles.infoItem}><span>{icon}</span><div><small>{label}</small><strong>{value||"—"}</strong></div></div>; }
function Modal({title,children,onClose,wide=false}:{title:string;children:React.ReactNode;onClose:()=>void;wide?:boolean}) {
  return <div className={styles.overlay} onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section className={`${styles.modal} ${wide?styles.modalWide:""}`} role="dialog" aria-modal="true" aria-label={title}><header className={styles.modalHeader}><h2>{title}</h2><button className={styles.iconButton} onClick={onClose} aria-label="Close"><X size={17}/></button></header>{children}</section></div>;
}
