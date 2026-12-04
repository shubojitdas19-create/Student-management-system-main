"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  GraduationCap,
  Link2,
  Mail,
  MessageSquare,
  Phone,
  PhoneCall,
  RefreshCw,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";

import {
  convertEnquiryToStudent,
  createAdmissionEnquiry,
  loadAdmissionBatches,
  loadAdmissionEnquiries,
  updateEnquiryStatus,
} from "@/lib/admission-workflow";
import { fetchBrandSettings, readBrandSettings } from "@/lib/brand-settings";
import {
  DEFAULT_REG_CONFIG,
  extractRegConfigFromInstitute,
  formatRegistrationNumber,
  type RegistrationNumberConfig,
} from "@/lib/registration-number";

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
  useAdminToast,
} from "@/components/admin/ui";
import type { KpiItem, TabOption } from "@/components/admin/ui";

type Enquiry = {
  id: string;
  name?: string;
  student_name?: string;
  studentName?: string;
  phone?: string;
  email?: string;
  course?: string;
  interested_course?: string;
  message?: string;
  source?: string;
  status?: string;
  created_at?: string;
  createdAt?: string;
  [key: string]: unknown;
};

type Batch = {
  id: string;
  name: string;
};

type FilterValue = "All" | "New" | "Contacted" | "Follow-up" | "Converted";

const getName = (item: Enquiry) =>
  item.student_name || item.name || item.studentName || "Unnamed Student";

const getCourse = (item: Enquiry) =>
  item.interested_course || item.course || "Not specified";

const getDate = (item: Enquiry) => {
  const value = item.created_at || item.createdAt;
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const initialConversion = () => ({
  admissionNumber: "",
  admissionDate: new Date().toISOString().slice(0, 10),
  batchId: "",
  fatherName: "",
  motherName: "",
  guardianName: "",
  parentPhone: "",
  parentEmail: "",
  familyName: "",
  address: "",
});

const getStatusTone = (
  status: string
): "success" | "warning" | "info" | "neutral" => {
  if (status === "Converted") return "success";
  if (status === "Follow-up") return "warning";
  if (status === "Contacted") return "info";
  return "neutral";
};

const INPUT_CLASS =
  "h-[42px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const LABEL_CLASS =
  "flex flex-col gap-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)]";

export default function EnquiriesPage() {
  const toast = useAdminToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterValue>("All");
  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [showConvert, setShowConvert] = useState(false);
  const [loading, setLoading] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [conversion, setConversion] = useState(initialConversion);
  const [regConfig, setRegConfig] = useState<RegistrationNumberConfig>(DEFAULT_REG_CONFIG);
  const [academicYear, setAcademicYear] = useState("2026-27");
  const [autoRegNo, setAutoRegNo] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({
    student_name: "",
    phone: "",
    email: "",
    interested_course: "",
    source: "Walk-in",
    notes: "",
  });

  const loadData = useCallback(async () => {
    setPageLoading(true);
    setLoadError("");

    try {
      const [enquiryRows, batchRows] = await Promise.all([
        loadAdmissionEnquiries(),
        loadAdmissionBatches(),
      ]);

      setEnquiries(enquiryRows as Enquiry[]);
      setBatches(batchRows);
    } catch (error) {
      const errMsg =
        error instanceof Error ? error.message : "Unable to load enquiries.";
      setLoadError(errMsg);
      toastRef.current.error("Failed to load enquiries", errMsg);
    } finally {
      setPageLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredEnquiries = useMemo(() => {
    return enquiries.filter((item) => {
      const query = search.trim().toLowerCase();
      const status = item.status || "New";

      const matchesSearch =
        !query ||
        getName(item).toLowerCase().includes(query) ||
        String(item.phone || "").toLowerCase().includes(query) ||
        String(item.email || "").toLowerCase().includes(query) ||
        getCourse(item).toLowerCase().includes(query);

      const matchesFilter =
        filter === "All" ||
        (filter === "New" && status === "New") ||
        (filter === "Contacted" && status === "Contacted") ||
        (filter === "Converted" && status === "Converted") ||
        (filter === "Follow-up" && status === "Follow-up");

      return matchesSearch && matchesFilter;
    });
  }, [enquiries, search, filter]);

  const stats = useMemo(
    () => ({
      total: enquiries.length,
      new: enquiries.filter((item) => (item.status || "New") === "New").length,
      contacted: enquiries.filter((item) => item.status === "Contacted").length,
      followUp: enquiries.filter((item) => item.status === "Follow-up").length,
      converted: enquiries.filter((item) => item.status === "Converted").length,
    }),
    [enquiries]
  );

  const kpiItems: KpiItem[] = useMemo(() => {
    const rate =
      stats.total > 0 ? Math.round((stats.converted / stats.total) * 100) : 0;

    return [
      {
        id: "total",
        label: "Total enquiries",
        value: stats.total,
        hint: stats.followUp > 0 ? `${stats.followUp} in follow-up` : "All pipeline leads",
        icon: <Users className="h-4 w-4" />,
        tone: "default",
      },
      {
        id: "new",
        label: "New enquiries",
        value: stats.new,
        hint: "Awaiting first response",
        icon: <Clock3 className="h-4 w-4" />,
        tone: "warning",
      },
      {
        id: "contacted",
        label: "Contacted",
        value: stats.contacted,
        hint: "In active discussion",
        icon: <PhoneCall className="h-4 w-4" />,
        tone: "accent",
      },
      {
        id: "converted",
        label: "Converted",
        value: stats.converted,
        hint: stats.total > 0 ? `${rate}% conversion rate` : "Admitted students",
        icon: <CheckCircle2 className="h-4 w-4" />,
        tone: "success",
      },
    ];
  }, [stats]);

  const filterTabs: TabOption<FilterValue>[] = useMemo(
    () => [
      { id: "All", label: "All", count: stats.total },
      { id: "New", label: "New", count: stats.new },
      { id: "Contacted", label: "Contacted", count: stats.contacted },
      { id: "Follow-up", label: "Follow-up", count: stats.followUp },
      { id: "Converted", label: "Converted", count: stats.converted },
    ],
    [stats]
  );

  async function changeStatus(item: Enquiry, status: string) {
    if (updatingStatus) return;
    setUpdatingStatus(status);

    try {
      await updateEnquiryStatus(item.id, status);

      setEnquiries((current) =>
        current.map((row) => (row.id === item.id ? { ...row, status } : row))
      );

      setSelected((current) =>
        current?.id === item.id ? { ...current, status } : current
      );

      toast.success("Status updated", `${getName(item)} marked as ${status}.`);
    } catch (error) {
      toast.error(
        "Unable to update enquiry",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setUpdatingStatus(null);
    }
  }

  function openInspector(item: Enquiry) {
    setSelected(item);
    setShowConvert(false);
    setFormError("");
  }

  function openConversion(item: Enquiry) {
    const brand = readBrandSettings();
    const cfg = extractRegConfigFromInstitute(brand, regConfig);
    const year = String(brand.academicYear || academicYear || "2026-27");
    setRegConfig(cfg);
    setAcademicYear(year);
    setAutoRegNo(true);
    setSelected(item);
    setConversion({
      ...initialConversion(),
      admissionNumber: formatRegistrationNumber(cfg, cfg.nextNumber, year),
    });
    setFormError("");
    setShowConvert(true);
    void fetchBrandSettings().then((remote) => {
      const nextCfg = extractRegConfigFromInstitute(remote, cfg);
      const nextYear = String(remote.academicYear || year);
      setRegConfig(nextCfg);
      setAcademicYear(nextYear);
      setConversion((curr) => ({
        ...curr,
        admissionNumber: formatRegistrationNumber(nextCfg, nextCfg.nextNumber, nextYear),
      }));
    });
  }

  async function handleConvert(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || loading) return;

    if (!autoRegNo && !conversion.admissionNumber.trim()) {
      setFormError("Please enter the Registration Number.");
      return;
    }

    if (!conversion.batchId) {
      setFormError("Please select a batch.");
      return;
    }

    if (
      !conversion.fatherName.trim() &&
      !conversion.motherName.trim() &&
      !conversion.guardianName.trim()
    ) {
      setFormError("Please enter at least one parent or guardian name.");
      return;
    }

    setLoading(true);
    setFormError("");

    try {
      const converted = await convertEnquiryToStudent(selected.id, {
        ...conversion,
        autoGenerateRegNo: autoRegNo,
      });

      const studentName = getName(selected);
      setShowConvert(false);
      setSelected(null);
      toast.success(
        "Admission completed",
        converted.portalPassword
          ? `${studentName} enrolled · ID: ${converted.loginId} · Password: ${converted.portalPassword}`
          : `Family and student records created for ${studentName}.`
      );

      await Promise.all([loadData(), fetchBrandSettings()]);
    } catch (error) {
      const errMsg =
        error instanceof Error
          ? error.message
          : "Admission conversion failed.";
      setFormError(errMsg);
      toast.error("Admission conversion failed", errMsg);
    } finally {
      setLoading(false);
    }
  }

  async function submitNewEnquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!addForm.student_name.trim()) {
      setFormError("Student name is required.");
      return;
    }
    setLoading(true);
    setFormError("");
    try {
      await createAdmissionEnquiry({
        student_name: addForm.student_name.trim(),
        phone: addForm.phone.trim(),
        email: addForm.email.trim(),
        interested_course: addForm.interested_course.trim(),
        source: addForm.source,
        notes: addForm.notes.trim(),
      });
      setShowAdd(false);
      setAddForm({
        student_name: "",
        phone: "",
        email: "",
        interested_course: "",
        source: "Walk-in",
        notes: "",
      });
      toast.success("Enquiry added", "Saved to database.");
      await loadData();
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Failed to save enquiry.";
      setFormError(errMsg);
      toast.error("Save failed", errMsg);
    } finally {
      setLoading(false);
    }
  }

  const isConverted = (item: Enquiry) => item.status === "Converted";
  const hasActiveFilters = Boolean(search.trim()) || filter !== "All";

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Admission Enquiries"
        subtitle="Manage prospective students, follow up on leads, and complete admissions."
        actions={
          <div className="flex items-center gap-2">
            <ActionButton
              variant="secondary"
              type="button"
              onClick={async () => {
                const shareUrl =
                  typeof window !== "undefined"
                    ? `${window.location.origin}/admission`
                    : "/admission";
                try {
                  await navigator.clipboard.writeText(shareUrl);
                  toast.success("Admission link copied", shareUrl);
                } catch {
                  toast.info("Shareable admission URL", shareUrl);
                }
              }}
              icon={<Link2 className="h-3.5 w-3.5" />}
            >
              Copy Admission Link
            </ActionButton>
            <ActionButton
              variant="secondary"
              type="button"
              onClick={() => void loadData()}
              disabled={pageLoading}
              icon={
                <RefreshCw
                  className={`h-3.5 w-3.5 ${pageLoading ? "animate-spin" : ""}`}
                />
              }
            >
              Refresh
            </ActionButton>
            <ActionButton
              variant="primary"
              type="button"
              onClick={() => {
                setFormError("");
                setShowAdd(true);
              }}
              icon={<UserPlus className="h-3.5 w-3.5" />}
            >
              Add Enquiry
            </ActionButton>
          </div>
        }
      />

      <KpiStrip items={kpiItems} columns={4} />

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name, phone, email or course..."
        filters={
          <SegmentedTabs
            options={filterTabs}
            value={filter}
            onChange={setFilter}
            layoutId="sa-enquiry-status-filter"
          />
        }
        rightSlot={
          <div className="flex items-center gap-3">
            <span>
              <strong className="sa-num font-semibold text-[var(--sa-text)]">
                {filteredEnquiries.length}
              </strong>{" "}
              {filteredEnquiries.length === 1 ? "record" : "records"}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setFilter("All");
                }}
                className="border-0 bg-transparent p-0 text-[12.5px] font-medium text-[var(--sa-accent)] transition-opacity hover:opacity-80"
              >
                Clear
              </button>
            )}
          </div>
        }
      />

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sa-border)] bg-[var(--sa-danger-soft)] px-4 py-2.5 text-[13px] text-[var(--sa-danger)] md:px-5">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <ActionButton
            variant="secondary"
            type="button"
            onClick={() => void loadData()}
          >
            Retry
          </ActionButton>
        </div>
      )}

      <div className="flex-1 bg-[var(--sa-surface)]">
        <AdminTabPanel tabKey={filter}>
          {pageLoading ? (
            <div className="divide-y divide-[var(--sa-border)]">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 px-4 py-3.5 md:px-5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="sa-skeleton h-9 w-9 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="sa-skeleton h-3.5 w-40 rounded" />
                      <div className="sa-skeleton h-3 w-28 rounded" />
                    </div>
                  </div>
                  <div className="sa-skeleton hidden h-3.5 w-36 rounded md:block" />
                  <div className="sa-skeleton hidden h-3.5 w-24 rounded lg:block" />
                  <div className="sa-skeleton h-8 w-20 rounded-lg" />
                </div>
              ))}
            </div>
          ) : filteredEnquiries.length === 0 ? (
            <EmptyState
              icon={<MessageSquare className="h-5 w-5" />}
              title={
                hasActiveFilters
                  ? "No matching enquiries"
                  : "No enquiries recorded yet"
              }
              description={
                hasActiveFilters
                  ? "Try clearing your search or switching to another status tab."
                  : "Website admission enquiries will appear here automatically once submitted."
              }
              action={
                hasActiveFilters ? (
                  <ActionButton
                    variant="secondary"
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setFilter("All");
                    }}
                  >
                    Clear filters
                  </ActionButton>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* Desktop Full-Width Table */}
              <div className="hidden w-full overflow-x-auto md:block">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[11.5px] font-semibold text-[var(--sa-text-muted)]">
                      <th className="py-2.5 pl-5 pr-3">Student</th>
                      <th className="px-3 py-2.5">Contact</th>
                      <th className="px-3 py-2.5">Interested course</th>
                      <th className="px-3 py-2.5">Enquiry date</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--sa-border)]">
                    {filteredEnquiries.map((item) => {
                      const status = item.status || "New";
                      const converted = isConverted(item);
                      const studentName = getName(item);

                      return (
                        <tr
                          key={item.id}
                          onClick={() => openInspector(item)}
                          className="group cursor-pointer transition-colors hover:bg-[var(--sa-surface-hover)]"
                        >
                          <td className="py-3 pl-5 pr-3">
                            <div className="flex items-center gap-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[12.5px] font-semibold text-[var(--sa-text-secondary)]">
                                {studentName.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                                  {studentName}
                                </div>
                                <div className="truncate text-[12px] text-[var(--sa-text-muted)]">
                                  {item.source || "Website Enquiry"}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-3 py-3">
                            <div className="flex flex-col gap-0.5 text-[12.5px]">
                              {item.phone ? (
                                <a
                                  href={`tel:${item.phone}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="sa-num inline-flex w-fit items-center gap-1.5 text-[var(--sa-text)] no-underline hover:text-[var(--sa-accent)]"
                                >
                                  <Phone className="h-3 w-3 shrink-0 text-[var(--sa-text-muted)]" />
                                  <span>{item.phone}</span>
                                </a>
                              ) : (
                                <span className="text-[var(--sa-text-muted)]">
                                  No phone
                                </span>
                              )}
                              {item.email ? (
                                <a
                                  href={`mailto:${item.email}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex max-w-[220px] items-center gap-1.5 truncate text-[12px] text-[var(--sa-text-secondary)] no-underline hover:text-[var(--sa-accent)]"
                                >
                                  <Mail className="h-3 w-3 shrink-0 text-[var(--sa-text-muted)]" />
                                  <span className="truncate">{item.email}</span>
                                </a>
                              ) : (
                                <span className="text-[12px] text-[var(--sa-text-muted)]">
                                  No email
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-3 py-3 text-[13px] font-medium text-[var(--sa-text)]">
                            {getCourse(item)}
                          </td>

                          <td className="px-3 py-3">
                            <span className="sa-num inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] text-[var(--sa-text-secondary)]">
                              <CalendarDays className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                              {getDate(item)}
                            </span>
                          </td>

                          <td className="px-3 py-3">
                            <StatusIndicator
                              label={status}
                              tone={getStatusTone(status)}
                            />
                          </td>

                          <td
                            className="py-3 pl-3 pr-5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center justify-end gap-2">
                              <ActionButton
                                variant="ghost"
                                type="button"
                                onClick={() => openInspector(item)}
                                icon={<Eye className="h-3.5 w-3.5" />}
                              >
                                Inspect
                              </ActionButton>
                              {!converted && (
                                <ActionButton
                                  variant="primary"
                                  type="button"
                                  onClick={() => openConversion(item)}
                                  icon={<UserPlus className="h-3.5 w-3.5" />}
                                >
                                  Admit
                                </ActionButton>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Record Cards */}
              <div className="divide-y divide-[var(--sa-border)] md:hidden">
                {filteredEnquiries.map((item) => {
                  const status = item.status || "New";
                  const converted = isConverted(item);
                  const studentName = getName(item);

                  return (
                    <article
                      key={item.id}
                      onClick={() => openInspector(item)}
                      className="flex flex-col gap-3 px-4 py-3.5 transition-colors active:bg-[var(--sa-surface-hover)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[13px] font-semibold text-[var(--sa-text-secondary)]">
                            {studentName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                              {studentName}
                            </h3>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--sa-text-muted)]">
                              <span>{getCourse(item)}</span>
                              <span aria-hidden="true">·</span>
                              <span className="sa-num">{getDate(item)}</span>
                            </div>
                          </div>
                        </div>
                        <StatusIndicator
                          label={status}
                          tone={getStatusTone(status)}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--sa-text-secondary)]">
                        {item.phone && (
                          <a
                            href={`tel:${item.phone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="sa-num inline-flex items-center gap-1.5 text-[var(--sa-text)] no-underline"
                          >
                            <Phone className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                            <span>{item.phone}</span>
                          </a>
                        )}
                        {item.email && (
                          <a
                            href={`mailto:${item.email}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex max-w-full items-center gap-1.5 truncate text-[var(--sa-text-secondary)] no-underline"
                          >
                            <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)]" />
                            <span className="truncate">{item.email}</span>
                          </a>
                        )}
                      </div>

                      <div
                        className="flex items-center gap-2 pt-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ActionButton
                          variant="secondary"
                          type="button"
                          onClick={() => openInspector(item)}
                          icon={<Eye className="h-4 w-4" />}
                          className="min-h-[44px] flex-1"
                        >
                          View details
                        </ActionButton>
                        {!converted && (
                          <ActionButton
                            variant="primary"
                            type="button"
                            onClick={() => openConversion(item)}
                            icon={<UserPlus className="h-4 w-4" />}
                            className="min-h-[44px] flex-1"
                          >
                            Admit
                          </ActionButton>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </AdminTabPanel>
      </div>

      {/* Enquiry Inspector Sheet (Slide-over Drawer on PC / Spring Bottom Sheet on Mobile) */}
      <AdaptiveSheet
        open={Boolean(selected && !showConvert)}
        onClose={() => setSelected(null)}
        title={selected ? getName(selected) : "Enquiry Details"}
        subtitle={
          selected
            ? `${selected.source || "Website Enquiry"} · ${getDate(selected)}`
            : undefined
        }
        width="md"
        footer={
          selected && !isConverted(selected) ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <ActionButton
                  variant="secondary"
                  type="button"
                  loading={updatingStatus === "Contacted"}
                  disabled={Boolean(updatingStatus)}
                  onClick={() => void changeStatus(selected, "Contacted")}
                  icon={<PhoneCall className="h-3.5 w-3.5" />}
                  className="flex-1 sm:flex-none"
                >
                  Contacted
                </ActionButton>
                <ActionButton
                  variant="secondary"
                  type="button"
                  loading={updatingStatus === "Follow-up"}
                  disabled={Boolean(updatingStatus)}
                  onClick={() => void changeStatus(selected, "Follow-up")}
                  icon={<Clock3 className="h-3.5 w-3.5" />}
                  className="flex-1 sm:flex-none"
                >
                  Follow-up
                </ActionButton>
              </div>
              <ActionButton
                variant="primary"
                type="button"
                disabled={Boolean(updatingStatus)}
                onClick={() => openConversion(selected)}
                icon={<UserPlus className="h-4 w-4" />}
                className="min-h-[44px] w-full sm:min-h-[36px] sm:w-auto"
              >
                Complete Admission
              </ActionButton>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--sa-success)]">
                <CheckCircle2 className="h-4 w-4" />
                Converted to enrolled student
              </span>
              <ActionButton
                variant="secondary"
                type="button"
                onClick={() => setSelected(null)}
              >
                Close
              </ActionButton>
            </div>
          )
        }
      >
        {selected && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--sa-border)] pb-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[15px] font-semibold text-[var(--sa-text)]">
                  {getName(selected).charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="text-[12px] text-[var(--sa-text-muted)]">
                    Current status
                  </div>
                  <div className="mt-0.5">
                    <StatusIndicator
                      label={selected.status || "New"}
                      tone={getStatusTone(selected.status || "New")}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {selected.phone && (
                  <a
                    href={`tel:${selected.phone}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 text-[12.5px] font-medium text-[var(--sa-text)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                    Call
                  </a>
                )}
                {selected.email && (
                  <a
                    href={`mailto:${selected.email}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 text-[12.5px] font-medium text-[var(--sa-text)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                    Email
                  </a>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-border)] sm:grid-cols-2">
              <div className="bg-[var(--sa-surface)] p-3.5">
                <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                  Phone number
                </div>
                <div className="sa-num mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                  {selected.phone || "—"}
                </div>
              </div>

              <div className="bg-[var(--sa-surface)] p-3.5">
                <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                  Email address
                </div>
                <div className="mt-1 truncate text-[13.5px] font-semibold text-[var(--sa-text)]">
                  {selected.email || "—"}
                </div>
              </div>

              <div className="bg-[var(--sa-surface)] p-3.5">
                <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                  Interested course
                </div>
                <div className="mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                  {getCourse(selected)}
                </div>
              </div>

              <div className="bg-[var(--sa-surface)] p-3.5">
                <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                  Enquiry date
                </div>
                <div className="sa-num mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                  {getDate(selected)}
                </div>
              </div>

              <div className="bg-[var(--sa-surface)] p-3.5">
                <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                  Enquiry source
                </div>
                <div className="mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                  {selected.source || "Website"}
                </div>
              </div>

              <div className="bg-[var(--sa-surface)] p-3.5">
                <div className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                  Pipeline stage
                </div>
                <div className="mt-1 text-[13.5px] font-semibold text-[var(--sa-text)]">
                  {selected.status || "New"}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] p-4">
              <div className="text-[12px] font-semibold text-[var(--sa-text-secondary)]">
                Message & requirements
              </div>
              <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[var(--sa-text)]">
                {selected.message || "No additional message provided."}
              </p>
            </div>
          </div>
        )}
      </AdaptiveSheet>

      {/* Convert to Student Sheet */}
      <AdaptiveSheet
        open={Boolean(showConvert && selected)}
        onClose={() => {
          if (!loading) setShowConvert(false);
        }}
        title="Complete Student Admission"
        subtitle={
          selected
            ? `Student: ${getName(selected)} · ${getCourse(selected)}`
            : undefined
        }
        width="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <ActionButton
              variant="secondary"
              type="button"
              onClick={() => setShowConvert(false)}
              disabled={loading}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              Cancel
            </ActionButton>
            <ActionButton
              variant="primary"
              type="submit"
              form="enquiry-convert-form"
              loading={loading}
              icon={<CheckCircle2 className="h-4 w-4" />}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              {loading ? "Processing..." : "Confirm Admission"}
            </ActionButton>
          </div>
        }
      >
        {selected && (
          <form
            id="enquiry-convert-form"
            onSubmit={handleConvert}
            className="flex flex-col gap-5"
          >
            {formError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-danger-soft)] px-3.5 py-3 text-[13px] text-[var(--sa-danger)]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <section className="flex flex-col gap-3.5">
              <div className="flex items-center gap-2 border-b border-[var(--sa-border)] pb-2 text-[13.5px] font-semibold text-[var(--sa-text)]">
                <GraduationCap className="h-4 w-4 text-[var(--sa-text-muted)]" />
                <span>Admission information</span>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className={LABEL_CLASS}>
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      Registration No. (Student ID) <span className="text-[var(--sa-danger)]">*</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextAuto = !autoRegNo;
                        setAutoRegNo(nextAuto);
                        if (nextAuto) {
                          setConversion((curr) => ({
                            ...curr,
                            admissionNumber: formatRegistrationNumber(
                              regConfig,
                              regConfig.nextNumber,
                              academicYear
                            ),
                          }));
                        }
                      }}
                      className="border-0 bg-transparent p-0 text-[11px] font-semibold text-[var(--sa-accent)] hover:underline"
                    >
                      {autoRegNo ? "Edit manually" : "Use auto-number"}
                    </button>
                  </div>
                  <input
                    required={!autoRegNo}
                    readOnly={autoRegNo}
                    value={conversion.admissionNumber}
                    onChange={(e) =>
                      setConversion({
                        ...conversion,
                        admissionNumber: e.target.value,
                      })
                    }
                    placeholder="e.g. SIE-2026-0001"
                    className={`${INPUT_CLASS} sa-num`}
                  />
                </div>

                <label className={LABEL_CLASS}>
                  <span>
                    Admission date <span className="text-[var(--sa-danger)]">*</span>
                  </span>
                  <input
                    type="date"
                    required
                    value={conversion.admissionDate}
                    onChange={(e) =>
                      setConversion({
                        ...conversion,
                        admissionDate: e.target.value,
                      })
                    }
                    className={`${INPUT_CLASS} sa-num`}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>
                    Batch <span className="text-[var(--sa-danger)]">*</span>
                  </span>
                  <select
                    required
                    value={conversion.batchId}
                    onChange={(e) =>
                      setConversion({ ...conversion, batchId: e.target.value })
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="">Select batch</option>
                    {batches.map((batch) => (
                      <option key={batch.id} value={batch.id}>
                        {batch.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={LABEL_CLASS}>
                  <span>Family name</span>
                  <input
                    value={conversion.familyName}
                    onChange={(e) =>
                      setConversion({
                        ...conversion,
                        familyName: e.target.value,
                      })
                    }
                    placeholder="Family name"
                    className={INPUT_CLASS}
                  />
                </label>
              </div>
            </section>

            <section className="flex flex-col gap-3.5">
              <div className="flex items-center gap-2 border-b border-[var(--sa-border)] pb-2 text-[13.5px] font-semibold text-[var(--sa-text)]">
                <UserRound className="h-4 w-4 text-[var(--sa-text-muted)]" />
                <span>Parents / guardian information</span>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <label className={LABEL_CLASS}>
                  <span>Father name</span>
                  <input
                    value={conversion.fatherName}
                    onChange={(e) =>
                      setConversion({
                        ...conversion,
                        fatherName: e.target.value,
                      })
                    }
                    placeholder="Father's full name"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Mother name</span>
                  <input
                    value={conversion.motherName}
                    onChange={(e) =>
                      setConversion({
                        ...conversion,
                        motherName: e.target.value,
                      })
                    }
                    placeholder="Mother's full name"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Guardian name</span>
                  <input
                    value={conversion.guardianName}
                    onChange={(e) =>
                      setConversion({
                        ...conversion,
                        guardianName: e.target.value,
                      })
                    }
                    placeholder="Guardian's full name"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Parent / guardian phone</span>
                  <input
                    type="tel"
                    value={conversion.parentPhone}
                    onChange={(e) =>
                      setConversion({
                        ...conversion,
                        parentPhone: e.target.value,
                      })
                    }
                    placeholder="Contact number"
                    className={`${INPUT_CLASS} sa-num`}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Parent / guardian email</span>
                  <input
                    type="email"
                    value={conversion.parentEmail}
                    onChange={(e) =>
                      setConversion({
                        ...conversion,
                        parentEmail: e.target.value,
                      })
                    }
                    placeholder="Email address"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className={LABEL_CLASS}>
                  <span>Residential address</span>
                  <input
                    value={conversion.address}
                    onChange={(e) =>
                      setConversion({ ...conversion, address: e.target.value })
                    }
                    placeholder="Full residential address"
                    className={INPUT_CLASS}
                  />
                </label>
              </div>
            </section>

            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3.5 py-3 text-[12.5px] leading-relaxed text-[var(--sa-text-secondary)]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sa-success)]" />
              <span>
                Confirming creates the family and student records in the database
                and marks this enquiry as Converted.
              </span>
            </div>
          </form>
        )}
      </AdaptiveSheet>

      <AdaptiveSheet
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="New Admission Enquiry"
        subtitle="Record a walk-in, phone, or referral prospective student lead."
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setShowAdd(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="add-enquiry-form"
              variant="primary"
              loading={loading}
            >
              Save Enquiry
            </ActionButton>
          </div>
        }
      >
        <form id="add-enquiry-form" onSubmit={(e) => void submitNewEnquiry(e)} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-[var(--sa-danger)]/30 bg-[var(--sa-danger-soft)] px-3 py-2 text-[12.5px] text-[var(--sa-danger)]">
              {formError}
            </div>
          )}
          <label className={LABEL_CLASS}>
            <span>Student Name *</span>
            <input
              required
              value={addForm.student_name}
              onChange={(e) => setAddForm({ ...addForm, student_name: e.target.value })}
              placeholder="Full name of prospect"
              className={INPUT_CLASS}
            />
          </label>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className={LABEL_CLASS}>
              <span>Phone Number</span>
              <input
                value={addForm.phone}
                onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                placeholder="Mobile number"
                className={INPUT_CLASS}
              />
            </label>
            <label className={LABEL_CLASS}>
              <span>Email</span>
              <input
                type="email"
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                placeholder="Email address"
                className={INPUT_CLASS}
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className={LABEL_CLASS}>
              <span>Interested Course / Batch</span>
              <input
                value={addForm.interested_course}
                onChange={(e) => setAddForm({ ...addForm, interested_course: e.target.value })}
                placeholder="e.g. Fine Arts, Class 10"
                className={INPUT_CLASS}
              />
            </label>
            <label className={LABEL_CLASS}>
              <span>Lead Source</span>
              <select
                value={addForm.source}
                onChange={(e) => setAddForm({ ...addForm, source: e.target.value })}
                className={INPUT_CLASS}
              >
                <option value="Walk-in">Walk-in</option>
                <option value="Phone">Phone</option>
                <option value="Website">Website</option>
                <option value="Referral">Referral</option>
                <option value="Social Media">Social Media</option>
              </select>
            </label>
          </div>
          <label className={LABEL_CLASS}>
            <span>Notes</span>
            <input
              value={addForm.notes}
              onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })}
              placeholder="Follow-up notes or timing preference"
              className={INPUT_CLASS}
            />
          </label>
        </form>
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}
