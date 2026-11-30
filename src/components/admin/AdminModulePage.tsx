"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Eye,
  FolderOpen,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import {
  exportCsv,
  makeId,
  readRecords,
  removeRecord,
  upsertRecord,
  writeRecords,
  type DataRecord,
} from "@/lib/store";
import { moduleMap, type Field } from "@/lib/admin";
import {
  ActionButton,
  AdaptiveSheet,
  AdminWorkspace,
  EmptyState,
  FilterBar,
  KpiStrip,
  PageToolbar,
  StatusIndicator,
} from "@/components/admin/ui/AdminPrimitives";
import { useAdminConfirm, useAdminToast } from "@/components/admin/ui/AdminFeedback";

export type ModuleRow = {
  id: string;
  title: string;
  subtitle?: string;
  status?: string;
  meta?: string;
};

type StatTone = "purple" | "blue" | "green" | "orange";

type Props = {
  title: string;
  description: string;
  icon: string;
  addLabel: string;
  searchPlaceholder?: string;
  rows?: ModuleRow[];
  stats?: { label: string; value: string; tone?: StatTone }[];
};

type FormValues = Record<string, unknown>;

function keyForTitle(title: string) {
  const hit = Object.values(moduleMap).find((module) => module.title === title);
  return hit?.key ?? title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function seedRows(key: string, rows: ModuleRow[]) {
  const existing = readRecords(key);
  if (existing.length || !rows.length) return existing;

  const now = new Date().toISOString();
  const seeded = rows.map((row) => ({
    id: row.id || makeId(key),
    createdAt: now,
    updatedAt: now,
    name: row.title,
    title: row.title,
    subtitle: row.subtitle ?? "",
    status: row.status ?? "Active",
    meta: row.meta ?? "",
  }));

  writeRecords(key, seeded);
  return seeded;
}

function fieldValue(record: DataRecord, field: Field): string {
  const value = record[field.key];
  if (value === undefined || value === null) return "";
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }
  return "";
}

function displayText(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }
  return "";
}

function mapTone(tone?: StatTone): "default" | "accent" | "success" | "warning" {
  if (tone === "blue" || tone === "purple") return "accent";
  if (tone === "green") return "success";
  if (tone === "orange") return "warning";
  return "default";
}

function statusTone(status: string): "success" | "warning" | "danger" | "neutral" {
  const s = status.toLowerCase();
  if (/(active|published|issued|available|scheduled|success|completed)/.test(s)) return "success";
  if (/(pending|draft|follow-up|review)/.test(s)) return "warning";
  if (/(inactive|overdue|cancelled|rejected|expired)/.test(s)) return "danger";
  return "neutral";
}

export default function AdminModulePage({
  title,
  description,
  addLabel,
  searchPlaceholder = "Search records...",
  rows = [],
  stats = [],
}: Props) {
  const key = keyForTitle(title);
  const def = moduleMap[key];
  const toast = useAdminToast();
  const confirm = useAdminConfirm();

  const fields: Field[] = def?.fields ?? [
    { key: "name", label: "Name / Title", required: true },
    { key: "category", label: "Category" },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: ["Active", "Pending", "Draft", "Completed"],
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const [records, setRecords] = useState<DataRecord[]>([]);
  const [query, setQuery] = useState("");
  const [showPanel, setShowPanel] = useState(false);
  const [editing, setEditing] = useState<DataRecord | null>(null);
  const [viewing, setViewing] = useState<DataRecord | null>(null);
  const [form, setForm] = useState<FormValues>({});

  const load = useCallback(() => {
    setRecords(seedRows(key, rows));
  }, [key, rows]);

  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener("studentflow-data", refresh);
    return () => window.removeEventListener("studentflow-data", refresh);
  }, [load]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter((row) =>
      Object.values(row)
        .map((value) => displayText(value))
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [query, records]);

  const openAdd = () => {
    const initial: FormValues = {};
    fields.forEach((field) => {
      if (field.type === "date") {
        initial[field.key] = new Date().toISOString().slice(0, 10);
      } else if (field.type === "select") {
        initial[field.key] = field.options?.[0] ?? "";
      } else {
        initial[field.key] = "";
      }
    });
    setForm(initial);
    setEditing(null);
    setShowPanel(true);
  };

  const openEdit = (row: DataRecord) => {
    setForm({ ...row });
    setEditing(row);
    setShowPanel(true);
  };

  const save = () => {
    for (const field of fields) {
      if (field.required && !displayText(form[field.key]).trim()) {
        toast.error("Missing required field", `${field.label} is required.`);
        return;
      }
    }

    upsertRecord(key, form as DataRecord, editing?.id);
    setShowPanel(false);
    setEditing(null);
    setForm({});
    load();
    toast.success(editing ? "Record updated" : "Record saved");
  };

  const deleteRow = async (id: string) => {
    const confirmed = await confirm({
      title: "Delete this record?",
      description: "This action cannot be undone.",
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!confirmed) return;

    removeRecord(key, id);
    load();
    toast.success("Record deleted");
  };

  const titleOf = (row: DataRecord) =>
    displayText(
      row.name ?? row.title ?? row.student ?? row.staff ?? row.person ?? row.id
    );

  const subtitleOf = (row: DataRecord) =>
    displayText(
      row.subtitle ??
        row.classBatch ??
        row.batch ??
        row.email ??
        row.phone ??
        row.mobile ??
        row.meta ??
        "—"
    );

  const statusOf = (row: DataRecord) => displayText(row.status ?? "Active");

  const closePanel = () => {
    setShowPanel(false);
    setViewing(null);
    setEditing(null);
    setForm({});
  };

  const kpiItems = stats.map((stat, idx) => {
    const label = stat.label.toLowerCase();
    const value = label.includes("total")
      ? String(records.length)
      : label.includes("active")
        ? String(
            records.filter((record) =>
              /active|published|issued|available|scheduled|success/i.test(
                statusOf(record)
              )
            ).length
          )
        : label.includes("pending")
          ? String(
              records.filter((record) =>
                /pending|draft|follow-up/i.test(statusOf(record))
              ).length
            )
          : String(
              records.filter(
                (record) =>
                  displayText(record.createdAt).slice(0, 7) ===
                  new Date().toISOString().slice(0, 7)
              ).length
            );
    return {
      id: `${stat.label}-${idx}`,
      label: stat.label,
      value,
      tone: mapTone(stat.tone),
    };
  });

  const inputCls =
    "h-[40px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 text-[13.5px] text-[var(--sa-text)] outline-none transition-all focus:border-[var(--sa-accent)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";

  return (
    <AdminWorkspace>
      <PageToolbar
        title={title}
        subtitle={description}
        actions={
          <ActionButton
            type="button"
            variant="primary"
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={openAdd}
          >
            {addLabel}
          </ActionButton>
        }
      />

      {kpiItems.length > 0 && (
        <KpiStrip
          columns={kpiItems.length <= 2 ? 2 : kpiItems.length === 3 ? 3 : 4}
          items={kpiItems.slice(0, 4)}
        />
      )}

      <FilterBar
        search={query}
        onSearchChange={setQuery}
        searchPlaceholder={searchPlaceholder}
        rightSlot={
          <>
            {query && (
              <ActionButton
                type="button"
                variant="ghost"
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => setQuery("")}
              >
                Reset
              </ActionButton>
            )}
            <ActionButton
              type="button"
              variant="secondary"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={() => exportCsv(`${key}.csv`, filteredRows)}
            >
              Export CSV
            </ActionButton>
          </>
        }
      />

      {/* Desktop Table */}
      <div className="sa-scroll hidden flex-1 overflow-x-auto bg-[var(--sa-surface)] md:block">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70">
              <th className="px-5 py-2.5 text-[11.5px] font-semibold text-[var(--sa-text-secondary)]">
                Record
              </th>
              <th className="px-5 py-2.5 text-[11.5px] font-semibold text-[var(--sa-text-secondary)]">
                Details
              </th>
              <th className="px-5 py-2.5 text-[11.5px] font-semibold text-[var(--sa-text-secondary)]">
                Status
              </th>
              <th className="px-5 py-2.5 text-right text-[11.5px] font-semibold text-[var(--sa-text-secondary)]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--sa-border-subtle)]">
            {filteredRows.map((row) => (
              <tr key={row.id} className="hover:bg-[var(--sa-surface-hover)]">
                <td className="px-5 py-3">
                  <div className="font-semibold text-[var(--sa-text)]">
                    {titleOf(row)}
                  </div>
                  <div className="sa-num mt-0.5 text-[11.5px] text-[var(--sa-text-muted)]">
                    {row.id}
                  </div>
                </td>
                <td className="px-5 py-3">
                  <div className="text-[var(--sa-text)]">{subtitleOf(row)}</div>
                  {displayText(row.meta ?? row.description ?? "") && (
                    <div className="mt-0.5 max-w-[340px] truncate text-[12px] text-[var(--sa-text-muted)]">
                      {displayText(row.meta ?? row.description ?? "")}
                    </div>
                  )}
                </td>
                <td className="px-5 py-3">
                  <StatusIndicator
                    label={statusOf(row)}
                    tone={statusTone(statusOf(row))}
                  />
                </td>
                <td className="px-5 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewing(row)}
                      aria-label="View record"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-text)]"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(row)}
                      aria-label="Edit record"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-subtle)] hover:text-[var(--sa-accent)]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteRow(row.id)}
                      aria-label="Delete record"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={4}>
                  <EmptyState
                    icon={<FolderOpen className="h-5 w-5" />}
                    title="No records yet"
                    description="Start by adding your first record."
                    action={
                      <ActionButton
                        type="button"
                        variant="primary"
                        icon={<Plus className="h-3.5 w-3.5" />}
                        onClick={openAdd}
                      >
                        {addLabel}
                      </ActionButton>
                    }
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Record Cards */}
      <div className="divide-y divide-[var(--sa-border)] bg-[var(--sa-surface)] md:hidden">
        {filteredRows.map((row) => (
          <article key={row.id} className="sa-card-interactive px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                  {titleOf(row)}
                </h3>
                <p className="mt-0.5 truncate text-[12.5px] text-[var(--sa-text-secondary)]">
                  {subtitleOf(row)}
                </p>
                <div className="mt-1.5">
                  <StatusIndicator
                    label={statusOf(row)}
                    tone={statusTone(statusOf(row))}
                  />
                </div>
              </div>
              <span className="sa-num shrink-0 text-[11px] text-[var(--sa-text-muted)]">
                {row.id}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2 border-t border-[var(--sa-border-subtle)] pt-2.5">
              <ActionButton
                type="button"
                variant="secondary"
                icon={<Eye className="h-3.5 w-3.5" />}
                onClick={() => setViewing(row)}
                className="flex-1"
              >
                View
              </ActionButton>
              <ActionButton
                type="button"
                variant="secondary"
                icon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => openEdit(row)}
                className="flex-1"
              >
                Edit
              </ActionButton>
              <button
                type="button"
                onClick={() => void deleteRow(row.id)}
                aria-label="Delete record"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-danger)] active:scale-95"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </article>
        ))}

        {filteredRows.length === 0 && (
          <EmptyState
            icon={<FolderOpen className="h-5 w-5" />}
            title="No records yet"
            description="Start by adding your first record."
            action={
              <ActionButton
                type="button"
                variant="primary"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={openAdd}
              >
                {addLabel}
              </ActionButton>
            }
          />
        )}
      </div>

      {/* View Inspector Sheet */}
      <AdaptiveSheet
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? titleOf(viewing) : "Record"}
        subtitle="Inspect full record attributes"
        width="md"
        footer={
          viewing ? (
            <div className="flex items-center justify-end gap-2">
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => setViewing(null)}
              >
                Close
              </ActionButton>
              <ActionButton
                type="button"
                variant="primary"
                icon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => {
                  const row = viewing;
                  setViewing(null);
                  openEdit(row);
                }}
              >
                Edit Record
              </ActionButton>
            </div>
          ) : undefined
        }
      >
        {viewing && (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {fields.map((field) => (
              <div
                key={field.key}
                className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3.5 py-2.5"
              >
                <dt className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                  {field.label}
                </dt>
                <dd className="mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                  {fieldValue(viewing, field) || "—"}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </AdaptiveSheet>

      {/* Add / Edit Sheet */}
      <AdaptiveSheet
        open={showPanel}
        onClose={closePanel}
        title={editing ? "Edit Record" : addLabel}
        subtitle="Update fields below and save your changes."
        width="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton type="button" variant="secondary" onClick={closePanel}>
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              variant="primary"
              icon={<Save className="h-3.5 w-3.5" />}
              onClick={save}
            >
              {editing ? "Update Record" : "Save Record"}
            </ActionButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {fields.map((field) => (
            <label
              key={field.key}
              className={`flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)] ${
                field.type === "textarea" ? "sm:col-span-2" : ""
              }`}
            >
              <span>
                {field.label}
                {field.required && (
                  <span className="ml-0.5 text-[var(--sa-danger)]">*</span>
                )}
              </span>
              {field.type === "textarea" ? (
                <textarea
                  rows={4}
                  value={displayText(form[field.key])}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      [field.key]: event.target.value,
                    }))
                  }
                  placeholder={field.label}
                  className="w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] p-3 text-[13.5px] text-[var(--sa-text)] outline-none transition-all focus:border-[var(--sa-accent)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]"
                />
              ) : field.type === "select" ? (
                <select
                  value={displayText(form[field.key])}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      [field.key]: event.target.value,
                    }))
                  }
                  className={inputCls}
                >
                  {(field.options ?? []).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={
                    field.type === "number"
                      ? "number"
                      : field.type === "date"
                        ? "date"
                        : field.type === "email"
                          ? "email"
                          : field.type === "tel"
                            ? "tel"
                            : "text"
                  }
                  value={displayText(form[field.key])}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      [field.key]: event.target.value,
                    }))
                  }
                  placeholder={field.label}
                  className={inputCls}
                />
              )}
            </label>
          ))}
        </div>
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}
