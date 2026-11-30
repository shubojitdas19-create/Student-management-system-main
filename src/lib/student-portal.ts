
import { readRecords, writeRecords } from "@/lib/store";
import type { DataRecord } from "@/lib/store";

export const STUDENT_SESSION_KEY = "studyarena:student-session";

// SECTION 1: Student record type
export type StudentRecord = DataRecord & {
  admissionNo?: string;
  admission_number?: string;
  loginId?: string;
  loginPassword?: string;
  portalEnabled?: boolean;
  status?: string;

  batchId?: string;
  batch_id?: string;
  batchName?: string;
  batch_name?: string;
  classBatch?: string;
  course?: string;

  // Batch can be stored as an object or as a string.
  batch?: string | {
    id?: string;
    name?: string;
  };
};

// SECTION 2: Get student login session
export function getStudentSession(): { studentId: string } | null {
  if (typeof window === "undefined") return null;

  try {
    const value = JSON.parse(
      localStorage.getItem(STUDENT_SESSION_KEY) || "null"
    );

    return value && typeof value.studentId === "string"
      ? value
      : null;
  } catch {
    return null;
  }
}

// SECTION 3: Get currently logged-in student
export function getLoggedInStudent(): StudentRecord | null {
  const session = getStudentSession();

  if (!session) return null;

  return (readRecords("students") as StudentRecord[]).find(
    (student) =>
      String(student.id) === session.studentId &&
      String(student.status || "active").toLowerCase() === "active" &&
      student.portalEnabled !== false
  ) || null;
}

// SECTION 4: Student display name
export function studentDisplayName(student: StudentRecord): string {
  return String(
    student.name ||
    [
      student.firstName || student.first_name,
      student.middleName || student.middle_name,
      student.lastName || student.last_name,
    ].filter(Boolean).join(" ") ||
    "Student"
  );
}

// SECTION 5: Student batch ID
export function getStudentBatchId(student: StudentRecord): string {
  const batch = student.batch;

  return String(
    student.batchId ||
    student.batch_id ||
    (typeof batch === "object" && batch !== null ? batch.id || "" : "")
  ).trim();
}

// SECTION 6: Student batch name
export function getStudentBatchName(student: StudentRecord): string {
  const batch = student.batch;

  return String(
    student.batchName ||
    student.batch_name ||
    student.classBatch ||
    (typeof batch === "string" ? batch : batch?.name || "") ||
    student.course ||
    ""
  ).trim().toLowerCase();
}

// SECTION 7: Check whether a record belongs to a student
export function recordBelongsToStudent(
  record: DataRecord,
  student: StudentRecord
): boolean {
  const studentId = String(student.id);
  const admission = String(
    student.admissionNo || student.admission_number || ""
  );

  const directIds = [
    record.studentId,
    record.student_id,
    record.admissionNo,
    record.admission_number,
    record.admissionId,
    record.admission_id,
  ]
    .filter((value) => value !== undefined && value !== null && String(value).trim() !== "")
    .map(String);

  const listIds = [
    record.studentIds,
    record.student_ids,
    record.targetStudentIds,
    record.target_student_ids,
  ]
    .filter(Array.isArray)
    .flatMap((value: unknown[]) => value.map(String));

  if (
    directIds.length > 0 ||
    listIds.length > 0
  ) {
    return (
      directIds.includes(studentId) ||
      directIds.includes(admission) ||
      listIds.includes(studentId) ||
      listIds.includes(admission)
    );
  }

  const studentBatchId = getStudentBatchId(student);
  const studentBatchName = getStudentBatchName(student);

  const recordBatchId = String(
    record.batchId || record.batch_id || ""
  ).trim();

  const recordBatchName = String(
    record.batchName ||
    record.batch_name ||
    record.batch ||
    record.className ||
    record.class_name ||
    ""
  ).trim().toLowerCase();

  if (recordBatchId || recordBatchName) {
    return (
      (!!studentBatchId && recordBatchId === studentBatchId) ||
      (!!studentBatchName && recordBatchName === studentBatchName)
    );
  }

  // Institute-wide records without a student or batch target.
  return true;
}

// SECTION 8: Get student-specific records from the main store
export function getStudentRecords(
  key: string,
  student: StudentRecord
): DataRecord[] {
  return readRecords(key).filter((record) => {
    const status = String(record.status || "published").toLowerCase();

    if (
      ["draft", "deleted", "archived", "inactive", "unpublished"].includes(status)
    ) {
      return false;
    }

    return recordBelongsToStudent(record, student);
  });
}

// SECTION 9: Student logout
export function logoutStudent() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(STUDENT_SESSION_KEY);
  }
}

// SECTION 10: Change student password
export function changeStudentPassword(
  studentId: string,
  password: string
) {
  if (typeof window === "undefined") {
    throw new Error("Password updates are only available in the student portal.");
  }

  const normalizedId = String(studentId);
  const students = readRecords("students");

  const exists = students.some(
    (student) => String(student.id) === normalizedId
  );

  if (!exists) {
    throw new Error("Student account could not be found. Please sign in again.");
  }

  const now = new Date().toISOString();

  const updated = students.map((student) =>
    String(student.id) === normalizedId
      ? {
          ...student,
          loginPassword: password,
          passwordChanged: true,
          passwordUpdatedAt: now,
          updatedAt: now,
        }
      : student
  );

  writeRecords("students", updated);

  window.dispatchEvent(
    new CustomEvent("studentflow-student-credentials-updated", {
      detail: {
        studentId: normalizedId,
        updatedAt: now,
      },
    })
  );
}

// SECTION 11: Read records from a direct LocalStorage key
export function getStudentRecordsFromStorageKey(
  key: string,
  student: StudentRecord,
  requireStudentOrBatchMatch = false
): DataRecord[] {
  if (typeof window === "undefined") return [];

  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(key) || "[]"
    );

    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is DataRecord => {
      if (!item || typeof item !== "object") return false;

      const row = item as DataRecord;

      const direct = [
        row.studentId,
        row.student_id,
        row.admissionNo,
        row.admission_number,
        row.admissionId,
        row.admission_id,
        ...(Array.isArray(row.studentIds) ? row.studentIds : []),
        ...(Array.isArray(row.student_ids) ? row.student_ids : []),
      ]
        .filter(Boolean)
        .map(String);

      const studentBatchId = getStudentBatchId(student);
      const studentBatchName = getStudentBatchName(student);

      const rowBatchId = String(
        row.batchId || row.batch_id || ""
      ).trim();

      const rowBatchName = String(
        row.batchName ||
        row.batch_name ||
        row.batch ||
        row.className ||
        row.class_name ||
        ""
      ).trim().toLowerCase();

      const directMatch =
        direct.includes(String(student.id)) ||
        direct.includes(String(student.admissionNo || student.admission_number || ""));

      const batchMatch =
        (!!studentBatchId && rowBatchId === studentBatchId) ||
        (!!studentBatchName && rowBatchName === studentBatchName);

      if (requireStudentOrBatchMatch && !directMatch && !batchMatch) {
        return false;
      }

      const status = String(row.status || "published").toLowerCase();

      if (
        ["draft", "deleted", "archived", "inactive", "unpublished"].includes(status)
      ) {
        return false;
      }

      return recordBelongsToStudent(row, student);
    });
  } catch {
    return [];
  }
}
