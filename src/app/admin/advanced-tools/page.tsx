"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudDownload,
  Database,
  Download,
  FileJson,
  HardDrive,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  ActionButton,
  AdaptiveSheet,
  AdminWorkspace,
  EmptyState,
  KpiStrip,
  PageToolbar,
  StatusIndicator,
  useAdminToast,
} from "@/components/admin/ui";

type BackupEntry = {
  id: string;
  name: string;
  createdAt: string;
  size: number;
  payload: string;
};

const formatBytes = (value: number) =>
  value < 1024
    ? `${value} B`
    : value < 1024 * 1024
      ? `${(value / 1024).toFixed(1)} KB`
      : `${(value / 1024 / 1024).toFixed(2)} MB`;

function saveDownload(fileName: string, content: string) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function formatDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const BACKUP_TABLE_COUNT = 26;

export default function AdvancedToolsPage() {
  const toast = useAdminToast();

  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [totalBackupBytes, setTotalBackupBytes] = useState(0);
  const [dialog, setDialog] = useState<{
    type: "restore" | "delete";
    backup: BackupEntry;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/backup", { cache: "no-store" });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to load database backups.");
      }
      const list = (json.backups || []) as BackupEntry[];
      setBackups(list);
      setTotalBackupBytes(
        list.reduce((sum, item) => sum + Number(item.size || 0), 0)
      );
    } catch (error) {
      toast.error(
        "Load failed",
        error instanceof Error ? error.message : "Failed to load backups."
      );
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const latestBackup = useMemo(() => backups[0], [backups]);
  const latestRowCount = useMemo(() => {
    if (!latestBackup) return 0;
    try {
      const parsed = JSON.parse(latestBackup.payload) as {
        tables?: Record<string, unknown[]>;
      };
      if (!parsed.tables) return 0;
      return Object.values(parsed.tables).reduce(
        (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
        0
      );
    } catch {
      return 0;
    }
  }, [latestBackup]);

  const createBackup = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/backup", { method: "POST" });
      const json = await response.json();
      if (!response.ok || !json.backup) {
        throw new Error(json?.error || "Failed to create database backup.");
      }
      const entry = json.backup as BackupEntry;
      saveDownload(entry.name, entry.payload);
      await refresh();
      toast.success(
        "Database backup created & downloaded",
        `${json.tableCount || BACKUP_TABLE_COUNT} MySQL tables included (${formatBytes(entry.size)}).`
      );
    } catch (error) {
      toast.error(
        "Backup failed",
        error instanceof Error ? error.message : "Failed to create backup."
      );
    } finally {
      setBusy(false);
    }
  };

  const restoreBackup = async (entry: BackupEntry) => {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/backup", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: entry.payload }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Restore failed.");
      }
      window.dispatchEvent(new Event("studentflow-data"));
      setDialog(null);
      await refresh();
      toast.success(
        "Database snapshot restored",
        `${json.restoredRows ?? 0} MySQL records restored cleanly.`
      );
    } catch (error) {
      setDialog(null);
      toast.error(
        "Restore failed",
        error instanceof Error
          ? error.message
          : "This backup file is invalid or incompatible."
      );
    } finally {
      setBusy(false);
    }
  };

  const deleteBackup = async (entry: BackupEntry) => {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch(
        `/api/admin/backup?id=${encodeURIComponent(entry.id)}`,
        { method: "DELETE" }
      );
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to delete backup.");
      }
      setDialog(null);
      await refresh();
      toast.success("Backup deleted", "Removed from database backup history.");
    } catch (error) {
      toast.error(
        "Delete failed",
        error instanceof Error ? error.message : "Failed to delete backup."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Advanced Tools"
        subtitle="MySQL Database Backup & Restore Vault — create downloadable snapshots and restore institute tables."
        actions={
          <>
            <ActionButton
              variant="secondary"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void refresh()}
            >
              Refresh
            </ActionButton>
            <ActionButton
              variant="primary"
              icon={<CloudDownload className="h-4 w-4" />}
              onClick={() => void createBackup()}
            >
              Create New Backup
            </ActionButton>
          </>
        }
      />

      <KpiStrip
        columns={4}
        items={[
          {
            id: "storage-used",
            label: "Archive Size",
            value: loading ? "—" : formatBytes(totalBackupBytes),
            hint: `${backups.length} snapshots in MySQL`,
            icon: <Database className="h-4 w-4" />,
            tone: "accent",
          },
          {
            id: "data-records",
            label: "Tables Covered",
            value: BACKUP_TABLE_COUNT.toString(),
            hint: `${latestRowCount.toLocaleString()} rows in latest snapshot`,
            icon: <FileJson className="h-4 w-4" />,
          },
          {
            id: "saved-backups",
            label: "Saved Backups",
            value: loading ? "—" : backups.length.toString().padStart(2, "0"),
            hint: "Stored in MySQL database",
            icon: <HardDrive className="h-4 w-4" />,
            tone: "success",
          },
          {
            id: "last-backup",
            label: "Last Snapshot",
            value: loading
              ? "—"
              : latestBackup
                ? new Date(latestBackup.createdAt).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                  })
                : "Never",
            hint: latestBackup
              ? formatDateTime(latestBackup.createdAt)
              : "No backup created yet",
            icon: <Clock className="h-4 w-4" />,
            tone: latestBackup ? "default" : "warning",
          },
        ]}
      />

      {/* Flush Storage Utilization Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3 md:px-5">
        <div className="flex min-w-0 items-center gap-2 text-[12.5px]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--sa-accent)]" />
          <span className="font-medium text-[var(--sa-text)]">
            Server Database Snapshot Engine
          </span>
          <span className="hidden text-[var(--sa-text-muted)] sm:inline">
            · Full MySQL institute table snapshot protection
          </span>
        </div>
        <div className="flex w-full items-center gap-3 sm:w-auto sm:min-w-[260px]">
          <span className="sa-num shrink-0 text-[12px] font-medium text-[var(--sa-text-secondary)]">
            {BACKUP_TABLE_COUNT} database tables · {formatBytes(totalBackupBytes)} total archive
          </span>
        </div>
      </section>

      {/* Full-Width Split Content */}
      <div className="grid flex-1 grid-cols-1 xl:grid-cols-[1fr_360px]">
        {/* Left: Backup History Vault */}
        <section className="flex flex-col border-b border-[var(--sa-border)] bg-[var(--sa-surface)] xl:border-b-0 xl:border-r">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--sa-border)] px-4 py-3.5 md:px-5">
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--sa-text)]">
                Backup History
              </h2>
              <p className="text-[12px] text-[var(--sa-text-muted)]">
                Download JSON snapshots or restore your workspace to a previous state.
              </p>
            </div>
            <span className="sa-num shrink-0 rounded-md border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 py-1 text-[12px] font-semibold text-[var(--sa-text-secondary)]">
              {backups.length} {backups.length === 1 ? "backup" : "backups"}
            </span>
          </div>

          <div className="flex-1">
            {loading ? (
              <div className="space-y-3 p-5">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="sa-skeleton h-16 rounded-xl" />
                ))}
              </div>
            ) : backups.length === 0 ? (
              <EmptyState
                icon={<CloudDownload className="h-5 w-5" />}
                title="No backups yet"
                description="Create your first snapshot to save and download a JSON copy of all supported local workspace data."
                action={
                  <ActionButton
                    variant="primary"
                    icon={<CloudDownload className="h-4 w-4" />}
                    onClick={createBackup}
                  >
                    Create First Backup
                  </ActionButton>
                }
              />
            ) : (
              <>
                {/* Desktop Hairline Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[11.5px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
                        <th className="px-5 py-3">Backup File</th>
                        <th className="px-4 py-3">Created</th>
                        <th className="px-4 py-3">Size</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
                      {backups.map((backup, index) => (
                        <tr
                          key={backup.id}
                          className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-accent)]">
                                <FileJson className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="sa-num truncate font-semibold text-[var(--sa-text)]">
                                    {backup.name}
                                  </span>
                                  {index === 0 && (
                                    <StatusIndicator label="Latest" tone="success" />
                                  )}
                                </div>
                                <div className="text-[11.5px] text-[var(--sa-text-muted)]">
                                  JSON snapshot
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="sa-num whitespace-nowrap px-4 py-3.5 text-[var(--sa-text-secondary)]">
                            {formatDateTime(backup.createdAt)}
                          </td>
                          <td className="sa-num whitespace-nowrap px-4 py-3.5 font-medium text-[var(--sa-text)]">
                            {formatBytes(backup.size)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <ActionButton
                                variant="secondary"
                                icon={<Download className="h-3.5 w-3.5" />}
                                onClick={() => saveDownload(backup.name, backup.payload)}
                              >
                                Download
                              </ActionButton>
                              <ActionButton
                                variant="secondary"
                                icon={<RotateCcw className="h-3.5 w-3.5" />}
                                onClick={() => setDialog({ type: "restore", backup })}
                              >
                                Restore
                              </ActionButton>
                              <button
                                type="button"
                                aria-label={`Delete ${backup.name}`}
                                onClick={() => setDialog({ type: "delete", backup })}
                                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-muted)] transition-colors hover:border-[var(--sa-danger)]/40 hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Full-Bleed Backup Cards */}
                <div className="divide-y divide-[var(--sa-border)] md:hidden">
                  {backups.map((backup, index) => (
                    <article key={backup.id} className="space-y-3 px-4 py-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-accent)]">
                          <FileJson className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="sa-num truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                              {backup.name}
                            </span>
                            {index === 0 && (
                              <StatusIndicator label="Latest" tone="success" />
                            )}
                          </div>
                          <div className="sa-num mt-1 flex items-center gap-2 text-[12px] text-[var(--sa-text-muted)]">
                            <span>{formatDateTime(backup.createdAt)}</span>
                            <span>·</span>
                            <span>{formatBytes(backup.size)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                        <ActionButton
                          variant="secondary"
                          icon={<Download className="h-3.5 w-3.5" />}
                          onClick={() => saveDownload(backup.name, backup.payload)}
                          className="w-full"
                        >
                          Download
                        </ActionButton>
                        <ActionButton
                          variant="secondary"
                          icon={<RotateCcw className="h-3.5 w-3.5" />}
                          onClick={() => setDialog({ type: "restore", backup })}
                          className="w-full"
                        >
                          Restore
                        </ActionButton>
                        <button
                          type="button"
                          aria-label={`Delete ${backup.name}`}
                          onClick={() => setDialog({ type: "delete", backup })}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-muted)] transition-colors hover:border-[var(--sa-danger)]/40 hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 border-t border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-4 py-2.5 text-[12px] text-[var(--sa-text-muted)] md:px-5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--sa-text-muted)]" />
            <span>Your backup history is persisted securely in the institute MySQL database.</span>
          </div>
        </section>

        {/* Right Rail: Scope & Snapshot Details */}
        <aside className="flex flex-col divide-y divide-[var(--sa-border)] bg-[var(--sa-canvas)]">
          <div className="space-y-3.5 p-4 md:p-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-accent)]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--sa-text)]">
                  What Is Included
                </h3>
                <p className="text-[12px] text-[var(--sa-text-muted)]">
                  MySQL database snapshot coverage
                </p>
              </div>
            </div>

            <p className="text-[13px] leading-relaxed text-[var(--sa-text-secondary)]">
              Each snapshot exports all{" "}
              <code className="sa-num rounded bg-[var(--sa-surface)] px-1.5 py-0.5 text-[12px] font-medium text-[var(--sa-text)]">
                {BACKUP_TABLE_COUNT}
              </code>{" "}
              institute MySQL tables including students, fees, attendance, staff, exams, and settings.
            </p>

            <ul className="space-y-2 text-[13px] text-[var(--sa-text-secondary)]">
              {[
                "Full institute SQL records snapshot",
                "Downloadable JSON backup archive",
                "Restore missing records from history",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--sa-success)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-warning)]/30 bg-[var(--sa-warning-soft)] p-3 text-[12.5px] leading-relaxed text-[var(--sa-warning)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Authentication accounts, passwords, and role tables are excluded from snapshot JSON files for security.
              </span>
            </div>
          </div>

          <div className="space-y-3 p-4 md:p-5">
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
              Current Snapshot Summary
            </h3>
            <div className="divide-y divide-[var(--sa-border)] rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[13px]">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--sa-text-secondary)]">Latest rows</span>
                <span className="sa-num font-semibold text-[var(--sa-text)]">
                  {latestRowCount.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--sa-text-secondary)]">Total archive size</span>
                <span className="sa-num font-semibold text-[var(--sa-text)]">
                  {formatBytes(totalBackupBytes)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--sa-text-secondary)]">Saved backups</span>
                <span className="sa-num font-semibold text-[var(--sa-text)]">
                  {backups.length}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--sa-text-secondary)]">Tables covered</span>
                <span className="sa-num font-semibold text-[var(--sa-text)]">
                  {BACKUP_TABLE_COUNT}
                </span>
              </div>
            </div>

            <ActionButton
              variant="primary"
              icon={<CloudDownload className="h-4 w-4" />}
              onClick={() => void createBackup()}
              className="w-full"
            >
              Create Fresh Backup
            </ActionButton>
          </div>
        </aside>
      </div>

      {/* Adaptive Restore / Delete Confirmation Sheet */}
      <AdaptiveSheet
        open={Boolean(dialog)}
        onClose={() => setDialog(null)}
        title={
          dialog?.type === "restore" ? "Restore This Backup?" : "Delete This Backup?"
        }
        subtitle={dialog?.backup.name}
        width="sm"
        footer={
          dialog ? (
            <div className="flex items-center justify-end gap-2">
              <ActionButton variant="secondary" onClick={() => setDialog(null)}>
                Cancel
              </ActionButton>
              {dialog.type === "restore" ? (
                <ActionButton
                  variant="primary"
                  icon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={() => restoreBackup(dialog.backup)}
                >
                  Confirm Restore
                </ActionButton>
              ) : (
                <ActionButton
                  variant="danger"
                  icon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => deleteBackup(dialog.backup)}
                >
                  Delete Backup
                </ActionButton>
              )}
            </div>
          ) : undefined
        }
      >
        {dialog && (
          <div className="space-y-4">
            <div className="divide-y divide-[var(--sa-border)] rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[13px]">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--sa-text-muted)]">File name</span>
                <span className="sa-num font-semibold text-[var(--sa-text)]">
                  {dialog.backup.name}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--sa-text-muted)]">Created</span>
                <span className="sa-num font-medium text-[var(--sa-text)]">
                  {formatDateTime(dialog.backup.createdAt)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--sa-text-muted)]">Size</span>
                <span className="sa-num font-medium text-[var(--sa-text)]">
                  {formatBytes(dialog.backup.size)}
                </span>
              </div>
            </div>

            {dialog.type === "restore" ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-warning)]/30 bg-[var(--sa-warning-soft)] p-3.5 text-[13px] leading-relaxed text-[var(--sa-warning)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Institute settings and any missing records from this snapshot will be
                  restored into MySQL.
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-danger)]/30 bg-[var(--sa-danger-soft)] p-3.5 text-[13px] leading-relaxed text-[var(--sa-danger)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  This permanently removes the saved backup entry from the MySQL database.
                  Any previously downloaded JSON files remain unaffected.
                </span>
              </div>
            )}
          </div>
        )}
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}
