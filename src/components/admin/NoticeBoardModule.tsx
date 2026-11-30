"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import styles from "./notice-board.module.css";

type NoticeStatus = "Draft" | "Published" | "Archived";
type TargetType = "All" | "Class" | "Batch" | "Student";
type TargetChoice = { id: string; label: string; count?: number };
type StudentRow = {
  id: string; first_name?: string | null; middle_name?: string | null; last_name?: string | null;
  admission_number?: string | null; status?: string | null; class_name?: string | null;
  class?: string | null; course_name?: string | null; course?: string | null; batch_id?: string | null;
  batches?: { name?: string | null; course_name?: string | null; subject?: string | null } | { name?: string | null; course_name?: string | null; subject?: string | null }[] | null;
};
type BatchRow = { id: string; name?: string | null; course_name?: string | null; subject?: string | null; status?: string | null };
type Notice = { id: string; institute_id: string; title: string; content: string; audience: string; status: NoticeStatus; publish_at: string | null; created_at: string };
type EventRow = { id: string; institute_id: string; title: string; start_at: string; end_at: string | null; event_type: string | null; all_day: boolean | null; location: string | null; description: string | null; audience_type: string | null; audience_id: string | null; status: string | null };
type NoticeForm = { title: string; content: string; targetType: TargetType; targetId: string; status: NoticeStatus; publish_at: string };
type EventForm = { title: string; date: string; location: string; description: string };

const supabase = createClient();
const emptyNotice: NoticeForm = { title: "", content: "", targetType: "All", targetId: "", status: "Published", publish_at: "" };
const today = () => localDate();
const emptyEvent: EventForm = { title: "", date: today(), location: "", description: "" };

function localDate(date = new Date()): string {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return adjusted.toISOString().slice(0, 10);
}
function safeText(value: unknown): string { return typeof value === "string" || typeof value === "number" ? String(value).trim() : ""; }
function studentName(s: StudentRow): string { return [s.first_name, s.middle_name, s.last_name].map(safeText).filter(Boolean).join(" ") || "Unnamed student"; }
function studentBatch(s: StudentRow) { return Array.isArray(s.batches) ? s.batches[0] : s.batches; }
function studentClass(s: StudentRow): string {
  const b = studentBatch(s);
  return safeText(s.class_name || s.class || s.course_name || s.course || b?.course_name || b?.subject || b?.name || "");
}
function audienceEncode(type: TargetType, id: string, label: string): string {
  return type === "All" ? "All" : `${type}::${encodeURIComponent(id)}::${encodeURIComponent(label)}`;
}
function audienceDecode(value: string): { type: TargetType; id: string; label: string } {
  if (!value || value === "All" || value === "Students") return { type: "All", id: "", label: "All Students" };
  const [kind, id = "", label = ""] = value.split("::");
  if (kind === "Class" || kind === "Batch" || kind === "Student") {
    try { return { type: kind, id: decodeURIComponent(id), label: decodeURIComponent(label) || kind }; }
    catch { return { type: kind, id, label: label || kind }; }
  }
  return { type: "All", id: "", label: value };
}
function monthName(d: Date) { return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" }); }
function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object") {
    const value = e as { message?: unknown; details?: unknown; hint?: unknown; code?: unknown; error_description?: unknown };
    const message = typeof value.message === "string" ? value.message : "";
    const details = typeof value.details === "string" ? value.details : "";
    const hint = typeof value.hint === "string" ? value.hint : "";
    const code = typeof value.code === "string" ? ` (code: ${value.code})` : "";
    const description = typeof value.error_description === "string" ? value.error_description : "";
    return [message || description, details, hint].filter(Boolean).join(" — ") + code || JSON.stringify(e);
  }
  return String(e);
}

export default function NoticeBoardModule({ view = "notices" }: { view?: "notices" | "events" }) {
  const [activeView, setActiveView] = useState<"notices" | "events">(view);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [instituteId, setInstituteId] = useState("");
  const [loading, setLoading] = useState(true);
  const [targetsLoading, setTargetsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [noticeForm, setNoticeForm] = useState<NoticeForm>(emptyNotice);
  const [editingNotice, setEditingNotice] = useState<string | null>(null);
  const [noticeModal, setNoticeModal] = useState(false);
  const [eventForm, setEventForm] = useState<EventForm>(emptyEvent);
  const [editingEvent, setEditingEvent] = useState<string | null>(null);
  const [eventModal, setEventModal] = useState(false);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(today());
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Your session has expired. Please sign in again.");
      const { data: profile, error: profileError } = await supabase.from("profiles").select("institute_id").eq("id", auth.user.id).single();
      if (profileError) throw profileError;
      if (!profile?.institute_id) throw new Error("Your account is not linked to an institute.");
      const iid = String(profile.institute_id); setInstituteId(iid);
      const [noticeResult, eventResult] = await Promise.all([
        supabase.from("notices").select("id,institute_id,title,content,audience,status,publish_at,created_at").eq("institute_id", iid).order("created_at", { ascending: false }),
        supabase.from("calendar_events").select("id,institute_id,title,start_at,end_at,event_type,all_day,location,description,audience_type,audience_id,status").eq("institute_id", iid).order("start_at", { ascending: true }),
      ]);
      if (noticeResult.error) throw noticeResult.error;
      if (eventResult.error) throw eventResult.error;
      setNotices((noticeResult.data || []) as Notice[]);
      setEvents((eventResult.data || []) as EventRow[]);
    } catch (e) { setError(errorMessage(e)); setNotices([]); setEvents([]); }
    finally { setLoading(false); }
  }, []);

  const loadRegisteredTargets = useCallback(async () => {
    setTargetsLoading(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Please sign in again.");
      const { data: profile, error: profileError } = await supabase.from("profiles").select("institute_id").eq("id", auth.user.id).single();
      if (profileError) throw profileError;
      if (!profile?.institute_id) throw new Error("Institute not found for this account.");
      const iid = String(profile.institute_id);
      const [studentResult, batchResult] = await Promise.all([
        supabase.from("students").select("id,first_name,middle_name,last_name,admission_number,status,batch_id,batches(name,course_name,subject)").eq("institute_id", iid).order("created_at", { ascending: false }),
        supabase.from("batches").select("id,name,course_name,subject,status").eq("institute_id", iid).order("created_at", { ascending: false }),
      ]);
      if (studentResult.error) throw studentResult.error;
      if (batchResult.error) throw batchResult.error;
      setStudents((studentResult.data || []) as unknown as StudentRow[]);
      setBatches((batchResult.data || []) as BatchRow[]);
    } catch (e) { setError(errorMessage(e)); setStudents([]); setBatches([]); }
    finally { setTargetsLoading(false); }
  }, []);

  useEffect(() => { void load(); void loadRegisteredTargets(); }, [load, loadRegisteredTargets]);

  const classChoices = useMemo<TargetChoice[]>(() => {
    const counts = new Map<string, number>();
    students.forEach((s) => { const label = studentClass(s); if (label) counts.set(label, (counts.get(label) || 0) + 1); });
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([label, count]) => ({ id: label, label, count }));
  }, [students]);
  const batchChoices = useMemo<TargetChoice[]>(() => batches.map((b) => ({ id: b.id, label: safeText(b.name) || safeText(b.course_name) || safeText(b.subject) || "Unnamed batch", count: students.filter((s) => s.batch_id === b.id || safeText(studentBatch(s)?.name) === safeText(b.name)).length })), [batches, students]);
  const studentChoices = useMemo<TargetChoice[]>(() => students.map((s) => ({ id: s.id, label: `${studentName(s)}${s.admission_number ? ` · ${s.admission_number}` : ""}` })), [students]);
  const selectedChoices = noticeForm.targetType === "Class" ? classChoices : noticeForm.targetType === "Batch" ? batchChoices : noticeForm.targetType === "Student" ? studentChoices : [];

  const filteredNotices = useMemo(() => notices.filter((n) => {
    const target = audienceDecode(n.audience);
    return (statusFilter === "All" || n.status === statusFilter) && `${n.title} ${n.content} ${target.label}`.toLowerCase().includes(search.toLowerCase());
  }), [notices, statusFilter, search]);
  const selectedEvents = useMemo(() => events.filter((e) => localDate(new Date(e.start_at)) === selectedDate), [events, selectedDate]);
  const eventYears = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years = new Set<number>();
    for (let year = currentYear - 10; year <= currentYear + 10; year += 1) years.add(year);
    events.forEach((event) => {
      const year = new Date(event.start_at).getFullYear();
      if (Number.isFinite(year)) years.add(year);
    });
    return [...years].sort((a, b) => b - a);
  }, [events]);
  const yearEvents = useMemo(() => events
    .filter((event) => new Date(event.start_at).getFullYear() === selectedYear)
    .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()), [events, selectedYear]);
  const yearEventMonths = useMemo(() => {
    const grouped = new Map<number, EventRow[]>();
    yearEvents.forEach((event) => {
      const monthIndex = new Date(event.start_at).getMonth();
      grouped.set(monthIndex, [...(grouped.get(monthIndex) || []), event]);
    });
    return [...grouped.entries()].sort(([a], [b]) => a - b);
  }, [yearEvents]);
  const changeCalendarYear = (year: number) => {
    const nextMonth = new Date(year, month.getMonth(), 1);
    setSelectedYear(year);
    setMonth(nextMonth);
    setSelectedDate(localDate(new Date(year, month.getMonth(), Math.min(new Date(year, month.getMonth() + 1, 0).getDate(), Number(selectedDate.slice(8, 10))))));
  };
  const openEventDate = (event: EventRow) => {
    const date = new Date(event.start_at);
    setSelectedYear(date.getFullYear());
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setSelectedDate(localDate(date));
  };
  const calendarDays = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  }, [month]);

  const openCreateNotice = () => { setEditingNotice(null); setNoticeForm(emptyNotice); setNoticeModal(true); };
  const openEditNotice = (n: Notice) => {
    const target = audienceDecode(n.audience);
    setEditingNotice(n.id);
    setNoticeForm({ title: n.title, content: n.content, targetType: target.type, targetId: target.id, status: n.status, publish_at: n.publish_at ? new Date(n.publish_at).toISOString().slice(0, 16) : "" });
    setNoticeModal(true);
  };
  const saveNotice = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setError("");
    try {
      if (!instituteId) throw new Error("Institute is not loaded. Please refresh the page.");
      const target = selectedChoices.find((x) => x.id === noticeForm.targetId);
      if (noticeForm.targetType !== "All" && !target) throw new Error(`Select a registered ${noticeForm.targetType.toLowerCase()} before publishing.`);
      const audience = audienceEncode(noticeForm.targetType, noticeForm.targetId, target?.label || "All Students");
      const payload = { institute_id: instituteId, title: noticeForm.title.trim(), content: noticeForm.content.trim(), audience, status: noticeForm.status, publish_at: noticeForm.publish_at ? new Date(noticeForm.publish_at).toISOString() : new Date().toISOString() };
      const result = editingNotice ? await supabase.from("notices").update(payload).eq("id", editingNotice).eq("institute_id", instituteId) : await supabase.from("notices").insert(payload);
      if (result.error) throw result.error;
      setNoticeModal(false); setEditingNotice(null); setNoticeForm(emptyNotice); await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const deleteNotice = async (n: Notice) => {
    if (!window.confirm(`Delete “${n.title}”?`)) return;
    const { error: deleteError } = await supabase.from("notices").delete().eq("id", n.id).eq("institute_id", instituteId);
    if (deleteError) setError(deleteError.message); else await load();
  };

  const openCreateEvent = (date = selectedDate) => { setEditingEvent(null); setEventForm({ ...emptyEvent, date }); setEventModal(true); };
  const openEditEvent = (event: EventRow) => { setEditingEvent(event.id); setEventForm({ title: event.title, date: localDate(new Date(event.start_at)), location: event.location || "", description: event.description || "" }); setEventModal(true); };
  const saveEvent = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setError("");
    try {
      if (!instituteId) throw new Error("Institute is not loaded. Please refresh the page.");
      if (!eventForm.title.trim()) throw new Error("Event name is required.");
      if (!eventForm.date) throw new Error("Please select an event date.");

      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) throw new Error("Your session has expired. Please sign in again.");

      // Keep values consistent with the existing STUDY ARENA Calendar module:
      // event_type: Event | Class | Exam | Holiday | Meeting | Reminder | Workshop | Other
      // status: Active | Cancelled | Completed
      const start = new Date(`${eventForm.date}T00:00:00`).toISOString();
      const payload = {
        institute_id: instituteId,
        title: eventForm.title.trim(),
        description: eventForm.description.trim() || null,
        event_type: "Event",
        start_at: start,
        end_at: start,
        all_day: true,
        location: eventForm.location.trim() || null,
        audience_type: "All",
        audience_id: null,
        status: "Active",
        created_by: authData.user.id,
      };
      const result = editingEvent
        ? await supabase.from("calendar_events").update(payload).eq("id", editingEvent).eq("institute_id", instituteId)
        : await supabase.from("calendar_events").insert(payload);
      if (result.error) throw result.error;
      setEventModal(false); setEditingEvent(null); setEventForm(emptyEvent); await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const deleteEvent = async (event: EventRow) => {
    if (!window.confirm(`Delete event “${event.title}”?`)) return;
    const { error: deleteError } = await supabase.from("calendar_events").delete().eq("id", event.id).eq("institute_id", instituteId);
    if (deleteError) setError(deleteError.message); else await load();
  };

  return <main className={styles.page}>
    <div className={styles.ambient} aria-hidden="true" />
    <header className={styles.hero}>
      <div className={styles.heroCopy}><span className={styles.eyebrow}>STUDY ARENA <i>/</i> INSTITUTE DESK</span><h1>Communication<br/><em>that reaches everyone.</em></h1><p>Publish clear announcements for your entire institute, a class, a batch or one registered student.</p></div>
      <div className={styles.heroSide}><div className={styles.heroIcon}>✦</div><span>INSTITUTE<br/>BULLETIN</span><strong>{notices.filter((n) => n.status === "Published").length.toString().padStart(2, "0")}</strong><small>published notices</small></div>
    </header>

    <nav className={styles.viewTabs} aria-label="Communication sections">
      <button type="button" className={activeView === "notices" ? styles.viewActive : ""} onClick={() => setActiveView("notices")}><span>▤</span><b>Notice Board</b><small>Announcements & updates</small></button>
      <button type="button" className={activeView === "events" ? styles.viewActive : ""} onClick={() => setActiveView("events")}><span>▦</span><b>Events Calendar</b><small>Schedule institute events</small></button>
    </nav>

    {error && <div className={styles.error}><span>!</span><div>{error}</div><button type="button" onClick={() => setError("")}>×</button></div>}

    {activeView === "notices" ? <>
      <section className={styles.metricGrid}>
        <article className={styles.metricCard}><span className={styles.metricIcon}>▤</span><small>All notices</small><strong>{notices.length}</strong><i>Saved announcements</i></article>
        <article className={styles.metricCard}><span className={`${styles.metricIcon} ${styles.green}`}>✓</span><small>Published</small><strong>{notices.filter((n) => n.status === "Published").length}</strong><i>Visible in the board</i></article>
        <article className={styles.metricCard}><span className={`${styles.metricIcon} ${styles.amber}`}>◷</span><small>Drafts</small><strong>{notices.filter((n) => n.status === "Draft").length}</strong><i>Waiting to publish</i></article>
        <article className={styles.metricCard}><span className={`${styles.metricIcon} ${styles.violet}`}>✦</span><small>Upcoming events</small><strong>{events.filter((e) => new Date(e.start_at) >= new Date(new Date().toDateString())).length}</strong><i>On the institute calendar</i></article>
      </section>

      <section className={styles.contentPanel}>
        <div className={styles.sectionHead}><div><span className={styles.kicker}>INSTITUTE ANNOUNCEMENTS</span><h2>Notice library</h2><p>Manage every notice from one place.</p></div><button type="button" className={styles.primary} onClick={openCreateNotice}><span>＋</span> Create notice</button></div>
        <div className={styles.toolbar}><label className={styles.searchBox}><span>⌕</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, message or audience…"/></label><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter notices"><option>All</option><option>Published</option><option>Draft</option><option>Archived</option></select><button type="button" className={styles.refresh} onClick={() => { void load(); void loadRegisteredTargets(); }} disabled={loading}>↻ <span>Refresh</span></button></div>
        {loading ? <div className={styles.loading}><span/>Loading your notice board…</div> : filteredNotices.length === 0 ? <div className={styles.empty}><div>▤</div><h3>{search || statusFilter !== "All" ? "No matching notices" : "Your notice board is ready"}</h3><p>{search || statusFilter !== "All" ? "Try another search or status filter." : "Create your first announcement and choose exactly who should receive it."}</p>{!search && statusFilter === "All" && <button type="button" className={styles.primary} onClick={openCreateNotice}>＋ Create first notice</button>}</div> : <div className={styles.noticeGrid}>{filteredNotices.map((n) => { const target = audienceDecode(n.audience); return <article className={styles.noticeCard} key={n.id}><div className={styles.noticeTop}><span className={`${styles.status} ${n.status === "Published" ? styles.statusPublished : n.status === "Draft" ? styles.statusDraft : styles.statusArchived}`}>{n.status}</span><span className={styles.audience}><i>◎</i>{target.label}</span></div><h3>{n.title}</h3><p>{n.content}</p><div className={styles.noticeFoot}><small>{n.publish_at ? new Date(n.publish_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : new Date(n.created_at).toLocaleDateString("en-IN")}</small><div><button type="button" onClick={() => openEditNotice(n)}>Edit</button><button type="button" className={styles.delete} onClick={() => void deleteNotice(n)}>Delete</button></div></div></article>; })}</div>}
      </section>

      <section className={styles.eventsPreview}><div className={styles.previewHead}><div><span className={styles.kicker}>COMING UP</span><h2>Published events</h2><p>Events added in the calendar appear here automatically.</p></div><button type="button" className={styles.textButton} onClick={() => setActiveView("events")}>Open calendar ↗</button></div>{events.length ? <div className={styles.eventPreviewGrid}>{events.slice(0, 3).map((ev) => <article key={ev.id}><div className={styles.eventDate}><b>{new Date(ev.start_at).toLocaleDateString("en-IN", { day: "2-digit" })}</b><small>{new Date(ev.start_at).toLocaleDateString("en-IN", { month: "short" })}</small></div><div><h3>{ev.title}</h3><p>{ev.location || ev.description || "Institute event"}</p></div></article>)}</div> : <p className={styles.noEvents}>No events published yet.</p>}</section>
    </> : <section className={styles.contentPanel}>
      <div className={styles.sectionHead}><div><span className={styles.kicker}>PLAN AHEAD</span><h2>Institute events</h2><p>Select a date to add or manage an event.</p></div><button type="button" className={styles.primary} onClick={() => openCreateEvent()}><span>＋</span> Add event</button></div>
      <div className={styles.calendarHeader}><div><span className={styles.kicker}>EVENT SCHEDULE</span><h2>{monthName(month)}</h2><p className={styles.calendarSubline}>Browse events by month or select a year to review its complete event history.</p></div><div className={styles.calendarControls}><label className={styles.yearPicker}><span>YEAR</span><select value={selectedYear} onChange={(e) => changeCalendarYear(Number(e.target.value))} aria-label="Select calendar year">{eventYears.map((year) => <option key={year} value={year}>{year}</option>)}</select></label><button type="button" aria-label="Previous month" onClick={() => { const next = new Date(month.getFullYear(), month.getMonth() - 1, 1); setMonth(next); setSelectedYear(next.getFullYear()); setSelectedDate(localDate(next)); }}>‹</button><button type="button" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSelectedYear(d.getFullYear()); setSelectedDate(today()); }}>Today</button><button type="button" aria-label="Next month" onClick={() => { const next = new Date(month.getFullYear(), month.getMonth() + 1, 1); setMonth(next); setSelectedYear(next.getFullYear()); setSelectedDate(localDate(next)); }}>›</button></div></div>
      <div className={styles.calendarLayout}><div className={styles.calendarGrid}>{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div className={styles.weekday} key={d}>{d}</div>)}{calendarDays.map((day, index) => { if (!day) return <div className={styles.blankDay} key={`blank-${index}`}/>; const date = localDate(new Date(month.getFullYear(), month.getMonth(), day)); const dayEvents = events.filter((ev) => localDate(new Date(ev.start_at)) === date); return <button type="button" key={date} className={`${styles.day} ${selectedDate === date ? styles.daySelected : ""} ${dayEvents.length ? styles.dayHasEvent : ""}`} onClick={() => setSelectedDate(date)}><b>{day}</b>{dayEvents.slice(0, 2).map((ev) => <small key={ev.id}>{ev.title}</small>)}</button>; })}</div>
        <aside className={styles.agenda}><div className={styles.agendaHead}><div><span className={styles.kicker}>SELECTED DATE</span><h3>{new Date(`${selectedDate}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h3></div><button type="button" className={styles.primary} onClick={() => openCreateEvent(selectedDate)}>＋ Add</button></div>{selectedEvents.length ? selectedEvents.map((ev) => <article className={styles.agendaCard} key={ev.id}><h3>{ev.title}</h3>{ev.location && <small>⌖ {ev.location}</small>}{ev.description && <p>{ev.description}</p>}<div><button type="button" onClick={() => openEditEvent(ev)}>Edit</button><button type="button" className={styles.delete} onClick={() => void deleteEvent(ev)}>Delete</button></div></article>) : <div className={styles.agendaEmpty}>No event on this date.<button type="button" onClick={() => openCreateEvent(selectedDate)}>Add an event</button></div>}</aside>
      </div>
      <section className={styles.yearOverview} aria-label={`${selectedYear} yearly event history`}><div className={styles.yearOverviewHead}><div><span className={styles.kicker}>YEARLY ARCHIVE</span><h2>{selectedYear} Event Overview</h2><p>All events saved for {selectedYear}, grouped by month. Choose any event to open its date in the calendar.</p></div><div className={styles.yearTotal}><strong>{yearEvents.length}</strong><span>{yearEvents.length === 1 ? "EVENT" : "EVENTS"}</span></div></div>{yearEvents.length ? <div className={styles.yearMonthList}>{yearEventMonths.map(([monthIndex, monthRows]) => <section className={styles.yearMonth} key={monthIndex}><div className={styles.yearMonthTitle}><h3>{new Date(selectedYear, monthIndex, 1).toLocaleDateString("en-IN", { month: "long" })}</h3><span>{monthRows.length} {monthRows.length === 1 ? "event" : "events"}</span></div><div className={styles.yearEventGrid}>{monthRows.map((ev) => <article className={styles.yearEventCard} key={ev.id}><button type="button" className={styles.yearEventOpen} onClick={() => openEventDate(ev)}><span className={styles.yearEventDate}><b>{new Date(ev.start_at).toLocaleDateString("en-IN", { day: "2-digit" })}</b><small>{new Date(ev.start_at).toLocaleDateString("en-IN", { weekday: "short" })}</small></span><span className={styles.yearEventInfo}><strong>{ev.title}</strong><small>{ev.location || ev.description || "Institute event"}</small></span><span className={styles.yearEventArrow}>↗</span></button><div className={styles.yearEventActions}><button type="button" onClick={() => openEditEvent(ev)}>Edit</button><button type="button" className={styles.delete} onClick={() => void deleteEvent(ev)}>Delete</button></div></article>)}</div></section>)}</div> : <div className={styles.yearEmpty}><span>▦</span><h3>No events in {selectedYear}</h3><p>Events from other years remain saved. Change the year above to view their history, or add an event for {selectedYear}.</p><button type="button" className={styles.primary} onClick={() => openCreateEvent(`${selectedYear}-01-01`)}>＋ Add event in {selectedYear}</button></div>}</section>
    </section>}

    {noticeModal && <div className={styles.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) setNoticeModal(false); }}><form className={styles.modal} onSubmit={saveNotice}><div className={styles.modalHead}><div><span className={styles.kicker}>{editingNotice ? "UPDATE ANNOUNCEMENT" : "NEW ANNOUNCEMENT"}</span><h2>{editingNotice ? "Edit notice" : "Create a notice"}</h2><p>Write your message and select its registered audience.</p></div><button type="button" className={styles.close} onClick={() => setNoticeModal(false)}>×</button></div>
      <label className={styles.field}>Notice title<input required maxLength={180} placeholder="e.g. Annual examination schedule" value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}/></label>
      <label className={styles.field}>Notice details<textarea required rows={5} placeholder="Write the full announcement here…" value={noticeForm.content} onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })}/></label>
      <div className={styles.formDivider}><span>DELIVERY SETTINGS</span></div>
      <div className={styles.twoFields}><label className={styles.field}>Publish to<select value={noticeForm.targetType} onChange={(e) => setNoticeForm({ ...noticeForm, targetType: e.target.value as TargetType, targetId: "" })}><option value="All">All students · Common notice</option><option value="Class">Class-wise</option><option value="Batch">Batch-wise</option><option value="Student">Individual student</option></select></label><label className={styles.field}>Status<select value={noticeForm.status} onChange={(e) => setNoticeForm({ ...noticeForm, status: e.target.value as NoticeStatus })}><option value="Published">Publish now</option><option value="Draft">Save as draft</option><option value="Archived">Archive</option></select></label></div>
      {noticeForm.targetType !== "All" && <div className={styles.targetPicker}><div className={styles.targetLabel}><div><b>{noticeForm.targetType === "Class" ? "Choose registered class" : noticeForm.targetType === "Batch" ? "Choose registered batch" : "Choose registered student"}</b><small>{noticeForm.targetType === "Class" ? "Classes are derived from registered student records." : noticeForm.targetType === "Batch" ? "Only batches saved in Batch Management are listed." : "Only students registered in this institute are listed."}</small></div><span>{targetsLoading ? "Loading…" : `${selectedChoices.length} available`}</span></div><select required value={noticeForm.targetId} onChange={(e) => setNoticeForm({ ...noticeForm, targetId: e.target.value })} disabled={targetsLoading || selectedChoices.length === 0}><option value="">Select {noticeForm.targetType.toLowerCase()}…</option>{selectedChoices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}{choice.count !== undefined ? ` · ${choice.count} students` : ""}</option>)}</select>{!targetsLoading && selectedChoices.length === 0 && <p className={styles.targetWarning}>No registered {noticeForm.targetType.toLowerCase()} found for this institute. Add the records in Academic Management / Batch Management first.</p>}{noticeForm.targetId && <div className={styles.targetConfirmed}>✓ Notice will be addressed to: <strong>{selectedChoices.find((x) => x.id === noticeForm.targetId)?.label}</strong></div>}</div>}
      <label className={styles.field}>Publish date <small className={styles.optional}>Optional · defaults to now</small><input type="datetime-local" value={noticeForm.publish_at} onChange={(e) => setNoticeForm({ ...noticeForm, publish_at: e.target.value })}/></label>
      <div className={styles.modalActions}><button type="button" className={styles.cancel} onClick={() => setNoticeModal(false)}>Cancel</button><button type="submit" className={styles.primary} disabled={saving || targetsLoading}>{saving ? "Saving…" : noticeForm.status === "Published" ? "Publish notice →" : "Save notice →"}</button></div></form></div>}

    {eventModal && <div className={styles.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) setEventModal(false); }}><form className={styles.modal} onSubmit={saveEvent}><div className={styles.modalHead}><div><span className={styles.kicker}>INSTITUTE CALENDAR</span><h2>{editingEvent ? "Edit event" : "Publish an event"}</h2><p>Published events also appear on the Notice Board.</p></div><button type="button" className={styles.close} onClick={() => setEventModal(false)}>×</button></div><label className={styles.field}>Event name<input required maxLength={180} placeholder="e.g. Annual Sports Day" value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}/></label><label className={styles.field}>Event date<input required type="date" value={eventForm.date} onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}/></label><label className={styles.field}>Location <small className={styles.optional}>Optional</small><input placeholder="e.g. Main auditorium" value={eventForm.location} onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}/></label><label className={styles.field}>Event details <small className={styles.optional}>Optional</small><textarea rows={3} placeholder="Add event information…" value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}/></label><div className={styles.modalActions}><button type="button" className={styles.cancel} onClick={() => setEventModal(false)}>Cancel</button><button type="submit" className={styles.primary} disabled={saving}>{saving ? "Publishing…" : "Publish event →"}</button></div></form></div>}
  </main>;
}
