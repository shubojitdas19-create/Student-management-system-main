"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { exportCsv, readRecords, removeRecord, upsertRecord } from "@/lib/store";
import type { DataRecord } from "@/lib/store";
import styles from "./AdmissionsPage.module.css";

type Enquiry = DataRecord & {
  name?: string; phone?: string; course?: string; followUp?: string;
  source?: string; status?: string; notes?: string; enquiryDate?: string;
};

const STATUSES = ["New", "Contacted", "Follow-up", "Interested", "Converted", "Lost"];
const today = () => new Date().toISOString().slice(0, 10);
const dateLabel = (value: unknown) => {
  if (!value) return "—";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

export default function AdmissionsPage() {
  const [records, setRecords] = useState<Enquiry[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", course: "", status: "New", source: "", followUp: "", notes: "" });
  const pageSize = 8;

  const refresh = () => setRecords(readRecords("enquiries") as Enquiry[]);
  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener("studentflow-data", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("studentflow-data", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const filtered = useMemo(() => records.filter((row) => {
    const needle = query.trim().toLowerCase();
    const matchesQuery = !needle || [row.name, row.phone, row.course, row.source].some((value) => String(value ?? "").toLowerCase().includes(needle));
    const matchesStatus = statusFilter === "All statuses" || (row.status || "New") === statusFilter;
    return matchesQuery && matchesStatus;
  }), [records, query, statusFilter]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const count = (status: string) => records.filter((row) => (row.status || "New") === status).length;

  const openAdd = () => {
    setEditingId(null);
    setForm({ name: "", phone: "", course: "", status: "New", source: "", followUp: "", notes: "" });
    setModalOpen(true);
  };
  const openEdit = (row: Enquiry) => {
    setEditingId(row.id);
    setForm({ name: String(row.name ?? ""), phone: String(row.phone ?? ""), course: String(row.course ?? ""), status: String(row.status ?? "New"), source: String(row.source ?? ""), followUp: String(row.followUp ?? ""), notes: String(row.notes ?? "") });
    setModalOpen(true);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    upsertRecord("enquiries", { ...form, enquiryDate: editingId ? records.find((r) => r.id === editingId)?.enquiryDate || today() : today() }, editingId || undefined);
    setModalOpen(false);
    refresh();
  };
  const deleteRow = (id: string) => {
    if (!window.confirm("Delete this admission enquiry? This action cannot be undone.")) return;
    removeRecord("enquiries", id);
    refresh();
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <div className={styles.breadcrumb}>ADMIN <span>/</span> ADMISSIONS</div>
          <h1>Admissions</h1>
          <p>Manage prospective students and track admission enquiries.</p>
        </div>
        <div className={styles.headerMark}><span>✦</span><div><strong>Admission Desk</strong><small>Lead management</small></div></div>
      </header>

      <div className={styles.toolbar}>
        <button className={styles.exportButton} onClick={() => exportCsv("admission-enquiries.csv", records)}><span>↓</span> Export CSV</button>
        <button className={styles.addButton} onClick={openAdd}><span>＋</span> Add enquiry</button>
      </div>

      <section className={styles.stats} aria-label="Admission enquiry summary">
        <article className={`${styles.statCard} ${styles.purple}`}><div className={styles.statIcon}>▤</div><span className={styles.statLabel}>Total enquiries</span><strong>{records.length}</strong><small>All admission enquiries</small></article>
        <article className={`${styles.statCard} ${styles.orange}`}><div className={styles.statIcon}>✦</div><span className={styles.statLabel}>New enquiries</span><strong>{count("New")}</strong><small>Awaiting first contact</small></article>
        <article className={`${styles.statCard} ${styles.blue}`}><div className={styles.statIcon}>↗</div><span className={styles.statLabel}>Contacted</span><strong>{count("Contacted")}</strong><small>Follow-up in progress</small></article>
        <article className={`${styles.statCard} ${styles.green}`}><div className={styles.statIcon}>✓</div><span className={styles.statLabel}>Converted</span><strong>{count("Converted")}</strong><small>Marked as converted</small></article>
      </section>

      <section className={styles.tableCard}>
        <div className={styles.tableHeading}><div><h2>Admission enquiries</h2><p>Review, search and update prospective student records.</p></div><span className={styles.recordCount}>{filtered.length} {filtered.length === 1 ? "record" : "records"}</span></div>
        <div className={styles.filters}>
          <label className={styles.searchBox}><span>⌕</span><input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search name, phone or course..." aria-label="Search enquiries" /></label>
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} aria-label="Filter by status"><option>All statuses</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
          <button className={styles.refreshButton} onClick={refresh}>↻ <span>Refresh</span></button>
        </div>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead><tr><th>Prospective student</th><th>Phone</th><th>Course</th><th>Enquiry date</th><th>Status</th><th className={styles.actionHead}>Actions</th></tr></thead>
            <tbody>
              {visible.map((row) => <tr key={row.id}>
                <td><div className={styles.person}><span className={styles.avatar}>{String(row.name || "?").trim().charAt(0).toUpperCase()}</span><div><strong>{row.name || "Unnamed enquiry"}</strong><small>{row.source || "Admission enquiry"}</small></div></div></td>
                <td>{row.phone || "—"}</td><td><span className={styles.coursePill}>{row.course || "Not specified"}</span></td><td>{dateLabel(row.enquiryDate || row.createdAt)}</td>
                <td><span className={`${styles.status} ${styles["status" + String(row.status || "New").replace(/[^a-z]/gi, "")] || styles.statusNew}`}>{row.status || "New"}</span></td>
                <td><div className={styles.rowActions}><button onClick={() => openEdit(row)} aria-label={`Edit ${row.name || "enquiry"}`} title="Edit">✎</button><button onClick={() => deleteRow(row.id)} aria-label={`Delete ${row.name || "enquiry"}`} title="Delete">⌫</button></div></td>
              </tr>)}
              {visible.length === 0 && <tr><td colSpan={6}><div className={styles.empty}><span>⌕</span><strong>No enquiries found</strong><small>Try changing your search or add a new enquiry.</small><button onClick={openAdd}>＋ Add enquiry</button></div></td></tr>}
            </tbody>
          </table>
        </div>
        <footer className={styles.pagination}><span>Showing {filtered.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}</span><div><button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button><strong>{page} / {totalPages}</strong><button disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Next</button></div></footer>
      </section>

      {modalOpen && <div className={styles.modalBackdrop} role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}><section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="admissionModalTitle"><header><div><span className={styles.modalEyebrow}>ADMISSION DESK</span><h2 id="admissionModalTitle">{editingId ? "Update enquiry" : "Add new enquiry"}</h2><p>Enter the prospective student's details below.</p></div><button type="button" className={styles.closeButton} onClick={() => setModalOpen(false)} aria-label="Close">×</button></header><form onSubmit={submit}><div className={styles.formGrid}><label>Student name *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Enter full name" /></label><label>Phone number<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Enter phone number" /></label><label>Course / Class<input value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} placeholder="e.g. Class 11" /></label><label>Enquiry status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label><label>Enquiry source<input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="Website, referral, walk-in..." /></label><label>Follow-up date<input type="date" value={form.followUp} onChange={(e) => setForm({ ...form, followUp: e.target.value })} /></label><label className={styles.fullField}>Notes<textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Add notes or follow-up details..." /></label></div><footer><button type="button" className={styles.cancelButton} onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className={styles.saveButton}>{editingId ? "Save changes" : "Add enquiry"}</button></footer></form></section></div>}
    </main>
  );
}
