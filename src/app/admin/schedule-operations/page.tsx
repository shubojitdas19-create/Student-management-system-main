"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Layers,
  LayoutDashboard,
  ListTodo,
  MapPin,
  Pencil,
  Plus,
  Table2,
  Trash2,
  User,
  Users,
} from "lucide-react";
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

type Section = "overview" | "calendar" | "timetable" | "tasks" | "resources";
type ScheduleStatus = "Scheduled" | "In Progress" | "Completed" | "Cancelled";
type TaskPriority = "Low" | "Medium" | "High";
type TaskStatus = "Pending" | "In Progress" | "Completed";
type ResourceStatus = "Available" | "In Use" | "Maintenance";

type Schedule = {
  id: string;
  title: string;
  category: string;
  date: string;
  start: string;
  end: string;
  room: string;
  assigned: string;
  status: ScheduleStatus;
  notes: string;
};

type Task = {
  id: string;
  title: string;
  department: string;
  due: string;
  priority: TaskPriority;
  assigned: string;
  status: TaskStatus;
};

type Resource = {
  id: string;
  name: string;
  type: string;
  capacity: number;
  location: string;
  status: ResourceStatus;
  className: string;
  batchId: string;
  batchName: string;
};

type RegisteredBatch = {
  id?: string;
  batchId?: string;
  batchName?: string;
  name?: string;
  className?: string;
  course?: string;
};

const dateToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

const dateLabel = (v: string) =>
  v
    ? new Date(`${v}T00:00:00`).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

function scheduleTone(
  status: ScheduleStatus
): "info" | "warning" | "success" | "danger" {
  if (status === "Completed") return "success";
  if (status === "In Progress") return "warning";
  if (status === "Cancelled") return "danger";
  return "info";
}

function priorityTone(priority: TaskPriority): "danger" | "warning" | "neutral" {
  if (priority === "High") return "danger";
  if (priority === "Medium") return "warning";
  return "neutral";
}

function resourceTone(status: ResourceStatus): "success" | "info" | "warning" {
  if (status === "Available") return "success";
  if (status === "In Use") return "info";
  return "warning";
}

const inputClass =
  "h-[42px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const textareaClass =
  "w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2.5 text-[13.5px] leading-relaxed text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";

const labelClass =
  "block text-[12px] font-semibold text-[var(--sa-text-secondary)] mb-1.5";

export default function ScheduleOperationsPage() {
  const toast = useAdminToast();
  const confirm = useAdminConfirm();

  const [section, setSection] = useState<Section>("overview");
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [registeredBatches, setRegisteredBatches] = useState<RegisteredBatch[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Calendar & Filters
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [selected, setSelected] = useState(dateToday());
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"All" | ScheduleStatus>("All");

  // Task & Resource filters
  const [taskQuery, setTaskQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"All" | TaskPriority>("All");
  const [mobileTaskStage, setMobileTaskStage] = useState<TaskStatus>("Pending");
  const [resourceQuery, setResourceQuery] = useState("");
  const [resourceFilter, setResourceFilter] = useState<"All" | ResourceStatus>("All");

  // Adaptive Sheets
  const [modal, setModal] = useState<"schedule" | "task" | "resource" | null>(null);
  const [editId, setEditId] = useState<string | null>(null);

  const [s, setS] = useState<Schedule>({
    id: "",
    title: "",
    category: "Class",
    date: dateToday(),
    start: "09:00",
    end: "10:00",
    room: "",
    assigned: "",
    status: "Scheduled",
    notes: "",
  });

  const [t, setT] = useState<Task>({
    id: "",
    title: "",
    department: "Academic",
    due: dateToday(),
    priority: "Medium",
    assigned: "",
    status: "Pending",
  });

  const [r, setR] = useState<Resource>({
    id: "",
    name: "",
    type: "Classroom",
    capacity: 30,
    location: "",
    status: "Available",
    className: "",
    batchId: "",
    batchName: "",
  });

  const loadOperations = useCallback(async () => {
    try {
      const [opsRes, batchesRes] = await Promise.all([
        fetch("/api/admin/operations", { cache: "no-store" }),
        fetch("/api/admin/batches", { cache: "no-store" }),
      ]);
      const opsJson = await opsRes.json();
      if (!opsRes.ok) {
        throw new Error(opsJson?.error || "Failed to load operations.");
      }
      setSchedules((opsJson.schedules || []) as Schedule[]);
      setTasks((opsJson.tasks || []) as Task[]);
      setResources((opsJson.resources || []) as Resource[]);

      if (batchesRes.ok) {
        const batchesJson = await batchesRes.json();
        const mapped = ((batchesJson.batches || []) as Record<string, unknown>[]).map((b) => ({
          id: String(b.id).startsWith("BAT-") ? String(b.id) : `BAT-${b.id}`,
          batchId: String(b.id).startsWith("BAT-") ? String(b.id) : `BAT-${b.id}`,
          batchName: String(b.name || b.batchName || ""),
          name: String(b.name || b.batchName || ""),
          className: String(b.class_name || b.className || ""),
          course: String(b.course || ""),
        }));
        setRegisteredBatches(mapped);
      }
    } catch (error) {
      toast.error(
        "Load failed",
        error instanceof Error ? error.message : "Unable to load schedule & operations."
      );
    } finally {
      setLoaded(true);
    }
  }, [toast]);

  useEffect(() => {
    void loadOperations();
  }, [loadOperations]);

  const todayIso = dateToday();

  const todayItems = useMemo(
    () =>
      schedules
        .filter((x) => x.date === todayIso)
        .sort((a, b) => a.start.localeCompare(b.start)),
    [schedules, todayIso]
  );

  const openTasks = useMemo(() => {
    const rank: Record<TaskPriority, number> = { High: 0, Medium: 1, Low: 2 };
    return tasks
      .filter((x) => x.status !== "Completed")
      .sort((a, b) => rank[a.priority] - rank[b.priority] || a.due.localeCompare(b.due));
  }, [tasks]);

  const availableResourcesCount = useMemo(
    () => resources.filter((x) => x.status === "Available").length,
    [resources]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return schedules
      .filter(
        (x) =>
          (!q ||
            `${x.title} ${x.category} ${x.room} ${x.assigned}`
              .toLowerCase()
              .includes(q)) &&
          (filter === "All" || x.status === filter)
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  }, [schedules, query, filter]);

  const selectedItems = useMemo(
    () =>
      schedules
        .filter((x) => x.date === selected)
        .sort((a, b) => a.start.localeCompare(b.start)),
    [schedules, selected]
  );

  const filteredTasks = useMemo(() => {
    const q = taskQuery.trim().toLowerCase();
    return tasks.filter(
      (x) =>
        (!q ||
          `${x.title} ${x.department} ${x.assigned}`.toLowerCase().includes(q)) &&
        (priorityFilter === "All" || x.priority === priorityFilter)
    );
  }, [tasks, taskQuery, priorityFilter]);

  const filteredResources = useMemo(() => {
    const q = resourceQuery.trim().toLowerCase();
    return resources.filter(
      (x) =>
        (!q ||
          `${x.name} ${x.type} ${x.location} ${x.className} ${x.batchName}`
            .toLowerCase()
            .includes(q)) &&
        (resourceFilter === "All" || x.status === resourceFilter)
    );
  }, [resources, resourceQuery, resourceFilter]);

  const registeredClasses = useMemo(
    () =>
      Array.from(
        new Set(
          registeredBatches
            .map((b) => (b.className || b.course || "").trim())
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b)),
    [registeredBatches]
  );

  const batchesForSelectedClass = useMemo(
    () =>
      registeredBatches.filter(
        (b) => !r.className || (b.className || b.course || "").trim() === r.className
      ),
    [registeredBatches, r.className]
  );

  const monthTitle = month.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const blanks = new Date(month.getFullYear(), month.getMonth(), 1).getDay();

  const dateFor = (day: number) =>
    `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}-${String(
      day
    ).padStart(2, "0")}`;

  const schedulesByDate = useMemo(() => {
    const map = new Map<string, Schedule[]>();
    schedules.forEach((item) => {
      const list = map.get(item.date) || [];
      list.push(item);
      map.set(item.date, list);
    });
    map.forEach((list) => list.sort((a, b) => a.start.localeCompare(b.start)));
    return map;
  }, [schedules]);

  // Modal openers
  const beginSchedule = (item?: Schedule, presetDate?: string) => {
    setEditId(item?.id ?? null);
    setS(
      item
        ? { ...item }
        : {
            id: "",
            title: "",
            category: "Class",
            date: presetDate || selected || todayIso,
            start: "09:00",
            end: "10:00",
            room: "",
            assigned: "",
            status: "Scheduled",
            notes: "",
          }
    );
    setModal("schedule");
  };

  const beginTask = (item?: Task) => {
    setEditId(item?.id ?? null);
    setT(
      item
        ? { ...item }
        : {
            id: "",
            title: "",
            department: "Academic",
            due: todayIso,
            priority: "Medium",
            assigned: "",
            status: "Pending",
          }
    );
    setModal("task");
  };

  const beginResource = (item?: Resource) => {
    setEditId(item?.id ?? null);
    setR(
      item
        ? {
            ...item,
            className: item.className ?? "",
            batchId: item.batchId ?? "",
            batchName: item.batchName ?? "",
          }
        : {
            id: "",
            name: "",
            type: "Classroom",
            capacity: 30,
            location: "",
            status: "Available",
            className: "",
            batchId: "",
            batchName: "",
          }
    );
    setModal("resource");
  };

  // Save handlers
  const saveSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (s.end <= s.start) {
      toast.error("Invalid time range", "End time must be later than start time.");
      return;
    }
    try {
      const response = await fetch("/api/admin/operations", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...s,
          id: editId ?? undefined,
          kind: "schedule",
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to save schedule.");
      }

      await loadOperations();
      setSelected(s.date);
      const chosen = new Date(`${s.date}T00:00:00`);
      setMonth(new Date(chosen.getFullYear(), chosen.getMonth(), 1));
      setModal(null);
      toast.success(
        editId ? "Schedule updated" : "Schedule created",
        `${s.title} · ${dateLabel(s.date)} (${s.start}–${s.end})`
      );
      setEditId(null);
    } catch (error) {
      toast.error(
        "Save failed",
        error instanceof Error ? error.message : "Failed to save schedule."
      );
    }
  };

  const saveTask = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch("/api/admin/operations", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...t,
          id: editId ?? undefined,
          kind: "task",
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to save task.");
      }

      await loadOperations();
      setModal(null);
      toast.success(editId ? "Task updated" : "Task created", t.title);
      setEditId(null);
    } catch (error) {
      toast.error(
        "Save failed",
        error instanceof Error ? error.message : "Failed to save task."
      );
    }
  };

  const saveResource = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch("/api/admin/operations", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...r,
          id: editId ?? undefined,
          kind: "resource",
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to save resource.");
      }

      await loadOperations();
      setModal(null);
      toast.success(editId ? "Resource updated" : "Resource added", r.name);
      setEditId(null);
    } catch (error) {
      toast.error(
        "Save failed",
        error instanceof Error ? error.message : "Failed to save resource."
      );
    }
  };

  const updateTaskStatus = async (task: Task, nextStatus: TaskStatus) => {
    try {
      const response = await fetch("/api/admin/operations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...task,
          status: nextStatus,
          kind: "task",
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to update task.");
      }
      setTasks((old) =>
        old.map((y) => (y.id === task.id ? { ...y, status: nextStatus } : y))
      );
      toast.success(
        nextStatus === "Completed" ? "Task completed" : "Task stage updated",
        nextStatus === "Completed" ? task.title : `${task.title} → ${nextStatus}`
      );
    } catch (error) {
      toast.error(
        "Update failed",
        error instanceof Error ? error.message : "Failed to update task."
      );
    }
  };

  const updateScheduleStatus = async (
    schedule: Schedule,
    nextStatus: ScheduleStatus
  ) => {
    try {
      const response = await fetch("/api/admin/operations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...schedule,
          status: nextStatus,
          kind: "schedule",
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to update schedule.");
      }
      setSchedules((old) =>
        old.map((y) =>
          y.id === schedule.id ? { ...y, status: nextStatus } : y
        )
      );
      toast.success("Schedule status updated", `${schedule.title} → ${nextStatus}`);
    } catch (error) {
      toast.error(
        "Update failed",
        error instanceof Error ? error.message : "Failed to update schedule."
      );
    }
  };

  const remove = async (
    kind: "schedule" | "task" | "resource",
    key: string,
    title: string
  ) => {
    const label =
      kind === "schedule" ? "schedule" : kind === "task" ? "task" : "resource";
    const ok = await confirm({
      title: `Delete ${label}?`,
      description: `Permanently remove "${title}" from operations records.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;

    try {
      const response = await fetch(
        `/api/admin/operations?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(key)}`,
        { method: "DELETE" }
      );
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to delete item.");
      }
      await loadOperations();
      toast.success(`${label.charAt(0).toUpperCase() + label.slice(1)} deleted`);
    } catch (error) {
      toast.error(
        "Delete failed",
        error instanceof Error ? error.message : "Failed to delete item."
      );
    }
  };

  const primaryAction =
    section === "tasks" ? (
      <ActionButton
        variant="primary"
        icon={<Plus className="h-4 w-4" />}
        onClick={() => beginTask()}
      >
        Add Task
      </ActionButton>
    ) : section === "resources" ? (
      <ActionButton
        variant="primary"
        icon={<Plus className="h-4 w-4" />}
        onClick={() => beginResource()}
      >
        Add Resource
      </ActionButton>
    ) : (
      <ActionButton
        variant="primary"
        icon={<Plus className="h-4 w-4" />}
        onClick={() => beginSchedule()}
      >
        Add Schedule
      </ActionButton>
    );

  const shortcutCards: {
    key: Section;
    label: string;
    desc: string;
    icon: React.ReactNode;
    meta: string;
  }[] = [
    {
      key: "calendar",
      label: "Schedule Calendar",
      desc: "Plan classes, meetings, and reviews",
      icon: <CalendarDays className="h-4 w-4" />,
      meta: `${schedules.length} entries`,
    },
    {
      key: "timetable",
      label: "Class & Staff Timetable",
      desc: "Filter full daily & faculty roster",
      icon: <Table2 className="h-4 w-4" />,
      meta: `${todayItems.length} today`,
    },
    {
      key: "tasks",
      label: "Operational Tasks",
      desc: "Assign follow-ups across departments",
      icon: <ListTodo className="h-4 w-4" />,
      meta: `${openTasks.length} open`,
    },
    {
      key: "resources",
      label: "Rooms & Resources",
      desc: "Track classrooms, studios, and capacity",
      icon: <Building2 className="h-4 w-4" />,
      meta: `${availableResourcesCount}/${resources.length} free`,
    },
  ];

  const renderTaskCard = (x: Task) => (
    <article
      key={x.id}
      className="flex flex-col gap-2.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-3.5 transition-colors hover:border-[var(--sa-border-strong)]"
    >
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-[14px] font-semibold leading-snug text-[var(--sa-text)]">
          {x.title}
        </h4>
        <StatusIndicator label={x.priority} tone={priorityTone(x.priority)} />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--sa-text-muted)]">
        <span className="font-medium text-[var(--sa-text-secondary)]">
          {x.department}
        </span>
        <span className="sa-num">Due {dateLabel(x.due)}</span>
        <span className="inline-flex items-center gap-1">
          <User className="h-3 w-3" />
          {x.assigned || "Unassigned"}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--sa-border)] pt-2.5">
        <select
          aria-label={`Change status for ${x.title}`}
          value={x.status}
          onChange={(e) => {
            const nextStatus = e.target.value as TaskStatus;
            void updateTaskStatus(x, nextStatus);
          }}
          className="h-9 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--sa-text)] outline-none focus:border-[var(--sa-accent)] md:h-8"
        >
          <option value="Pending">Pending</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => beginTask(x)}
            aria-label={`Edit ${x.title}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] md:h-8 md:w-8"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void remove("task", x.id, x.title)}
            aria-label={`Delete ${x.title}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-muted)] transition-colors hover:border-[var(--sa-danger)]/40 hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)] md:h-8 md:w-8"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Schedule & Operations"
        subtitle="Plan academic schedules, coordinate daily operations, manage tasks, and track institutional facilities."
        actions={
          <>
            {section === "overview" && (
              <ActionButton
                variant="secondary"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => beginTask()}
              >
                New Task
              </ActionButton>
            )}
            {primaryAction}
          </>
        }
      />

      <KpiStrip
        columns={4}
        items={[
          {
            id: "today",
            label: "Today's Schedules",
            value: todayItems.length,
            hint: `Planned for ${dateLabel(todayIso)}`,
            icon: <CalendarDays className="h-4 w-4" />,
            tone: "accent",
          },
          {
            id: "tasks",
            label: "Open Tasks",
            value: openTasks.length,
            hint: `${tasks.length - openTasks.length} completed`,
            icon: <CheckSquare className="h-4 w-4" />,
            tone: openTasks.length > 0 ? "warning" : "success",
          },
          {
            id: "resources",
            label: "Available Spaces",
            value: `${availableResourcesCount}/${resources.length}`,
            hint: "Rooms and shared facilities",
            icon: <Building2 className="h-4 w-4" />,
            tone: "success",
          },
          {
            id: "total",
            label: "Total Schedules",
            value: schedules.length,
            hint: "All recorded activities",
            icon: <Clock className="h-4 w-4" />,
          },
        ]}
      />

      <UnderlineTabs<Section>
        layoutId="sa-schedule-ops-tabs"
        active={section}
        onChange={setSection}
        tabs={[
          {
            id: "overview",
            label: "Overview",
            icon: <LayoutDashboard className="h-4 w-4" />,
          },
          {
            id: "calendar",
            label: "Calendar",
            count: schedules.length,
            icon: <CalendarDays className="h-4 w-4" />,
          },
          {
            id: "timetable",
            label: "Timetable",
            count: schedules.length,
            icon: <Table2 className="h-4 w-4" />,
          },
          {
            id: "tasks",
            label: "Task Manager",
            count: openTasks.length,
            icon: <ListTodo className="h-4 w-4" />,
          },
          {
            id: "resources",
            label: "Rooms & Resources",
            count: resources.length,
            icon: <Building2 className="h-4 w-4" />,
          },
        ]}
      />

      {!loaded ? (
        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
          <div className="sa-skeleton h-56 rounded-xl" />
          <div className="sa-skeleton h-56 rounded-xl" />
        </div>
      ) : (
        <AdminTabPanel tabKey={section} className="flex flex-1 flex-col">
          {/* ==============================================================
              TAB 1: OVERVIEW
             ============================================================== */}
          {section === "overview" && (
            <div className="flex flex-1 flex-col">
              <div className="grid flex-1 grid-cols-1 border-b border-[var(--sa-border)] lg:grid-cols-[1.15fr_1fr]">
                {/* Today's Daily Schedule */}
                <section className="flex flex-col border-b border-[var(--sa-border)] bg-[var(--sa-surface)] lg:border-b-0 lg:border-r">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--sa-border)] px-4 py-3.5 md:px-5">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[var(--sa-text)]">
                        Daily Schedule
                      </h2>
                      <p className="sa-num text-[12px] text-[var(--sa-text-muted)]">
                        {dateLabel(todayIso)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection("calendar")}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-md border-0 bg-transparent px-2 text-[12.5px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                    >
                      Open calendar
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {todayItems.length === 0 ? (
                    <EmptyState
                      icon={<CalendarDays className="h-5 w-5" />}
                      title="No schedules for today"
                      description="Plan a class, faculty meeting, or operational review for today."
                      action={
                        <ActionButton
                          variant="primary"
                          icon={<Plus className="h-4 w-4" />}
                          onClick={() => beginSchedule(undefined, todayIso)}
                        >
                          Add First Schedule
                        </ActionButton>
                      }
                    />
                  ) : (
                    <div className="divide-y divide-[var(--sa-border)]">
                      {todayItems.map((x) => (
                        <div
                          key={x.id}
                          className="flex items-start gap-3.5 px-4 py-3.5 transition-colors hover:bg-[var(--sa-surface-hover)] md:px-5"
                        >
                          <div className="flex w-[64px] shrink-0 flex-col rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2 py-1.5 text-center">
                            <span className="sa-num text-[12.5px] font-bold text-[var(--sa-text)]">
                              {x.start}
                            </span>
                            <span className="sa-num text-[10.5px] text-[var(--sa-text-muted)]">
                              {x.end}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="truncate text-[14px] font-semibold text-[var(--sa-text)]">
                                {x.title}
                              </h3>
                              <StatusIndicator
                                label={x.status}
                                tone={scheduleTone(x.status)}
                              />
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--sa-text-muted)]">
                              <span className="font-medium text-[var(--sa-text-secondary)]">
                                {x.category}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {x.room || "No room"}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {x.assigned || "Unassigned"}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => beginSchedule(x)}
                            aria-label={`Edit ${x.title}`}
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Priority Tasks */}
                <section className="flex flex-col bg-[var(--sa-surface)]">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--sa-border)] px-4 py-3.5 md:px-5">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[var(--sa-text)]">
                        Priority Tasks
                      </h2>
                      <p className="text-[12px] text-[var(--sa-text-muted)]">
                        Operational follow-ups requiring attention
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection("tasks")}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-md border-0 bg-transparent px-2 text-[12.5px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                    >
                      View all
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {openTasks.length === 0 ? (
                    <EmptyState
                      icon={<CheckSquare className="h-5 w-5" />}
                      title="All tasks completed"
                      description="You have no pending operational follow-ups right now."
                      action={
                        <ActionButton
                          variant="secondary"
                          icon={<Plus className="h-3.5 w-3.5" />}
                          onClick={() => beginTask()}
                        >
                          Create Operational Task
                        </ActionButton>
                      }
                    />
                  ) : (
                    <>
                      <div className="flex-1 divide-y divide-[var(--sa-border)]">
                        {openTasks.slice(0, 5).map((x) => (
                          <div
                            key={x.id}
                            className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--sa-surface-hover)] md:px-5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-[14px] font-semibold text-[var(--sa-text)]">
                                  {x.title}
                                </span>
                                <StatusIndicator
                                  label={x.priority}
                                  tone={priorityTone(x.priority)}
                                />
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 text-[12px] text-[var(--sa-text-muted)]">
                                <span>{x.department}</span>
                                <span>·</span>
                                <span className="sa-num">Due {dateLabel(x.due)}</span>
                                {x.assigned && (
                                  <>
                                    <span>·</span>
                                    <span>{x.assigned}</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              title="Mark task completed"
                              aria-label={`Mark ${x.title} completed`}
                              onClick={() => {
                                void updateTaskStatus(x, "Completed");
                              }}
                              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-secondary)] transition-colors hover:border-[var(--sa-success)]/40 hover:bg-[var(--sa-success-soft)] hover:text-[var(--sa-success)] md:h-9 md:w-9"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="border-t border-[var(--sa-border)] p-3.5 md:px-5">
                        <ActionButton
                          variant="secondary"
                          icon={<Plus className="h-3.5 w-3.5" />}
                          onClick={() => beginTask()}
                          className="w-full"
                        >
                          Create Operational Task
                        </ActionButton>
                      </div>
                    </>
                  )}
                </section>
              </div>

              {/* Workspace Quick Access Bar */}
              <section className="grid grid-cols-1 divide-y divide-[var(--sa-border)] bg-[var(--sa-canvas)] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
                {shortcutCards.map((card) => (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => setSection(card.key)}
                    className="group flex items-center justify-between gap-3 border-0 border-b border-r border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-4 text-left transition-colors hover:bg-[var(--sa-surface-hover)] md:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-text-secondary)] transition-colors group-hover:text-[var(--sa-accent)]">
                        {card.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                          {card.label}
                        </div>
                        <div className="truncate text-[12px] text-[var(--sa-text-muted)]">
                          {card.desc}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="sa-num text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                        {card.meta}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--sa-text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--sa-accent)]" />
                    </div>
                  </button>
                ))}
              </section>
            </div>
          )}

          {/* ==============================================================
              TAB 2: CALENDAR
             ============================================================== */}
          {section === "calendar" && (
            <div className="flex flex-1 flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3 md:px-5">
                <div>
                  <h2 className="text-[16px] font-semibold tracking-tight text-[var(--sa-text)]">
                    {monthTitle}
                  </h2>
                  <p className="text-[12px] text-[var(--sa-text-muted)]">
                    Select any date to inspect or add classes, meetings, and operational activities.
                  </p>
                </div>
                <div className="inline-flex items-center overflow-hidden rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)]">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
                    }
                    className="flex h-10 w-10 items-center justify-center border-0 border-r border-[var(--sa-border)] bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] md:h-[34px] md:w-[34px]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                      setSelected(todayIso);
                    }}
                    className="h-10 border-0 border-r border-[var(--sa-border)] bg-transparent px-3.5 text-[12.5px] font-medium text-[var(--sa-text)] transition-colors hover:bg-[var(--sa-surface-hover)] md:h-[34px]"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() =>
                      setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
                    }
                    className="flex h-10 w-10 items-center justify-center border-0 bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] md:h-[34px] md:w-[34px]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid flex-1 grid-cols-1 xl:grid-cols-[1fr_390px]">
                {/* Full-Width 7-Column Calendar Grid */}
                <div className="border-b border-[var(--sa-border)] bg-[var(--sa-surface)] xl:border-b-0 xl:border-r">
                  <div className="grid grid-cols-7 border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                      <div
                        key={d}
                        className="px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)] md:px-3 md:text-left"
                      >
                        {d}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7">
                    {Array.from({ length: blanks }, (_, i) => (
                      <div
                        key={`blank-${i}`}
                        className="min-h-[54px] border-b border-r border-[var(--sa-border)] bg-[var(--sa-canvas)]/50 md:min-h-[100px]"
                      />
                    ))}
                    {Array.from({ length: days }, (_, i) => {
                      const day = i + 1;
                      const dt = dateFor(day);
                      const dayEvents = schedulesByDate.get(dt) || [];
                      const isSelected = selected === dt;
                      const isToday = dt === todayIso;

                      return (
                        <button
                          key={dt}
                          type="button"
                          onClick={() => setSelected(dt)}
                          className={`flex min-h-[54px] flex-col items-center justify-start gap-1 border-0 border-b border-r border-[var(--sa-border)] p-1.5 text-left transition-colors md:min-h-[100px] md:items-stretch md:p-2 ${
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

                          {/* Desktop compact schedule chips */}
                          <div className="hidden w-full flex-col gap-1 md:flex">
                            {dayEvents.slice(0, 2).map((ev) => (
                              <span
                                key={ev.id}
                                className="truncate rounded border border-[var(--sa-accent)]/20 bg-[var(--sa-accent-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--sa-accent)]"
                              >
                                <span className="sa-num mr-1 opacity-80">{ev.start}</span>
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
                      <h3 className="sa-num truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                        {dateLabel(selected)}
                      </h3>
                    </div>
                    <ActionButton
                      variant="primary"
                      icon={<Plus className="h-3.5 w-3.5" />}
                      onClick={() => beginSchedule(undefined, selected)}
                    >
                      Add
                    </ActionButton>
                  </div>

                  <div className="flex-1 divide-y divide-[var(--sa-border)]">
                    {selectedItems.length === 0 ? (
                      <EmptyState
                        icon={<CalendarDays className="h-5 w-5" />}
                        title="No activities on this date"
                        description="Schedule a class, meeting, exam, or review for this date."
                        action={
                          <ActionButton
                            variant="secondary"
                            icon={<Plus className="h-3.5 w-3.5" />}
                            onClick={() => beginSchedule(undefined, selected)}
                          >
                            Add to This Date
                          </ActionButton>
                        }
                      />
                    ) : (
                      selectedItems.map((x) => (
                        <article
                          key={x.id}
                          className="space-y-2.5 bg-[var(--sa-surface)] p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="sa-num text-[11.5px] font-semibold text-[var(--sa-accent)]">
                                {x.start} – {x.end} · {x.category}
                              </div>
                              <h4 className="mt-0.5 text-[14px] font-semibold text-[var(--sa-text)]">
                                {x.title}
                              </h4>
                            </div>
                            <StatusIndicator
                              label={x.status}
                              tone={scheduleTone(x.status)}
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--sa-text-secondary)]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                              {x.room || "No location"}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                              {x.assigned || "Unassigned"}
                            </span>
                          </div>

                          {x.notes && (
                            <p className="text-[12.5px] leading-relaxed text-[var(--sa-text-muted)]">
                              {x.notes}
                            </p>
                          )}

                          <div className="flex items-center justify-between gap-2 border-t border-[var(--sa-border)] pt-2.5">
                            <select
                              aria-label={`Change status for ${x.title}`}
                              value={x.status}
                              onChange={(e) => {
                                const next = e.target.value as ScheduleStatus;
                                void updateScheduleStatus(x, next);
                              }}
                              className="h-9 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--sa-text)] outline-none focus:border-[var(--sa-accent)] md:h-8"
                            >
                              <option value="Scheduled">Scheduled</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Completed">Completed</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>

                            <div className="flex items-center gap-1.5">
                              <ActionButton
                                variant="secondary"
                                icon={<Pencil className="h-3.5 w-3.5" />}
                                onClick={() => beginSchedule(x)}
                              >
                                Edit
                              </ActionButton>
                              <button
                                type="button"
                                onClick={() => void remove("schedule", x.id, x.title)}
                                aria-label={`Delete ${x.title}`}
                                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-text-muted)] transition-colors hover:border-[var(--sa-danger)]/40 hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)] md:h-[34px] md:w-[34px]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </aside>
              </div>
            </div>
          )}

          {/* ==============================================================
              TAB 3: TIMETABLE
             ============================================================== */}
          {section === "timetable" && (
            <div className="flex flex-1 flex-col">
              <FilterBar
                search={query}
                onSearchChange={setQuery}
                searchPlaceholder="Search class, faculty, room, or category..."
                filters={
                  <SegmentedTabs<"All" | ScheduleStatus>
                    layoutId="sa-timetable-status-filter"
                    value={filter}
                    onChange={setFilter}
                    options={[
                      { id: "All", label: "All", count: schedules.length },
                      {
                        id: "Scheduled",
                        label: "Scheduled",
                        count: schedules.filter((x) => x.status === "Scheduled").length,
                      },
                      {
                        id: "In Progress",
                        label: "In Progress",
                        count: schedules.filter((x) => x.status === "In Progress").length,
                      },
                      {
                        id: "Completed",
                        label: "Completed",
                        count: schedules.filter((x) => x.status === "Completed").length,
                      },
                      {
                        id: "Cancelled",
                        label: "Cancelled",
                        count: schedules.filter((x) => x.status === "Cancelled").length,
                      },
                    ]}
                  />
                }
                rightSlot={
                  <span className="sa-num">
                    {visible.length} {visible.length === 1 ? "entry" : "entries"}
                  </span>
                }
              />

              <div className="flex-1 bg-[var(--sa-surface)]">
                {visible.length === 0 ? (
                  <EmptyState
                    icon={<Table2 className="h-5 w-5" />}
                    title="No timetable entries found"
                    description={
                      query || filter !== "All"
                        ? "Try adjusting your search or status filter."
                        : "Add your first class, faculty session, or operational meeting."
                    }
                    action={
                      query || filter !== "All" ? (
                        <ActionButton
                          variant="secondary"
                          onClick={() => {
                            setQuery("");
                            setFilter("All");
                          }}
                        >
                          Clear Filters
                        </ActionButton>
                      ) : (
                        <ActionButton
                          variant="primary"
                          icon={<Plus className="h-4 w-4" />}
                          onClick={() => beginSchedule()}
                        >
                          Add Timetable Entry
                        </ActionButton>
                      )
                    }
                  />
                ) : (
                  <>
                    {/* Desktop Full-Width Hairline Table */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[11.5px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
                            <th className="px-5 py-3">Activity</th>
                            <th className="px-4 py-3">Date</th>
                            <th className="px-4 py-3">Time</th>
                            <th className="px-4 py-3">Category</th>
                            <th className="px-4 py-3">Room</th>
                            <th className="px-4 py-3">Assigned To</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-5 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
                          {visible.map((x) => (
                            <tr
                              key={x.id}
                              className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                            >
                              <td className="px-5 py-3.5">
                                <div className="font-semibold text-[var(--sa-text)]">
                                  {x.title}
                                </div>
                                {x.notes && (
                                  <div className="mt-0.5 max-w-[280px] truncate text-[12px] text-[var(--sa-text-muted)]">
                                    {x.notes}
                                  </div>
                                )}
                              </td>
                              <td className="sa-num whitespace-nowrap px-4 py-3.5 text-[var(--sa-text-secondary)]">
                                {dateLabel(x.date)}
                              </td>
                              <td className="sa-num whitespace-nowrap px-4 py-3.5 font-medium text-[var(--sa-text)]">
                                {x.start}–{x.end}
                              </td>
                              <td className="px-4 py-3.5 text-[var(--sa-text-secondary)]">
                                {x.category}
                              </td>
                              <td className="px-4 py-3.5 text-[var(--sa-text-secondary)]">
                                {x.room || "—"}
                              </td>
                              <td className="px-4 py-3.5 text-[var(--sa-text-secondary)]">
                                {x.assigned || "—"}
                              </td>
                              <td className="px-4 py-3.5">
                                <StatusIndicator
                                  label={x.status}
                                  tone={scheduleTone(x.status)}
                                />
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <ActionButton
                                    variant="secondary"
                                    icon={<Pencil className="h-3.5 w-3.5" />}
                                    onClick={() => beginSchedule(x)}
                                  >
                                    Edit
                                  </ActionButton>
                                  <button
                                    type="button"
                                    onClick={() => void remove("schedule", x.id, x.title)}
                                    aria-label={`Delete ${x.title}`}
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

                    {/* Mobile Full-Bleed Timetable Cards */}
                    <div className="divide-y divide-[var(--sa-border)] md:hidden">
                      {visible.map((x) => (
                        <article key={x.id} className="space-y-2.5 px-4 py-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">
                                {x.title}
                              </h3>
                              <div className="sa-num mt-0.5 text-[12px] font-medium text-[var(--sa-accent)]">
                                {dateLabel(x.date)} · {x.start}–{x.end}
                              </div>
                            </div>
                            <StatusIndicator
                              label={x.status}
                              tone={scheduleTone(x.status)}
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[var(--sa-text-secondary)]">
                            <span>{x.category}</span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                              {x.room || "No room"}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                              {x.assigned || "Unassigned"}
                            </span>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <ActionButton
                              variant="secondary"
                              icon={<Pencil className="h-3.5 w-3.5" />}
                              onClick={() => beginSchedule(x)}
                            >
                              Edit
                            </ActionButton>
                            <ActionButton
                              variant="ghost"
                              icon={<Trash2 className="h-3.5 w-3.5" />}
                              onClick={() => void remove("schedule", x.id, x.title)}
                              className="text-[var(--sa-danger)] hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                            >
                              Delete
                            </ActionButton>
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ==============================================================
              TAB 4: TASK MANAGER (3-COL KANBAN DESKTOP / SEGMENTED MOBILE)
             ============================================================== */}
          {section === "tasks" && (
            <div className="flex flex-1 flex-col">
              <FilterBar
                search={taskQuery}
                onSearchChange={setTaskQuery}
                searchPlaceholder="Search tasks, department, or assignee..."
                filters={
                  <SegmentedTabs<"All" | TaskPriority>
                    layoutId="sa-task-priority-filter"
                    value={priorityFilter}
                    onChange={setPriorityFilter}
                    options={[
                      { id: "All", label: "All Priorities", count: tasks.length },
                      {
                        id: "High",
                        label: "High",
                        count: tasks.filter((x) => x.priority === "High").length,
                      },
                      {
                        id: "Medium",
                        label: "Medium",
                        count: tasks.filter((x) => x.priority === "Medium").length,
                      },
                      {
                        id: "Low",
                        label: "Low",
                        count: tasks.filter((x) => x.priority === "Low").length,
                      },
                    ]}
                  />
                }
                rightSlot={
                  <span className="sa-num">
                    {filteredTasks.length}{" "}
                    {filteredTasks.length === 1 ? "task" : "tasks"}
                  </span>
                }
              />

              {/* Mobile Stage Switcher */}
              <div className="border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-2.5 lg:hidden">
                <SegmentedTabs<TaskStatus>
                  layoutId="sa-mobile-task-stage"
                  value={mobileTaskStage}
                  onChange={setMobileTaskStage}
                  options={[
                    {
                      id: "Pending",
                      label: "Pending",
                      count: filteredTasks.filter((x) => x.status === "Pending").length,
                    },
                    {
                      id: "In Progress",
                      label: "In Progress",
                      count: filteredTasks.filter((x) => x.status === "In Progress")
                        .length,
                    },
                    {
                      id: "Completed",
                      label: "Completed",
                      count: filteredTasks.filter((x) => x.status === "Completed").length,
                    },
                  ]}
                />
              </div>

              {/* Mobile Active Stage List */}
              <div className="flex flex-1 flex-col gap-3 bg-[var(--sa-canvas)] p-4 lg:hidden">
                {filteredTasks.filter((x) => x.status === mobileTaskStage).length === 0 ? (
                  <EmptyState
                    icon={<ListTodo className="h-5 w-5" />}
                    title={`No ${mobileTaskStage.toLowerCase()} tasks`}
                    description="Create a new operational task or switch stages above."
                    action={
                      <ActionButton
                        variant="primary"
                        icon={<Plus className="h-4 w-4" />}
                        onClick={() => beginTask()}
                      >
                        Add Task
                      </ActionButton>
                    }
                  />
                ) : (
                  filteredTasks
                    .filter((x) => x.status === mobileTaskStage)
                    .map(renderTaskCard)
                )}
              </div>

              {/* Desktop 3-Column Edge-to-Edge Kanban Board */}
              <div className="hidden flex-1 grid-cols-3 divide-x divide-[var(--sa-border)] bg-[var(--sa-canvas)] lg:grid">
                {(["Pending", "In Progress", "Completed"] as const).map((stage) => {
                  const stageTasks = filteredTasks.filter((x) => x.status === stage);
                  const stageTone =
                    stage === "Completed"
                      ? "success"
                      : stage === "In Progress"
                        ? "warning"
                        : "info";

                  return (
                    <section key={stage} className="flex flex-col">
                      <div className="flex items-center justify-between border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3">
                        <StatusIndicator label={stage} tone={stageTone} />
                        <span className="sa-num rounded-md border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--sa-text-secondary)]">
                          {stageTasks.length}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col gap-3 p-4">
                        {stageTasks.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-[var(--sa-border)] px-4 py-8 text-center text-[12.5px] text-[var(--sa-text-muted)]">
                            No tasks in {stage.toLowerCase()}.
                          </div>
                        ) : (
                          stageTasks.map(renderTaskCard)
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==============================================================
              TAB 5: ROOMS & RESOURCES
             ============================================================== */}
          {section === "resources" && (
            <div className="flex flex-1 flex-col">
              <FilterBar
                search={resourceQuery}
                onSearchChange={setResourceQuery}
                searchPlaceholder="Search room, type, location, class, or batch..."
                filters={
                  <SegmentedTabs<"All" | ResourceStatus>
                    layoutId="sa-resource-status-filter"
                    value={resourceFilter}
                    onChange={setResourceFilter}
                    options={[
                      { id: "All", label: "All", count: resources.length },
                      {
                        id: "Available",
                        label: "Available",
                        count: resources.filter((x) => x.status === "Available").length,
                      },
                      {
                        id: "In Use",
                        label: "In Use",
                        count: resources.filter((x) => x.status === "In Use").length,
                      },
                      {
                        id: "Maintenance",
                        label: "Maintenance",
                        count: resources.filter((x) => x.status === "Maintenance").length,
                      },
                    ]}
                  />
                }
                rightSlot={
                  <span className="sa-num">
                    {filteredResources.length}{" "}
                    {filteredResources.length === 1 ? "space" : "spaces"}
                  </span>
                }
              />

              <div className="flex-1 bg-[var(--sa-canvas)] p-4 md:p-5">
                {filteredResources.length === 0 ? (
                  <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)]">
                    <EmptyState
                      icon={<Building2 className="h-5 w-5" />}
                      title="No rooms or resources found"
                      description={
                        resourceQuery || resourceFilter !== "All"
                          ? "Try another search term or availability filter."
                          : "Add classrooms, studios, laboratories, or meeting rooms to manage institutional space."
                      }
                      action={
                        <ActionButton
                          variant="primary"
                          icon={<Plus className="h-4 w-4" />}
                          onClick={() => beginResource()}
                        >
                          Add Resource
                        </ActionButton>
                      }
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filteredResources.map((x) => (
                      <article
                        key={x.id}
                        className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-4 transition-colors hover:border-[var(--sa-border-strong)]"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-text-secondary)]">
                                <Building2 className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <h3 className="truncate text-[15px] font-semibold text-[var(--sa-text)]">
                                  {x.name}
                                </h3>
                                <p className="text-[12.5px] text-[var(--sa-text-muted)]">
                                  {x.type}
                                </p>
                              </div>
                            </div>
                            <StatusIndicator
                              label={x.status}
                              tone={resourceTone(x.status)}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2.5 text-[12.5px]">
                            <div>
                              <span className="block text-[11px] font-medium text-[var(--sa-text-muted)]">
                                Capacity
                              </span>
                              <span className="sa-num inline-flex items-center gap-1 font-semibold text-[var(--sa-text)]">
                                <Users className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                                {x.capacity} seats
                              </span>
                            </div>
                            <div>
                              <span className="block text-[11px] font-medium text-[var(--sa-text-muted)]">
                                Location
                              </span>
                              <span className="inline-flex max-w-full items-center gap-1 truncate font-medium text-[var(--sa-text)]">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)]" />
                                <span className="truncate">
                                  {x.location || "Not specified"}
                                </span>
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-[var(--sa-text-secondary)]">
                            {x.className && (
                              <span className="inline-flex items-center gap-1 font-medium">
                                <GraduationCap className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                                Class: {x.className}
                              </span>
                            )}
                            {x.batchName && (
                              <span className="inline-flex items-center gap-1 font-medium">
                                <Layers className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                                Batch: {x.batchName}
                              </span>
                            )}
                            {!x.className && !x.batchName && (
                              <span className="text-[var(--sa-text-muted)]">
                                Not assigned to a class or batch
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-[var(--sa-border)] pt-3">
                          <ActionButton
                            variant="secondary"
                            icon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() => beginResource(x)}
                          >
                            Edit
                          </ActionButton>
                          <ActionButton
                            variant="ghost"
                            icon={<Trash2 className="h-3.5 w-3.5" />}
                            onClick={() => void remove("resource", x.id, x.name)}
                            className="text-[var(--sa-danger)] hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                          >
                            Delete
                          </ActionButton>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </AdminTabPanel>
      )}

      {/* ====================================================================
          ADAPTIVE SHEET 1: SCHEDULE FORM
         ==================================================================== */}
      <AdaptiveSheet
        open={modal === "schedule"}
        onClose={() => setModal(null)}
        title={editId ? "Edit Schedule" : "Add Schedule"}
        subtitle="Plan a class, meeting, examination, or operational review."
        width="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton variant="secondary" onClick={() => setModal(null)}>
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="sa-ops-schedule-form"
              variant="primary"
              icon={<CalendarDays className="h-3.5 w-3.5" />}
            >
              {editId ? "Update Schedule" : "Save Schedule"}
            </ActionButton>
          </div>
        }
      >
        <form id="sa-ops-schedule-form" onSubmit={saveSchedule} className="space-y-4">
          <div>
            <label htmlFor="ops-sch-title" className={labelClass}>
              Activity / class name
            </label>
            <input
              id="ops-sch-title"
              required
              value={s.title}
              onChange={(e) => setS({ ...s, title: e.target.value })}
              placeholder="e.g. Primary III Drawing Class"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ops-sch-cat" className={labelClass}>
                Category
              </label>
              <select
                id="ops-sch-cat"
                value={s.category}
                onChange={(e) => setS({ ...s, category: e.target.value })}
                className={inputClass}
              >
                {["Class", "Meeting", "Exam", "Review", "Workshop", "Event", "Other"].map(
                  (opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label htmlFor="ops-sch-date" className={labelClass}>
                Date
              </label>
              <input
                id="ops-sch-date"
                type="date"
                required
                value={s.date}
                onChange={(e) => setS({ ...s, date: e.target.value })}
                className={`${inputClass} sa-num`}
              />
            </div>

            <div>
              <label htmlFor="ops-sch-start" className={labelClass}>
                Start time
              </label>
              <input
                id="ops-sch-start"
                type="time"
                required
                value={s.start}
                onChange={(e) => setS({ ...s, start: e.target.value })}
                className={`${inputClass} sa-num`}
              />
            </div>

            <div>
              <label htmlFor="ops-sch-end" className={labelClass}>
                End time
              </label>
              <input
                id="ops-sch-end"
                type="time"
                required
                value={s.end}
                onChange={(e) => setS({ ...s, end: e.target.value })}
                className={`${inputClass} sa-num`}
              />
            </div>

            <div>
              <label htmlFor="ops-sch-room" className={labelClass}>
                Room / Location
              </label>
              <input
                id="ops-sch-room"
                value={s.room}
                onChange={(e) => setS({ ...s, room: e.target.value })}
                placeholder="Room 01"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="ops-sch-assigned" className={labelClass}>
                Assigned faculty / staff
              </label>
              <input
                id="ops-sch-assigned"
                value={s.assigned}
                onChange={(e) => setS({ ...s, assigned: e.target.value })}
                placeholder="Name / department"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="ops-sch-status" className={labelClass}>
              Status
            </label>
            <select
              id="ops-sch-status"
              value={s.status}
              onChange={(e) =>
                setS({ ...s, status: e.target.value as ScheduleStatus })
              }
              className={inputClass}
            >
              <option value="Scheduled">Scheduled</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div>
            <label htmlFor="ops-sch-notes" className={labelClass}>
              Notes
            </label>
            <textarea
              id="ops-sch-notes"
              rows={3}
              value={s.notes}
              onChange={(e) => setS({ ...s, notes: e.target.value })}
              placeholder="Optional instructions or session details..."
              className={textareaClass}
            />
          </div>
        </form>
      </AdaptiveSheet>

      {/* ====================================================================
          ADAPTIVE SHEET 2: TASK FORM
         ==================================================================== */}
      <AdaptiveSheet
        open={modal === "task"}
        onClose={() => setModal(null)}
        title={editId ? "Edit Task" : "Create Operational Task"}
        subtitle="Assign a follow-up with due date and priority level."
        width="sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton variant="secondary" onClick={() => setModal(null)}>
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="sa-ops-task-form"
              variant="primary"
              icon={<CheckSquare className="h-3.5 w-3.5" />}
            >
              {editId ? "Update Task" : "Save Task"}
            </ActionButton>
          </div>
        }
      >
        <form id="sa-ops-task-form" onSubmit={saveTask} className="space-y-4">
          <div>
            <label htmlFor="ops-task-title" className={labelClass}>
              Task title
            </label>
            <input
              id="ops-task-title"
              required
              value={t.title}
              onChange={(e) => setT({ ...t, title: e.target.value })}
              placeholder="Enter task title"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ops-task-dept" className={labelClass}>
                Department / Category
              </label>
              <select
                id="ops-task-dept"
                value={t.department}
                onChange={(e) => setT({ ...t, department: e.target.value })}
                className={inputClass}
              >
                {[
                  "Academic",
                  "Administration",
                  "Staff",
                  "Finance",
                  "Facilities",
                  "Events",
                  "Other",
                ].map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ops-task-due" className={labelClass}>
                Due date
              </label>
              <input
                id="ops-task-due"
                type="date"
                required
                value={t.due}
                onChange={(e) => setT({ ...t, due: e.target.value })}
                className={`${inputClass} sa-num`}
              />
            </div>

            <div>
              <label htmlFor="ops-task-priority" className={labelClass}>
                Priority
              </label>
              <select
                id="ops-task-priority"
                value={t.priority}
                onChange={(e) =>
                  setT({ ...t, priority: e.target.value as TaskPriority })
                }
                className={inputClass}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>

            <div>
              <label htmlFor="ops-task-status" className={labelClass}>
                Status
              </label>
              <select
                id="ops-task-status"
                value={t.status}
                onChange={(e) => setT({ ...t, status: e.target.value as TaskStatus })}
                className={inputClass}
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ops-task-assigned" className={labelClass}>
              Assigned to
            </label>
            <input
              id="ops-task-assigned"
              value={t.assigned}
              onChange={(e) => setT({ ...t, assigned: e.target.value })}
              placeholder="Staff / department"
              className={inputClass}
            />
          </div>
        </form>
      </AdaptiveSheet>

      {/* ====================================================================
          ADAPTIVE SHEET 3: RESOURCE FORM
         ==================================================================== */}
      <AdaptiveSheet
        open={modal === "resource"}
        onClose={() => setModal(null)}
        title={editId ? "Edit Resource" : "Add Room or Resource"}
        subtitle="Configure capacity, location, and optional registered class or batch assignment."
        width="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton variant="secondary" onClick={() => setModal(null)}>
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="sa-ops-resource-form"
              variant="primary"
              icon={<Building2 className="h-3.5 w-3.5" />}
            >
              {editId ? "Update Resource" : "Save Resource"}
            </ActionButton>
          </div>
        }
      >
        <form id="sa-ops-resource-form" onSubmit={saveResource} className="space-y-4">
          <div>
            <label htmlFor="ops-res-name" className={labelClass}>
              Room / Resource name
            </label>
            <input
              id="ops-res-name"
              required
              value={r.name}
              onChange={(e) => setR({ ...r, name: e.target.value })}
              placeholder="e.g. Room 02"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ops-res-type" className={labelClass}>
                Resource type
              </label>
              <select
                id="ops-res-type"
                value={r.type}
                onChange={(e) => setR({ ...r, type: e.target.value })}
                className={inputClass}
              >
                {[
                  "Classroom",
                  "Studio",
                  "Meeting Room",
                  "Laboratory",
                  "Auditorium",
                  "Other",
                ].map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ops-res-cap" className={labelClass}>
                Capacity
              </label>
              <input
                id="ops-res-cap"
                type="number"
                min={1}
                required
                value={r.capacity}
                onChange={(e) => setR({ ...r, capacity: Number(e.target.value) })}
                className={`${inputClass} sa-num`}
              />
            </div>

            <div>
              <label htmlFor="ops-res-loc" className={labelClass}>
                Location
              </label>
              <input
                id="ops-res-loc"
                value={r.location}
                onChange={(e) => setR({ ...r, location: e.target.value })}
                placeholder="Floor / building"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="ops-res-status" className={labelClass}>
                Availability
              </label>
              <select
                id="ops-res-status"
                value={r.status}
                onChange={(e) =>
                  setR({ ...r, status: e.target.value as ResourceStatus })
                }
                className={inputClass}
              >
                <option value="Available">Available</option>
                <option value="In Use">In Use</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
              Academic Assignment
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="ops-res-class" className={labelClass}>
                  Registered class
                </label>
                <select
                  id="ops-res-class"
                  value={r.className}
                  onChange={(e) =>
                    setR({
                      ...r,
                      className: e.target.value,
                      batchId: "",
                      batchName: "",
                    })
                  }
                  className={inputClass}
                >
                  <option value="">No class assignment</option>
                  {registeredClasses.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[var(--sa-text-muted)]">
                  {registeredClasses.length
                    ? `${registeredClasses.length} registered class option(s)`
                    : "No registered classes found in registered batches."}
                </p>
              </div>

              <div>
                <label htmlFor="ops-res-batch" className={labelClass}>
                  Registered batch
                </label>
                <select
                  id="ops-res-batch"
                  value={r.batchId}
                  onChange={(e) => {
                    const selectedBatch = batchesForSelectedClass.find(
                      (b) => (b.id || b.batchId || b.batchName || b.name) === e.target.value
                    );
                    setR({
                      ...r,
                      batchId: e.target.value,
                      batchName: selectedBatch
                        ? selectedBatch.batchName || selectedBatch.name || ""
                        : "",
                    });
                  }}
                  className={inputClass}
                >
                  <option value="">No batch assignment</option>
                  {batchesForSelectedClass.map((b, index) => {
                    const batchKey =
                      b.id || b.batchId || b.batchName || b.name || String(index);
                    return (
                      <option key={batchKey} value={batchKey}>
                        {b.batchName || b.name || `Batch ${index + 1}`}
                      </option>
                    );
                  })}
                </select>
                <p className="mt-1 text-[11px] text-[var(--sa-text-muted)]">
                  {batchesForSelectedClass.length
                    ? `${batchesForSelectedClass.length} registered batch option(s)`
                    : "No registered batches found for this class."}
                </p>
              </div>
            </div>
          </div>
        </form>
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}
