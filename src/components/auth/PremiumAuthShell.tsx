"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Check,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileCheck2,
  GraduationCap,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import "@/app/admin/admin-tokens.css";
import {
  BRAND_UPDATED_EVENT,
  fetchBrandSettings,
  readBrandSettings,
  resolveBrandIdentity,
  type BrandSettings,
} from "@/lib/brand-settings";

const PRIMARY_THEME_KEY = "studentflow:theme";
const LEGACY_THEME_KEY = "study-arena-theme";
const THEME_EVENT = "studentflow-theme-updated";
const AUTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const AUTH_SPRING = {
  type: "spring" as const,
  stiffness: 440,
  damping: 34,
  mass: 0.85,
};

export type AuthPortalRole = "admin" | "staff" | "student";

type DemoCredentials = {
  label: string;
  identifier: string;
  password: string;
  onFill: () => void;
};

type PortalMeta = {
  role: AuthPortalRole;
  tabLabel: string;
  href: string;
  badge: string;
  headline: string;
  subcopy: string;
  formTitle: string;
  formSubtitle: string;
  highlights: {
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    desc: string;
  }[];
};

const PORTAL_META: Record<AuthPortalRole, PortalMeta> = {
  admin: {
    role: "admin",
    tabLabel: "Admin",
    href: "/login",
    badge: "Institute Administration",
    headline: "Command every classroom, ledger, and cohort.",
    subcopy:
      "One unified workspace for admissions, attendance, fee accounting, exams, and institutional reporting.",
    formTitle: "Welcome back",
    formSubtitle: "Sign in with your administrator email to open the console.",
    highlights: [
      {
        icon: Users,
        title: "Admissions & Student Directory",
        desc: "Manage enrollments, batch rosters, and guardian profiles effortlessly.",
      },
      {
        icon: Wallet,
        title: "Tuition Fees & Financial Ledger",
        desc: "Track collections, late fines, receipts, and monthly cashflow in real time.",
      },
      {
        icon: CalendarCheck,
        title: "Attendance, Exams & Reports",
        desc: "Monitor daily roll calls, publish results, and export audit-ready reports.",
      },
    ],
  },
  staff: {
    role: "staff",
    tabLabel: "Staff",
    href: "/staff/login",
    badge: "Faculty & Staff Portal",
    headline: "Teach with clarity, track attendance in seconds.",
    subcopy:
      "Access your assigned batches, daily schedules, leave requests, and payroll records from any device.",
    formTitle: "Staff sign in",
    formSubtitle: "Enter your institute-issued Staff Login ID and password.",
    highlights: [
      {
        icon: ClipboardCheck,
        title: "Daily Roll Call & Batch Logs",
        desc: "Record student attendance and track class progress cleanly.",
      },
      {
        icon: BookOpen,
        title: "Course Material & Homework",
        desc: "Share study resources, assignments, and schedules with cohorts.",
      },
      {
        icon: Award,
        title: "Payroll & Leave Transparency",
        desc: "View monthly salary slips, attendance summaries, and leave status.",
      },
    ],
  },
  student: {
    role: "student",
    tabLabel: "Student",
    href: "/student/login",
    badge: "Student Learning Portal",
    headline: "Your classes, results, and schedule in one view.",
    subcopy:
      "Stay ahead with live timetables, study material, exam report cards, and fee receipts wherever you study.",
    formTitle: "Student sign in",
    formSubtitle: "Sign in with the Student ID and password provided by your institute.",
    highlights: [
      {
        icon: GraduationCap,
        title: "Academic Progress & Results",
        desc: "Review exam scores, grades, and term-over-term performance insights.",
      },
      {
        icon: FileCheck2,
        title: "Homework & Study Vault",
        desc: "Download batch notes, question papers, and assignment briefs anytime.",
      },
      {
        icon: CalendarDays,
        title: "Timetable, Notices & Receipts",
        desc: "Never miss an upcoming class, institute announcement, or fee update.",
      },
    ],
  },
};

const PORTAL_LIST: AuthPortalRole[] = ["admin", "staff", "student"];

function readSavedTheme(): "light" | "dark" {
  try {
    const primary = window.localStorage.getItem(PRIMARY_THEME_KEY);
    if (primary === "dark" || primary === "light") return primary;
    const legacy = window.localStorage.getItem(LEGACY_THEME_KEY);
    if (legacy === "dark" || legacy === "light") return legacy;
  } catch {
    // ignore storage errors
  }
  return "light";
}

function applyTheme(next: "light" | "dark") {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (next === "dark") {
    root.classList.add("sa-dark", "dark-more");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("sa-dark", "dark-more");
    root.style.colorScheme = "light";
  }
}

export function PremiumAuthShell({
  portal,
  identifierLabel,
  identifierType = "text",
  identifierPlaceholder,
  identifierAutoComplete = "username",
  identifierValue,
  onIdentifierChange,
  passwordValue,
  onPasswordChange,
  passwordPlaceholder = "Enter your password",
  error,
  loading,
  submitLabel,
  loadingLabel = "Signing in...",
  onSubmit,
  demo,
  footer,
  showPortalSwitcher = true,
  onForgotPassword,
}: {
  portal: AuthPortalRole;
  identifierLabel: string;
  identifierType?: "email" | "text";
  identifierPlaceholder: string;
  identifierAutoComplete?: string;
  identifierValue: string;
  onIdentifierChange: (next: string) => void;
  passwordValue: string;
  onPasswordChange: (next: string) => void;
  passwordPlaceholder?: string;
  error: string;
  loading: boolean;
  submitLabel: string;
  loadingLabel?: string;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  demo?: DemoCredentials;
  footer?: React.ReactNode;
  showPortalSwitcher?: boolean;
  onForgotPassword?: () => void;
}) {
  const meta = PORTAL_META[portal];
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [showPassword, setShowPassword] = useState(false);
  const [demoFilled, setDemoFilled] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [brand, setBrand] = useState<BrandSettings>({});

  useEffect(() => {
    const initialTheme = readSavedTheme();
    setTheme(initialTheme);
    applyTheme(initialTheme);

    const loadBrand = () => setBrand(readBrandSettings());
    loadBrand();
    void fetchBrandSettings().then((remote) => {
      if (remote && (remote.instituteName || remote.logoDataUrl)) {
        setBrand(remote);
      }
    });

    const syncTheme = () => {
      const next = readSavedTheme();
      setTheme(next);
      applyTheme(next);
    };

    window.addEventListener(BRAND_UPDATED_EVENT, loadBrand);
    window.addEventListener(THEME_EVENT, syncTheme);
    window.addEventListener("storage", syncTheme);
    return () => {
      window.removeEventListener(BRAND_UPDATED_EVENT, loadBrand);
      window.removeEventListener(THEME_EVENT, syncTheme);
      window.removeEventListener("storage", syncTheme);
    };
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
    try {
      window.localStorage.setItem(PRIMARY_THEME_KEY, next);
      window.localStorage.setItem(LEGACY_THEME_KEY, next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  const handleDemoFill = () => {
    if (!demo) return;
    demo.onFill();
    setDemoFilled(true);
    setTimeout(() => setDemoFilled(false), 1600);
  };

  const { instituteName, logoUrl } = resolveBrandIdentity(brand);
  const instituteInitial = instituteName.charAt(0).toUpperCase() || "S";
  const isDark = theme === "dark";

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-sa-ui="v2"
        className="grid min-h-[100dvh] w-full grid-cols-1 bg-[var(--sa-surface)] text-[var(--sa-text)] lg:grid-cols-12"
      >
        {/* ====================================================================
            LEFT PANEL (DESKTOP >= 1024px): ARCHITECTURAL DARK PRODUCT SHOWCASE
           ==================================================================== */}
        <aside
          aria-label="Platform overview"
          className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-800/80 bg-[#0A101E] p-10 text-slate-50 lg:col-span-6 lg:flex xl:col-span-7 xl:p-14"
        >
          {/* Subtle architectural grid + restrained Cobalt atmospheric keylight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.06) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(37, 99, 235, 0.22) 0%, rgba(37, 99, 235, 0.04) 48%, transparent 72%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 right-0 h-[380px] w-[380px] rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(59, 130, 246, 0.14) 0%, transparent 68%)",
            }}
          />

          {/* Top Brand Wordmark */}
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: AUTH_EASE }}
            className="relative z-10 flex items-center justify-between gap-4"
          >
            <Link
              href="/"
              className="group inline-flex items-center gap-3 text-white no-underline"
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl text-[16px] font-bold transition-transform duration-200 group-hover:scale-[1.03] ${
                  logoUrl
                    ? "bg-white ring-1 ring-white/30 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.45)]"
                    : "bg-[#2563EB] text-white shadow-[0_8px_24px_-6px_rgba(37,99,235,0.6),inset_0_1px_0_rgba(255,255,255,0.25)]"
                }`}
              >
                {logoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={logoUrl}
                    alt={instituteName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  instituteInitial
                )}
              </span>
              <span className="flex flex-col">
                <span className="text-[15px] font-semibold tracking-[-0.01em] text-white">
                  {instituteName}
                </span>
                <span className="text-[12px] text-slate-400">
                  {meta.badge}
                </span>
              </span>
            </Link>

            <span className="sa-num text-[12px] text-slate-400">
              Academic OS · 2026–27
            </span>
          </motion.div>

          {/* Center Editorial Value & Architectural Workspace Preview */}
          <div className="relative z-10 my-auto max-w-[560px] py-10">
            <motion.div
              key={portal}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: AUTH_EASE }}
            >
              <h1
                className="text-[clamp(2.1rem,3.1vw,3rem)] font-bold leading-[1.1] tracking-[-0.03em] text-white"
                style={{ textWrap: "balance" }}
              >
                {meta.headline}
              </h1>
              <p className="mt-4 max-w-[490px] text-[15px] leading-[1.65] text-slate-300/90">
                {meta.subcopy}
              </p>

              {/* Crisp Software Feature Frame */}
              <div className="mt-8 overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0F172A]/85 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)] backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-slate-800/90 px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                  </div>
                  <span className="sa-num text-[11px] text-slate-400">
                    {meta.badge}
                  </span>
                </div>

                <div className="divide-y divide-slate-800/80">
                  {meta.highlights.map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <motion.div
                        key={item.title}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          duration: 0.24,
                          delay: 0.08 + idx * 0.06,
                          ease: AUTH_EASE,
                        }}
                        className="flex items-start gap-3.5 px-4 py-3.5 transition-colors hover:bg-slate-800/40"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-800/70 text-[#60A5FA]">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-semibold text-slate-100">
                            {item.title}
                          </div>
                          <div className="mt-0.5 text-[12.5px] leading-relaxed text-slate-400">
                            {item.desc}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>

          {/* Bottom Architectural Trust Footer */}
          <div className="relative z-10 flex items-center justify-between gap-4 border-t border-slate-800/80 pt-5 text-[12px] text-slate-400">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#60A5FA]" />
              <span>Role-scoped access · Encrypted session sync</span>
            </span>
            <span className="sa-num text-slate-500">
              © {new Date().getFullYear()} {instituteName}
            </span>
          </div>
        </aside>

        {/* ====================================================================
            RIGHT PANEL (PC) & FULL-SCREEN NATIVE APP VIEW (MOBILE)
           ==================================================================== */}
        <main className="relative flex min-h-[100dvh] flex-col bg-[var(--sa-surface)] lg:col-span-6 xl:col-span-5">
          {/* Compact Sticky Blurred Header (Mobile Brand + PC Back Link + Theme Toggle) */}
          <header className="sticky top-0 z-20 flex h-[56px] shrink-0 items-center justify-between gap-3 border-b border-[var(--sa-border)] bg-[var(--sa-surface)]/92 px-4 backdrop-blur-md lg:border-b-0 lg:bg-transparent lg:px-8 lg:pt-4 lg:backdrop-blur-none">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                href="/"
                aria-label="Back to home"
                className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium text-[var(--sa-text-secondary)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] active:scale-95 lg:h-9 lg:min-w-0 lg:px-2.5"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">Back to home</span>
              </Link>

              {/* Mobile Compact Brand Lockup */}
              <div className="flex min-w-0 items-center gap-2 lg:hidden">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg text-[12px] font-bold ${
                    logoUrl
                      ? "border border-[var(--sa-border)] bg-white"
                      : "bg-[var(--sa-accent)] text-white"
                  }`}
                >
                  {logoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={logoUrl}
                      alt={instituteName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    instituteInitial
                  )}
                </span>
                <span className="truncate text-[14px] font-semibold tracking-[-0.015em] text-[var(--sa-text)]">
                  {instituteName}
                </span>
              </div>
            </div>

            {/* Animated Light/Dark Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 text-[var(--sa-text-secondary)] transition-all hover:border-[var(--sa-border-strong)] hover:text-[var(--sa-text)] active:scale-95 lg:h-9 lg:w-9"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={isDark ? "sun" : "moon"}
                  initial={{ opacity: 0, rotate: -30, scale: 0.85 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 30, scale: 0.85 }}
                  transition={{ duration: 0.14, ease: AUTH_EASE }}
                  className="flex items-center justify-center"
                >
                  {isDark ? (
                    <Sun className="h-4 w-4 text-[var(--sa-warning)]" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </motion.span>
              </AnimatePresence>
            </button>
          </header>

          {/* Main Centered Auth Content */}
          <div className="sa-pb-safe flex flex-1 flex-col justify-center px-5 py-7 sm:px-8 lg:px-12">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, ease: AUTH_EASE }}
              className="mx-auto w-full max-w-[408px]"
            >
              {/* Animated Portal Switcher (shown only when multi-portal switching is enabled) */}
              {showPortalSwitcher && (
                <nav
                  aria-label="Select portal"
                  className="mb-6 grid grid-cols-3 gap-1 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] p-1"
                >
                  {PORTAL_LIST.map((roleKey) => {
                    const item = PORTAL_META[roleKey];
                    const active = roleKey === portal;
                    return (
                      <Link
                        key={roleKey}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`relative flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-lg text-[13px] font-semibold no-underline transition-colors duration-150 lg:min-h-[34px] ${
                          active
                            ? "text-[var(--sa-text)]"
                            : "text-[var(--sa-text-muted)] hover:text-[var(--sa-text)]"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="sa-auth-portal-tab"
                            transition={AUTH_SPRING}
                            className="absolute inset-0 rounded-lg bg-[var(--sa-surface-elevated)] shadow-[var(--sa-shadow-sm)]"
                          />
                        )}
                        <span className="relative z-10">{item.tabLabel}</span>
                      </Link>
                    );
                  })}
                </nav>
              )}

              {/* Heading */}
              <div className="mb-6">
                <p className="text-[12px] font-semibold tracking-[0.02em] text-[var(--sa-accent)]">
                  {meta.badge}
                </p>
                <h2 className="mt-1.5 text-[26px] font-bold leading-tight tracking-[-0.025em] text-[var(--sa-text)] sm:text-[28px]">
                  {meta.formTitle}
                </h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--sa-text-muted)]">
                  {meta.formSubtitle}
                </p>
              </div>

              {/* Optional 1-Click Demo Access Card */}
              {demo && (
                <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/75 px-3.5 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--sa-text)]">
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--sa-accent)]" />
                      <span>{demo.label}</span>
                    </div>
                    <div className="sa-num mt-0.5 truncate text-[11.5px] text-[var(--sa-text-secondary)]">
                      {demo.identifier} · {demo.password}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDemoFill}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--sa-border-strong)] bg-[var(--sa-surface)] px-3 text-[12px] font-semibold text-[var(--sa-text)] shadow-[var(--sa-shadow-sm)] transition-all duration-150 hover:border-[var(--sa-accent)] hover:text-[var(--sa-accent)] active:scale-[0.97]"
                  >
                    {demoFilled ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[var(--sa-success)]" />
                        <span>Filled</span>
                      </>
                    ) : (
                      <span>Auto-fill</span>
                    )}
                  </button>
                </div>
              )}

              {/* Sign-In Form */}
              <form onSubmit={onSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="sa-auth-identifier"
                    className="mb-1.5 block text-[13px] font-semibold text-[var(--sa-text)]"
                  >
                    {identifierLabel}
                  </label>
                  <div className="group relative flex h-[48px] items-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/55 transition-all duration-150 focus-within:border-[var(--sa-accent)] focus-within:bg-[var(--sa-surface)] focus-within:ring-2 focus-within:ring-[var(--sa-accent-ring)] lg:h-[44px]">
                    <span className="pointer-events-none flex w-11 shrink-0 items-center justify-center text-[var(--sa-text-muted)] transition-colors group-focus-within:text-[var(--sa-accent)]">
                      {identifierType === "email" ? (
                        <Mail className="h-4 w-4" />
                      ) : (
                        <UserRound className="h-4 w-4" />
                      )}
                    </span>
                    <input
                      id="sa-auth-identifier"
                      type={identifierType}
                      name={identifierType === "email" ? "email" : "username"}
                      value={identifierValue}
                      onChange={(e) => onIdentifierChange(e.target.value)}
                      placeholder={identifierPlaceholder}
                      autoComplete={identifierAutoComplete}
                      required
                      className="h-full w-full min-w-0 border-0 bg-transparent pr-3.5 text-[14.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="sa-auth-password"
                      className="text-[13px] font-semibold text-[var(--sa-text)]"
                    >
                      Password
                    </label>
                    {onForgotPassword ? (
                      <button
                        type="button"
                        onClick={onForgotPassword}
                        className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-semibold text-[var(--sa-accent)] transition-colors hover:underline"
                      >
                        Forgot password?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setHelpOpen((prev) => !prev)}
                        className="border-0 bg-transparent p-0 text-[12px] font-medium text-[var(--sa-text-muted)] transition-colors hover:text-[var(--sa-accent)]"
                      >
                        Need help?
                      </button>
                    )}
                  </div>
                  <div className="group relative flex h-[48px] items-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/55 transition-all duration-150 focus-within:border-[var(--sa-accent)] focus-within:bg-[var(--sa-surface)] focus-within:ring-2 focus-within:ring-[var(--sa-accent-ring)] lg:h-[44px]">
                    <span className="pointer-events-none flex w-11 shrink-0 items-center justify-center text-[var(--sa-text-muted)] transition-colors group-focus-within:text-[var(--sa-accent)]">
                      <LockKeyhole className="h-4 w-4" />
                    </span>
                    <input
                      id="sa-auth-password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={passwordValue}
                      onChange={(e) => onPasswordChange(e.target.value)}
                      placeholder={passwordPlaceholder}
                      autoComplete="current-password"
                      required
                      className="h-full w-full min-w-0 border-0 bg-transparent pr-1 text-[14.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:text-[var(--sa-text)] active:scale-95 lg:h-9 lg:w-10"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <AnimatePresence initial={false}>
                    {helpOpen && (
                      <motion.p
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: AUTH_EASE }}
                        className="mt-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 px-3 py-2 text-[12px] leading-relaxed text-[var(--sa-text-secondary)]"
                      >
                        {portal === "admin"
                          ? demo
                            ? "Use your registered administrator email and password, or click Auto-fill above."
                            : "Sign in with your institute administrator email and password. Contact your system administrator if you need access or a password reset."
                          : "Portal credentials are issued by your institute administrator. Contact the admin office to reset your password."}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                {/* Inline Animated Error */}
                <AnimatePresence initial={false}>
                  {error && (
                    <motion.div
                      role="alert"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: AUTH_EASE }}
                      className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-danger)]/30 bg-[var(--sa-danger-soft)] px-3.5 py-2.5 text-[12.5px] font-medium leading-relaxed text-[var(--sa-danger)]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Primary Submit CTA */}
                <button
                  type="submit"
                  disabled={loading}
                  className="sa-btn-primary group mt-1 flex h-[48px] w-full items-center justify-center gap-2 rounded-xl border-0 bg-[var(--sa-accent)] px-4 text-[14.5px] font-semibold text-white transition-all duration-150 hover:bg-[var(--sa-accent-hover)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 lg:h-[44px]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{loadingLabel}</span>
                    </>
                  ) : (
                    <>
                      <span>{submitLabel}</span>
                      <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>
              </form>

              {/* Footer Slot */}
              {footer && (
                <div className="mt-6 border-t border-[var(--sa-border)] pt-5 text-center text-[13px] text-[var(--sa-text-muted)]">
                  {footer}
                </div>
              )}

              {/* Subtle Mobile Security Footer */}
              <div className="mt-5 flex items-center justify-center gap-1.5 text-[11.5px] text-[var(--sa-text-muted)] lg:hidden">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--sa-accent)]" />
                <span>Encrypted institute session</span>
              </div>
            </motion.div>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
