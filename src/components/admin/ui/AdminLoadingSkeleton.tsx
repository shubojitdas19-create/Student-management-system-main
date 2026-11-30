import React from "react";

export type AdminSkeletonVariant =
  | "dashboard"
  | "table"
  | "cards"
  | "split"
  | "detail"
  | "settings";

function Bar({ className = "" }: { className?: string }) {
  return <div className={`sa-skeleton rounded-md ${className}`} />;
}

export function AdminLoadingSkeleton({
  variant = "table",
}: {
  variant?: AdminSkeletonVariant;
}) {
  return (
    <div
      data-sa-ui="v2"
      aria-busy="true"
      aria-label="Loading workspace"
      className="flex min-h-full w-full flex-col bg-[var(--sa-canvas)]"
    >
      {/* Flush Page Toolbar Skeleton */}
      <div className="flex w-full items-center justify-between gap-4 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3.5 md:px-5">
        <div className="space-y-2">
          <Bar className="h-5 w-44 md:w-56" />
          <Bar className="h-3.5 w-60 md:w-80" />
        </div>
        <div className="flex items-center gap-2">
          <Bar className="hidden h-8.5 w-24 rounded-lg sm:block" />
          <Bar className="h-9 w-28 rounded-lg md:h-8.5" />
        </div>
      </div>

      {/* Optional Tab Bar Skeleton */}
      {(variant === "table" || variant === "cards" || variant === "split") && (
        <div className="flex w-full items-center gap-5 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3 md:px-5">
          <Bar className="h-4 w-20" />
          <Bar className="h-4 w-24" />
          <Bar className="h-4 w-20" />
          <Bar className="hidden h-4 w-24 sm:block" />
        </div>
      )}

      {/* Flush KPI Strip Skeleton */}
      {variant !== "settings" && (
        <div className="grid w-full grid-cols-2 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="space-y-2.5 border-b border-r border-[var(--sa-border)] px-4 py-4 md:border-b-0 md:px-5 last:border-r-0"
            >
              <div className="flex items-center justify-between">
                <Bar className="h-3.5 w-24" />
                <Bar className="h-4 w-4 rounded" />
              </div>
              <Bar className="h-7 w-28" />
              <Bar className="h-3 w-32" />
            </div>
          ))}
        </div>
      )}

      {/* Body Variants */}
      {variant === "dashboard" && (
        <div className="grid w-full flex-1 grid-cols-1 lg:grid-cols-12">
          <div className="space-y-4 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] p-4 lg:col-span-8 lg:border-b-0 lg:border-r md:p-5">
            <div className="flex items-center justify-between">
              <Bar className="h-4 w-40" />
              <Bar className="h-7 w-28 rounded-lg" />
            </div>
            <Bar className="h-52 w-full rounded-xl" />
            <div className="space-y-2.5 pt-2">
              {[0, 1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="flex items-center justify-between border-b border-[var(--sa-border-subtle)] py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <Bar className="h-8 w-8 rounded-lg" />
                    <div className="space-y-1.5">
                      <Bar className="h-3.5 w-40" />
                      <Bar className="h-3 w-28" />
                    </div>
                  </div>
                  <Bar className="h-4 w-20" />
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-4 bg-[var(--sa-surface)] p-4 lg:col-span-4 md:p-5">
            <Bar className="h-4 w-36" />
            {[0, 1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="flex items-center justify-between border-b border-[var(--sa-border-subtle)] py-3"
              >
                <div className="space-y-1.5">
                  <Bar className="h-3.5 w-36" />
                  <Bar className="h-3 w-24" />
                </div>
                <Bar className="h-6 w-14 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      )}

      {variant === "table" && (
        <div className="flex w-full flex-1 flex-col bg-[var(--sa-surface)]">
          {/* Filter Bar Skeleton */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sa-border)] px-4 py-2.5 md:px-5">
            <div className="flex items-center gap-2">
              <Bar className="h-9 w-56 rounded-lg" />
              <Bar className="hidden h-9 w-28 rounded-lg sm:block" />
            </div>
            <Bar className="h-4 w-20" />
          </div>

          {/* Desktop Table Rows */}
          <div className="hidden w-full divide-y divide-[var(--sa-border-subtle)] md:block">
            <div className="grid grid-cols-6 gap-4 bg-[var(--sa-surface-subtle)] px-5 py-2.5">
              {[0, 1, 2, 3, 4, 5].map((c) => (
                <Bar key={c} className="h-3.5 w-20" />
              ))}
            </div>
            {[0, 1, 2, 3, 4, 5, 6].map((r) => (
              <div key={r} className="grid grid-cols-6 items-center gap-4 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <Bar className="h-8 w-8 shrink-0 rounded-full" />
                  <Bar className="h-3.5 w-28" />
                </div>
                <Bar className="h-3.5 w-24" />
                <Bar className="h-3.5 w-28" />
                <Bar className="h-3.5 w-20" />
                <Bar className="h-3.5 w-16" />
                <div className="flex justify-end gap-2">
                  <Bar className="h-7 w-14 rounded-md" />
                  <Bar className="h-7 w-7 rounded-md" />
                </div>
              </div>
            ))}
          </div>

          {/* Mobile Stacked Cards */}
          <div className="divide-y divide-[var(--sa-border)] md:hidden">
            {[0, 1, 2, 3, 4].map((card) => (
              <div key={card} className="space-y-2.5 px-4 py-3.5">
                <div className="flex items-center justify-between">
                  <Bar className="h-4 w-36" />
                  <Bar className="h-4 w-16" />
                </div>
                <Bar className="h-3.5 w-52" />
                <div className="flex gap-2 pt-1">
                  <Bar className="h-9 flex-1 rounded-lg" />
                  <Bar className="h-9 flex-1 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {variant === "cards" && (
        <div className="grid w-full flex-1 grid-cols-1 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((card) => (
            <div
              key={card}
              className="space-y-3 border-b border-r border-[var(--sa-border)] p-4 md:p-5"
            >
              <div className="flex items-center justify-between">
                <Bar className="h-4 w-24" />
                <Bar className="h-4 w-16" />
              </div>
              <Bar className="h-5 w-44" />
              <Bar className="h-3.5 w-full" />
              <Bar className="h-3.5 w-2/3" />
              <div className="flex items-center gap-2 pt-2">
                <Bar className="h-8 w-20 rounded-lg" />
                <Bar className="h-8 w-16 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      )}

      {variant === "split" && (
        <div className="grid w-full flex-1 grid-cols-1 lg:grid-cols-12">
          <div className="space-y-3 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] p-4 lg:col-span-5 lg:border-b-0 lg:border-r md:p-5">
            <Bar className="h-9 w-full rounded-lg" />
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-2 border-b border-[var(--sa-border-subtle)] py-3">
                <Bar className="h-4 w-44" />
                <Bar className="h-3 w-32" />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-4 bg-[var(--sa-canvas)] p-4 lg:col-span-7 md:p-6">
            <Bar className="h-64 w-full rounded-xl" />
            <div className="grid grid-cols-2 gap-3">
              <Bar className="h-20 w-full rounded-xl" />
              <Bar className="h-20 w-full rounded-xl" />
            </div>
          </div>
        </div>
      )}

      {variant === "detail" && (
        <div className="flex w-full flex-1 flex-col bg-[var(--sa-surface)]">
          <div className="border-b border-[var(--sa-border)] p-4 md:p-5">
            <Bar className="h-44 w-full rounded-xl" />
          </div>
          <div className="divide-y divide-[var(--sa-border-subtle)]">
            {[0, 1, 2, 3, 4].map((r) => (
              <div key={r} className="flex items-center justify-between px-4 py-3.5 md:px-5">
                <div className="space-y-1.5">
                  <Bar className="h-4 w-48" />
                  <Bar className="h-3 w-32" />
                </div>
                <Bar className="h-8 w-24 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      )}

      {variant === "settings" && (
        <div className="w-full flex-1 divide-y divide-[var(--sa-border)] bg-[var(--sa-surface)]">
          {[0, 1, 2, 3].map((section) => (
            <div
              key={section}
              className="grid grid-cols-1 gap-4 px-4 py-5 md:grid-cols-12 md:px-6"
            >
              <div className="space-y-1.5 md:col-span-4">
                <Bar className="h-4 w-36" />
                <Bar className="h-3.5 w-52" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:col-span-8">
                <Bar className="h-10 w-full rounded-lg" />
                <Bar className="h-10 w-full rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
