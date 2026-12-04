"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Loader2, Search, X } from "lucide-react";
import { SA_EASE, SA_SPRING, SA_SPRING_SHEET } from "./AdminMotion";

/* ============================================================================
   1. FULL-SCREEN EDGE-TO-EDGE WORKSPACE ROOT (ZERO EXTRA OUTER PADDING)
   ============================================================================ */
export function AdminWorkspace({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      data-sa-ui="v2"
      className={`flex min-h-full w-full flex-col bg-[var(--sa-canvas)] text-[var(--sa-text)] ${className}`}
    >
      {children}
    </div>
  );
}

/* ============================================================================
   2. FLUSH PAGE TOOLBAR (EDGE-TO-EDGE HEADER BAR)
   ============================================================================ */
export function PageToolbar({
  title,
  subtitle,
  leading,
  actions,
}: {
  title: string;
  subtitle?: string;
  leading?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex w-full flex-col gap-3 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between md:px-5">
      <div className="flex min-w-0 items-center gap-3">
        {leading}
        <div className="min-w-0">
          <h1 className="truncate text-[18px] font-semibold tracking-[-0.02em] text-[var(--sa-text)] md:text-[20px]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[var(--sa-text-muted)] sm:truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
          {actions}
        </div>
      )}
    </header>
  );
}

/* ============================================================================
   3. EDGE-TO-EDGE HAIRLINE KPI STRIP (PC ROW / MOBILE 2-COL GRID)
   ============================================================================ */
export type KpiItem = {
  id: string;
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "default" | "accent" | "success" | "warning" | "danger";
};

const KPI_TONE_COLOR: Record<NonNullable<KpiItem["tone"]>, string> = {
  default: "var(--sa-text-muted)",
  accent: "var(--sa-accent)",
  success: "var(--sa-success)",
  warning: "var(--sa-warning)",
  danger: "var(--sa-danger)",
};

export function KpiStrip({
  items,
  columns = 4,
}: {
  items: KpiItem[];
  columns?: 2 | 3 | 4 | 5;
}) {
  const desktopCols =
    columns === 2
      ? "md:grid-cols-2"
      : columns === 3
        ? "md:grid-cols-3"
        : columns === 5
          ? "md:grid-cols-5"
          : "md:grid-cols-4";

  return (
    <section
      className={`grid w-full grid-cols-2 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] ${desktopCols}`}
    >
      {items.map((item, idx) => {
        const toneColor = KPI_TONE_COLOR[item.tone || "default"];
        const topAccent =
          item.tone && item.tone !== "default" ? toneColor : "var(--sa-accent)";
        return (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: idx * 0.035, ease: SA_EASE }}
            className="group relative flex flex-col justify-between gap-1.5 overflow-hidden border-b border-r border-[var(--sa-border)] px-4 py-3.5 transition-colors duration-150 even:border-r-0 hover:bg-[var(--sa-surface-hover)] active:bg-[var(--sa-surface-hover)] md:border-b-0 md:even:border-r md:px-5 md:last:border-r-0"
          >
            {/* Subtle top hairline accent reveal on hover */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 opacity-85 transition-transform duration-200 ease-out group-hover:scale-x-100"
              style={{ backgroundColor: topAccent }}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[12px] font-medium text-[var(--sa-text-muted)] transition-colors group-hover:text-[var(--sa-text-secondary)]">
                {item.label}
              </span>
              {item.icon && (
                <span
                  className="shrink-0 transition-transform duration-200 ease-out group-hover:scale-110"
                  style={{ color: toneColor }}
                >
                  {item.icon}
                </span>
              )}
            </div>
            <div className="sa-num text-[22px] font-bold leading-tight tracking-[-0.02em] text-[var(--sa-text)] md:text-[24px]">
              {item.value}
            </div>
            {item.hint && (
              <div className="truncate text-[11.5px] text-[var(--sa-text-secondary)]">
                {item.hint}
              </div>
            )}
          </motion.div>
        );
      })}
    </section>
  );
}

/* ============================================================================
   4. SMOOTH ANIMATED UNDERLINE TABS (SHARED layoutId INDICATOR)
   ============================================================================ */
export type TabOption<T extends string = string> = {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
};

export function UnderlineTabs<T extends string>({
  tabs,
  active,
  onChange,
  layoutId = "sa-underline-tab",
}: {
  tabs: TabOption<T>[];
  active: T;
  onChange: (next: T) => void;
  layoutId?: string;
}) {
  return (
    <nav
      aria-label="Workspace sections"
      className="sa-no-scrollbar flex w-full items-center gap-1 overflow-x-auto border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 md:px-4"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap border-0 bg-transparent px-3 text-[13.5px] font-medium transition-colors duration-150 active:scale-[0.98] ${
              isActive
                ? "text-[var(--sa-accent)]"
                : "text-[var(--sa-text-secondary)] hover:text-[var(--sa-text)]"
            }`}
          >
            {tab.icon && <span className="shrink-0">{tab.icon}</span>}
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span
                className={`sa-num text-[11.5px] ${
                  isActive
                    ? "font-semibold text-[var(--sa-accent)]"
                    : "text-[var(--sa-text-muted)]"
                }`}
              >
                {tab.count}
              </span>
            )}
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={SA_SPRING}
                className="absolute inset-x-1.5 bottom-0 h-[2px] rounded-full bg-[var(--sa-accent)]"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}

/* ============================================================================
   5. SMOOTH SEGMENTED CONTROL (INTERACTIVE FILTER SWITCHER)
   ============================================================================ */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  layoutId = "sa-segmented-pill",
}: {
  options: TabOption<T>[];
  value: T;
  onChange: (next: T) => void;
  layoutId?: string;
}) {
  return (
    <div className="sa-no-scrollbar inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] p-0.5">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`relative inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border-0 bg-transparent px-3 text-[12.5px] font-medium transition-colors duration-150 active:scale-[0.98] md:min-h-[32px] ${
              active
                ? "text-[var(--sa-text)]"
                : "text-[var(--sa-text-secondary)] hover:text-[var(--sa-text)]"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SA_SPRING}
                className="absolute inset-0 rounded-md bg-[var(--sa-surface-elevated)] shadow-[var(--sa-shadow-sm)]"
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {opt.icon}
              <span>{opt.label}</span>
              {typeof opt.count === "number" && (
                <span className="sa-num text-[11px] text-[var(--sa-text-muted)]">
                  {opt.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================================
   6. FLUSH FILTER BAR (SEARCH + FILTERS + LIVE COUNT)
   ============================================================================ */
export function FilterBar({
  search,
  onSearchChange,
  searchPlaceholder = "Search records...",
  filters,
  rightSlot,
}: {
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex w-full flex-col gap-2.5 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between md:px-5">
      <div className="flex w-full min-w-0 flex-1 flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
        {typeof search === "string" && onSearchChange && (
          <div className="relative w-full sm:min-w-[210px] sm:flex-1 md:max-w-[340px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sa-text-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] pl-9 pr-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all duration-150 focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[36px]"
            />
          </div>
        )}
        {filters && (
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
            <div className="min-w-0 flex-1 sm:flex-none">{filters}</div>
            {rightSlot && (
              <div className="flex shrink-0 items-center gap-2 text-[12.5px] text-[var(--sa-text-muted)] sm:hidden">
                {rightSlot}
              </div>
            )}
          </div>
        )}
      </div>
      {rightSlot && (
        <div
          className={`${
            filters ? "hidden sm:flex" : "flex"
          } shrink-0 items-center justify-end gap-2 text-[12.5px] text-[var(--sa-text-muted)]`}
        >
          {rightSlot}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   7. ADAPTIVE SHEET (PC RIGHT SLIDE-OVER DRAWER / MOBILE SPRING BOTTOM SHEET)
   ============================================================================ */
function useIsDesktopViewport() {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

export function AdaptiveSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: "sm" | "md" | "lg";
}) {
  const isDesktop = useIsDesktopViewport();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const widthClass =
    width === "sm"
      ? "md:max-w-[440px]"
      : width === "lg"
        ? "md:max-w-[680px]"
        : "md:max-w-[540px]";

  const panelInitial = isDesktop
    ? { opacity: 0, x: 40, y: 0 }
    : { opacity: 0, y: 56, x: 0 };
  const panelExit = isDesktop
    ? { opacity: 0, x: 32, y: 0 }
    : { opacity: 0, y: 40, x: 0 };

  return (
    <AnimatePresence>
      {open && (
        <div
          data-sa-ui="v2"
          className="fixed inset-0 z-[80] flex items-end justify-end bg-transparent md:items-stretch"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: SA_EASE }}
            onClick={onClose}
            className="fixed inset-0 backdrop-blur-[3px]"
            style={{ backgroundColor: "var(--sa-backdrop)" }}
          />
          <motion.div
            initial={panelInitial}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={panelExit}
            transition={SA_SPRING_SHEET}
            className={`relative z-10 flex max-h-[92dvh] w-full flex-col rounded-t-3xl border-t border-[var(--sa-border)] bg-[var(--sa-surface-elevated)] shadow-[var(--sa-shadow-lg)] md:h-full md:max-h-full md:rounded-none md:border-l md:border-t-0 ${widthClass}`}
          >
            {/* Mobile drag handle */}
            <div className="flex justify-center pt-2.5 md:hidden">
              <span className="h-1.5 w-10 rounded-full bg-[var(--sa-border-strong)]" />
            </div>

            {/* Sheet Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[var(--sa-border)] px-5 py-3.5">
              <div className="min-w-0">
                <h2 className="truncate text-[16px] font-semibold tracking-tight text-[var(--sa-text)]">
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-0.5 truncate text-[12.5px] text-[var(--sa-text-muted)]">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors duration-150 hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="sa-scroll flex-1 overflow-y-auto px-5 py-4">
              {children}
            </div>

            {/* Optional Sticky Footer */}
            {footer && (
              <div className="sa-pb-safe border-t border-[var(--sa-border)] bg-[var(--sa-surface)] px-5 py-3">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ============================================================================
   8. STANDARDIZED ACTION BUTTONS (TACTILE PRESS + >=44PX MOBILE HITBOX)
   ============================================================================ */
export function ActionButton({
  variant = "secondary",
  loading = false,
  icon,
  children,
  className = "",
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  icon?: React.ReactNode;
}) {
  const styles =
    variant === "primary"
      ? "sa-btn-primary border-0 bg-[var(--sa-accent)] text-white hover:bg-[var(--sa-accent-hover)]"
      : variant === "danger"
        ? "border-0 bg-[var(--sa-danger)] text-white shadow-[0_1px_2px_rgba(220,38,38,0.2)] hover:opacity-95"
        : variant === "ghost"
          ? "border-0 bg-transparent text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
          : "border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text)] hover:border-[var(--sa-border-strong)] hover:bg-[var(--sa-surface-hover)] hover:shadow-[var(--sa-shadow-sm)]";

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-[13px] font-medium transition-all duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-55 md:min-h-[34px] ${styles} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        icon && <span className="shrink-0">{icon}</span>
      )}
      {children}
    </button>
  );
}

export function ActionLink({
  href,
  variant = "secondary",
  icon,
  children,
  className = "",
}: {
  href: string;
  variant?: "primary" | "secondary" | "ghost";
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const styles =
    variant === "primary"
      ? "sa-btn-primary border-0 bg-[var(--sa-accent)] text-white hover:bg-[var(--sa-accent-hover)]"
      : variant === "ghost"
        ? "border-0 bg-transparent text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
        : "border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text)] hover:border-[var(--sa-border-strong)] hover:bg-[var(--sa-surface-hover)] hover:shadow-[var(--sa-shadow-sm)]";

  return (
    <Link
      href={href}
      className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-[13px] font-medium no-underline transition-all duration-150 active:scale-[0.97] md:min-h-[34px] ${styles} ${className}`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </Link>
  );
}

/* ============================================================================
   9. UNBOXED SEMANTIC STATUS INDICATOR (ZERO PILL CLUTTER, ZERO PULSE)
   ============================================================================ */
export function StatusIndicator({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "success" | "warning" | "danger" | "info" | "neutral";
}) {
  const color =
    tone === "success"
      ? "var(--sa-success)"
      : tone === "warning"
        ? "var(--sa-warning)"
        : tone === "danger"
          ? "var(--sa-danger)"
          : tone === "info"
            ? "var(--sa-info)"
            : "var(--sa-text-muted)";

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-medium">
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span style={{ color }}>{label}</span>
    </span>
  );
}

/* ============================================================================
   10. EMPTY STATE
   ============================================================================ */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: SA_EASE }}
      className="flex w-full flex-col items-center justify-center px-6 py-10 text-center"
    >
      {icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/80 text-[var(--sa-text-muted)] shadow-[var(--sa-shadow-sm)]">
          {icon}
        </div>
      )}
      <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-[360px] text-[12.5px] leading-relaxed text-[var(--sa-text-muted)]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </motion.div>
  );
}
