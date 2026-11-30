"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Printer, RefreshCw, Download, Users, CalendarCheck, Wallet, TrendingUp, GraduationCap, BriefcaseBusiness } from "lucide-react";
import { loadReportsData, formatINR, type ReportsData } from "../report-data";
import styles from "./report-detail.module.css";

type ReportKey = "students" | "attendance" | "fees" | "finance" | "exams" | "staff";
const titles: Record<ReportKey, string> = {
  students: "Student Reports", attendance: "Attendance Reports", fees: "Fees Reports",
  finance: "Finance Reports", exams: "Examination Reports", staff: "Staff Reports",
};
const descriptions: Record<ReportKey, string> = {
  students: "Student strength, active status and demographic records.",
  attendance: "Attendance trends, daily presence and absentee analysis.",
  fees: "Fee amount, collections and outstanding balance.",
  finance: "Income, expenses and transaction summary.",
  exams: "Exam schedules and recorded student results.",
  staff: "Staff directory, attendance and payroll overview.",
};
const icons: Record<ReportKey, any> = { students: Users, attendance: CalendarCheck, fees: Wallet, finance: TrendingUp, exams: GraduationCap, staff: BriefcaseBusiness };
const money = (v: number) => formatINR(v);
const safeDate = (v: any) => String(v || "").slice(0, 10);

function exportCsv(filename: string, rows: Record<string, any>[]) {
  if (!rows.length) return;
  const keys = Array.from(new Set(rows.flatMap(row => Object.keys(row))));
  const csv = [keys.join(","), ...rows.map(row => keys.map(key => `"${String(row[key] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}

function BarChart({ title, items }: { title: string; items: { label: string; value: number }[] }) {
  const max = Math.max(1, ...items.map(x => x.value));
  return <section className={styles.chartCard}><h3>{title}</h3><div className={styles.bars}>{items.length ? items.map(item => (
    <div className={styles.barItem} key={item.label}><div className={styles.barTrack}><span style={{ height: `${Math.max(3, item.value / max * 100)}%` }} /></div><b>{item.value}</b><small>{item.label}</small></div>
  )) : <p className={styles.noData}>No records available for this chart.</p>}</div></section>;
}

export default function ReportDetailPage() {
  const params = useParams<{ reportType: string }>();
  const key = params.reportType as ReportKey;
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await loadReportsData()); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load report data."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const validKey = Object.prototype.hasOwnProperty.call(titles, key);
  const rows = useMemo(() => {
    if (!data || !validKey) return [];
    let source: Record<string, any>[] = [];
    if (key === "students") source = data.students;
    if (key === "attendance") source = data.attendance;
    if (key === "fees") source = data.fees;
    if (key === "finance") source = data.transactions;
    if (key === "exams") source = [...data.exams, ...data.results];
    if (key === "staff") source = data.staff;
    return source.filter(row => {
      const textMatch = !search || Object.values(row).some(value => String(value ?? "").toLowerCase().includes(search.toLowerCase()));
      const date = safeDate(row.date || row.createdAt || row.examDate || row.joiningDate || row.paidDate);
      const fromMatch = !from || !date || date >= from;
      const toMatch = !to || !date || date <= to;
      return textMatch && fromMatch && toMatch;
    });
  }, [data, key, validKey, search, from, to]);

  if (!validKey) return <main className={styles.page}><h1>Report not found</h1><Link href="/admin/reports">Back to Reports</Link></main>;

  const Icon = icons[key];
  const total = rows.length;
  const present = key === "attendance" ? rows.filter(r => String(r.status).toLowerCase() === "present").length : 0;
  const absent = key === "attendance" ? rows.filter(r => ["absent", "late"].includes(String(r.status).toLowerCase())).length : 0;
  const paid = key === "fees" ? rows.reduce((s, r) => s + Number(r.paidAmount || 0), 0) : 0;
  const pending = key === "fees" ? rows.reduce((s, r) => s + Number(r.pendingAmount || 0), 0) : 0;
  const income = key === "finance" ? rows.filter(r => r.type === "income").reduce((s, r) => s + Number(r.amount || 0), 0) : 0;
  const expense = key === "finance" ? rows.filter(r => r.type === "expense").reduce((s, r) => s + Number(r.amount || 0), 0) : 0;
  const active = key === "students" ? rows.filter(r => String(r.status).toLowerCase() === "active").length : 0;
  const inactive = key === "students" ? rows.filter(r => String(r.status).toLowerCase() === "inactive").length : 0;

  const chartItems = key === "attendance"
    ? [{ label: "Present", value: present }, { label: "Absent / Late", value: absent }]
    : key === "students"
      ? [{ label: "Active", value: active }, { label: "Inactive", value: inactive }]
      : key === "fees"
        ? [{ label: "Collected", value: paid }, { label: "Pending", value: pending }]
        : key === "finance"
          ? [{ label: "Income", value: income }, { label: "Expense", value: expense }]
          : key === "exams"
            ? [{ label: "Exams", value: data?.exams.length || 0 }, { label: "Results", value: data?.results.length || 0 }]
            : [{ label: "Staff", value: total }, { label: "Active", value: rows.filter(r => String(r.status || "Active").toLowerCase() === "active").length }];

  const columns = key === "students" ? ["admissionNo", "name", "batch", "guardian", "mobile", "status"]
    : key === "attendance" ? ["date", "student", "batch", "status", "remarks"]
    : key === "fees" ? ["id", "amount", "paidAmount", "pendingAmount"]
    : key === "finance" ? ["date", "type", "title", "description", "category", "amount", "method", "status"]
    : key === "exams" ? ["name", "subject", "batchName", "examDate", "studentName", "marks", "totalMarks", "status"]
    : ["name", "role", "phone", "email", "joiningDate", "status"];

  const display = (row: Record<string, any>, col: string) => {
    const value = row[col];
    if (["amount", "paidAmount", "pendingAmount", "marks", "totalMarks"].includes(col) && value !== undefined) return col.includes("Amount") || col === "amount" ? money(Number(value)) : value;
    return value === undefined || value === null || value === "" ? "—" : String(value);
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/admin/reports" className={styles.back}><ArrowLeft size={17}/> All Reports</Link>
        <div className={styles.headerRow}>
          <div className={styles.titleBlock}><span className={styles.eyebrow}>STUDY ARENA / DETAILED REPORT</span><h1><Icon size={30}/> {titles[key]}</h1><p>{descriptions[key]}</p></div>
          <div className={styles.actions}>
            <button className={styles.secondary} onClick={() => void refresh()} disabled={loading}><RefreshCw size={16}/> Refresh</button>
            <button className={styles.secondary} onClick={() => exportCsv(`${key}-report.csv`, rows)} disabled={!rows.length}><Download size={16}/> Export CSV</button>
            <button className={styles.primary} onClick={() => window.print()}><Printer size={16}/> Print Report</button>
          </div>
        </div>
      </header>

      {error && <div className={styles.error}>{error}</div>}

      <section className={styles.filters}>
        <label>Search records<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search report data..."/></label>
        <label>From date<input type="date" value={from} onChange={e => setFrom(e.target.value)}/></label>
        <label>To date<input type="date" value={to} onChange={e => setTo(e.target.value)}/></label>
        <button className={styles.clear} onClick={() => { setSearch(""); setFrom(""); setTo(""); }}>Clear filters</button>
      </section>

      <section className={styles.summary}>
        <article><span>Total records</span><strong>{loading ? "—" : total}</strong></article>
        {key === "students" && <><article><span>Active students</span><strong>{active}</strong></article><article><span>Inactive students</span><strong>{inactive}</strong></article></>}
        {key === "attendance" && <><article><span>Present</span><strong>{present}</strong></article><article><span>Absent / Late</span><strong>{absent}</strong></article></>}
        {key === "fees" && <><article><span>Collected</span><strong>{money(paid)}</strong></article><article><span>Pending</span><strong>{money(pending)}</strong></article></>}
        {key === "finance" && <><article><span>Income</span><strong>{money(income)}</strong></article><article><span>Expense</span><strong>{money(expense)}</strong></article></>}
        {key === "exams" && <><article><span>Exams</span><strong>{data?.exams.length || 0}</strong></article><article><span>Results</span><strong>{data?.results.length || 0}</strong></article></>}
        {key === "staff" && <article><span>Payroll entries</span><strong>{data?.payroll.length || 0}</strong></article>}
      </section>

      <BarChart title="Graphical overview" items={chartItems}/>
      <section className={styles.tableCard}>
        <div className={styles.tableHead}><div><span>REPORT DATA</span><h2>Detailed records</h2></div><small>{rows.length} record(s)</small></div>
        {loading ? <p className={styles.noData}>Loading report records…</p> : rows.length ? (
          <div className={styles.tableWrap}><table><thead><tr>{columns.map(col => <th key={col}>{col.replace(/([A-Z])/g, " $1").replace(/^./, s => s.toUpperCase())}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={row.id || i}>{columns.map(col => <td key={col}>{display(row, col)}</td>)}</tr>)}</tbody></table></div>
        ) : <div className={styles.noData}>No records match this report or the selected filters.</div>}
      </section>
      <p className={styles.sourceNote}>Data source: connected institute records and the existing local module storage. A category with no records will show zero; no sample report rows are generated.</p>
    </main>
  );
}
