
"use client";


import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Eye,
  X,
  Phone,
  Mail,
  CalendarDays,
  UserRound,
  GraduationCap,
  CheckCircle2,
  Clock3,
  UserPlus,
  MessageSquare,
  Filter,
  Loader2,
  Save,
} from "lucide-react";

import {
  convertEnquiryToStudent,
  loadAdmissionBatches,
  loadAdmissionEnquiries,
  updateEnquiryStatus,
} from "@/lib/admission-workflow";

import styles from "./enquiries.module.css";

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
  [key: string]: any;
};

type Batch = {
  id: string;
  name: string;
};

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

export default function EnquiriesPage() {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [showConvert, setShowConvert] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [followUpNote, setFollowUpNote] = useState("");
  const [conversion, setConversion] = useState(initialConversion);

  const loadData = useCallback(async () => {
    setPageLoading(true);
    setMessage("");

    try {
      const [enquiryRows, batchRows] = await Promise.all([
        loadAdmissionEnquiries(),
        loadAdmissionBatches(),
      ]);

      setEnquiries(enquiryRows as Enquiry[]);
      setBatches(batchRows);
    } catch (error) {
      console.error(error);
      setMessage(
        error instanceof Error ? error.message : "Unable to load enquiries."
      );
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
      converted: enquiries.filter((item) => item.status === "Converted").length,
    }),
    [enquiries]
  );

  async function changeStatus(item: Enquiry, status: string) {
    try {
      await updateEnquiryStatus(item.id, status);

      setEnquiries((current) =>
        current.map((row) =>
          row.id === item.id ? { ...row, status } : row
        )
      );

      setSelected((current) =>
        current?.id === item.id ? { ...current, status } : current
      );

      setMessage(`Enquiry marked as ${status}.`);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to update enquiry."
      );
    }
  }

  function openConversion(item: Enquiry) {
    setSelected(item);
    setConversion(initialConversion());
    setShowConvert(true);
    setMessage("");
  }

  async function handleConvert(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || loading) return;

    if (!conversion.admissionNumber.trim()) {
      setMessage("Please enter the admission number.");
      return;
    }

    if (!conversion.batchId) {
      setMessage("Please select a batch.");
      return;
    }

    if (
      !conversion.fatherName.trim() &&
      !conversion.motherName.trim() &&
      !conversion.guardianName.trim()
    ) {
      setMessage("Please enter at least one parent or guardian name.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      await convertEnquiryToStudent(selected.id, conversion);

      setShowConvert(false);
      setSelected(null);
      setMessage(
        "Admission completed. Family and student records were created successfully."
      );

      await loadData();
    } catch (error) {
      console.error("Admission conversion failed:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Admission conversion failed."
      );
    } finally {
      setLoading(false);
    }
  }

  const isConverted = (item: Enquiry) => item.status === "Converted";

  return (
    <main className={styles.page}>
      <div className={styles.header}>
        <div>
          <div className={styles.breadcrumb}>
            Academic Management <span>/</span> Enquiry Manager
          </div>
          <h1>Admission Enquiries</h1>
          <p>
            Manage prospective students, follow up enquiries and complete admissions.
          </p>
        </div>

        <button
          className={styles.refreshButton}
          onClick={() => void loadData()}
          type="button"
          disabled={pageLoading}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {message && (
        <div className={styles.message}>
          <span>{message}</span>
          <button onClick={() => setMessage("")} type="button">
            <X size={16} />
          </button>
        </div>
      )}

      <section className={styles.stats}>
        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.purple}`}>
            <UserRound size={21} />
          </div>
          <div><span>Total Enquiries</span><strong>{stats.total}</strong></div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.orange}`}>
            <Clock3 size={21} />
          </div>
          <div><span>New Enquiries</span><strong>{stats.new}</strong></div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.blue}`}>
            <Phone size={21} />
          </div>
          <div><span>Contacted</span><strong>{stats.contacted}</strong></div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.green}`}>
            <CheckCircle2 size={21} />
          </div>
          <div><span>Converted</span><strong>{stats.converted}</strong></div>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <div className={styles.searchBox}>
            <Search size={18} />
            <input
              type="search"
              placeholder="Search name, phone, email or course..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className={styles.filterBox}>
            <Filter size={17} />
            <select value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="All">All Enquiries</option>
              <option value="New">New</option>
              <option value="Contacted">Contacted</option>
              <option value="Follow-up">Follow-up</option>
              <option value="Converted">Converted</option>
            </select>
          </div>
        </div>

        <div className={styles.tableHeading}>
          <div>
            <h2>Enquiry Records</h2>
            <p>{filteredEnquiries.length} records found</p>
          </div>
        </div>

        {pageLoading ? (
          <div className={styles.emptyState}>
            <Loader2 className={styles.spin} size={28} />
            <h3>Loading enquiries...</h3>
          </div>
        ) : filteredEnquiries.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><MessageSquare size={29} /></div>
            <h3>No enquiries found</h3>
            <p>Website admission enquiries will appear here after submission.</p>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Contact Details</th>
                  <th>Interested Course</th>
                  <th>Enquiry Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredEnquiries.map((item) => {
                  const status = item.status || "New";

                  return (
                    <tr key={item.id}>
                      <td>
                        <div className={styles.studentCell}>
                          <div className={styles.avatar}>
                            {getName(item).charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <strong>{getName(item)}</strong>
                            <small>{item.source || "Website Enquiry"}</small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className={styles.contactCell}>
                          <span><Phone size={13} />{item.phone || "Not provided"}</span>
                          <span><Mail size={13} />{item.email || "Not provided"}</span>
                        </div>
                      </td>

                      <td><span className={styles.courseTag}>{getCourse(item)}</span></td>

                      <td className={styles.dateCell}>
                        <CalendarDays size={14} />{getDate(item)}
                      </td>

                      <td>
                        <span
                          className={`${styles.status} ${
                            status === "Converted"
                              ? styles.statusConverted
                              : status === "Contacted" || status === "Follow-up"
                                ? styles.statusContacted
                                : styles.statusNew
                          }`}
                        >
                          {status}
                        </span>
                      </td>

                      <td>
                        <div className={styles.actions}>
                          <button
                            className={styles.iconButton}
                            title="View details"
                            onClick={() => {
                              setSelected(item);
                              setShowConvert(false);
                              setFollowUpNote("");
                            }}
                            type="button"
                          >
                            <Eye size={17} />
                          </button>

                          {!isConverted(item) && (
                            <button
                              className={styles.convertButton}
                              onClick={() => openConversion(item)}
                              type="button"
                            >
                              <UserPlus size={15} /> Admit
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && !showConvert && (
        <div className={styles.modalOverlay}>
          <section className={styles.modal}>
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.modalEyebrow}>ENQUIRY DETAILS</span>
                <h2>{getName(selected)}</h2>
              </div>
              <button className={styles.closeButton} onClick={() => setSelected(null)} type="button">
                <X size={20} />
              </button>
            </div>

            <div className={styles.detailGrid}>
              <div><span>Phone Number</span><strong>{selected.phone || "—"}</strong></div>
              <div><span>Email Address</span><strong>{selected.email || "—"}</strong></div>
              <div><span>Interested Course</span><strong>{getCourse(selected)}</strong></div>
              <div><span>Enquiry Date</span><strong>{getDate(selected)}</strong></div>
              <div><span>Enquiry Source</span><strong>{selected.source || "Website"}</strong></div>
              <div><span>Current Status</span><strong>{selected.status || "New"}</strong></div>
            </div>

            <div className={styles.messageDetail}>
              <span>Message / Requirements</span>
              <p>{selected.message || "No additional message provided."}</p>
            </div>

            {!isConverted(selected) && (
              <div className={styles.modalActions}>
                <button
                  className={styles.contactButton}
                  onClick={() => void changeStatus(selected, "Contacted")}
                  type="button"
                >
                  <Phone size={16} /> Mark Contacted
                </button>

                <button
                  className={styles.contactButton}
                  onClick={() => void changeStatus(selected, "Follow-up")}
                  type="button"
                >
                  <Save size={16} /> Mark Follow-up
                </button>

                <button
                  className={styles.primaryButton}
                  onClick={() => openConversion(selected)}
                  type="button"
                >
                  <UserPlus size={16} /> Complete Admission
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {showConvert && selected && (
        <div className={styles.modalOverlay}>
          <section className={`${styles.modal} ${styles.largeModal}`}>
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.modalEyebrow}>ADMISSION PROCESS</span>
                <h2>Complete Student Admission</h2>
                <p>Student: {getName(selected)}</p>
              </div>

              <button
                className={styles.closeButton}
                onClick={() => setShowConvert(false)}
                type="button"
                disabled={loading}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleConvert}>
              <div className={styles.sectionTitle}>
                <GraduationCap size={18} /> Admission Information
              </div>

              <div className={styles.formGrid}>
                <label>
                  Admission Number *
                  <input
                    required
                    value={conversion.admissionNumber}
                    onChange={(e) => setConversion({ ...conversion, admissionNumber: e.target.value })}
                    placeholder="e.g. SA-2026-001"
                  />
                </label>

                <label>
                  Admission Date *
                  <input
                    type="date"
                    required
                    value={conversion.admissionDate}
                    onChange={(e) => setConversion({ ...conversion, admissionDate: e.target.value })}
                  />
                </label>

                <label>
                  Batch *
                  <select
                    required
                    value={conversion.batchId}
                    onChange={(e) => setConversion({ ...conversion, batchId: e.target.value })}
                  >
                    <option value="">Select batch</option>
                    {batches.map((batch) => (
                      <option key={batch.id} value={batch.id}>{batch.name}</option>
                    ))}
                  </select>
                </label>

                <label>
                  Family Name
                  <input
                    value={conversion.familyName}
                    onChange={(e) => setConversion({ ...conversion, familyName: e.target.value })}
                    placeholder="Family name"
                  />
                </label>
              </div>

              <div className={styles.sectionTitle}>
                <UserRound size={18} /> Parents / Guardian Information
              </div>

              <div className={styles.formGrid}>
                <label>
                  Father Name
                  <input
                    value={conversion.fatherName}
                    onChange={(e) => setConversion({ ...conversion, fatherName: e.target.value })}
                    placeholder="Father's full name"
                  />
                </label>

                <label>
                  Mother Name
                  <input
                    value={conversion.motherName}
                    onChange={(e) => setConversion({ ...conversion, motherName: e.target.value })}
                    placeholder="Mother's full name"
                  />
                </label>

                <label>
                  Guardian Name
                  <input
                    value={conversion.guardianName}
                    onChange={(e) => setConversion({ ...conversion, guardianName: e.target.value })}
                    placeholder="Guardian's full name"
                  />
                </label>

                <label>
                  Parent / Guardian Phone
                  <input
                    type="tel"
                    value={conversion.parentPhone}
                    onChange={(e) => setConversion({ ...conversion, parentPhone: e.target.value })}
                    placeholder="Contact number"
                  />
                </label>

                <label>
                  Parent / Guardian Email
                  <input
                    type="email"
                    value={conversion.parentEmail}
                    onChange={(e) => setConversion({ ...conversion, parentEmail: e.target.value })}
                    placeholder="Email address"
                  />
                </label>

                <label>
                  Residential Address
                  <input
                    value={conversion.address}
                    onChange={(e) => setConversion({ ...conversion, address: e.target.value })}
                    placeholder="Full residential address"
                  />
                </label>
              </div>

              <div className={styles.conversionNote}>
                <CheckCircle2 size={17} />
                Confirming creates the family and student records in Supabase and marks this enquiry as Converted.
              </div>

              <div className={styles.modalActions}>
                <button
                  className={styles.cancelButton}
                  onClick={() => setShowConvert(false)}
                  type="button"
                  disabled={loading}
                >
                  Cancel
                </button>

                <button className={styles.primaryButton} type="submit" disabled={loading}>
                  {loading ? (
                    <><Loader2 size={17} className={styles.spin} /> Processing...</>
                  ) : (
                    <><CheckCircle2 size={17} /> Confirm Admission</>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
