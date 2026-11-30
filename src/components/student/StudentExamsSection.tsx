"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Clock3,
  Download,
  Eye,
  FileText,
  FileWarning,
  GraduationCap,
  X,
} from "lucide-react";
import {
  getStudentRecordsFromStorageKey,
  type StudentRecord,
} from "@/lib/student-portal";
import type { DataRecord } from "@/lib/store";
import styles from "./StudentExamsSection.module.css";

const EXAMS_KEY = "study_arena_examinations_v1";
const PAPERS_KEY = "study_arena_exam_questions_v1";
const DB_NAME = "study-arena-exam-files";
const STORE_NAME = "question-papers";

type ExamRecord = DataRecord & {
  name?: string;
  mode?: "Online" | "Offline" | string;
  subject?: string;
  batchId?: string;
  batchName?: string;
  examDate?: string;
  totalMarks?: number;
  passingMarks?: number;
  duration?: number;
  status?: string;
};

type PaperRecord = {
  id: string;
  examId: string;
  title: string;
  fileName: string;
  createdAt?: string;
};

function openExamFileDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("Browser file storage is unavailable."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, 1);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () =>
      reject(request.error || new Error("Unable to open exam file storage."));
    request.onblocked = () =>
      reject(new Error("Exam file storage is busy. Close other STUDY ARENA tabs and retry."));
  });
}

async function getExamFile(id: string): Promise<Blob | null> {
  const db = await openExamFileDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(id);

    request.onsuccess = () => {
      const result = request.result;
      db.close();
      resolve(result instanceof Blob ? result : null);
    };

    request.onerror = () => {
      const error = request.error || new Error("Unable to read the uploaded exam file.");
      db.close();
      reject(error);
    };
  });
}

const str = (value: unknown) => String(value ?? "").trim();

export default function StudentExamsSection({
  student,
}: {
  student: StudentRecord;
}) {
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [papers, setPapers] = useState<PaperRecord[]>([]);
  const [selectedExam, setSelectedExam] = useState<ExamRecord | null>(null);
  const [selectedPaper, setSelectedPaper] = useState<PaperRecord | null>(null);
  const [fileUrl, setFileUrl] = useState("");
  const [fileError, setFileError] = useState("");
  const [fileLoading, setFileLoading] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(() => {
    const assigned = getStudentRecordsFromStorageKey(
      EXAMS_KEY,
      student,
      false
    ) as ExamRecord[];

    let paperRows: PaperRecord[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(PAPERS_KEY) || "[]");
      if (Array.isArray(parsed)) {
        paperRows = parsed.filter(
          (item): item is PaperRecord =>
            item &&
            typeof item.id === "string" &&
            typeof item.examId === "string"
        );
      }
    } catch {
      paperRows = [];
    }

    setExams(assigned);
    setPapers(paperRows);
  }, [student]);

  useEffect(() => {
    load();
    window.addEventListener("storage", load);
    window.addEventListener("studentflow-data", load);
    window.addEventListener("focus", load);

    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener("studentflow-data", load);
      window.removeEventListener("focus", load);
    };
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    let createdUrl = "";

    async function loadFile() {
      if (!selectedPaper) {
        setFileUrl("");
        setFileError("");
        setFileLoading(false);
        return;
      }

      setFileLoading(true);
      setFileError("");
      setFileUrl("");

      try {
        const blob = await getExamFile(selectedPaper.id);
        if (!blob) {
          throw new Error(
            "This uploaded file is not available in this browser. Open the Student Panel in the same browser and device where Admin uploaded it."
          );
        }

        createdUrl = URL.createObjectURL(blob);
        if (!cancelled) setFileUrl(createdUrl);
      } catch (error) {
        if (!cancelled) {
          setFileError(
            error instanceof Error ? error.message : "Unable to open this file."
          );
        }
      } finally {
        if (!cancelled) setFileLoading(false);
      }
    }

    loadFile();

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [selectedPaper]);

  const visibleExams = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return exams;

    return exams.filter((exam) =>
      [
        exam.name,
        exam.subject,
        exam.batchName,
        exam.mode,
        exam.status,
        exam.examDate,
      ]
        .map(str)
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [exams, search]);

  const papersFor = (examId: string) =>
    papers.filter((paper) => paper.examId === examId);

  const downloadCurrentFile = () => {
    if (!fileUrl || !selectedPaper) return;
    const anchor = document.createElement("a");
    anchor.href = fileUrl;
    anchor.download = selectedPaper.fileName || selectedPaper.title || "exam-file";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  return (
    <section className={styles.wrap}>
      <div className={styles.heading}>
        <div>
          <span className={styles.eyebrow}>MY ACADEMICS</span>
          <h2>Exams</h2>
          <p>Online and offline examinations assigned to your batch.</p>
        </div>
        <div className={styles.summary}>
          <GraduationCap size={17} />
          <span>{visibleExams.length} exams</span>
        </div>
      </div>

      <label className={styles.search}>
        <span className={styles.searchIcon}>⌕</span>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search exams by name, subject or mode"
        />
      </label>

      {visibleExams.length === 0 ? (
        <div className={styles.empty}>
          <FileWarning size={32} />
          <strong>No exams available</strong>
          <p>Published exams assigned to your batch will appear here.</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {visibleExams.map((exam) => {
            const attached = papersFor(exam.id);
            const online = str(exam.mode).toLowerCase() === "online";

            return (
              <article className={styles.card} key={exam.id}>
                <div className={styles.cardTop}>
                  <span className={online ? styles.online : styles.offline}>
                    {online ? "ONLINE EXAM" : "OFFLINE EXAM"}
                  </span>
                  <span className={styles.status}>
                    {str(exam.status) || "Scheduled"}
                  </span>
                </div>

                <h3>{str(exam.name) || "Examination"}</h3>
                <p className={styles.subject}>{str(exam.subject) || "Subject not specified"}</p>

                <div className={styles.meta}>
                  <span><CalendarDays size={15} />{str(exam.examDate) || "Date not announced"}</span>
                  <span><Clock3 size={15} />{Number(exam.duration) || 0} min</span>
                </div>

                <div className={styles.marks}>
                  <span>Total marks <b>{Number(exam.totalMarks) || "—"}</b></span>
                  <span>Passing marks <b>{Number(exam.passingMarks) || "—"}</b></span>
                </div>

                <div className={styles.paperArea}>
                  <div className={styles.paperHeading}>
                    <FileText size={16} />
                    <b>Question paper / attachments</b>
                    <span>{attached.length}</span>
                  </div>

                  {attached.length ? (
                    attached.map((paper) => (
                      <button
                        type="button"
                        className={styles.paperButton}
                        key={paper.id}
                        onClick={() => {
                          setSelectedExam(exam);
                          setSelectedPaper(paper);
                        }}
                      >
                        <span className={styles.pdfIcon}>PDF</span>
                        <span className={styles.paperText}>
                          <b>{paper.title || paper.fileName}</b>
                          <small>{paper.fileName}</small>
                        </span>
                        <Eye size={17} />
                      </button>
                    ))
                  ) : (
                    <p className={styles.noPaper}>
                      No question paper uploaded yet.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  className={styles.detailsButton}
                  onClick={() => setSelectedExam(exam)}
                >
                  View exam details
                </button>
              </article>
            );
          })}
        </div>
      )}

      {selectedExam && (
        <div
          className={styles.overlay}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedExam(null);
              setSelectedPaper(null);
            }
          }}
        >
          <section className={styles.modal} role="dialog" aria-modal="true">
            <header className={styles.modalHeader}>
              <div>
                <span className={styles.eyebrow}>EXAM DETAILS</span>
                <h2>{str(selectedExam.name) || "Examination"}</h2>
              </div>
              <button
                type="button"
                className={styles.close}
                aria-label="Close"
                onClick={() => {
                  setSelectedExam(null);
                  setSelectedPaper(null);
                }}
              >
                <X size={20} />
              </button>
            </header>

            {!selectedPaper ? (
              <div className={styles.examDetails}>
                <div><small>Exam mode</small><b>{str(selectedExam.mode) || "Offline"}</b></div>
                <div><small>Subject</small><b>{str(selectedExam.subject) || "—"}</b></div>
                <div><small>Batch</small><b>{str(selectedExam.batchName) || "—"}</b></div>
                <div><small>Exam date</small><b>{str(selectedExam.examDate) || "Not announced"}</b></div>
                <div><small>Duration</small><b>{Number(selectedExam.duration) || 0} minutes</b></div>
                <div><small>Total marks</small><b>{Number(selectedExam.totalMarks) || "—"}</b></div>
                <div><small>Passing marks</small><b>{Number(selectedExam.passingMarks) || "—"}</b></div>
                <div><small>Status</small><b>{str(selectedExam.status) || "Scheduled"}</b></div>

                <div className={styles.modalPapers}>
                  <h3>Uploaded question papers</h3>
                  {papersFor(selectedExam.id).length ? (
                    papersFor(selectedExam.id).map((paper) => (
                      <button
                        type="button"
                        className={styles.paperButton}
                        key={paper.id}
                        onClick={() => setSelectedPaper(paper)}
                      >
                        <span className={styles.pdfIcon}>PDF</span>
                        <span className={styles.paperText}>
                          <b>{paper.title || paper.fileName}</b>
                          <small>{paper.fileName}</small>
                        </span>
                        <Eye size={17} />
                      </button>
                    ))
                  ) : (
                    <p className={styles.noPaper}>No paper attached to this exam.</p>
                  )}
                </div>
              </div>
            ) : (
              <div className={styles.preview}>
                <div className={styles.previewTitle}>
                  <div>
                    <b>{selectedPaper.title || selectedPaper.fileName}</b>
                    <small>{selectedPaper.fileName}</small>
                  </div>
                  <button
                    type="button"
                    className={styles.back}
                    onClick={() => setSelectedPaper(null)}
                  >
                    Back to details
                  </button>
                </div>

                {fileLoading && <div className={styles.fileMessage}>Loading uploaded file…</div>}
                {fileError && <div className={styles.fileError}>{fileError}</div>}

                {fileUrl && (
                  <>
                    {selectedPaper.fileName.toLowerCase().endsWith(".pdf") ? (
                      <iframe
                        className={styles.pdfFrame}
                        src={fileUrl}
                        title={selectedPaper.fileName}
                      />
                    ) : (
                      <div className={styles.fileMessage}>
                        This attachment is not a PDF. Use Download to open it with a compatible application.
                      </div>
                    )}

                    <button
                      type="button"
                      className={styles.downloadButton}
                      onClick={downloadCurrentFile}
                    >
                      <Download size={16} /> Download question paper
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
