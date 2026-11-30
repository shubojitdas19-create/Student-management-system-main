"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Layers,
  MapPin,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { makeId, readRecords, writeRecords } from "@/lib/store";
import type { DataRecord } from "@/lib/store";
import {
  ActionButton,
  AdaptiveSheet,
  AdminTabPanel,
  AdminWorkspace,
  EmptyState,
  FilterBar,
  KpiStrip,
  PageToolbar,
  SegmentedTabs,
  StatusIndicator,
  UnderlineTabs,
  useAdminConfirm,
  useAdminToast,
} from "@/components/admin/ui";
import { NotificationsListView } from "@/components/admin/NotificationsModule";

type NoticeStatus = "Draft" | "Published" | "Archived";
type TargetType = "All" | "Class" | "Batch" | "Student";
type ActiveTab = "notices" | "events" | "notifications";
type StatusFilter = "All" | NoticeStatus;
type AudienceFilter = "All" | TargetType;
type StorageMode = "supabase" | "local";

type TargetChoice = { id: string; label: string; count?: number };

type StudentRow = {
  id: string;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  admission_number?: string | null;
  status?: string | null;
  class_name?: string | null;
  class?: string | null;
  course_name?: string | null;
  course?: string | null;
  batch_id?: string | null;
  batches?:
    | { name?: string | null; course_name?: string | null; subject?: string | null }
    | { name?: string | null; course_name?: string | null; subject?: string | null }[]
    | null;
};

type BatchRow = {
  id: string;
  name?: string | null;
  course_name?: string | null;
  subject?: string | null;
  status?: string | null;
};

type Notice = {
  id: string;
  institute_id: string;
  title: string;
  content: string;
  audience: string;
  status: NoticeStatus;
  publish_at: string | null;
  created_at: string;
};

type EventRow = {
  id: string;
  institute_id: string;
  title: string;
  start_at: string;
  end_at: string | null;
  event_type: string | null;
  all_day: boolean | null;
  location: string | null;
  description: string | null;
  audience_type: string | null;
  audience_id: string | null;
  status: string | null;
};

type NoticeForm = {
  title: string;
  content: string;
  targetType: TargetType;
  targetId: string;
  status: NoticeStatus;
  publish_at: string;
};

type EventForm = {
  title: string;
  date: string;
  location: string;
  description: string;
};

const supabase = createClient();
const LOCAL_INSTITUTE_ID = "local-institute";
const emptyNotice: NoticeForm = {
  title: "",
  content: "",
  targetType: "All",
  targetId: "",
  status: "Published",
  publish_at: "",
};

function localDate(date = new Date()): string {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return adjusted.toISOString().slice(0, 10);
}

const today = () => localDate();

const emptyEvent: EventForm = {
  title: "",
  date: today(),
  location: "",
  description: "",
};

function safeText(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function studentName(s: StudentRow): string {
  return [s.first_name, s.middle_name, s.last_name].map(safeText).filter(Boolean).join(" ") || "Unnamed student";
}

function studentBatch(s: StudentRow) {
  return Array.isArray(s.batches) ? s.batches[0] : s.batches;
}

function studentClass(s: StudentRow): string {
  const b = studentBatch(s);
  return safeText(
    s.class_name || s.class || s.course_name || s.course || b?.course_name || b?.subject || b?.name || ""
  );
}

function audienceEncode(type: TargetType, id: string, label: string): string {
  return type === "All"
    ? "All"
    : `${type}::${encodeURIComponent(id)}::${encodeURIComponent(label)}`;
}

function audienceDecode(value: string): { type: TargetType; id: string; label: string } {
  if (!value || value === "All" || value === "Students") {
    return { type: "All", id: "", label: "All Students" };
  }
  const [kind, id = "", label = ""] = value.split("::");
  if (kind === "Class" || kind === "Batch" || kind === "Student") {
    try {
      return {
        type: kind,
        id: decodeURIComponent(id),
        label: decodeURIComponent(label) || kind,
      };
    } catch {
      return { type: kind, id, label: label || kind };
    }
  }
  return { type: "All", id: "", label: value };
}

function monthName(d: Date): string {
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object") {
    const value = e as {
      message?: unknown;
      details?: unknown;
      hint?: unknown;
      code?: unknown;
      error_description?: unknown;
    };
    const message = typeof value.message === "string" ? value.message : "";
    const details = typeof value.details === "string" ? value.details : "";
    const hint = typeof value.hint === "string" ? value.hint : "";
    const code = typeof value.code === "string" ? ` (code: ${value.code})` : "";
    const description =
      typeof value.error_description === "string" ? value.error_description : "";
    return [message || description, details, hint].filter(Boolean).join(" — ") + code || JSON.stringify(e);
  }
  return String(e);
}

function mapLocalNotice(row: DataRecord): Notice {
  const rawStatus = safeText(row.status);
  const status: NoticeStatus =
    rawStatus === "Draft" || rawStatus === "Archived" ? rawStatus : "Published";
  return {
    id: row.id,
    institute_id: safeText(row.institute_id) || LOCAL_INSTITUTE_ID,
    title: safeText(row.title) || "Untitled notice",
    content: safeText(row.content ?? row.message ?? row.details),
    audience: safeText(row.audience) || "All",
    status,
    publish_at: safeText(row.publish_at) || row.createdAt || null,
    created_at: safeText(row.created_at) || row.createdAt || new Date().toISOString(),
  };
}

function mapLocalEvent(row: DataRecord): EventRow {
  const start = safeText(row.start_at ?? row.date) || new Date().toISOString();
  return {
    id: row.id,
    institute_id: safeText(row.institute_id) || LOCAL_INSTITUTE_ID,
    title: safeText(row.title ?? row.name) || "Untitled event",
    start_at: start,
    end_at: safeText(row.end_at) || start,
    event_type: safeText(row.event_type) || "Event",
    all_day: typeof row.all_day === "boolean" ? row.all_day : true,
    location: safeText(row.location) || null,
    description: safeText(row.description ?? row.details) || null,
    audience_type: safeText(row.audience_type) || "All",
    audience_id: safeText(row.audience_id) || null,
    status: safeText(row.status) || "Active",
  };
}

function mapLocalStudent(row: DataRecord): StudentRow {
  const fullName = safeText(row.name ?? row.studentName ?? row.fullName);
  const parts = fullName ? fullName.split(/\s+/) : [];
  return {
    id: row.id,
    first_name: safeText(row.first_name) || parts[0] || fullName || "Student",
    middle_name: safeText(row.middle_name) || null,
    last_name: safeText(row.last_name) || (parts.length > 1 ? parts.slice(1).join(" ") : null),
    admission_number: safeText(row.admission_number ?? row.admissionNo ?? row.loginId) || null,
    status: safeText(row.status) || "Active",
    class_name: safeText(row.class_name ?? row.className ?? row.class) || null,
    course_name: safeText(row.course_name ?? row.course) || null,
    batch_id: safeText(row.batch_id ?? row.batchId) || null,
    batches: safeText(row.batch ?? row.batchName)
      ? {
          name: safeText(row.batch ?? row.batchName),
          course_name: safeText(row.course ?? row.course_name),
        }
      : null,
  };
}

function mapLocalBatch(row: DataRecord): BatchRow {
  return {
    id: row.id,
    name: safeText(row.name ?? row.batchName) || "Unnamed batch",
    course_name: safeText(row.course_name ?? row.course) || null,
    subject: safeText(row.subject) || null,
    status: safeText(row.status) || "Active",
  };
}

function statusTone(status: NoticeStatus): "success" | "warning" | "neutral" {
  if (status === "Published") return "success";
  if (status === "Draft") return "warning";
  return "neutral";
}

function AudienceIcon({ type }: { type: TargetType }) {
  if (type === "Class") return <GraduationCap className="h-3.5 w-3.5" />;
  if (type === "Batch") return <Layers className="h-3.5 w-3.5" />;
  if (type === "Student") return <User className="h-3.5 w-3.5" />;
  return <Users className="h-3.5 w-3.5" />;
}

const inputClass =
  "h-[42px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const textareaClass =
  "w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2.5 text-[13.5px] leading-relaxed text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";

const labelClass = "block text-[12px] font-semibold text-[var(--sa-text-secondary)] mb-1.5";

export default function NoticeBoardModule({
  view = "notices",
}: {
  view?: "notices" | "events";
}) {
  const toast = useAdminToast();
  const confirm = useAdminConfirm();

  const [activeView, setActiveView] = useState<ActiveTab>(view);
  const [storageMode, setStorageMode] = useState<StorageMode>("supabase");
  const [notices, setNotices] = useState<Notice[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [instituteId, setInstituteId] = useState("");
  const [loading, setLoading] = useState(true);
  const [targetsLoading, setTargetsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>("All");

  // Sheets & Inspector
  const [noticeForm, setNoticeForm] = useState<NoticeForm>(emptyNotice);
  const [editingNotice, setEditingNotice] = useState<string | null>(null);
  const [noticeModal, setNoticeModal] = useState(false);
  const [inspectNotice, setInspectNotice] = useState<Notice | null>(null);

  const [eventForm, setEventForm] = useState<EventForm>(emptyEvent);
  const [editingEvent, setEditingEvent] = useState<string | null>(null);
  const [eventModal, setEventModal] = useState(false);

  // Calendar state
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(today());
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());

  const syncNotificationBadge = useCallback(() => {
    const rows = readRecords("notifications");
    setUnreadNotifications(
      rows.filter((r) => safeText(r.status || "Unread") !== "Read").length
    );
  }, []);

  const loadLocalCommunication = useCallback(() => {
    setStorageMode("local");
    setInstituteId(LOCAL_INSTITUTE_ID);
    const localNotices = readRecords("notices")
      .map(mapLocalNotice)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    const localEvents = readRecords("calendar_events")
      .map(mapLocalEvent)
      .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime());
    setNotices(localNotices);
    setEvents(localEvents);
  }, []);

  const loadLocalTargets = useCallback(() => {
    setStudents(readRecords("students").map(mapLocalStudent));
    setBatches(readRecords("batches").map(mapLocalBatch));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) {
        loadLocalCommunication();
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("institute_id")
        .eq("id", auth.user.id)
        .single();

      if (profileError || !profile?.institute_id) {
        loadLocalCommunication();
        return;
      }

      const iid = String(profile.institute_id);
      setStorageMode("supabase");
      setInstituteId(iid);

      const [noticeResult, eventResult] = await Promise.all([
        supabase
          .from("notices")
          .select("id,institute_id,title,content,audience,status,publish_at,created_at")
          .eq("institute_id", iid)
          .order("created_at", { ascending: false }),
        supabase
          .from("calendar_events")
          .select(
            "id,institute_id,title,start_at,end_at,event_type,all_day,location,description,audience_type,audience_id,status"
          )
          .eq("institute_id", iid)
          .order("start_at", { ascending: true }),
      ]);

      if (noticeResult.error) throw noticeResult.error;
      if (eventResult.error) throw eventResult.error;

      setNotices((noticeResult.data || []) as Notice[]);
      setEvents((eventResult.data || []) as EventRow[]);
    } catch (e) {
      setError(errorMessage(e));
      loadLocalCommunication();
    } finally {
      setLoading(false);
    }
  }, [loadLocalCommunication]);

  const loadRegisteredTargets = useCallback(async () => {
    setTargetsLoading(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) {
        loadLocalTargets();
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("institute_id")
        .eq("id", auth.user.id)
        .single();

      if (profileError || !profile?.institute_id) {
        loadLocalTargets();
        return;
      }

      const iid = String(profile.institute_id);
      const [studentResult, batchResult] = await Promise.all([
        supabase
          .from("students")
          .select(
            "id,first_name,middle_name,last_name,admission_number,status,batch_id,batches(name,course_name,subject)"
          )
          .eq("institute_id", iid)
          .order("created_at", { ascending: false }),
        supabase
          .from("batches")
          .select("id,name,course_name,subject,status")
          .eq("institute_id", iid)
          .order("created_at", { ascending: false }),
      ]);

      if (studentResult.error) throw studentResult.error;
      if (batchResult.error) throw batchResult.error;

      setStudents((studentResult.data || []) as unknown as StudentRow[]);
      setBatches((batchResult.data || []) as BatchRow[]);
    } catch {
      loadLocalTargets();
    } finally {
      setTargetsLoading(false);
    }
  }, [loadLocalTargets]);

  useEffect(() => {
    void load();
    void loadRegisteredTargets();
    syncNotificationBadge();
  }, [load, loadRegisteredTargets, syncNotificationBadge]);

  useEffect(() => {
    const onStoreChange = () => {
      syncNotificationBadge();
      if (storageMode === "local") {
        loadLocalCommunication();
        loadLocalTargets();
      }
    };
    window.addEventListener("studentflow-data", onStoreChange);
    return () => window.removeEventListener("studentflow-data", onStoreChange);
  }, [storageMode, loadLocalCommunication, loadLocalTargets, syncNotificationBadge]);

  // Derived audience target choices
  const classChoices = useMemo<TargetChoice[]>(() => {
    const counts = new Map<string, number>();
    students.forEach((s) => {
      const label = studentClass(s);
      if (label) counts.set(label, (counts.get(label) || 0) + 1);
    });
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, count]) => ({ id: label, label, count }));
  }, [students]);

  const batchChoices = useMemo<TargetChoice[]>(
    () =>
      batches.map((b) => ({
        id: b.id,
        label:
          safeText(b.name) ||
          safeText(b.course_name) ||
          safeText(b.subject) ||
          "Unnamed batch",
        count: students.filter(
          (s) =>
            s.batch_id === b.id ||
            (safeText(b.name) && safeText(studentBatch(s)?.name) === safeText(b.name))
        ).length,
      })),
    [batches, students]
  );

  const studentChoices = useMemo<TargetChoice[]>(
    () =>
      students.map((s) => ({
        id: s.id,
        label: `${studentName(s)}${s.admission_number ? ` · ${s.admission_number}` : ""}`,
      })),
    [students]
  );

  const selectedChoices =
    noticeForm.targetType === "Class"
      ? classChoices
      : noticeForm.targetType === "Batch"
        ? batchChoices
        : noticeForm.targetType === "Student"
          ? studentChoices
          : [];

  // Counts & Filtered Lists
  const publishedCount = useMemo(
    () => notices.filter((n) => n.status === "Published").length,
    [notices]
  );
  const draftCount = useMemo(
    () => notices.filter((n) => n.status === "Draft").length,
    [notices]
  );
  const archivedCount = useMemo(
    () => notices.filter((n) => n.status === "Archived").length,
    [notices]
  );

  const upcomingEvents = useMemo(() => {
    const startOfToday = new Date(new Date().toDateString()).getTime();
    return events
      .filter((ev) => new Date(ev.start_at).getTime() >= startOfToday)
      .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime());
  }, [events]);

  const filteredNotices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notices.filter((n) => {
      const target = audienceDecode(n.audience);
      if (statusFilter !== "All" && n.status !== statusFilter) return false;
      if (audienceFilter !== "All" && target.type !== audienceFilter) return false;
      if (!q) return true;
      return `${n.title} ${n.content} ${target.label}`.toLowerCase().includes(q);
    });
  }, [notices, statusFilter, audienceFilter, search]);

  // Calendar derived data
  const selectedEvents = useMemo(
    () => events.filter((e) => localDate(new Date(e.start_at)) === selectedDate),
    [events, selectedDate]
  );

  const eventYears = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years = new Set<number>();
    for (let year = currentYear - 10; year <= currentYear + 10; year += 1) {
      years.add(year);
    }
    events.forEach((event) => {
      const year = new Date(event.start_at).getFullYear();
      if (Number.isFinite(year)) years.add(year);
    });
    return [...years].sort((a, b) => b - a);
  }, [events]);

  const yearEvents = useMemo(
    () =>
      events
        .filter((event) => new Date(event.start_at).getFullYear() === selectedYear)
        .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()),
    [events, selectedYear]
  );

  const yearEventMonths = useMemo(() => {
    const grouped = new Map<number, EventRow[]>();
    yearEvents.forEach((event) => {
      const monthIndex = new Date(event.start_at).getMonth();
      grouped.set(monthIndex, [...(grouped.get(monthIndex) || []), event]);
    });
    return [...grouped.entries()].sort(([a], [b]) => a - b);
  }, [yearEvents]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, EventRow[]>();
    events.forEach((ev) => {
      const key = localDate(new Date(ev.start_at));
      map.set(key, [...(map.get(key) || []), ev]);
    });
    return map;
  }, [events]);

  const calendarDays = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  }, [month]);

  // Calendar navigation helpers
  const changeCalendarYear = (year: number) => {
    const nextMonth = new Date(year, month.getMonth(), 1);
    setSelectedYear(year);
    setMonth(nextMonth);
    setSelectedDate(
      localDate(
        new Date(
          year,
          month.getMonth(),
          Math.min(
            new Date(year, month.getMonth() + 1, 0).getDate(),
            Number(selectedDate.slice(8, 10))
          )
        )
      )
    );
  };

  const openEventDate = (event: EventRow) => {
    const date = new Date(event.start_at);
    setSelectedYear(date.getFullYear());
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setSelectedDate(localDate(date));
    setActiveView("events");
  };

  // Notice CRUD
  const openCreateNotice = () => {
    setEditingNotice(null);
    setNoticeForm(emptyNotice);
    setNoticeModal(true);
  };

  const openEditNotice = (n: Notice) => {
    const target = audienceDecode(n.audience);
    setInspectNotice(null);
    setEditingNotice(n.id);
    setNoticeForm({
      title: n.title,
      content: n.content,
      targetType: target.type,
      targetId: target.id,
      status: n.status,
      publish_at: n.publish_at ? new Date(n.publish_at).toISOString().slice(0, 16) : "",
    });
    setNoticeModal(true);
  };

  const saveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const title = noticeForm.title.trim();
      const content = noticeForm.content.trim();
      if (!title) throw new Error("Notice title is required.");
      if (!content) throw new Error("Notice details are required.");

      const target = selectedChoices.find((x) => x.id === noticeForm.targetId);
      if (noticeForm.targetType !== "All" && !target) {
        throw new Error(
          `Select a registered ${noticeForm.targetType.toLowerCase()} before publishing.`
        );
      }

      const audience = audienceEncode(
        noticeForm.targetType,
        noticeForm.targetId,
        target?.label || "All Students"
      );
      const publishAtIso = noticeForm.publish_at
        ? new Date(noticeForm.publish_at).toISOString()
        : new Date().toISOString();

      if (storageMode === "local") {
        const now = new Date().toISOString();
        const existing = readRecords("notices");
        if (editingNotice) {
          const next = existing.map((row) =>
            row.id === editingNotice
              ? {
                  ...row,
                  title,
                  content,
                  audience,
                  status: noticeForm.status,
                  publish_at: publishAtIso,
                  updatedAt: now,
                }
              : row
          );
          writeRecords("notices", next);
        } else {
          const created: DataRecord = {
            id: makeId("notices"),
            institute_id: LOCAL_INSTITUTE_ID,
            title,
            content,
            audience,
            status: noticeForm.status,
            publish_at: publishAtIso,
            created_at: now,
            createdAt: now,
            updatedAt: now,
          };
          writeRecords("notices", [created, ...existing]);
        }
        loadLocalCommunication();
      } else {
        if (!instituteId) throw new Error("Institute is not loaded. Please refresh the page.");
        const payload = {
          institute_id: instituteId,
          title,
          content,
          audience,
          status: noticeForm.status,
          publish_at: publishAtIso,
        };
        const result = editingNotice
          ? await supabase
              .from("notices")
              .update(payload)
              .eq("id", editingNotice)
              .eq("institute_id", instituteId)
          : await supabase.from("notices").insert(payload);
        if (result.error) throw result.error;
        await load();
      }

      const wasEditing = Boolean(editingNotice);
      setNoticeModal(false);
      setEditingNotice(null);
      setNoticeForm(emptyNotice);
      toast.success(
        wasEditing ? "Notice updated" : "Notice saved",
        noticeForm.status === "Published"
          ? `"${title}" is now visible on the board.`
          : `"${title}" saved as ${noticeForm.status.toLowerCase()}.`
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteNotice = async (n: Notice) => {
    const ok = await confirm({
      title: "Delete notice?",
      description: `Permanently remove "${n.title}" from the institute notice board.`,
      confirmLabel: "Delete Notice",
      tone: "danger",
    });
    if (!ok) return;

    if (storageMode === "local") {
      writeRecords(
        "notices",
        readRecords("notices").filter((row) => row.id !== n.id)
      );
      loadLocalCommunication();
    } else {
      const { error: deleteError } = await supabase
        .from("notices")
        .delete()
        .eq("id", n.id)
        .eq("institute_id", instituteId);
      if (deleteError) {
        setError(deleteError.message);
        return;
      }
      await load();
    }

    if (inspectNotice?.id === n.id) setInspectNotice(null);
    toast.success("Notice deleted");
  };

  // Event CRUD
  const openCreateEvent = (date = selectedDate) => {
    setEditingEvent(null);
    setEventForm({ ...emptyEvent, date });
    setEventModal(true);
  };

  const openEditEvent = (event: EventRow) => {
    setEditingEvent(event.id);
    setEventForm({
      title: event.title,
      date: localDate(new Date(event.start_at)),
      location: event.location || "",
      description: event.description || "",
    });
    setEventModal(true);
  };

  const saveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const title = eventForm.title.trim();
      if (!title) throw new Error("Event name is required.");
      if (!eventForm.date) throw new Error("Please select an event date.");

      const start = new Date(`${eventForm.date}T00:00:00`).toISOString();

      if (storageMode === "local") {
        const now = new Date().toISOString();
        const existing = readRecords("calendar_events");
        if (editingEvent) {
          const next = existing.map((row) =>
            row.id === editingEvent
              ? {
                  ...row,
                  title,
                  description: eventForm.description.trim() || null,
                  event_type: "Event",
                  start_at: start,
                  end_at: start,
                  all_day: true,
                  location: eventForm.location.trim() || null,
                  audience_type: "All",
                  audience_id: null,
                  status: "Active",
                  updatedAt: now,
                }
              : row
          );
          writeRecords("calendar_events", next);
        } else {
          const created: DataRecord = {
            id: makeId("calendar_events"),
            institute_id: LOCAL_INSTITUTE_ID,
            title,
            description: eventForm.description.trim() || null,
            event_type: "Event",
            start_at: start,
            end_at: start,
            all_day: true,
            location: eventForm.location.trim() || null,
            audience_type: "All",
            audience_id: null,
            status: "Active",
            createdAt: now,
            updatedAt: now,
          };
          writeRecords("calendar_events", [created, ...existing]);
        }
        loadLocalCommunication();
      } else {
        if (!instituteId) throw new Error("Institute is not loaded. Please refresh the page.");
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!authData.user) throw new Error("Your session has expired. Please sign in again.");

        // Keep values consistent with the existing STUDY ARENA Calendar module:
        // event_type: Event | Class | Exam | Holiday | Meeting | Reminder | Workshop | Other
        // status: Active | Cancelled | Completed
        const payload = {
          institute_id: instituteId,
          title,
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
          ? await supabase
              .from("calendar_events")
              .update(payload)
              .eq("id", editingEvent)
              .eq("institute_id", instituteId)
          : await supabase.from("calendar_events").insert(payload);
        if (result.error) throw result.error;
        await load();
      }

      const wasEditing = Boolean(editingEvent);
      setSelectedDate(eventForm.date);
      const chosenDate = new Date(`${eventForm.date}T00:00:00`);
      setMonth(new Date(chosenDate.getFullYear(), chosenDate.getMonth(), 1));
      setSelectedYear(chosenDate.getFullYear());
      setEventModal(false);
      setEditingEvent(null);
      setEventForm(emptyEvent);

      toast.success(
        wasEditing ? "Event updated" : "Event published",
        `"${title}" scheduled for ${chosenDate.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}.`
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteEvent = async (event: EventRow) => {
    const ok = await confirm({
      title: "Delete event?",
      description: `Remove "${event.title}" from the institute calendar.`,
      confirmLabel: "Delete Event",
      tone: "danger",
    });
    if (!ok) return;

    if (storageMode === "local") {
      writeRecords(
        "calendar_events",
        readRecords("calendar_events").filter((row) => row.id !== event.id)
      );
      loadLocalCommunication();
    } else {
      const { error: deleteError } = await supabase
        .from("calendar_events")
        .delete()
        .eq("id", event.id)
        .eq("institute_id", instituteId);
      if (deleteError) {
        setError(deleteError.message);
        return;
      }
      await load();
    }

    toast.success("Event removed");
  };

  const todayIso = today();

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Communication"
        subtitle="Publish institute-wide or targeted student notices, schedule events, and track alerts."
        actions={
          <>
            <ActionButton
              variant="secondary"
              icon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />}
              onClick={() => {
                void load();
                void loadRegisteredTargets();
                syncNotificationBadge();
              }}
              disabled={loading}
            >
              Refresh
            </ActionButton>
            {activeView === "events" ? (
              <ActionButton
                variant="primary"
                icon={<Plus className="h-4 w-4" />}
                onClick={() => openCreateEvent()}
              >
                Add Event
              </ActionButton>
            ) : (
              <ActionButton
                variant="primary"
                icon={<Plus className="h-4 w-4" />}
                onClick={openCreateNotice}
              >
                Create Notice
              </ActionButton>
            )}
          </>
        }
      />

      <KpiStrip
        columns={4}
        items={[
          {
            id: "all-notices",
            label: "All Notices",
            value: notices.length,
            hint: "Saved institute announcements",
            icon: <Megaphone className="h-4 w-4" />,
          },
          {
            id: "published",
            label: "Published",
            value: publishedCount,
            hint: "Visible on the notice board",
            icon: <CheckCircle2 className="h-4 w-4" />,
            tone: "success",
          },
          {
            id: "drafts",
            label: "Drafts",
            value: draftCount,
            hint: "Waiting to be published",
            icon: <Clock className="h-4 w-4" />,
            tone: draftCount > 0 ? "warning" : "default",
          },
          {
            id: "upcoming-events",
            label: "Upcoming Events",
            value: upcomingEvents.length,
            hint: "Scheduled on institute calendar",
            icon: <CalendarDays className="h-4 w-4" />,
            tone: "accent",
          },
        ]}
      />

      <UnderlineTabs<ActiveTab>
        layoutId="sa-communication-tabs"
        active={activeView}
        onChange={setActiveView}
        tabs={[
          {
            id: "notices",
            label: "Notice Board",
            count: notices.length,
            icon: <Megaphone className="h-4 w-4" />,
          },
          {
            id: "events",
            label: "Events Calendar",
            count: events.length,
            icon: <CalendarDays className="h-4 w-4" />,
          },
          {
            id: "notifications",
            label: "System Alerts",
            count: unreadNotifications,
            icon: <Bell className="h-4 w-4" />,
          },
        ]}
      />

      {error && (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--sa-danger)]/25 bg-[var(--sa-danger-soft)] px-4 py-2.5 text-[13px] text-[var(--sa-danger)] md:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="truncate">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss message"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-[var(--sa-danger)] hover:bg-[var(--sa-danger)]/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <AdminTabPanel tabKey={activeView} className="flex flex-1 flex-col">
        {activeView === "notices" && (
          <div className="flex flex-1 flex-col">
            <FilterBar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search title, message, or audience..."
              filters={
                <div className="flex flex-wrap items-center gap-2">
                  <SegmentedTabs<StatusFilter>
                    layoutId="sa-notice-status-filter"
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={[
                      { id: "All", label: "All", count: notices.length },
                      { id: "Published", label: "Published", count: publishedCount },
                      { id: "Draft", label: "Draft", count: draftCount },
                      { id: "Archived", label: "Archived", count: archivedCount },
                    ]}
                  />
                  <select
                    aria-label="Filter by audience"
                    value={audienceFilter}
                    onChange={(e) => setAudienceFilter(e.target.value as AudienceFilter)}
                    className="h-[36px] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 text-[12.5px] font-medium text-[var(--sa-text)] outline-none focus:border-[var(--sa-accent)]"
                  >
                    <option value="All">All audiences</option>
                    <option value="Class">Class-wise</option>
                    <option value="Batch">Batch-wise</option>
                    <option value="Student">Individual student</option>
                  </select>
                </div>
              }
              rightSlot={
                <span className="sa-num">
                  {filteredNotices.length}{" "}
                  {filteredNotices.length === 1 ? "notice" : "notices"}
                </span>
              }
            />

            <div className="grid flex-1 grid-cols-1 lg:grid-cols-[1fr_340px]">
              {/* Primary Notice Feed */}
              <section className="flex flex-col border-b border-[var(--sa-border)] bg-[var(--sa-surface)] lg:border-b-0 lg:border-r">
                {loading ? (
                  <div className="divide-y divide-[var(--sa-border)]">
                    {[1, 2, 3, 4].map((row) => (
                      <div key={row} className="space-y-2.5 px-4 py-4 md:px-5">
                        <div className="flex items-center gap-3">
                          <div className="sa-skeleton h-4 w-20 rounded" />
                          <div className="sa-skeleton h-4 w-28 rounded" />
                        </div>
                        <div className="sa-skeleton h-5 w-2/3 rounded" />
                        <div className="sa-skeleton h-4 w-full rounded" />
                      </div>
                    ))}
                  </div>
                ) : filteredNotices.length === 0 ? (
                  <EmptyState
                    icon={<Megaphone className="h-5 w-5" />}
                    title={
                      search || statusFilter !== "All" || audienceFilter !== "All"
                        ? "No matching notices"
                        : "Your notice board is ready"
                    }
                    description={
                      search || statusFilter !== "All" || audienceFilter !== "All"
                        ? "Try another search term or clear your status and audience filters."
                        : "Create your first announcement and choose whether to reach all students, a class, a batch, or an individual learner."
                    }
                    action={
                      !search && statusFilter === "All" && audienceFilter === "All" ? (
                        <ActionButton
                          variant="primary"
                          icon={<Plus className="h-4 w-4" />}
                          onClick={openCreateNotice}
                        >
                          Create First Notice
                        </ActionButton>
                      ) : (
                        <ActionButton
                          variant="secondary"
                          onClick={() => {
                            setSearch("");
                            setStatusFilter("All");
                            setAudienceFilter("All");
                          }}
                        >
                          Clear Filters
                        </ActionButton>
                      )
                    }
                  />
                ) : (
                  <div className="divide-y divide-[var(--sa-border)]">
                    {filteredNotices.map((n) => {
                      const target = audienceDecode(n.audience);
                      const timestamp = n.publish_at
                        ? new Date(n.publish_at).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : new Date(n.created_at).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          });

                      return (
                        <article
                          key={n.id}
                          className="group flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-[var(--sa-surface-hover)] md:px-5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <StatusIndicator
                                label={n.status}
                                tone={statusTone(n.status)}
                              />
                              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--sa-text-secondary)]">
                                <AudienceIcon type={target.type} />
                                <span>{target.label}</span>
                              </span>
                            </div>
                            <span className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                              {timestamp}
                            </span>
                          </div>

                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => setInspectNotice(n)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setInspectNotice(n);
                              }
                            }}
                            className="cursor-pointer space-y-1 text-left focus:outline-none"
                          >
                            <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--sa-text)] group-hover:text-[var(--sa-accent)] transition-colors">
                              {n.title}
                            </h3>
                            <p className="line-clamp-3 whitespace-pre-line text-[13.5px] leading-relaxed text-[var(--sa-text-secondary)]">
                              {n.content}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => setInspectNotice(n)}
                              className="inline-flex min-h-[36px] items-center gap-1 border-0 bg-transparent px-0 text-[12.5px] font-medium text-[var(--sa-text-muted)] transition-colors hover:text-[var(--sa-text)]"
                            >
                              View full notice
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                            <div className="flex items-center gap-1.5">
                              <ActionButton
                                variant="secondary"
                                icon={<Pencil className="h-3.5 w-3.5" />}
                                onClick={() => openEditNotice(n)}
                              >
                                Edit
                              </ActionButton>
                              <button
                                type="button"
                                onClick={() => void deleteNotice(n)}
                                aria-label={`Delete ${n.title}`}
                                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-muted)] transition-colors hover:border-[var(--sa-danger)]/40 hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)] md:h-[34px] md:w-[34px]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Right Rail: Upcoming Published Events */}
              <aside className="flex flex-col bg-[var(--sa-canvas)]">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3">
                  <div>
                    <h2 className="text-[13.5px] font-semibold text-[var(--sa-text)]">
                      Published Events
                    </h2>
                    <p className="text-[11.5px] text-[var(--sa-text-muted)]">
                      Synced with the institute calendar
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveView("events")}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-md border-0 bg-transparent px-2 text-[12px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                  >
                    Calendar
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex-1 divide-y divide-[var(--sa-border)]">
                  {(upcomingEvents.length ? upcomingEvents : events).slice(0, 5).map((ev) => {
                    const dt = new Date(ev.start_at);
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => openEventDate(ev)}
                        className="flex w-full items-start gap-3 border-0 bg-transparent px-4 py-3 text-left transition-colors hover:bg-[var(--sa-surface)]"
                      >
                        <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)]">
                          <span className="sa-num text-[14px] font-bold leading-none text-[var(--sa-text)]">
                            {dt.toLocaleDateString("en-IN", { day: "2-digit" })}
                          </span>
                          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
                            {dt.toLocaleDateString("en-IN", { month: "short" })}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                            {ev.title}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 truncate text-[12px] text-[var(--sa-text-muted)]">
                            {ev.location ? (
                              <>
                                <MapPin className="h-3 w-3 shrink-0" />
                                <span className="truncate">{ev.location}</span>
                              </>
                            ) : (
                              <span className="truncate">
                                {ev.description || "Institute event"}
                              </span>
                            )}
                          </div>
                        </div>
                        <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)]" />
                      </button>
                    );
                  })}

                  {events.length === 0 && (
                    <EmptyState
                      icon={<Calendar className="h-5 w-5" />}
                      title="No events yet"
                      description="Schedule an event on the calendar to surface it here automatically."
                      action={
                        <ActionButton
                          variant="secondary"
                          icon={<Plus className="h-3.5 w-3.5" />}
                          onClick={() => openCreateEvent()}
                        >
                          Schedule Event
                        </ActionButton>
                      }
                    />
                  )}
                </div>

                {events.length > 0 && (
                  <div className="border-t border-[var(--sa-border)] bg-[var(--sa-surface)] p-3">
                    <ActionButton
                      variant="secondary"
                      icon={<Plus className="h-3.5 w-3.5" />}
                      onClick={() => openCreateEvent()}
                      className="w-full"
                    >
                      Schedule New Event
                    </ActionButton>
                  </div>
                )}
              </aside>
            </div>
          </div>
        )}

        {activeView === "events" && (
          <div className="flex flex-1 flex-col">
            {/* Calendar Controls Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3 md:px-5">
              <div>
                <h2 className="text-[16px] font-semibold tracking-tight text-[var(--sa-text)]">
                  {monthName(month)}
                </h2>
                <p className="text-[12px] text-[var(--sa-text-muted)]">
                  Select a date to view or schedule institute events.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 py-1 text-[12px] font-medium text-[var(--sa-text-secondary)]">
                  <span>Year</span>
                  <select
                    aria-label="Select calendar year"
                    value={selectedYear}
                    onChange={(e) => changeCalendarYear(Number(e.target.value))}
                    className="sa-num border-0 bg-transparent font-semibold text-[var(--sa-text)] outline-none"
                  >
                    {eventYears.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="inline-flex items-center overflow-hidden rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)]">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => {
                      const next = new Date(month.getFullYear(), month.getMonth() - 1, 1);
                      setMonth(next);
                      setSelectedYear(next.getFullYear());
                      setSelectedDate(localDate(next));
                    }}
                    className="flex h-9 w-9 items-center justify-center border-0 border-r border-[var(--sa-border)] bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] md:h-[34px] md:w-[34px]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                      setSelectedYear(d.getFullYear());
                      setSelectedDate(today());
                    }}
                    className="h-9 border-0 border-r border-[var(--sa-border)] bg-transparent px-3 text-[12.5px] font-medium text-[var(--sa-text)] transition-colors hover:bg-[var(--sa-surface-hover)] md:h-[34px]"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => {
                      const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
                      setMonth(next);
                      setSelectedYear(next.getFullYear());
                      setSelectedDate(localDate(next));
                    }}
                    className="flex h-9 w-9 items-center justify-center border-0 bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] md:h-[34px] md:w-[34px]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Desktop Split: Month Grid + Selected Date Agenda */}
            <div className="grid grid-cols-1 border-b border-[var(--sa-border)] xl:grid-cols-[1fr_380px]">
              {/* 7-Column Calendar Grid */}
              <div className="border-b border-[var(--sa-border)] bg-[var(--sa-surface)] xl:border-b-0 xl:border-r">
                <div className="grid grid-cols-7 border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((dayName) => (
                    <div
                      key={dayName}
                      className="px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)] md:px-3 md:text-left"
                    >
                      {dayName}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7">
                  {calendarDays.map((day, index) => {
                    if (!day) {
                      return (
                        <div
                          key={`blank-${index}`}
                          className="min-h-[54px] border-b border-r border-[var(--sa-border)] bg-[var(--sa-canvas)]/50 md:min-h-[96px]"
                        />
                      );
                    }

                    const date = localDate(
                      new Date(month.getFullYear(), month.getMonth(), day)
                    );
                    const dayEvents = eventsByDate.get(date) || [];
                    const isSelected = selectedDate === date;
                    const isToday = date === todayIso;

                    return (
                      <button
                        key={date}
                        type="button"
                        onClick={() => setSelectedDate(date)}
                        className={`flex min-h-[54px] flex-col items-center justify-start gap-1 border-0 border-b border-r border-[var(--sa-border)] p-1.5 text-left transition-colors md:min-h-[96px] md:items-stretch md:p-2 ${
                          isSelected
                            ? "bg-[var(--sa-accent-soft)]/70"
                            : "bg-[var(--sa-surface)] hover:bg-[var(--sa-surface-hover)]"
                        }`}
                      >
                        <div className="flex w-full items-center justify-center md:justify-between">
                          <span
                            className={`sa-num inline-flex h-7 w-7 items-center justify-center rounded-full text-[12.5px] font-semibold ${
                              isSelected
                                ? "bg-[var(--sa-accent)] text-white"
                                : isToday
                                  ? "border border-[var(--sa-accent)] text-[var(--sa-accent)]"
                                  : "text-[var(--sa-text)]"
                            }`}
                          >
                            {day}
                          </span>
                          {dayEvents.length > 0 && (
                            <span className="sa-num hidden text-[10.5px] font-semibold text-[var(--sa-accent)] md:inline">
                              {dayEvents.length}
                            </span>
                          )}
                        </div>

                        {/* Mobile compact dots */}
                        {dayEvents.length > 0 && (
                          <div className="flex items-center gap-1 md:hidden">
                            {dayEvents.slice(0, 3).map((ev) => (
                              <span
                                key={ev.id}
                                className="h-1.5 w-1.5 rounded-full bg-[var(--sa-accent)]"
                              />
                            ))}
                          </div>
                        )}

                        {/* Desktop event labels */}
                        <div className="hidden w-full flex-col gap-1 md:flex">
                          {dayEvents.slice(0, 2).map((ev) => (
                            <span
                              key={ev.id}
                              className="truncate rounded border border-[var(--sa-accent)]/20 bg-[var(--sa-accent-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--sa-accent)]"
                            >
                              {ev.title}
                            </span>
                          ))}
                          {dayEvents.length > 2 && (
                            <span className="sa-num px-1 text-[10.5px] font-medium text-[var(--sa-text-muted)]">
                              +{dayEvents.length - 2} more
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Selected Date Agenda */}
              <aside className="flex flex-col bg-[var(--sa-canvas)]">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
                      Selected Date
                    </span>
                    <h3 className="truncate text-[14px] font-semibold text-[var(--sa-text)]">
                      {new Date(`${selectedDate}T00:00:00`).toLocaleDateString("en-IN", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </h3>
                  </div>
                  <ActionButton
                    variant="primary"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => openCreateEvent(selectedDate)}
                  >
                    Add
                  </ActionButton>
                </div>

                <div className="flex-1 divide-y divide-[var(--sa-border)]">
                  {selectedEvents.length > 0 ? (
                    selectedEvents.map((ev) => (
                      <article key={ev.id} className="space-y-2 bg-[var(--sa-surface)] p-4">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-[14px] font-semibold text-[var(--sa-text)]">
                            {ev.title}
                          </h4>
                          <StatusIndicator label={ev.status || "Active"} tone="success" />
                        </div>
                        {ev.location && (
                          <div className="flex items-center gap-1.5 text-[12.5px] text-[var(--sa-text-secondary)]">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)]" />
                            <span>{ev.location}</span>
                          </div>
                        )}
                        {ev.description && (
                          <p className="text-[13px] leading-relaxed text-[var(--sa-text-secondary)]">
                            {ev.description}
                          </p>
                        )}
                        <div className="flex items-center gap-2 pt-1">
                          <ActionButton
                            variant="secondary"
                            icon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() => openEditEvent(ev)}
                          >
                            Edit
                          </ActionButton>
                          <ActionButton
                            variant="ghost"
                            icon={<Trash2 className="h-3.5 w-3.5" />}
                            onClick={() => void deleteEvent(ev)}
                            className="text-[var(--sa-danger)] hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                          >
                            Delete
                          </ActionButton>
                        </div>
                      </article>
                    ))
                  ) : (
                    <EmptyState
                      icon={<CalendarDays className="h-5 w-5" />}
                      title="No events on this date"
                      description="Schedule an institute event, workshop, or holiday for this day."
                      action={
                        <ActionButton
                          variant="secondary"
                          icon={<Plus className="h-3.5 w-3.5" />}
                          onClick={() => openCreateEvent(selectedDate)}
                        >
                          Add Event
                        </ActionButton>
                      }
                    />
                  )}
                </div>
              </aside>
            </div>

            {/* Yearly Archive Overview */}
            <section
              aria-label={`${selectedYear} yearly event history`}
              className="flex flex-col bg-[var(--sa-surface)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sa-border)] px-4 py-3.5 md:px-5">
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--sa-text)]">
                    {selectedYear} Event Overview
                  </h3>
                  <p className="text-[12px] text-[var(--sa-text-muted)]">
                    All events scheduled in {selectedYear}, grouped by month. Click any event to jump to its date.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-1.5">
                  <span className="sa-num text-[15px] font-bold text-[var(--sa-text)]">
                    {yearEvents.length}
                  </span>
                  <span className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                    {yearEvents.length === 1 ? "event" : "events"}
                  </span>
                </div>
              </div>

              {yearEvents.length === 0 ? (
                <EmptyState
                  icon={<Calendar className="h-5 w-5" />}
                  title={`No events in ${selectedYear}`}
                  description={`Events from other years remain saved. Switch the year selector above or add a new event for ${selectedYear}.`}
                  action={
                    <ActionButton
                      variant="primary"
                      icon={<Plus className="h-4 w-4" />}
                      onClick={() => openCreateEvent(`${selectedYear}-01-01`)}
                    >
                      Add Event in {selectedYear}
                    </ActionButton>
                  }
                />
              ) : (
                <div className="divide-y divide-[var(--sa-border)]">
                  {yearEventMonths.map(([monthIndex, monthRows]) => (
                    <div key={monthIndex} className="px-4 py-4 md:px-5">
                      <div className="mb-3 flex items-center justify-between">
                        <h4 className="text-[13px] font-semibold uppercase tracking-wider text-[var(--sa-text-secondary)]">
                          {new Date(selectedYear, monthIndex, 1).toLocaleDateString("en-IN", {
                            month: "long",
                          })}
                        </h4>
                        <span className="sa-num text-[12px] text-[var(--sa-text-muted)]">
                          {monthRows.length}{" "}
                          {monthRows.length === 1 ? "event" : "events"}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                        {monthRows.map((ev) => {
                          const dt = new Date(ev.start_at);
                          return (
                            <article
                              key={ev.id}
                              className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-canvas)] p-3 transition-colors hover:border-[var(--sa-border-strong)]"
                            >
                              <button
                                type="button"
                                onClick={() => openEventDate(ev)}
                                className="flex w-full items-start gap-3 border-0 bg-transparent p-0 text-left"
                              >
                                <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)]">
                                  <span className="sa-num text-[14px] font-bold leading-none text-[var(--sa-text)]">
                                    {dt.toLocaleDateString("en-IN", { day: "2-digit" })}
                                  </span>
                                  <span className="mt-0.5 text-[10px] font-semibold uppercase text-[var(--sa-text-muted)]">
                                    {dt.toLocaleDateString("en-IN", { weekday: "short" })}
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                                    {ev.title}
                                  </div>
                                  <div className="mt-0.5 truncate text-[12px] text-[var(--sa-text-muted)]">
                                    {ev.location || ev.description || "Institute event"}
                                  </div>
                                </div>
                                <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)]" />
                              </button>
                              <div className="flex items-center justify-end gap-1.5 border-t border-[var(--sa-border)] pt-2">
                                <ActionButton
                                  variant="ghost"
                                  icon={<Pencil className="h-3.5 w-3.5" />}
                                  onClick={() => openEditEvent(ev)}
                                >
                                  Edit
                                </ActionButton>
                                <ActionButton
                                  variant="ghost"
                                  icon={<Trash2 className="h-3.5 w-3.5" />}
                                  onClick={() => void deleteEvent(ev)}
                                  className="text-[var(--sa-danger)] hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                                >
                                  Delete
                                </ActionButton>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeView === "notifications" && <NotificationsListView embedded />}
      </AdminTabPanel>

      {/* Notice Inspector AdaptiveSheet */}
      <AdaptiveSheet
        open={Boolean(inspectNotice)}
        onClose={() => setInspectNotice(null)}
        title={inspectNotice?.title || "Notice Details"}
        subtitle={
          inspectNotice
            ? `Audience: ${audienceDecode(inspectNotice.audience).label}`
            : undefined
        }
        width="md"
        footer={
          inspectNotice ? (
            <div className="flex items-center justify-between gap-2">
              <ActionButton
                variant="ghost"
                icon={<Trash2 className="h-4 w-4" />}
                onClick={() => void deleteNotice(inspectNotice)}
                className="text-[var(--sa-danger)] hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
              >
                Delete
              </ActionButton>
              <div className="flex items-center gap-2">
                <ActionButton variant="secondary" onClick={() => setInspectNotice(null)}>
                  Close
                </ActionButton>
                <ActionButton
                  variant="primary"
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => openEditNotice(inspectNotice)}
                >
                  Edit Notice
                </ActionButton>
              </div>
            </div>
          ) : undefined
        }
      >
        {inspectNotice && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] p-3.5">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
                  Status
                </div>
                <div className="mt-1">
                  <StatusIndicator
                    label={inspectNotice.status}
                    tone={statusTone(inspectNotice.status)}
                  />
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
                  Published On
                </div>
                <div className="sa-num mt-1 text-[12.5px] font-medium text-[var(--sa-text)]">
                  {inspectNotice.publish_at
                    ? new Date(inspectNotice.publish_at).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })
                    : new Date(inspectNotice.created_at).toLocaleDateString("en-IN")}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
                Announcement Message
              </div>
              <div className="whitespace-pre-line rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-4 text-[14px] leading-relaxed text-[var(--sa-text)]">
                {inspectNotice.content}
              </div>
            </div>
          </div>
        )}
      </AdaptiveSheet>

      {/* Notice Composer AdaptiveSheet */}
      <AdaptiveSheet
        open={noticeModal}
        onClose={() => setNoticeModal(false)}
        title={editingNotice ? "Edit Notice" : "Create Notice"}
        subtitle="Write your announcement and choose its registered audience."
        width="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton variant="secondary" onClick={() => setNoticeModal(false)}>
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="sa-notice-form"
              variant="primary"
              loading={saving}
              disabled={targetsLoading}
              icon={<Send className="h-3.5 w-3.5" />}
            >
              {noticeForm.status === "Published" ? "Publish Notice" : "Save Notice"}
            </ActionButton>
          </div>
        }
      >
        <form id="sa-notice-form" onSubmit={saveNotice} className="space-y-4">
          <div>
            <label htmlFor="notice-title" className={labelClass}>
              Notice title
            </label>
            <input
              id="notice-title"
              required
              maxLength={180}
              placeholder="e.g. Annual examination schedule"
              value={noticeForm.title}
              onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="notice-content" className={labelClass}>
              Notice details
            </label>
            <textarea
              id="notice-content"
              required
              rows={5}
              placeholder="Write the full announcement here..."
              value={noticeForm.content}
              onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })}
              className={textareaClass}
            />
          </div>

          <div className="border-t border-[var(--sa-border)] pt-3">
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
              Delivery Settings
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="notice-audience" className={labelClass}>
                  Publish to
                </label>
                <select
                  id="notice-audience"
                  value={noticeForm.targetType}
                  onChange={(e) =>
                    setNoticeForm({
                      ...noticeForm,
                      targetType: e.target.value as TargetType,
                      targetId: "",
                    })
                  }
                  className={inputClass}
                >
                  <option value="All">All students · Common notice</option>
                  <option value="Class">Class-wise</option>
                  <option value="Batch">Batch-wise</option>
                  <option value="Student">Individual student</option>
                </select>
              </div>

              <div>
                <label htmlFor="notice-status" className={labelClass}>
                  Status
                </label>
                <select
                  id="notice-status"
                  value={noticeForm.status}
                  onChange={(e) =>
                    setNoticeForm({
                      ...noticeForm,
                      status: e.target.value as NoticeStatus,
                    })
                  }
                  className={inputClass}
                >
                  <option value="Published">Publish now</option>
                  <option value="Draft">Save as draft</option>
                  <option value="Archived">Archive</option>
                </select>
              </div>
            </div>
          </div>

          {noticeForm.targetType !== "All" && (
            <div className="space-y-2.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[13px] font-semibold text-[var(--sa-text)]">
                    {noticeForm.targetType === "Class"
                      ? "Choose registered class"
                      : noticeForm.targetType === "Batch"
                        ? "Choose registered batch"
                        : "Choose registered student"}
                  </div>
                  <p className="text-[11.5px] text-[var(--sa-text-muted)]">
                    {noticeForm.targetType === "Class"
                      ? "Classes are derived from registered student records."
                      : noticeForm.targetType === "Batch"
                        ? "Only batches saved in Batch Management are listed."
                        : "Only students registered in this institute are listed."}
                  </p>
                </div>
                <span className="sa-num shrink-0 text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                  {targetsLoading ? "Loading..." : `${selectedChoices.length} available`}
                </span>
              </div>

              <select
                required
                aria-label={`Select ${noticeForm.targetType.toLowerCase()}`}
                value={noticeForm.targetId}
                onChange={(e) =>
                  setNoticeForm({ ...noticeForm, targetId: e.target.value })
                }
                disabled={targetsLoading || selectedChoices.length === 0}
                className={inputClass}
              >
                <option value="">Select {noticeForm.targetType.toLowerCase()}...</option>
                {selectedChoices.map((choice) => (
                  <option key={choice.id} value={choice.id}>
                    {choice.label}
                    {choice.count !== undefined ? ` · ${choice.count} students` : ""}
                  </option>
                ))}
              </select>

              {!targetsLoading && selectedChoices.length === 0 && (
                <p className="text-[12px] text-[var(--sa-warning)]">
                  No registered {noticeForm.targetType.toLowerCase()} found for this institute. Add records in Academic Management or Batches & Classrooms first.
                </p>
              )}

              {noticeForm.targetId && (
                <div className="flex items-center gap-2 rounded-lg border border-[var(--sa-success)]/25 bg-[var(--sa-success-soft)] px-3 py-2 text-[12.5px] text-[var(--sa-success)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Addressed to:{" "}
                    <strong>
                      {selectedChoices.find((x) => x.id === noticeForm.targetId)?.label}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="notice-publish-at" className={labelClass}>
              Publish date{" "}
              <span className="font-normal text-[var(--sa-text-muted)]">
                (optional · defaults to now)
              </span>
            </label>
            <input
              id="notice-publish-at"
              type="datetime-local"
              value={noticeForm.publish_at}
              onChange={(e) =>
                setNoticeForm({ ...noticeForm, publish_at: e.target.value })
              }
              className={`${inputClass} sa-num`}
            />
          </div>
        </form>
      </AdaptiveSheet>

      {/* Event Composer AdaptiveSheet */}
      <AdaptiveSheet
        open={eventModal}
        onClose={() => setEventModal(false)}
        title={editingEvent ? "Edit Event" : "Publish Event"}
        subtitle="Published events also appear automatically on the Notice Board."
        width="sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton variant="secondary" onClick={() => setEventModal(false)}>
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="sa-event-form"
              variant="primary"
              loading={saving}
              icon={<CalendarDays className="h-3.5 w-3.5" />}
            >
              {editingEvent ? "Save Event" : "Publish Event"}
            </ActionButton>
          </div>
        }
      >
        <form id="sa-event-form" onSubmit={saveEvent} className="space-y-4">
          <div>
            <label htmlFor="event-title" className={labelClass}>
              Event name
            </label>
            <input
              id="event-title"
              required
              maxLength={180}
              placeholder="e.g. Annual Sports Day"
              value={eventForm.title}
              onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="event-date" className={labelClass}>
              Event date
            </label>
            <input
              id="event-date"
              required
              type="date"
              value={eventForm.date}
              onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
              className={`${inputClass} sa-num`}
            />
          </div>

          <div>
            <label htmlFor="event-location" className={labelClass}>
              Location{" "}
              <span className="font-normal text-[var(--sa-text-muted)]">(optional)</span>
            </label>
            <input
              id="event-location"
              placeholder="e.g. Main auditorium"
              value={eventForm.location}
              onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="event-description" className={labelClass}>
              Event details{" "}
              <span className="font-normal text-[var(--sa-text-muted)]">(optional)</span>
            </label>
            <textarea
              id="event-description"
              rows={3}
              placeholder="Add event information..."
              value={eventForm.description}
              onChange={(e) =>
                setEventForm({ ...eventForm, description: e.target.value })
              }
              className={textareaClass}
            />
          </div>
        </form>
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}
