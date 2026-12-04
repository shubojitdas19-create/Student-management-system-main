"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, CheckCheck, CheckCircle2, Inbox, Trash2 } from "lucide-react";
import { readRecords, writeRecords } from "@/lib/store";
import type { DataRecord } from "@/lib/store";
import {
  ActionButton,
  ActionLink,
  AdminWorkspace,
  EmptyState,
  FilterBar,
  KpiStrip,
  PageToolbar,
  SegmentedTabs,
  StatusIndicator,
  useAdminConfirm,
  useAdminToast,
} from "@/components/admin/ui";

type NotificationFilter = "All" | "Unread" | "Read";

function textValue(value: unknown, fallback = ""): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

function formatTimestamp(value: unknown): string {
  const raw = textValue(value);
  if (!raw) return "";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NotificationsListView({ embedded = false }: { embedded?: boolean }) {
  const toast = useAdminToast();
  const confirm = useAdminConfirm();

  const [rows, setRows] = useState<DataRecord[]>(() => readRecords("notifications"));
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<NotificationFilter>("All");

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (Array.isArray(data?.notifications)) {
          writeRecords("notifications", data.notifications as DataRecord[]);
          setRows(data.notifications as DataRecord[]);
          return;
        }
      }
    } catch {
      // Fallback to local snapshot if network temporarily fails
    }
    setRows(readRecords("notifications"));
  }, []);

  useEffect(() => {
    void reload();
    const onRefresh = () => void reload();
    window.addEventListener("focus", onRefresh);
    return () => {
      window.removeEventListener("focus", onRefresh);
    };
  }, [reload]);

  const unreadCount = useMemo(
    () => rows.filter((r) => textValue(r.status, "Unread") !== "Read").length,
    [rows]
  );

  const readCount = rows.length - unreadCount;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const status = textValue(r.status, "Unread");
      const matchesStatus =
        filter === "All"
          ? true
          : filter === "Unread"
            ? status !== "Read"
            : status === "Read";
      if (!matchesStatus) return false;
      if (!q) return true;
      const haystack = `${textValue(r.title)} ${textValue(r.message ?? r.details)} ${textValue(r.category)}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [rows, search, filter]);

  const markAllRead = async () => {
    if (unreadCount === 0) return;
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_all_read" }),
      });
      if (!res.ok) throw new Error("Failed");
      await reload();
      window.dispatchEvent(new Event("studentflow-data"));
      toast.success(
        "All notifications marked as read",
        `${unreadCount} ${unreadCount === 1 ? "alert" : "alerts"} updated.`
      );
    } catch {
      toast.error("Update failed", "Unable to update notifications.");
    }
  };

  const markSingleRead = async (id: string) => {
    await fetch("/api/admin/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: Number(id), status: "Read" }),
    }).catch(console.error);
    await reload();
    window.dispatchEvent(new Event("studentflow-data"));
  };

  const deleteNotification = async (row: DataRecord) => {
    const ok = await confirm({
      title: "Delete notification?",
      description: `Remove "${textValue(row.title, "Notification")}" from your activity feed.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    await fetch(`/api/admin/notifications?id=${encodeURIComponent(row.id)}`, {
      method: "DELETE",
    }).catch(console.error);
    await reload();
    window.dispatchEvent(new Event("studentflow-data"));
    toast.success("Notification removed");
  };

  const content = (
    <>
      {!embedded && (
        <>
          <PageToolbar
            title="Notifications"
            subtitle="System alerts and generated activity updates across your institute."
            actions={
              <ActionButton
                variant="primary"
                icon={<CheckCheck className="h-4 w-4" />}
                onClick={() => void markAllRead()}
                disabled={unreadCount === 0}
              >
                Mark all read
              </ActionButton>
            }
          />
          <KpiStrip
            columns={3}
            items={[
              {
                id: "total",
                label: "Total Alerts",
                value: rows.length,
                hint: "Saved activity notifications",
                icon: <Bell className="h-4 w-4" />,
              },
              {
                id: "unread",
                label: "Unread",
                value: unreadCount,
                hint: "Needs review",
                icon: <Inbox className="h-4 w-4" />,
                tone: unreadCount > 0 ? "accent" : "default",
              },
              {
                id: "read",
                label: "Read",
                value: readCount,
                hint: "Acknowledged alerts",
                icon: <CheckCircle2 className="h-4 w-4" />,
                tone: "success",
              },
            ]}
          />
        </>
      )}

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search notifications..."
        filters={
          <SegmentedTabs<NotificationFilter>
            layoutId={embedded ? "sa-comm-notif-filter" : "sa-notif-filter"}
            value={filter}
            onChange={setFilter}
            options={[
              { id: "All", label: "All", count: rows.length },
              { id: "Unread", label: "Unread", count: unreadCount },
              { id: "Read", label: "Read", count: readCount },
            ]}
          />
        }
        rightSlot={
          <div className="flex items-center gap-2">
            {embedded && unreadCount > 0 && (
              <ActionButton
                variant="secondary"
                icon={<CheckCheck className="h-3.5 w-3.5" />}
                onClick={() => void markAllRead()}
              >
                Mark all read
              </ActionButton>
            )}
            <span className="sa-num">
              {filtered.length} {filtered.length === 1 ? "alert" : "alerts"}
            </span>
          </div>
        }
      />

      <div className="flex-1 bg-[var(--sa-surface)]">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title={
              search || filter !== "All"
                ? "No matching notifications"
                : "You're all caught up"
            }
            description={
              search || filter !== "All"
                ? "Try clearing your search or switching the status filter."
                : "System alerts and generated activity notifications will appear here automatically."
            }
            action={
              !embedded && !search && filter === "All" ? (
                <ActionLink href="/admin" variant="secondary">
                  Go to dashboard
                </ActionLink>
              ) : undefined
            }
          />
        ) : (
          <div className="divide-y divide-[var(--sa-border)]">
            {filtered.map((row) => {
              const status = textValue(row.status, "Unread");
              const isUnread = status !== "Read";
              const title = textValue(row.title, "Notification");
              const message = textValue(row.message ?? row.details, "System notification");
              const timestamp = formatTimestamp(row.createdAt || row.updatedAt);

              return (
                <article
                  key={row.id}
                  className={`flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--sa-surface-hover)] md:flex-row md:items-center md:justify-between md:px-5 ${
                    isUnread ? "bg-[var(--sa-accent-soft)]/35" : ""
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        isUnread
                          ? "border-[var(--sa-accent)]/25 bg-[var(--sa-accent-soft)] text-[var(--sa-accent)]"
                          : "border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-text-muted)]"
                      }`}
                    >
                      <Bell className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <h3 className="text-[14px] font-semibold text-[var(--sa-text)]">
                          {title}
                        </h3>
                        <StatusIndicator
                          label={isUnread ? "Unread" : "Read"}
                          tone={isUnread ? "info" : "neutral"}
                        />
                        {timestamp && (
                          <span className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                            {timestamp}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[13px] leading-relaxed text-[var(--sa-text-secondary)]">
                        {message}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 pl-12 md:pl-0">
                    {isUnread && (
                      <ActionButton
                        variant="secondary"
                        icon={<CheckCheck className="h-3.5 w-3.5" />}
                        onClick={() => markSingleRead(row.id)}
                      >
                        Mark read
                      </ActionButton>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteNotification(row)}
                      aria-label={`Delete ${title}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-muted)] transition-colors hover:border-[var(--sa-danger)]/40 hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)] md:h-[34px] md:w-[34px]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </>
  );

  if (embedded) return content;

  return <AdminWorkspace>{content}</AdminWorkspace>;
}

export default function NotificationsModule() {
  return <NotificationsListView embedded={false} />;
}
