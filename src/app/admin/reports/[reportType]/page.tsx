"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  BriefcaseBusiness,
  CalendarCheck,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Printer,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { loadReportsData, formatINR, type ReportRow, type ReportsData } from "../report-data";
import {
  ActionButton,
  ActionLink,
  AdminWorkspace,
  EmptyState,
  FilterBar,
  KpiStrip,
  PageToolbar,
  StatusIndicator,
  type KpiItem,
} from "@/components/admin/ui";

type ReportKey = "students" | "attendance" | "fees" | "finance" | "exams" | "staff";

const titles: Record<ReportKey, string> = {
  students: "Student Reports",
  attendance: "Attendance Reports",
  fees: "Fees Reports",
  finance: "Finance Reports",
  exams: "Examination Reports",
  staff: "Staff Reports",
};

const descriptions: Record<ReportKey, string> = {
  students: "Student strength, active status, batch allocation, and demographics.",
  attendance: "Attendance trends, daily presence, and absentee analysis.",
  fees: "Fee totals, collections, discounts, and outstanding balances.",
  finance: "Income, expenses, and transaction ledger summary.",
  exams: "Exam schedules and recorded student results.",
  staff: "Staff directory, attendance, and payroll overview.",
};

const icons: Record<ReportKey, React.ComponentType<{ className?: string }>> = {
  students: Users,
  attendance: CalendarCheck,
  fees: Wallet,
  finance: TrendingUp,
  exams: GraduationCap,
  staff: BriefcaseBusiness,
};

const money = (v: number) => formatINR(v);
const safeDate = (v: unknown) => String(v || "").slice(0, 10);

function formatColLabel(col: string): string {
  return col.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
}

function isCurrencyCol(col: string): boolean {
  return col === "amount" || col.includes("Amount");
}

function isMonoCol(col: string): boolean {
  return (
    isCurrencyCol(col) ||
    ["id", "admissionNo", "date", "examDate", "joiningDate", "mobile", "phone", "marks", "totalMarks"].includes(
      col
    )
  );
}

function statusTone(value: string): "success" | "warning" | "danger" | "info" | "neutral" {
  const lower = value.toLowerCase();
  if (["active", "present", "paid", "completed", "pass", "passed", "income"].includes(lower)) {
    return "success";
  }
  if (["pending", "partial", "late", "scheduled", "draft"].includes(lower)) {
    return "warning";
  }
  if (["inactive", "absent", "overdue", "suspended", "fail", "failed", "expense", "cancelled"].includes(lower)) {
    return "danger";
  }
  return "neutral";
}

function exportCsv(filename: string, rows: ReportRow[]) {
  if (!rows.length) return;
  const keys = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  const csv = [
    keys.join(","),
    ...rows.map((row) =>
      keys
        .map((key) => `"${String(row[key] ?? "").replace(/"/g, '""')}"`)
        .join(",")
    ),
  ].join("\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" })
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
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

  const validKey = Object.prototype.hasOwnProperty.call(titles, key);

  const rows = useMemo(() => {
    if (!data || !validKey) return [];
    let source: ReportRow[] = [];
    if (key === "students") source = data.students;
    if (key === "attendance") source = data.attendance;
    if (key === "fees") source = data.fees;
    if (key === "finance") source = data.transactions;
    if (key === "exams") source = [...data.exams, ...data.results];
    if (key === "staff") source = data.staff;

    return source.filter((row) => {
      const textMatch =
        !search ||
        Object.values(row).some((value) =>
          String(value ?? "").toLowerCase().includes(search.toLowerCase())
        );
      const date = safeDate(
        row.date || row.createdAt || row.examDate || row.joiningDate || row.paidDate
      );
      const fromMatch = !from || !date || date >= from;
      const toMatch = !to || !date || date <= to;
      return textMatch && fromMatch && toMatch;
    });
  }, [data, key, validKey, search, from, to]);

  if (!validKey) {
    return (
      <AdminWorkspace>
        <PageToolbar
          title="Report Not Found"
          subtitle="The requested report category is not available."
          actions={
            <ActionLink
              href="/admin/reports"
              variant="primary"
              icon={<ArrowLeft className="h-4 w-4" />}
            >
              Back to Reports
            </ActionLink>
          }
        />
        <div className="flex flex-1 items-center justify-center bg-[var(--sa-surface)]">
          <EmptyState
            icon={<FileSpreadsheet className="h-5 w-5" />}
            title="Report module not found"
            description="Return to the Reports & Analytics hub to select an available report."
            action={
              <ActionLink href="/admin/reports" variant="secondary">
                Open Reports Hub
              </ActionLink>
            }
          />
        </div>
      </AdminWorkspace>
    );
  }

  const Icon = icons[key];
  const total = rows.length;
  const present =
    key === "attendance"
      ? rows.filter((r) => String(r.status).toLowerCase() === "present").length
      : 0;
  const absent =
    key === "attendance"
      ? rows.filter((r) => ["absent", "late"].includes(String(r.status).toLowerCase())).length
      : 0;
  const paid =
    key === "fees" ? rows.reduce((s, r) => s + Number(r.paidAmount || 0), 0) : 0;
  const pending =
    key === "fees" ? rows.reduce((s, r) => s + Number(r.pendingAmount || 0), 0) : 0;
  const income =
    key === "finance"
      ? rows
          .filter((r) => r.type === "income")
          .reduce((s, r) => s + Number(r.amount || 0), 0)
      : 0;
  const expense =
    key === "finance"
      ? rows
          .filter((r) => r.type === "expense")
          .reduce((s, r) => s + Number(r.amount || 0), 0)
      : 0;
  const active =
    key === "students"
      ? rows.filter((r) => String(r.status).toLowerCase() === "active").length
      : 0;
  const inactive =
    key === "students"
      ? rows.filter((r) => String(r.status).toLowerCase() === "inactive").length
      : 0;
  const activeStaff =
    key === "staff"
      ? rows.filter((r) => String(r.status || "Active").toLowerCase() === "active").length
      : 0;

  const kpiItems: KpiItem[] = [
    {
      id: "total",
      label: "Total Records",
      value: loading ? "—" : total,
      hint: "Matching active filters",
      icon: <Icon className="h-4 w-4" />,
      tone: "accent",
    },
    ...(key === "students"
      ? [
          {
            id: "active",
            label: "Active Students",
            value: loading ? "—" : active,
            tone: "success" as const,
          },
          {
            id: "inactive",
            label: "Inactive Students",
            value: loading ? "—" : inactive,
            tone: inactive > 0 ? ("warning" as const) : ("default" as const),
          },
        ]
      : []),
    ...(key === "attendance"
      ? [
          {
            id: "present",
            label: "Present",
            value: loading ? "—" : present,
            tone: "success" as const,
          },
          {
            id: "absent",
            label: "Absent / Late",
            value: loading ? "—" : absent,
            tone: absent > 0 ? ("danger" as const) : ("default" as const),
          },
          {
            id: "rate",
            label: "Presence Rate",
            value: loading
              ? "—"
              : total > 0
                ? `${Math.round((present / total) * 100)}%`
                : "0%",
            tone: "accent" as const,
          },
        ]
      : []),
    ...(key === "fees"
      ? [
          {
            id: "collected",
            label: "Collected",
            value: loading ? "—" : money(paid),
            tone: "success" as const,
          },
          {
            id: "pending",
            label: "Pending Balance",
            value: loading ? "—" : money(pending),
            tone: pending > 0 ? ("warning" as const) : ("default" as const),
          },
        ]
      : []),
    ...(key === "finance"
      ? [
          {
            id: "income",
            label: "Total Income",
            value: loading ? "—" : money(income),
            tone: "success" as const,
          },
          {
            id: "expense",
            label: "Total Expense",
            value: loading ? "—" : money(expense),
            tone: expense > 0 ? ("danger" as const) : ("default" as const),
          },
          {
            id: "net",
            label: "Net Balance",
            value: loading ? "—" : money(income - expense),
            tone: income - expense >= 0 ? ("accent" as const) : ("danger" as const),
          },
        ]
      : []),
    ...(key === "exams"
      ? [
          {
            id: "exams-count",
            label: "Scheduled Exams",
            value: loading ? "—" : data?.exams.length || 0,
          },
          {
            id: "results-count",
            label: "Recorded Results",
            value: loading ? "—" : data?.results.length || 0,
            tone: "success" as const,
          },
        ]
      : []),
    ...(key === "staff"
      ? [
          {
            id: "active-staff",
            label: "Active Staff",
            value: loading ? "—" : activeStaff,
            tone: "success" as const,
          },
          {
            id: "payroll-count",
            label: "Payroll Entries",
            value: loading ? "—" : data?.payroll.length || 0,
          },
        ]
      : []),
  ];

  const chartItems: { label: string; value: number; formatted: string; tone: string }[] =
    key === "attendance"
      ? [
          { label: "Present", value: present, formatted: String(present), tone: "var(--sa-success)" },
          { label: "Absent / Late", value: absent, formatted: String(absent), tone: "var(--sa-danger)" },
        ]
      : key === "students"
        ? [
            { label: "Active", value: active, formatted: String(active), tone: "var(--sa-success)" },
            { label: "Inactive", value: inactive, formatted: String(inactive), tone: "var(--sa-warning)" },
          ]
        : key === "fees"
          ? [
              { label: "Collected", value: paid, formatted: money(paid), tone: "var(--sa-success)" },
              { label: "Pending", value: pending, formatted: money(pending), tone: "var(--sa-warning)" },
            ]
          : key === "finance"
            ? [
                { label: "Income", value: income, formatted: money(income), tone: "var(--sa-success)" },
                { label: "Expense", value: expense, formatted: money(expense), tone: "var(--sa-danger)" },
              ]
            : key === "exams"
              ? [
                  {
                    label: "Exams",
                    value: data?.exams.length || 0,
                    formatted: String(data?.exams.length || 0),
                    tone: "var(--sa-accent)",
                  },
                  {
                    label: "Results",
                    value: data?.results.length || 0,
                    formatted: String(data?.results.length || 0),
                    tone: "var(--sa-success)",
                  },
                ]
              : [
                  { label: "Total Staff", value: total, formatted: String(total), tone: "var(--sa-accent)" },
                  { label: "Active Staff", value: activeStaff, formatted: String(activeStaff), tone: "var(--sa-success)" },
                ];

  const chartMax = Math.max(1, ...chartItems.map((x) => x.value));
  const chartSum = chartItems.reduce((acc, item) => acc + item.value, 0);

  const columns =
    key === "students"
      ? ["admissionNo", "name", "batch", "guardian", "mobile", "status"]
      : key === "attendance"
        ? ["date", "student", "batch", "status", "remarks"]
        : key === "fees"
          ? ["id", "amount", "paidAmount", "pendingAmount"]
          : key === "finance"
            ? ["date", "type", "title", "description", "category", "amount", "method", "status"]
            : key === "exams"
              ? ["name", "subject", "batchName", "examDate", "studentName", "marks", "totalMarks", "status"]
              : ["name", "role", "phone", "email", "joiningDate", "status"];

  const display = (row: ReportRow, col: string): string => {
    const value = row[col];
    if (
      ["amount", "paidAmount", "pendingAmount", "marks", "totalMarks"].includes(col) &&
      value !== undefined &&
      value !== null &&
      value !== ""
    ) {
      return isCurrencyCol(col) ? money(Number(value)) : String(value);
    }
    return value === undefined || value === null || value === "" ? "—" : String(value);
  };

  const hasFilters = Boolean(search || from || to);

  return (
    <AdminWorkspace>
      <PageToolbar
        title={titles[key]}
        subtitle={descriptions[key]}
        leading={
          <ActionLink
            href="/admin/reports"
            variant="ghost"
            icon={<ArrowLeft className="h-4 w-4" />}
            className="px-2 print:hidden"
          >
            Reports
          </ActionLink>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <ActionButton
              variant="secondary"
              icon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />}
              onClick={() => void refresh()}
              disabled={loading}
            >
              Refresh
            </ActionButton>
            <ActionButton
              variant="secondary"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={() => exportCsv(`${key}-report.csv`, rows)}
              disabled={!rows.length}
            >
              Export CSV
            </ActionButton>
            <ActionButton
              variant="primary"
              icon={<Printer className="h-4 w-4" />}
              onClick={() => window.print()}
            >
              Print Report
            </ActionButton>
          </div>
        }
      />

      {error && (
        <div className="flex items-center gap-2 border-b border-[var(--sa-danger)]/25 bg-[var(--sa-danger-soft)] px-4 py-2.5 text-[13px] text-[var(--sa-danger)] md:px-5">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <KpiStrip
        columns={kpiItems.length >= 4 ? 4 : 3}
        items={kpiItems}
      />

      {/* Flush Filter Bar */}
      <div className="print:hidden">
        <FilterBar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search report records..."
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 py-1 text-[12px] text-[var(--sa-text-muted)]">
                <span>From</span>
                <input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="sa-num border-0 bg-transparent text-[12.5px] font-medium text-[var(--sa-text)] outline-none"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 py-1 text-[12px] text-[var(--sa-text-muted)]">
                <span>To</span>
                <input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="sa-num border-0 bg-transparent text-[12.5px] font-medium text-[var(--sa-text)] outline-none"
                />
              </label>
              {hasFilters && (
                <ActionButton
                  variant="ghost"
                  icon={<X className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setSearch("");
                    setFrom("");
                    setTo("");
                  }}
                >
                  Clear
                </ActionButton>
              )}
            </div>
          }
          rightSlot={
            <span className="sa-num">
              {rows.length} {rows.length === 1 ? "record" : "records"}
            </span>
          }
        />
      </div>

      {/* Graphical Overview Bar Breakdown */}
      <section className="border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-4 md:px-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[var(--sa-accent)]" />
            <h2 className="text-[14px] font-semibold text-[var(--sa-text)]">
              Graphical Overview
            </h2>
          </div>
          <span className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
            {hasFilters ? "Filtered breakdown" : "All records"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {chartItems.map((item) => {
            const pct =
              chartSum > 0 ? Math.round((item.value / chartSum) * 100) : 0;
            const barWidth =
              item.value > 0 ? Math.max(4, Math.round((item.value / chartMax) * 100)) : 0;
            return (
              <div
                key={item.label}
                className="space-y-2 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-canvas)] px-3.5 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-medium text-[var(--sa-text-secondary)]">
                    {item.label}
                  </span>
                  <div className="flex items-baseline gap-2">
                    <strong className="sa-num text-[15px] font-bold text-[var(--sa-text)]">
                      {loading ? "—" : item.formatted}
                    </strong>
                    {chartSum > 0 && (
                      <span className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                        {pct}%
                      </span>
                    )}
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--sa-surface-subtle)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${barWidth}%`,
                      backgroundColor: item.tone,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Detailed Records Table (Desktop) + Stacked Cards (Mobile) */}
      <section className="flex flex-1 flex-col bg-[var(--sa-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--sa-border)] px-4 py-3 md:px-5">
          <div>
            <h2 className="text-[14.5px] font-semibold text-[var(--sa-text)]">
              Detailed Records
            </h2>
            <p className="text-[12px] text-[var(--sa-text-muted)]">
              Connected institute records and local module storage
            </p>
          </div>
          <span className="sa-num text-[12px] font-medium text-[var(--sa-text-muted)]">
            {rows.length} {rows.length === 1 ? "row" : "rows"}
          </span>
        </div>

        <div className="flex-1">
          {loading ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="sa-skeleton h-12 rounded-lg" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<FileSpreadsheet className="h-5 w-5" />}
              title="No matching records"
              description={
                hasFilters
                  ? "No rows match your current search or date range filter."
                  : "No records have been saved in this category yet. No sample rows are generated."
              }
              action={
                hasFilters ? (
                  <ActionButton
                    variant="secondary"
                    onClick={() => {
                      setSearch("");
                      setFrom("");
                      setTo("");
                    }}
                  >
                    Clear Filters
                  </ActionButton>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* Desktop Full-Width Hairline Table (also used for print) */}
              <div className="hidden overflow-x-auto md:block print:block">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[11.5px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
                      {columns.map((col) => (
                        <th
                          key={col}
                          className={`whitespace-nowrap px-4 py-3 first:pl-5 last:pr-5 ${
                            isCurrencyCol(col) ? "text-right" : ""
                          }`}
                        >
                          {formatColLabel(col)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
                    {rows.map((row, index) => (
                      <tr
                        key={String(row.id || index)}
                        className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                      >
                        {columns.map((col, colIdx) => {
                          const text = display(row, col);
                          return (
                            <td
                              key={col}
                              className={`px-4 py-3 first:pl-5 last:pr-5 ${
                                isMonoCol(col) ? "sa-num whitespace-nowrap" : ""
                              } ${isCurrencyCol(col) ? "text-right font-semibold" : ""} ${
                                colIdx === 0 ? "font-semibold text-[var(--sa-text)]" : "text-[var(--sa-text-secondary)]"
                              }`}
                            >
                              {col === "status" || col === "type" ? (
                                <StatusIndicator
                                  label={text}
                                  tone={statusTone(text)}
                                />
                              ) : (
                                text
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Full-Bleed Record Cards */}
              <div className="divide-y divide-[var(--sa-border)] md:hidden print:hidden">
                {rows.map((row, index) => {
                  const primaryCol =
                    columns.includes("name")
                      ? "name"
                      : columns.includes("title")
                        ? "title"
                        : columns.includes("student")
                          ? "student"
                          : columns[0];
                  const statusCol = columns.includes("status")
                    ? "status"
                    : columns.includes("type")
                      ? "type"
                      : null;
                  const metaCols = columns.filter(
                    (c) => c !== primaryCol && c !== statusCol
                  );

                  return (
                    <article key={String(row.id || index)} className="space-y-2.5 px-4 py-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">
                          {display(row, primaryCol)}
                        </h3>
                        {statusCol && (
                          <StatusIndicator
                            label={display(row, statusCol)}
                            tone={statusTone(display(row, statusCol))}
                          />
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-canvas)] px-3 py-2.5 text-[12.5px]">
                        {metaCols.map((col) => (
                          <div key={col} className="min-w-0">
                            <span className="block text-[10.5px] font-medium uppercase tracking-wider text-[var(--sa-text-muted)]">
                              {formatColLabel(col)}
                            </span>
                            <span
                              className={`block truncate font-medium text-[var(--sa-text)] ${
                                isMonoCol(col) ? "sa-num" : ""
                              }`}
                            >
                              {display(row, col)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <footer className="border-t border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-4 py-2.5 text-[12px] text-[var(--sa-text-muted)] md:px-5">
          Data source: connected institute records and existing local module storage. Categories without entries display zero; no sample report rows are generated.
        </footer>
      </section>
    </AdminWorkspace>
  );
}
