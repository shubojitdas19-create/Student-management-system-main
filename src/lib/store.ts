export type DataRecord = {
  id: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
};

const prefix = "studentflow:";

export function readRecords(key: string): DataRecord[] {
  if (typeof window === "undefined") return [];

  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(prefix + key) || "[]"
    );

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is DataRecord =>
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.createdAt === "string" &&
        typeof item.updatedAt === "string"
    );
  } catch {
    return [];
  }
}

export function writeCacheOnly(key: string, records: DataRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(prefix + key, JSON.stringify(records));
}

export function writeRecords(key: string, records: DataRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(prefix + key, JSON.stringify(records));
  window.dispatchEvent(new Event("studentflow-data"));
}

export function makeId(key: string): string {
  return `${key.slice(0, 4).toUpperCase()}-${Date.now()
    .toString(36)
    .toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export function upsertRecord(
  key: string,
  values: Record<string, unknown>,
  id?: string
): DataRecord {
  const rows = readRecords(key);
  const now = new Date().toISOString();

  let savedRecord: DataRecord;

  if (id) {
    const next = rows.map((row) =>
      row.id === id ? { ...row, ...values, updatedAt: now } : row
    );

    writeRecords(key, next);
    savedRecord = next.find((row) => row.id === id)!;
  } else {
    const row: DataRecord = {
      id: makeId(key),
      createdAt: now,
      updatedAt: now,
      ...values,
    };

    writeRecords(key, [row, ...rows]);
    savedRecord = row;
  }

  if (typeof window !== "undefined") {
    syncToDatabase(key, savedRecord, id ? "update" : "create").catch(
      console.error
    );
  }

  return savedRecord;
}

export function removeRecord(key: string, id: string): void {
  const target = readRecords(key).find((r) => r.id === id);
  writeRecords(
    key,
    readRecords(key).filter((row) => row.id !== id)
  );

  if (typeof window !== "undefined" && target) {
    syncToDatabase(key, target, "delete").catch(console.error);
  }
}

const DIRECT_MYSQL_KEYS = new Set(["students", "batches", "families"]);

async function syncToDatabase(
  key: string,
  record: DataRecord,
  action: "create" | "update" | "delete"
) {
  try {
    if (key === "students") {
      if (action === "delete") {
        const studentId =
          record.dbId || Number(String(record.id).replace("STU-", "")) || null;
        if (studentId) {
          await fetch(`/api/admin/students?id=${studentId}`, {
            method: "DELETE",
          });
        }
      } else {
        const studentId =
          record.dbId || Number(String(record.id).replace("STU-", "")) || null;
        const photo = record.photo_url || record.photoUrl || record.photoPath || "";
        await fetch("/api/admin/students", {
          method: action === "create" ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: studentId,
            admission_no: record.admissionNo || record.admission_number,
            full_name: record.name,
            roll_no: record.rollNo || "",
            batch_id: record.batchId || record.batch_id || null,
            batch_name: record.classBatch || "",
            phone: record.mobile || record.phone,
            guardian_name: record.guardian || record.fatherName,
            guardian_phone: record.mobile || record.parentPhone,
            email: record.email || record.parentEmail,
            photo_url: photo,
            pending_fees: Number(record.pendingFees || 0),
            status: record.status || "Active",
          }),
        });
      }
      return;
    }

    if (key === "batches") {
      if (action === "delete") {
        const dbId =
          record.dbId || Number(String(record.id).replace("BAT-", "")) || null;
        if (dbId) {
          await fetch(`/api/admin/batches?id=${dbId}`, { method: "DELETE" });
        }
      } else {
        const dbId =
          record.dbId || Number(String(record.id).replace("BAT-", "")) || null;
        await fetch("/api/admin/batches", {
          method: action === "create" || !dbId ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: dbId,
            name: record.batchName || record.name,
            code: record.batchCode || record.code,
            teacher_name: record.teacherName || record.teacher,
            schedule_timing:
              record.days || record.timing || record.schedule || "",
            room: record.classroom || record.room,
            capacity: Number(record.capacity || 40),
            status: record.status || "Active",
          }),
        });
      }
      return;
    }

    if (key === "families") {
      const dbId =
        record.dbId || Number(String(record.id).replace("FAM-", "")) || null;
      if (action === "delete" && dbId) {
        await fetch(`/api/admin/families?id=${dbId}`, { method: "DELETE" });
      } else if (action !== "delete") {
        await fetch("/api/admin/families", {
          method: action === "create" || !dbId ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...record, id: dbId }),
        });
      }
      return;
    }

    if (!DIRECT_MYSQL_KEYS.has(key)) {
      if (action === "delete") {
        await fetch(
          `/api/admin/module-records?module=${encodeURIComponent(key)}&recordId=${encodeURIComponent(record.id)}`,
          { method: "DELETE" }
        );
      } else {
        await fetch("/api/admin/module-records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            module_key: key,
            record_id: record.id,
            title: String(record.name || record.title || record.student || key),
            status: String(record.status || "Active"),
            payload: record,
          }),
        });
      }
    }
  } catch (err) {
    console.warn(`Sync failed for ${key}:`, err);
  }
}

let inFlightSync: Promise<void> | null = null;
let lastSyncAt = 0;

export async function syncFromDatabase(force = false): Promise<void> {
  if (typeof window === "undefined") return;
  if (!force && inFlightSync) return inFlightSync;
  if (!force && Date.now() - lastSyncAt < 2500) return;

  const task = (async () => {
    try {
      const [resFamilies, resStudents, resBatches, resFees, resNotices] =
        await Promise.all([
          fetch("/api/admin/families", { cache: "no-store" }),
          fetch("/api/admin/students", { cache: "no-store" }),
          fetch("/api/admin/batches", { cache: "no-store" }),
          fetch("/api/admin/fees", { cache: "no-store" }),
          fetch("/api/admin/notices", { cache: "no-store" }),
        ]);

      if (resFamilies.ok) {
        const data = await resFamilies.json();
        if (Array.isArray(data.families)) {
          const mappedFamilies: DataRecord[] = data.families.map((f: any) => ({
            id: `FAM-${f.id}`,
            dbId: f.id,
            name: f.family_name || f.guardian_name || f.father_name || "Family",
            familyName: f.family_name || "",
            family_name: f.family_name || "",
            fatherName: f.father_name || "",
            father_name: f.father_name || "",
            motherName: f.mother_name || "",
            mother_name: f.mother_name || "",
            guardianName: f.guardian_name || "",
            guardian_name: f.guardian_name || "",
            mobile: f.phone || "",
            phone: f.phone || "",
            alternatePhone: f.alternate_phone || "",
            email: f.email || "",
            address: f.address || "",
            city: f.city || "",
            state: f.state || "",
            pincode: f.pincode || "",
            createdAt: f.created_at || new Date().toISOString(),
            updatedAt: f.updated_at || f.created_at || new Date().toISOString(),
          }));
          writeCacheOnly("families", mappedFamilies);
        }
      }

      if (resStudents.ok) {
        const data = await resStudents.json();
        if (Array.isArray(data.students)) {
          const mappedStudents: DataRecord[] = data.students.map((s: any) => ({
            id: `STU-${s.id}`,
            dbId: s.id,
            admissionNo: s.admission_no,
            admission_number: s.admission_no,
            name: s.full_name,
            firstName: s.first_name || "",
            first_name: s.first_name || "",
            middleName: s.middle_name || "",
            middle_name: s.middle_name || "",
            lastName: s.last_name || "",
            last_name: s.last_name || "",
            rollNo: s.roll_no || "",
            familyId: s.family_id ? `FAM-${s.family_id}` : "",
            family_id: s.family_id ? String(s.family_id) : "",
            familyName: s.rel_family_name || "",
            guardian: s.guardian_name || "",
            guardianName: s.guardian_name || "",
            fatherName: s.father_name || s.guardian_name || "",
            motherName: s.mother_name || "",
            mobile: s.phone || s.guardian_phone || "",
            phone: s.phone || "",
            parentPhone: s.guardian_phone || s.phone || "",
            parentEmail: s.guardian_email || s.email || "",
            email: s.email || "",
            loginId: s.portal_login_id || `SA-${s.admission_no}`,
            studentLoginId: s.portal_login_id || `SA-${s.admission_no}`,
            loginPassword: s.portal_password || "",
            studentPassword: s.portal_password || "",
            classBatch: s.batch_name || "",
            course: s.batch_name || "",
            batchId: s.batch_id ? `BAT-${s.batch_id}` : "",
            batch_id: s.batch_id ? String(s.batch_id) : "",
            photoUrl: s.photo_url || "",
            photoPath: s.photo_url || "",
            photo_url: s.photo_url || "",
            pendingFees: Number(s.pending_fees || 0),
            status: s.status || "Active",
            admissionDate: s.admission_date || s.created_at || "",
            createdAt: s.created_at || new Date().toISOString(),
            updatedAt: s.created_at || new Date().toISOString(),
          }));
          writeCacheOnly("students", mappedStudents);
        }
      }

      if (resBatches.ok) {
        const data = await resBatches.json();
        if (Array.isArray(data.batches)) {
          const mappedBatches: DataRecord[] = data.batches.map((b: any) => ({
            id: `BAT-${b.id}`,
            dbId: b.id,
            name: b.name,
            batchName: b.name,
            code: b.code || "",
            batchCode: b.code || "",
            course: b.course || "",
            className: b.class_name || "",
            subject: b.subject || "",
            teacherId: b.teacher_id || "",
            teacher: b.teacher_name || "",
            teacherName: b.teacher_name || "",
            schedule: b.schedule_timing || "",
            timing: b.schedule_timing || "",
            days: b.days || b.schedule_timing || "",
            weeklySchedule: b.weekly_schedule_obj || {},
            room: b.room || "",
            classroom: b.room || "",
            capacity: b.capacity || 40,
            fee: Number(b.fee || 0),
            admissionFee: Number(b.admission_fee || 0),
            lateFeeType: b.late_fee_type || "fixed",
            lateFeeAmount: Number(b.late_fee_amount || 0),
            graceDays: Number(b.grace_days || 0),
            dueDay: Number(b.due_day || 10),
            startDate: b.start_date || "",
            endDate: b.end_date || "",
            academicYear: b.academic_year || "",
            studentIds: Array.isArray(b.student_ids) ? b.student_ids : [],
            status: b.status || "Active",
            createdAt: b.created_at || new Date().toISOString(),
            updatedAt: b.created_at || new Date().toISOString(),
          }));
          writeCacheOnly("batches", mappedBatches);
        }
      }

      if (resFees.ok) {
        const data = await resFees.json();
        if (Array.isArray(data.payments)) {
          const mappedFees: DataRecord[] = data.payments.map((p: any) => ({
            id: `FEE-${p.id}`,
            dbId: p.id,
            student: p.student_name || "Student",
            admissionNo: p.admission_no || "",
            invoice: p.receipt_no,
            amount: Number(p.amount),
            paid: Number(p.amount),
            dueDate: p.payment_date,
            method: p.payment_method,
            status: "Paid",
            createdAt: p.created_at || new Date().toISOString(),
            updatedAt: p.created_at || new Date().toISOString(),
          }));
          writeCacheOnly("tuition-fees", mappedFees);
        }
      }

      if (resNotices.ok) {
        const data = await resNotices.json();
        if (Array.isArray(data.notices)) {
          const mappedNotices: DataRecord[] = data.notices.map((n: any) => ({
            id: `NOT-${n.id}`,
            dbId: n.id,
            title: n.title,
            content: n.content,
            audience: n.audience_data || n.target_audience,
            priority: n.priority,
            date: n.publish_date,
            status: n.status || "Published",
            createdAt: n.created_at || new Date().toISOString(),
            updatedAt: n.created_at || new Date().toISOString(),
          }));
          writeCacheOnly("notice-board", mappedNotices);
        }
      }

      lastSyncAt = Date.now();
    } catch (error) {
      console.error("Error syncing from database:", error);
    } finally {
      inFlightSync = null;
    }
  })();

  inFlightSync = task;
  return task;
}

export function money(amount: unknown): string {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function exportCsv(filename: string, rows: DataRecord[]): void {
  const keys = Array.from(
    new Set(
      rows.flatMap((row) =>
        Object.keys(row).filter(
          (key) => !["id", "createdAt", "updatedAt", "dbId"].includes(key)
        )
      )
    )
  );

  const escapeCsv = (value: unknown): string =>
    `"${String(value ?? "").replaceAll('"', '""')}"`;

  const csv = [
    keys.join(","),
    ...rows.map((row) => keys.map((key) => escapeCsv(row[key])).join(",")),
  ].join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
