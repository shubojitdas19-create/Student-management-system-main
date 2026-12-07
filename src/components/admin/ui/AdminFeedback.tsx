"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { SA_EASE, SA_SPRING_SHEET } from "./AdminMotion";

type ToastTone = "success" | "error" | "warning" | "info";

type ToastItem = {
  id: string;
  tone: ToastTone;
  title: string;
  description?: string;
};

type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
};

type ToastApi = {
  show: (tone: ToastTone, title: string, description?: string) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
};

type FeedbackContextValue = {
  toast: ToastApi;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const TONE_META: Record<
  ToastTone,
  { icon: React.ComponentType<{ className?: string }>; colorVar: string; softVar: string }
> = {
  success: { icon: CheckCircle2, colorVar: "var(--sa-success)", softVar: "var(--sa-success-soft)" },
  error: { icon: XCircle, colorVar: "var(--sa-danger)", softVar: "var(--sa-danger-soft)" },
  warning: { icon: AlertTriangle, colorVar: "var(--sa-warning)", softVar: "var(--sa-warning-soft)" },
  info: { icon: Info, colorVar: "var(--sa-info)", softVar: "var(--sa-info-soft)" },
};

export function AdminFeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (value: boolean) => void;
  } | null>(null);
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const dismissToast = useCallback((id: string) => {
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (tone: ToastTone, title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, description }]);
      timersRef.current[id] = setTimeout(() => {
        dismissToast(id);
      }, 3800);
    },
    [dismissToast]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach((timer) => clearTimeout(timer));
    };
  }, []);

  const toast: ToastApi = useMemo(
    () => ({
      show: showToast,
      success: (title, description) => showToast("success", title, description),
      error: (title, description) => showToast("error", title, description),
      warning: (title, description) => showToast("warning", title, description),
      info: (title, description) => showToast("info", title, description),
    }),
    [showToast]
  );

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ options, resolve });
    });
  }, []);

  const contextValue = useMemo(
    () => ({ toast, confirm }),
    [toast, confirm]
  );

  const resolveConfirm = useCallback(
    (accepted: boolean) => {
      if (!confirmState) return;
      const { resolve } = confirmState;
      setConfirmState(null);
      resolve(accepted);
    },
    [confirmState]
  );

  useEffect(() => {
    if (!confirmState) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") resolveConfirm(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmState, resolveConfirm]);

  return (
    <FeedbackContext.Provider value={contextValue}>
      {children}

      {/* Animated Toast Stack */}
      <div
        data-sa-ui="v2"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 top-3 z-[90] flex flex-col items-center gap-2 bg-transparent md:inset-x-auto md:bottom-4 md:right-4 md:top-auto md:items-end"
      >
        <AnimatePresence initial={false}>
          {toasts.map((item) => {
            const meta = TONE_META[item.tone];
            const Icon = meta.icon;
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.18, ease: SA_EASE }}
                className="pointer-events-auto flex w-full max-w-[380px] items-start gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-elevated)] px-3.5 py-3 shadow-[var(--sa-shadow-md)]"
              >
                <span
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: meta.softVar, color: meta.colorVar }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold leading-snug text-[var(--sa-text)]">
                    {item.title}
                  </div>
                  {item.description && (
                    <div className="mt-0.5 text-[12.5px] leading-snug text-[var(--sa-text-secondary)]">
                      {item.description}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(item.id)}
                  aria-label="Dismiss notification"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Accessible Confirm Dialog (Centered on PC, Bottom Sheet on Mobile) */}
      <AnimatePresence>
        {confirmState && (
          <div
            data-sa-ui="v2"
            className="fixed inset-0 z-[95] flex items-end justify-center bg-transparent md:items-center md:p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => resolveConfirm(false)}
              className="fixed inset-0 backdrop-blur-[2px]"
              style={{ backgroundColor: "var(--sa-backdrop)" }}
            />
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={SA_SPRING_SHEET}
              className="relative z-10 w-full rounded-t-3xl border border-[var(--sa-border)] bg-[var(--sa-surface-elevated)] p-5 shadow-[var(--sa-shadow-lg)] md:max-w-[420px] md:rounded-2xl sa-pb-safe"
            >
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--sa-border-strong)] md:hidden" />
              <div className="flex items-start gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor:
                      confirmState.options.tone === "danger"
                        ? "var(--sa-danger-soft)"
                        : "var(--sa-accent-soft)",
                    color:
                      confirmState.options.tone === "danger"
                        ? "var(--sa-danger)"
                        : "var(--sa-accent)",
                  }}
                >
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[16px] font-semibold tracking-tight text-[var(--sa-text)]">
                    {confirmState.options.title}
                  </h3>
                  {confirmState.options.description && (
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--sa-text-secondary)]">
                      {confirmState.options.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => resolveConfirm(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 text-[13.5px] font-medium text-[var(--sa-text)] transition-colors hover:bg-[var(--sa-surface-hover)] active:scale-[0.98] md:min-h-[38px]"
                >
                  {confirmState.options.cancelLabel || "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={() => resolveConfirm(true)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border-0 px-4 text-[13.5px] font-semibold text-white transition-opacity hover:opacity-95 active:scale-[0.98] md:min-h-[38px]"
                  style={{
                    backgroundColor:
                      confirmState.options.tone === "danger"
                        ? "var(--sa-danger)"
                        : "var(--sa-accent)",
                  }}
                >
                  {confirmState.options.confirmLabel || "Confirm"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </FeedbackContext.Provider>
  );
}

export function useAdminToast() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error("useAdminToast must be used within AdminFeedbackProvider");
  }
  return ctx.toast;
}

export function useAdminConfirm() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error("useAdminConfirm must be used within AdminFeedbackProvider");
  }
  return ctx.confirm;
}
