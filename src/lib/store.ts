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

export function writeRecords(
  key: string,
  records: DataRecord[]
): void {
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
      row.id === id
        ? { ...row, ...values, updatedAt: now }
        : row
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

  // Background sync with live MySQL database
  if (typeof window !== "undefined") {
    syncToDatabase(key, savedRecord, id ? "update" : "create").catch(console.error);
  }

  return savedRecord;
}

export function removeRecord(
  key: string,
  id: string
): void {
  const target = readRecords(key).find((r) => r.id === id);
  writeRecords(
    key,
    readRecords(key).filter((row) => row.id !== id)
  );

  if (typeof window !== "undefined" && target) {
    syncToDatabase(key, target, "delete").catch(console.error);
  }
}

async function syncToDatabase(
  key: string,
  record: DataRecord,
  action: "create" | "update" | "delete"
) {
  try {
    if (key === "students") {
      if (action === "delete") {
        const studentId = record.dbId || Number(String(record.id).replace("STU-", "")) || null;
        if (studentId) {
          await fetch(`/api/admin/students?id=${studentId}`, { method: "DELETE" });
        }
      } else {
        const studentId = record.dbId || Number(String(record.id).replace("STU-", "")) || null;
        const photo = record.photo_url || record.photoUrl || record.photoPath || "";
        await fetch("/api/admin/students", {
          method: action === "create" ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: studentId,
            admission_no: record.admissionNo,
            full_name: record.name,
            roll_no: record.rollNo || "",
            batch_name: record.classBatch,
            phone: record.mobile,
            guardian_name: record.guardian || record.fatherName,
            guardian_phone: record.mobile,
            email: record.email,
            photo_url: photo,
            pending_fees: Number(record.pendingFees || 0),
            status: record.status || "Active",
          }),
        });
      }
    } else if (key === "batches") {
      if (action === "delete") {
        if (record.dbId) {
          await fetch(`/api/admin/batches?id=${record.dbId}`, { method: "DELETE" });
        }
      } else {
        await fetch("/api/admin/batches", {
          method: action === "create" ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: record.dbId,
            name: record.name,
            teacher_name: record.teacher,
            schedule_timing: record.schedule,
            room: record.room,
            capacity: Number(record.capacity || 40),
            status: record.status || "Active",
          }),
        });
      }
    }
  } catch (err) {
    console.warn(`Sync failed for ${key}:`, err);
  }
}

export async function syncFromDatabase(): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    // 1. Fetch Students
    const resStudents = await fetch("/api/admin/students");
    if (resStudents.ok) {
      const data = await resStudents.json();
      if (Array.isArray(data.students)) {
        const mappedStudents: DataRecord[] = data.students.map((s: any) => ({
          id: `STU-${s.id}`,
          dbId: s.id,
          admissionNo: s.admission_no,
          admission_number: s.admission_no,
          name: s.full_name,
          rollNo: s.roll_no || "",
          guardian: s.guardian_name || "",
          guardianName: s.guardian_name || "",
          fatherName: s.father_name || s.guardian_name || "",
          motherName: s.mother_name || "",
          mobile: s.phone || s.guardian_phone || "",
          phone: s.phone || "",
          email: s.email || "",
          classBatch: s.batch_name || "",
          course: s.batch_name || "",
          batchId: s.batch_id ? String(s.batch_id) : "",
          batch_id: s.batch_id ? String(s.batch_id) : "",
          photoUrl: s.photo_url || "",
          photoPath: s.photo_url || "",
          photo_url: s.photo_url || "",
          pendingFees: Number(s.pending_fees || 0),
          status: s.status || "Active",
          createdAt: s.created_at || new Date().toISOString(),
          updatedAt: s.created_at || new Date().toISOString(),
        }));
        writeRecords("students", mappedStudents);
      }
    }

    // 2. Fetch Batches
    const resBatches = await fetch("/api/admin/batches");
    if (resBatches.ok) {
      const data = await resBatches.json();
      if (Array.isArray(data.batches)) {
        const mappedBatches: DataRecord[] = data.batches.map((b: any) => ({
          id: `BAT-${b.id}`,
          dbId: b.id,
          name: b.name,
          code: b.code || "",
          teacher: b.teacher_name || "",
          schedule: b.schedule_timing || "",
          room: b.room || "",
          capacity: b.capacity || 40,
          status: b.status || "Active",
          createdAt: b.created_at || new Date().toISOString(),
          updatedAt: b.created_at || new Date().toISOString(),
        }));
        writeRecords("batches", mappedBatches);
      }
    }

    // 3. Fetch Fees
    const resFees = await fetch("/api/admin/fees");
    if (resFees.ok) {
      const data = await resFees.json();
      if (Array.isArray(data.payments)) {
        const mappedFees: DataRecord[] = data.payments.map((p: any) => ({
          id: `FEE-${p.id}`,
          dbId: p.id,
          student: p.student_name,
          admissionNo: p.admission_no,
          invoice: p.receipt_no,
          amount: Number(p.amount),
          paid: Number(p.amount),
          dueDate: p.payment_date,
          method: p.payment_method,
          status: "Paid",
          createdAt: p.created_at || new Date().toISOString(),
          updatedAt: p.created_at || new Date().toISOString(),
        }));
        writeRecords("tuition-fees", mappedFees);
      }
    }

    // 4. Fetch Notices
    const resNotices = await fetch("/api/admin/notices");
    if (resNotices.ok) {
      const data = await resNotices.json();
      if (Array.isArray(data.notices)) {
        const mappedNotices: DataRecord[] = data.notices.map((n: any) => ({
          id: `NOT-${n.id}`,
          dbId: n.id,
          title: n.title,
          content: n.content,
          audience: n.target_audience,
          priority: n.priority,
          date: n.publish_date,
          status: "Published",
          createdAt: n.created_at || new Date().toISOString(),
          updatedAt: n.created_at || new Date().toISOString(),
        }));
        writeRecords("notice-board", mappedNotices);
      }
    }
  } catch (error) {
    console.error("Error syncing from database:", error);
  }
}

export function money(amount: unknown): string {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function exportCsv(
  filename: string,
  rows: DataRecord[]
): void {
  const keys = Array.from(
    new Set(
      rows.flatMap((row) =>
        Object.keys(row).filter(
          (key) =>
            !["id", "createdAt", "updatedAt", "dbId"].includes(key)
        )
      )
    )
  );

  const escapeCsv = (value: unknown): string =>
    `"${String(value ?? "").replaceAll('"', '""')}"`;

  const csv = [
    keys.join(","),
    ...rows.map((row) =>
      keys.map((key) => escapeCsv(row[key])).join(",")
    ),
  ].join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = `${filename}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}
