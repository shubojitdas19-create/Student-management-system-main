"use client";

import React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarCheck2,
  Clock,
  GraduationCap,
  Layers,
  MessageSquarePlus,
  Plus,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import type { DataRecord } from "@/lib/store";
import { money } from "@/lib/store";
import {
  ActionLink,
  AdminWorkspace,
  EmptyState,
  PageToolbar,
  SA_EASE,
  StatusIndicator,
} from "@/components/admin/ui";

export type ExecutiveDashboardProps = {
  accountName: string;
  dateLabel: string;
  loading: boolean;
  students: DataRecord[];
  batches: DataRecord[];
  recentStudents: DataRecord[];
  activeStudents: number;
  inactiveStudents: number;
  activeBatches: number;
  totalCollection: number;
  pending: number;
  pendingFeeCount: number;
  totalIncome: number;
  totalExpense: number;
  present: number;
  absent: number;
  onLeave: number;
  attendanceTotal: number;
  attendanceRate: number;
  activeStaff: number;
  totalEnquiries: number;
};

function displayValue(value: unknown, fallback = "—"): string {
  if (value === null || value === undefined || value === "") return fallback;
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }
  return fallback;
}

function statusTone(status: string): "success" | "warning" | "danger" | "neutral" {
  const s = status.toLowerCase();
  if (s === "active" || s === "paid" || s === "present") return "success";
  if (s === "pending" || s === "partial") return "warning";
  if (s === "inactive" || s === "absent" || s === "suspended") return "danger";
  return "neutral";
}

export function ExecutiveDashboardView({
  accountName,
  dateLabel,
  loading,
  students,
  batches,
  recentStudents,
  activeStudents,
  inactiveStudents,
  activeBatches,
  totalCollection,
  pending,
  pendingFeeCount,
  totalIncome,
  totalExpense,
  present,
  absent,
  onLeave,
  attendanceTotal,
  attendanceRate,
  activeStaff,
  totalEnquiries,
}: ExecutiveDashboardProps) {
  const firstName = accountName.split(" ")[0] || "Administrator";
  const netBalance = totalIncome - totalExpense;
  const cashflowMax = Math.max(1, totalIncome + totalExpense);
  const incomeShare = Math.round((totalIncome / cashflowMax) * 100);

  const kpis = [
    {
      id: "students",
      label: "Total students",
      value: students.length.toLocaleString("en-IN"),
      detail: `${activeStudents} active · ${inactiveStudents} inactive`,
      href: "/admin/students",
      icon: Users,
    },
    {
      id: "batches",
      label: "Active batches",
      value: activeBatches.toLocaleString("en-IN"),
      detail: `${batches.length} total batches`,
      href: "/admin/batches",
      icon: Layers,
    },
    {
      id: "collection",
      label: "Fee collection",
      value: money(totalCollection),
      detail: "Total tuition collected",
      href: "/admin/tuition-fees",
      icon: Wallet,
    },
    {
      id: "dues",
      label: "Outstanding dues",
      value: money(pending),
      detail: `${pendingFeeCount} pending ${pendingFeeCount === 1 ? "record" : "records"}`,
      href: "/admin/tuition-fees",
      icon: Clock,
    },
  ];

  const quickLinks = [
    { label: "Add student", href: "/admin/students/add", icon: UserPlus },
    { label: "Create batch", href: "/admin/batches", icon: Layers },
    { label: "Attendance", href: "/admin/attendance", icon: CalendarCheck2 },
    { label: "New enquiry", href: "/admin/enquiries", icon: MessageSquarePlus },
    { label: "Record fee", href: "/admin/tuition-fees", icon: Wallet },
    { label: "Homework", href: "/admin/homework", icon: BookOpen },
  ];

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const presentStroke =
    attendanceTotal > 0 ? (present / attendanceTotal) * ringCircumference : 0;
  const absentStroke =
    attendanceTotal > 0 ? (absent / attendanceTotal) * ringCircumference : 0;
  const leaveStroke =
    attendanceTotal > 0 ? (onLeave / attendanceTotal) * ringCircumference : 0;

  return (
    <AdminWorkspace>
      {/* 1. FLUSH EXECUTIVE HEADER */}
      <PageToolbar
        title={`Welcome back, ${firstName}`}
        subtitle={`${dateLabel} · ${activeStaff} active staff · ${totalEnquiries} enquiries`}
        actions={
          <>
            <ActionLink
              href="/admin/reports"
              variant="secondary"
              icon={<BarChart3 className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />}
            >
              Reports
            </ActionLink>
            <ActionLink
              href="/admin/students/add"
              variant="primary"
              icon={<Plus className="h-4 w-4" />}
            >
              Add student
            </ActionLink>
          </>
        }
      />

      {/* 2. EDGE-TO-EDGE 4-KPI EXECUTIVE STRIP */}
      <section
        aria-label="Institution performance metrics"
        className="grid w-full grid-cols-2 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] md:grid-cols-4"
      >
        {kpis.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: idx * 0.03, ease: SA_EASE }}
              className="border-b border-r border-[var(--sa-border)] md:border-b-0 [&:nth-child(2n)]:border-r-0 md:[&:nth-child(2n)]:border-r md:last:border-r-0"
            >
              <Link
                href={item.href}
                className="group flex h-full flex-col justify-between gap-2.5 px-5 py-4.5 no-underline transition-colors hover:bg-[var(--sa-surface-hover)] active:bg-[var(--sa-surface-active)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-[12.5px] font-medium text-[var(--sa-text-muted)]">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)] transition-colors group-hover:text-[var(--sa-accent)]" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)] opacity-0 transition-all duration-150 group-hover:opacity-100 group-hover:text-[var(--sa-accent)]" />
                </div>

                {loading ? (
                  <div className="sa-skeleton h-7 w-24 rounded-md" />
                ) : (
                  <div className="sa-num text-[24px] font-semibold leading-none tracking-[-0.025em] text-[var(--sa-text)] md:text-[26px]">
                    {item.value}
                  </div>
                )}

                <div className="truncate text-[12px] text-[var(--sa-text-muted)]">
                  {item.detail}
                </div>
              </Link>
            </motion.div>
          );
        })}
      </section>

      {/* 3. CLEAN SINGLE-ROW QUICK ACTIONS STRIP (ZERO TRUNCATION, CALM NEUTRAL SURFACE) */}
      <section
        aria-label="Quick actions"
        className="flex w-full flex-wrap items-center gap-2 border-b border-[var(--sa-border)] bg-[var(--sa-canvas)] px-4 py-2.5 md:px-5"
      >
        <span className="mr-1 hidden text-[11.5px] font-medium text-[var(--sa-text-muted)] sm:inline">
          Quick actions
        </span>
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="group inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 text-[12.5px] font-medium text-[var(--sa-text-secondary)] no-underline transition-colors hover:border-[var(--sa-border-strong)] hover:text-[var(--sa-text)] active:scale-[0.985] md:min-h-[32px]"
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)] transition-colors group-hover:text-[var(--sa-accent)]" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </section>

      {/* 4. MAIN OPERATIONAL GRID — ROW 1: RECENT ADMISSIONS + BATCH DISTRIBUTION */}
      <section className="grid w-full grid-cols-1 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] lg:grid-cols-12">
        {/* Recent Admissions */}
        <div className="flex flex-col border-b border-[var(--sa-border)] lg:col-span-7 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--sa-border-subtle)] px-5 py-3.5">
            <div>
              <h2 className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--sa-text)]">
                Recent admissions
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                Latest registered student profiles
              </p>
            </div>
            <Link
              href="/admin/students"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[12.5px] font-medium text-[var(--sa-text-secondary)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-accent)]"
            >
              <span>View all</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex-1 divide-y divide-[var(--sa-border-subtle)]">
            {loading ? (
              <div className="space-y-3 p-5">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="sa-skeleton h-8 w-8 rounded-full" />
                      <div className="space-y-1.5">
                        <div className="sa-skeleton h-3.5 w-36 rounded" />
                        <div className="sa-skeleton h-3 w-28 rounded" />
                      </div>
                    </div>
                    <div className="sa-skeleton h-4 w-14 rounded" />
                  </div>
                ))}
              </div>
            ) : recentStudents.length > 0 ? (
              recentStudents.map((student, idx) => {
                const name = displayValue(student.name, "Student");
                const photo = String(
                  student.photoUrl || student.photo_url || student.photoPath || ""
                );
                const status = displayValue(student.status, "Active");
                return (
                  <motion.div
                    key={student.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.16, delay: idx * 0.025 }}
                    className="flex min-h-[56px] items-center gap-3 px-5 py-2.5 transition-colors hover:bg-[var(--sa-surface-hover)]"
                  >
                    {photo ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={photo}
                        alt=""
                        className="h-8 w-8 shrink-0 rounded-full border border-[var(--sa-border)] object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--sa-surface-subtle)] text-[12px] font-semibold text-[var(--sa-text-secondary)]">
                        {name.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-medium text-[var(--sa-text)]">
                        {name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-[var(--sa-text-muted)]">
                        <span className="truncate">
                          {displayValue(student.classBatch, "No batch assigned")}
                        </span>
                        <span>·</span>
                        <span className="sa-num">
                          {displayValue(student.admissionNo, "No registration no.")}
                        </span>
                      </div>
                    </div>

                    <StatusIndicator label={status} tone={statusTone(status)} />
                  </motion.div>
                );
              })
            ) : (
              <EmptyState
                icon={<GraduationCap className="h-5 w-5" />}
                title="No student records yet"
                description="Register your first student to populate the academic directory."
                action={
                  <ActionLink
                    href="/admin/students/add"
                    variant="primary"
                    icon={<Plus className="h-4 w-4" />}
                  >
                    Add your first student
                  </ActionLink>
                }
              />
            )}
          </div>
        </div>

        {/* Batch Distribution */}
        <div className="flex flex-col lg:col-span-5">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--sa-border-subtle)] px-5 py-3.5">
            <div>
              <h2 className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--sa-text)]">
                Batch distribution
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                Enrollment capacity across active groups
              </p>
            </div>
            <Link
              href="/admin/batches"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[12.5px] font-medium text-[var(--sa-text-secondary)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-accent)]"
            >
              <span>Manage</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-1 flex-col justify-center p-5">
            {loading ? (
              <div className="space-y-4">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="space-y-2">
                    <div className="flex justify-between">
                      <div className="sa-skeleton h-3.5 w-32 rounded" />
                      <div className="sa-skeleton h-3.5 w-16 rounded" />
                    </div>
                    <div className="sa-skeleton h-1.5 w-full rounded-full" />
                  </div>
                ))}
              </div>
            ) : batches.length > 0 ? (
              <div className="space-y-4">
                {batches.slice(0, 5).map((batch, idx) => {
                  const count = students.filter(
                    (student) =>
                      String(student.classBatch || "").toLowerCase() ===
                      String(batch.name || "").toLowerCase()
                  ).length;
                  const capacity = Math.max(1, Number(batch.capacity || 1));
                  const percent = Math.min(100, Math.round((count / capacity) * 100));

                  return (
                    <div key={batch.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-[13px]">
                        <span className="truncate font-medium text-[var(--sa-text)]">
                          {displayValue(batch.name, "Unnamed batch")}
                        </span>
                        <span className="sa-num shrink-0 text-[12px] text-[var(--sa-text-muted)]">
                          <strong className="font-semibold text-[var(--sa-text)]">
                            {count}
                          </strong>{" "}
                          / {displayValue(batch.capacity, "—")} ({percent}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--sa-surface-subtle)]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${percent}%` }}
                          transition={{
                            duration: 0.5,
                            delay: 0.06 + idx * 0.05,
                            ease: SA_EASE,
                          }}
                          className="h-full rounded-full bg-[var(--sa-accent)]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={<Layers className="h-5 w-5" />}
                title="No batches created"
                description="Create academic batches to organise classes and track capacity."
                action={
                  <ActionLink href="/admin/batches" variant="secondary">
                    Create a batch
                  </ActionLink>
                }
              />
            )}
          </div>
        </div>
      </section>

      {/* 5. MAIN OPERATIONAL GRID — ROW 2: FINANCIAL SNAPSHOT + ATTENDANCE */}
      <section className="grid w-full flex-1 grid-cols-1 bg-[var(--sa-surface)] lg:grid-cols-12">
        {/* Financial Snapshot */}
        <div className="flex flex-col border-b border-[var(--sa-border)] lg:col-span-7 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--sa-border-subtle)] px-5 py-3.5">
            <div>
              <h2 className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--sa-text)]">
                Income &amp; expenses
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                Live cashflow and pending fee balances
              </p>
            </div>
            <Link
              href="/admin/income-expense"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[12.5px] font-medium text-[var(--sa-text-secondary)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-accent)]"
            >
              <span>Full ledger</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 border-b border-[var(--sa-border-subtle)]">
            <div className="border-b border-r border-[var(--sa-border-subtle)] px-5 py-4">
              <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--sa-text-muted)]">
                <TrendingUp className="h-3.5 w-3.5 text-[var(--sa-success)]" />
                <span>Total income</span>
              </div>
              <div className="sa-num mt-1.5 text-[20px] font-semibold tracking-[-0.02em] text-[var(--sa-text)]">
                {money(totalIncome)}
              </div>
            </div>

            <div className="border-b border-[var(--sa-border-subtle)] px-5 py-4">
              <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--sa-text-muted)]">
                <TrendingDown className="h-3.5 w-3.5 text-[var(--sa-danger)]" />
                <span>Total expenses</span>
              </div>
              <div className="sa-num mt-1.5 text-[20px] font-semibold tracking-[-0.02em] text-[var(--sa-text)]">
                {money(totalExpense)}
              </div>
            </div>

            <div className="border-r border-[var(--sa-border-subtle)] px-5 py-4">
              <div className="text-[12px] font-medium text-[var(--sa-text-muted)]">
                Net balance
              </div>
              <div
                className="sa-num mt-1.5 text-[20px] font-semibold tracking-[-0.02em]"
                style={{
                  color:
                    netBalance >= 0 ? "var(--sa-text)" : "var(--sa-danger)",
                }}
              >
                {money(netBalance)}
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="text-[12px] font-medium text-[var(--sa-text-muted)]">
                Outstanding fees
              </div>
              <div className="sa-num mt-1.5 text-[20px] font-semibold tracking-[-0.02em] text-[var(--sa-text)]">
                {money(pending)}
              </div>
            </div>
          </div>

          {/* Clean Proportional Cashflow Ratio Bar */}
          <div className="px-5 py-4">
            <div className="mb-2 flex items-center justify-between text-[12px] text-[var(--sa-text-muted)]">
              <span>Income vs. Expense ratio</span>
              <span className="sa-num font-medium text-[var(--sa-text-secondary)]">
                {totalIncome + totalExpense > 0
                  ? `${incomeShare}% income · ${100 - incomeShare}% expense`
                  : "No transactions yet"}
              </span>
            </div>
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--sa-surface-subtle)]">
              {totalIncome + totalExpense > 0 && (
                <>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${incomeShare}%` }}
                    transition={{ duration: 0.5, ease: SA_EASE }}
                    className="h-full bg-[var(--sa-success)]"
                  />
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${100 - incomeShare}%` }}
                    transition={{ duration: 0.5, ease: SA_EASE }}
                    className="h-full bg-[var(--sa-danger)]"
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {/* Daily Attendance Overview */}
        <div className="flex flex-col lg:col-span-5">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--sa-border-subtle)] px-5 py-3.5">
            <div>
              <h2 className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--sa-text)]">
                Attendance overview
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                Recorded student presence breakdown
              </p>
            </div>
            <Link
              href="/admin/attendance"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[12.5px] font-medium text-[var(--sa-text-secondary)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-accent)]"
            >
              <span>Open</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center gap-6 px-5 py-5 sm:flex-row">
            {/* Crisp Geometric SVG Progress Ring */}
            <div className="relative flex h-[116px] w-[116px] shrink-0 items-center justify-center">
              <svg
                viewBox="0 0 120 120"
                className="h-full w-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="60"
                  cy="60"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--sa-surface-subtle)"
                  strokeWidth="10"
                />
                {presentStroke > 0 && (
                  <motion.circle
                    cx="60"
                    cy="60"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--sa-success)"
                    strokeWidth="10"
                    strokeLinecap="butt"
                    strokeDasharray={`${presentStroke} ${ringCircumference}`}
                    initial={{ strokeDashoffset: ringCircumference }}
                    animate={{ strokeDashoffset: 0 }}
                    transition={{ duration: 0.6, ease: SA_EASE }}
                  />
                )}
                {absentStroke > 0 && (
                  <motion.circle
                    cx="60"
                    cy="60"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--sa-danger)"
                    strokeWidth="10"
                    strokeLinecap="butt"
                    strokeDasharray={`${absentStroke} ${ringCircumference}`}
                    strokeDashoffset={-presentStroke}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.4, delay: 0.14 }}
                  />
                )}
                {leaveStroke > 0 && (
                  <motion.circle
                    cx="60"
                    cy="60"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--sa-warning)"
                    strokeWidth="10"
                    strokeLinecap="butt"
                    strokeDasharray={`${leaveStroke} ${ringCircumference}`}
                    strokeDashoffset={-(presentStroke + absentStroke)}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.4, delay: 0.2 }}
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="sa-num text-[21px] font-semibold leading-none text-[var(--sa-text)]">
                  {attendanceRate}%
                </span>
                <span className="mt-1 text-[11px] font-medium text-[var(--sa-text-muted)]">
                  Present
                </span>
              </div>
            </div>

            {/* Clean Unboxed Breakdown */}
            <div className="w-full flex-1 divide-y divide-[var(--sa-border-subtle)]">
              <div className="flex items-center justify-between py-2.5 text-[13px]">
                <StatusIndicator label="Present" tone="success" />
                <span className="sa-num font-semibold text-[var(--sa-text)]">
                  {present.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5 text-[13px]">
                <StatusIndicator label="Absent" tone="danger" />
                <span className="sa-num font-semibold text-[var(--sa-text)]">
                  {absent.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5 text-[13px]">
                <StatusIndicator label="On leave" tone="warning" />
                <span className="sa-num font-semibold text-[var(--sa-text)]">
                  {onLeave.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </AdminWorkspace>
  );
}
