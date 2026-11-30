"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Users, CalendarCheck, Wallet, IndianRupee, GraduationCap, BriefcaseBusiness, RefreshCw, Printer, ArrowUpRight, FileSpreadsheet } from "lucide-react";
import { loadReportsData, formatINR, type ReportsData } from "./report-data";
import styles from "./reports.module.css";

const reportCards = [
  { id: "students", title: "Student Reports", desc: "Student strength, status and demographics", links: ["Student List", "Active Students", "Inactive Students"], icon: Users, tone: "violet" },
  { id: "attendance", title: "Attendance Reports", desc: "Daily, monthly and batch-wise attendance", links: ["Daily Report", "Monthly Summary", "Absentee List"], icon: CalendarCheck, tone: "blue" },
  { id: "fees", title: "Fees Reports", desc: "Collection, pending fees and payment analysis", links: ["Collection Report", "Pending Fees", "Fee Summary"], icon: Wallet, tone: "green" },
  { id: "finance", title: "Finance Reports", desc: "Income, expenses and transaction analysis", links: ["Financial Summary", "Income Report", "Daily Transactions"], icon: IndianRupee, tone: "amber" },
  { id: "exams", title: "Exam Reports", desc: "Examination results and subject analysis", links: ["Exam Results", "Subject Analysis", "All Exams"], icon: GraduationCap, tone: "pink" },
  { id: "staff", title: "Staff Reports", desc: "Staff directory, attendance and payroll", links: ["Staff List", "Attendance Report", "Salary Report"], icon: BriefcaseBusiness, tone: "cyan" },
];

export default function ReportsPage() {
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await loadReportsData());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load report data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const counts = data ? [
    ["Students", data.students.length],
    ["Attendance records", data.attendance.length],
    ["Fee records", data.fees.length],
    ["Transactions", data.transactions.length],
    ["Staff records", data.staff.length],
  ] as const : [];

  const cardCount = (id: string) => {
    if (!data) return 0;
    if (id === "students") return data.students.length;
    if (id === "attendance") return data.attendance.length;
    if (id === "fees") return data.fees.length;
    if (id === "finance") return data.transactions.length;
    if (id === "exams") return data.exams.length + data.results.length;
    return data.staff.length;
  };

  const totalPaid = data?.fees.reduce((sum, row) => sum + row.paidAmount, 0) || 0;
  const totalPending = data?.fees.reduce((sum, row) => sum + row.pendingAmount, 0) || 0;

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div>
          <span className={styles.eyebrow}>STUDY ARENA / INSIGHTS</span>
          <h1>Reports <em>&amp; Analytics</em></h1>
          <p>Live reports generated from your institute records.</p>
        </div>
        <div className={styles.heroActions}>
          <button className={styles.secondaryButton} onClick={() => void refresh()} disabled={loading}><RefreshCw size={17} /> Refresh</button>
          <button className={styles.primaryButton} onClick={() => window.print()}><Printer size={17} /> Print Overview</button>
        </div>
      </header>

      {error && <div className={styles.error}><b>Some report data could not be loaded.</b><span>{error}</span><button onClick={() => void refresh()}>Retry</button></div>}

      <section className={styles.statGrid}>
        {counts.map(([label, value], index) => (
          <article className={styles.statCard} key={label}>
            <span className={styles.statIcon}>{[<Users key="u"/>,<CalendarCheck key="a"/>,<Wallet key="f"/>,<Activity key="t"/>,<BriefcaseBusiness key="s"/>][index]}</span>
            <div><strong>{loading ? "—" : value}</strong><small>{label}</small></div>
          </article>
        ))}
      </section>

      <section className={styles.moneyStrip}>
        <div><span>Fees collected</span><strong>{loading ? "—" : formatINR(totalPaid)}</strong></div>
        <div><span>Outstanding fees</span><strong>{loading ? "—" : formatINR(totalPending)}</strong></div>
        <div><span>Exam records</span><strong>{loading ? "—" : (data?.exams.length || 0) + (data?.results.length || 0)}</strong></div>
      </section>

      <div className={styles.sectionTitle}>
        <div><span>REPORT LIBRARY</span><h2>Explore institute reports</h2></div>
        <span className={styles.liveTag}><i/> Live data</span>
      </div>

      <section className={styles.reportGrid}>
        {reportCards.map((card) => {
          const Icon = card.icon;
          return (
            <article className={styles.reportCard} key={card.id}>
              <div className={styles.cardTop}>
                <span className={`${styles.cardIcon} ${styles[card.tone]}`}><Icon size={23}/></span>
                <span className={styles.recordCount}>{loading ? "…" : `${cardCount(card.id)} records`}</span>
              </div>
              <h3>{card.title}</h3>
              <p>{card.desc}</p>
              <div className={styles.reportLinks}>{card.links.map(label => <span key={label}>{label}<ArrowUpRight size={13}/></span>)}</div>
              <Link className={styles.openButton} href={`/admin/reports/${card.id}`}>Open Module <ArrowUpRight size={16}/></Link>
            </article>
          );
        })}
      </section>
      <footer className={styles.footer}><FileSpreadsheet size={16}/> Reports are generated from the connected STUDY ARENA records. Local-only modules are identified in their detailed report.</footer>
    </main>
  );
}
