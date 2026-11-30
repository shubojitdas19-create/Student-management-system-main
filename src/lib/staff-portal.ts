
import { readRecords, writeRecords } from "@/lib/store";
import type { DataRecord } from "@/lib/store";

// SECTION 1: SESSION KEY
export const STAFF_SESSION_KEY = "studyarena:staff-session";
export const LEGACY_STAFF_KEY = "study_arena_staff_hr_staff_v1";

// SECTION 2: STAFF TYPE
export type StaffRecord = DataRecord & {
  name?: string;
  role?: string;
  phone?: string;
  email?: string;
  address?: string;
  joiningDate?: string;
  qualification?: string;
  status?: string;
  loginId?: string;
  loginPassword?: string;
  portalEnabled?: boolean;
  batches?: {
    batchName: string;
    monthlyAmount: number;
  }[];
};

// SECTION 3: READ STAFF DIRECTORY
export function getStaffDirectory(): StaffRecord[] {
  if (typeof window === "undefined") return [];

  const shared = readRecords("staff") as StaffRecord[];

  let legacy: StaffRecord[] = [];

  try {
    legacy = JSON.parse(
      localStorage.getItem(LEGACY_STAFF_KEY) || "[]"
    );
  } catch {
    legacy = [];
  }

  const merged = new Map<string, StaffRecord>();

  legacy.forEach((item) => {
    if (item?.id) {
      merged.set(String(item.id), item);
    }
  });

  shared.forEach((item) => {
    if (item?.id) {
      merged.set(String(item.id), {
        ...merged.get(String(item.id)),
        ...item,
      });
    }
  });

  return Array.from(merged.values());
}

// SECTION 4: STAFF SESSION
export function getStaffSession(): string | null {
  if (typeof window === "undefined") return null;

  try {
    const session = JSON.parse(
      localStorage.getItem(STAFF_SESSION_KEY) || "null"
    );

    return session?.staffId
      ? String(session.staffId)
      : null;
  } catch {
    return null;
  }
}

// SECTION 5: CURRENT LOGGED-IN STAFF
export function getLoggedInStaff(): StaffRecord | null {
  const staffId = getStaffSession();

  if (!staffId) return null;

  return getStaffDirectory().find(
    (staff) =>
      String(staff.id) === staffId &&
      String(staff.status || "Active").toLowerCase() === "active" &&
      staff.portalEnabled !== false
  ) || null;
}

// SECTION 6: STAFF LOGIN
export function loginStaff(staffId: string): void {
  if (typeof window === "undefined") return;

  localStorage.setItem(
    STAFF_SESSION_KEY,
    JSON.stringify({
      staffId,
      loggedInAt: new Date().toISOString(),
    })
  );
}

// SECTION 7: STAFF LOGOUT
export function logoutStaff(): void {
  if (typeof window === "undefined") return;

  localStorage.removeItem(STAFF_SESSION_KEY);
}

// SECTION 8: UPDATE PASSWORD
export function updateStaffPassword(
  staffId: string,
  password: string
): void {
  if (typeof window === "undefined") return;

  const staff = getStaffDirectory();

  const updated = staff.map((item) =>
    String(item.id) === String(staffId)
      ? {
          ...item,
          loginPassword: password,
          updatedAt: new Date().toISOString(),
        }
      : item
  );

  const validRecords = updated.map((item) => ({
    ...item,
    createdAt: item.createdAt || new Date().toISOString(),
    updatedAt: item.updatedAt || new Date().toISOString(),
  }));

  writeRecords("staff", validRecords as DataRecord[]);

  localStorage.setItem(
    LEGACY_STAFF_KEY,
    JSON.stringify(validRecords)
  );
}
