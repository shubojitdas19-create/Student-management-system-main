"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  CornerDownLeft,
  Moon,
  Search,
  Sun,
  UserSearch,
  X,
} from "lucide-react";
import { SA_EASE, SA_SPRING_SHEET } from "./AdminMotion";

export type CommandNavEntry = {
  id: string;
  label: string;
  section: string;
  href: string;
  keywords?: string;
  icon: React.ComponentType<{ className?: string }>;
};

export function AdminCommandPalette({
  open,
  onClose,
  items,
  onNavigate,
  onSearchStudents,
  isDark,
  onToggleTheme,
}: {
  open: boolean;
  onClose: () => void;
  items: CommandNavEntry[];
  onNavigate: (href: string) => void;
  onSearchStudents: (query: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setSelectedIndex(0);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  const trimmed = query.trim();

  const filtered = useMemo(() => {
    const q = trimmed.toLowerCase();
    const matched = !q
      ? items.slice(0, 15)
      : items.filter((item) =>
          `${item.label} ${item.section} ${item.keywords || ""}`
            .toLowerCase()
            .includes(q)
        );
    return matched.slice(0, 14);
  }, [items, trimmed]);

  const actions = useMemo(() => {
    type ActionRow =
      | { kind: "student-search"; id: string; query: string }
      | { kind: "nav"; id: string; item: CommandNavEntry }
      | { kind: "theme"; id: string };

    const list: ActionRow[] = [];
    if (trimmed.length > 0) {
      list.push({
        kind: "student-search",
        id: "student-search",
        query: trimmed,
      });
    }
    for (const item of filtered) {
      list.push({ kind: "nav", id: item.id, item });
    }
    if (
      !trimmed ||
      "theme dark light mode appearance".includes(trimmed.toLowerCase())
    ) {
      list.push({ kind: "theme", id: "toggle-theme" });
    }
    return list;
  }, [filtered, trimmed]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const runAction = (index: number) => {
    const target = actions[index];
    if (!target) return;
    if (target.kind === "student-search") {
      onClose();
      onSearchStudents(target.query);
      return;
    }
    if (target.kind === "nav") {
      onClose();
      onNavigate(target.item.href);
      return;
    }
    if (target.kind === "theme") {
      onToggleTheme();
      onClose();
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelectedIndex((prev) =>
          actions.length ? (prev + 1) % actions.length : 0
        );
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedIndex((prev) =>
          actions.length ? (prev - 1 + actions.length) % actions.length : 0
        );
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        runAction(selectedIndex);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <AnimatePresence>
      {open && (
        <div
          data-sa-ui="v2"
          className="fixed inset-0 z-[85] flex items-start justify-center bg-transparent px-3 pt-4 md:pt-[11vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="fixed inset-0 backdrop-blur-[2px]"
            style={{ backgroundColor: "var(--sa-backdrop)" }}
          />

          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={SA_SPRING_SHEET}
            className="relative z-10 flex max-h-[78dvh] w-full max-w-[580px] flex-col overflow-hidden rounded-2xl border border-[var(--sa-border)] bg-[var(--sa-surface-elevated)] shadow-[var(--sa-shadow-lg)]"
          >
            {/* Search Input Bar */}
            <div className="flex items-center gap-2.5 border-b border-[var(--sa-border)] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[var(--sa-text-muted)]" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to workspace, sub-module, or search students..."
                className="min-w-0 flex-1 border-0 bg-transparent text-[14px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="flex h-7 w-7 items-center justify-center rounded-md border-0 bg-transparent text-[var(--sa-text-muted)] hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="hidden rounded-md border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-1.5 py-0.5 sa-num text-[11px] font-medium text-[var(--sa-text-muted)] sm:inline-flex"
              >
                ESC
              </button>
            </div>

            {/* Results List */}
            <div className="sa-scroll flex-1 overflow-y-auto p-1.5">
              {actions.length === 0 ? (
                <div className="px-4 py-10 text-center text-[13px] text-[var(--sa-text-muted)]">
                  No matching workspace or action found.
                </div>
              ) : (
                actions.map((row, idx) => {
                  const active = idx === selectedIndex;

                  if (row.kind === "student-search") {
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(idx)}
                        onClick={() => runAction(idx)}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border-0 px-3 py-2 text-left transition-colors ${
                          active
                            ? "bg-[var(--sa-accent-soft)] text-[var(--sa-accent)]"
                            : "bg-transparent text-[var(--sa-text)] hover:bg-[var(--sa-surface-hover)]"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <UserSearch className="h-4 w-4 shrink-0" />
                          <span className="truncate text-[13.5px] font-medium">
                            Search students for &ldquo;{row.query}&rdquo;
                          </span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] opacity-80">
                          Students <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    );
                  }

                  if (row.kind === "theme") {
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(idx)}
                        onClick={() => runAction(idx)}
                        className={`mt-1 flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border-0 px-3 py-2 text-left transition-colors ${
                          active
                            ? "bg-[var(--sa-surface-hover)] text-[var(--sa-text)]"
                            : "bg-transparent text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 text-[13.5px] font-medium">
                          {isDark ? (
                            <Sun className="h-4 w-4 shrink-0 text-[var(--sa-warning)]" />
                          ) : (
                            <Moon className="h-4 w-4 shrink-0 text-[var(--sa-accent)]" />
                          )}
                          <span>
                            Switch to {isDark ? "Light" : "Dark"} Mode
                          </span>
                        </span>
                        <span className="text-[11.5px] text-[var(--sa-text-muted)]">
                          Appearance
                        </span>
                      </button>
                    );
                  }

                  const Icon = row.item.icon;
                  return (
                    <motion.button
                      key={row.id}
                      type="button"
                      initial={false}
                      transition={{ duration: 0.12, ease: SA_EASE }}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => runAction(idx)}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border-0 px-3 py-2 text-left transition-colors ${
                        active
                          ? "bg-[var(--sa-surface-hover)] text-[var(--sa-text)]"
                          : "bg-transparent text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active
                              ? "text-[var(--sa-accent)]"
                              : "text-[var(--sa-text-muted)]"
                          }`}
                        />
                        <span className="truncate text-[13.5px] font-medium text-[var(--sa-text)]">
                          {row.item.label}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11.5px] text-[var(--sa-text-muted)]">
                        {row.item.section}
                      </span>
                    </motion.button>
                  );
                })
              )}
            </div>

            {/* Keyboard Footer Hint (Desktop) */}
            <div className="hidden items-center justify-between border-t border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-4 py-2 text-[11.5px] text-[var(--sa-text-muted)] sm:flex">
              <div className="flex items-center gap-3">
                <span>↑↓ Navigate</span>
                <span className="inline-flex items-center gap-1">
                  <CornerDownLeft className="h-3 w-3" /> Open
                </span>
              </div>
              <span className="sa-num">⌘K / Ctrl+K</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
