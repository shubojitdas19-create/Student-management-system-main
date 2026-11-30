"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarCheck,
  FileSpreadsheet,
  GraduationCap,
  IndianRupee,
  Printer,
  RefreshCw,
  Users,
  Wallet,
} from "lucide-react";
import { loadReportsData, formatINR, type ReportsData } from "./report-data";
import {
  ActionButton,
  ActionLink,
  AdminWorkspace,
  KpiStrip,
  PageToolbar,
} from "@/components/admin/ui";

const reportCards = [
  {
    id: "students",
    title: "Student Reports",
    desc: "Student strength, active status, batch allocation, and demographics.",
    links: ["Student List", "Active Students", "Inactive Students"],
    icon: Users,
  },
  {
    id: "attendance",
    title: "Attendance Reports",
    desc: "Daily attendance logs, monthly summary trends, and absentee tracking.",
    links: ["Daily Report", "Monthly Summary", "Absentee List"],
    icon: CalendarCheck,
  },
  {
    id: "fees",
    title: "Fees Reports",
    desc: "Tuition fee totals, collections, discounts, and outstanding balances.",
    links: ["Collection Report", "Pending Fees", "Fee Summary"],
    icon: Wallet,
  },
  {
    id: "finance",
    title: "Finance Reports",
    desc: "Income streams, institutional expenses, and daily transaction ledgers.",
    links: ["Financial Summary", "Income Report", "Daily Transactions"],
    icon: IndianRupee,
  },
  {
    id: "exams",
    title: "Exam Reports",
    desc: "Scheduled examinations, subject performance, and recorded results.",
    links: ["Exam Results", "Subject Analysis", "All Exams"],
    icon: GraduationCap,
  },
  {
    id: "staff",
    title: "Staff Reports",
    desc: "Faculty and staff directory, attendance history, and payroll records.",
    links: ["Staff List", "Attendance Report", "Salary Report"],
    icon: BriefcaseBusiness,
  },
] as const;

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

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const cardCount = (id: (typeof reportCards)[number]["id"]) => {
    if (!data) return 0;
    if (id === "students") return data.students.length;
    if (id === "attendance") return data.attendance.length;
    if (id === "fees") return data.fees.length;
    if (id === "finance") return data.transactions.length;
    if (id === "exams") return data.exams.length + data.results.length;
    return data.staff.length;
  };

  const totalPaid = data?.fees.reduce((sum, row) => sum + Number(row.paidAmount || 0), 0) || 0;
  const totalPending =
    data?.fees.reduce((sum, row) => sum + Number(row.pendingAmount || 0), 0) || 0;
  const examTotal = (data?.exams.length || 0) + (data?.results.length || 0);

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Reports & Analytics"
        subtitle="Live operational, academic, and financial reports generated from institute records."
        actions={
          <div className="flex items-center gap-2 print:hidden">
            <ActionButton
              variant="secondary"
              icon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />}
              onClick={() => void refresh()}
              disabled={loading}
            >
              Refresh
            </ActionButton>
            <ActionButton
              variant="primary"
              icon={<Printer className="h-4 w-4" />}
              onClick={() => window.print()}
            >
              Print Overview
            </ActionButton>
          </div>
        }
      />

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sa-danger)]/25 bg-[var(--sa-danger-soft)] px-4 py-2.5 text-[13px] text-[var(--sa-danger)] md:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              <strong>Some report data could not be loaded:</strong> {error}
            </span>
          </div>
          <ActionButton variant="secondary" onClick={() => void refresh()}>
            Retry
          </ActionButton>
        </div>
      )}

      <KpiStrip
        columns={5}
        items={[
          {
            id: "students",
            label: "Students",
            value: loading ? "—" : data?.students.length ?? 0,
            hint: "Enrolled student records",
            icon: <Users className="h-4 w-4" />,
            tone: "accent",
          },
          {
            id: "attendance",
            label: "Attendance",
            value: loading ? "—" : data?.attendance.length ?? 0,
            hint: "Logged roll-call entries",
            icon: <CalendarCheck className="h-4 w-4" />,
          },
          {
            id: "fees",
            label: "Fee Records",
            value: loading ? "—" : data?.fees.length ?? 0,
            hint: "Tuition invoices & plans",
            icon: <Wallet className="h-4 w-4" />,
            tone: "success",
          },
          {
            id: "transactions",
            label: "Transactions",
            value: loading ? "—" : data?.transactions.length ?? 0,
            hint: "Income & expense ledger",
            icon: <Activity className="h-4 w-4" />,
          },
          {
            id: "staff",
            label: "Staff Records",
            value: loading ? "—" : data?.staff.length ?? 0,
            hint: "Directory & HR profiles",
            icon: <BriefcaseBusiness className="h-4 w-4" />,
          },
        ]}
      />

      {/* Flush INR & Academic Summary Strip */}
      <section className="grid grid-cols-1 divide-y divide-[var(--sa-border)] border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="flex items-center justify-between px-4 py-3.5 md:px-5">
          <span className="text-[12.5px] font-medium text-[var(--sa-text-muted)]">
            Fees Collected
          </span>
          <strong className="sa-num text-[17px] font-bold text-[var(--sa-success)]">
            {loading ? "—" : formatINR(totalPaid)}
          </strong>
        </div>
        <div className="flex items-center justify-between px-4 py-3.5 md:px-5">
          <span className="text-[12.5px] font-medium text-[var(--sa-text-muted)]">
            Outstanding Fees
          </span>
          <strong
            className={`sa-num text-[17px] font-bold ${
              totalPending > 0 ? "text-[var(--sa-warning)]" : "text-[var(--sa-text)]"
            }`}
          >
            {loading ? "—" : formatINR(totalPending)}
          </strong>
        </div>
        <div className="flex items-center justify-between px-4 py-3.5 md:px-5">
          <span className="text-[12.5px] font-medium text-[var(--sa-text-muted)]">
            Exam &amp; Result Records
          </span>
          <strong className="sa-num text-[17px] font-bold text-[var(--sa-text)]">
            {loading ? "—" : examTotal}
          </strong>
        </div>
      </section>

      {/* Report Modules Grid */}
      <div className="flex flex-1 flex-col bg-[var(--sa-canvas)]">
        <div className="flex items-center justify-between border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3 md:px-5">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--sa-text)]">
              Report Library
            </h2>
            <p className="text-[12px] text-[var(--sa-text-muted)]">
              Select a domain to filter by date range, inspect charts, export CSV, or print.
            </p>
          </div>
          <span className="sa-num text-[12px] font-medium text-[var(--sa-text-muted)]">
            {reportCards.length} modules
          </span>
        </div>

        <section className="grid flex-1 grid-cols-1 gap-4 p-4 md:grid-cols-2 md:p-5 xl:grid-cols-3">
          {reportCards.map((card) => {
            const Icon = card.icon;
            const count = cardCount(card.id);
            return (
              <article
                key={card.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-4 transition-colors hover:border-[var(--sa-border-strong)] md:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-accent)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="sa-num rounded-md border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--sa-text-secondary)]">
                      {loading ? "..." : `${count} ${count === 1 ? "record" : "records"}`}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-[15.5px] font-semibold tracking-tight text-[var(--sa-text)]">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--sa-text-muted)]">
                      {card.desc}
                    </p>
                  </div>

                  <div className="divide-y divide-[var(--sa-border)] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-canvas)]">
                    {card.links.map((label) => (
                      <Link
                        key={label}
                        href={`/admin/reports/${card.id}`}
                        className="flex items-center justify-between px-3 py-2 text-[12.5px] font-medium text-[var(--sa-text-secondary)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                      >
                        <span>{label}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                      </Link>
                    ))}
                  </div>
                </div>

                <ActionLink
                  href={`/admin/reports/${card.id}`}
                  variant="secondary"
                  icon={<ArrowUpRight className="h-4 w-4" />}
                  className="w-full"
                >
                  Open {card.title}
                </ActionLink>
              </article>
            );
          })}
        </section>

        <footer className="flex items-center gap-2 border-t border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3 text-[12px] text-[var(--sa-text-muted)] md:px-5">
          <FileSpreadsheet className="h-4 w-4 shrink-0" />
          <span>
            Reports are generated live from connected institute records and local module storage.
          </span>
        </footer>
      </div>
    </AdminWorkspace>
  );
}
