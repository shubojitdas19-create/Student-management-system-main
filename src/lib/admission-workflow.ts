import { syncFromDatabase } from "@/lib/store";

export type ConversionInput = {
  admissionNumber: string;
  autoGenerateRegNo?: boolean;
  admissionDate: string;
  batchId: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  parentPhone: string;
  parentEmail: string;
  familyName: string;
  address: string;
};

function mapEnquiryRow(row: Record<string, unknown>) {
  return {
    ...row,
    id: String(row.id ?? ""),
    name: String(row.student_name || row.name || row.studentName || ""),
    studentName: String(row.student_name || row.name || row.studentName || ""),
    course: String(row.interested_course || row.course || ""),
    phone: String(row.phone || ""),
    email: String(row.email || ""),
    message: String(row.notes || row.message || ""),
    source: String(row.source || "Website"),
    status: String(row.status || "New"),
    createdAt: String(row.created_at || row.createdAt || ""),
  };
}

export async function loadAdmissionEnquiries() {
  const res = await fetch("/api/admin/enquiries", { cache: "no-store" });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || "Unable to load enquiries.");
  }
  const list = Array.isArray(data?.enquiries) ? data.enquiries : [];
  return list.map((row: Record<string, unknown>) => mapEnquiryRow(row));
}

export async function loadAdmissionBatches() {
  const res = await fetch("/api/admin/batches", { cache: "no-store" });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || "Unable to load batches.");
  }
  const list = Array.isArray(data?.batches) ? data.batches : [];
  return list.map((row: Record<string, unknown>) => ({
    id: String(row.id || ""),
    name: String(row.name || ""),
  }));
}

export async function createAdmissionEnquiry(input: {
  student_name: string;
  phone?: string;
  email?: string;
  interested_course?: string;
  source?: string;
  notes?: string;
}) {
  const res = await fetch("/api/admin/enquiries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || "Unable to save enquiry.");
  }
  return data.enquiry ? mapEnquiryRow(data.enquiry) : null;
}

export async function updateEnquiryStatus(enquiryId: string, status: string) {
  const res = await fetch("/api/admin/enquiries", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: Number(enquiryId), status }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || "Unable to update enquiry status.");
  }
  window.dispatchEvent(new Event("studentflow-data"));
}

export async function convertEnquiryToStudent(
  enquiryId: string,
  details: ConversionInput
) {
  const admissionNumber = details.admissionNumber.trim();
  const autoGenerateRegNo = Boolean(details.autoGenerateRegNo || !admissionNumber);

  if (!autoGenerateRegNo && !admissionNumber) {
    throw new Error("Registration number is required.");
  }

  if (!details.batchId) {
    throw new Error("Please select a batch.");
  }

  const res = await fetch("/api/admin/enquiries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "convert",
      enquiryId: Number(enquiryId),
      ...details,
      admissionNumber,
      registrationNumber: admissionNumber,
      autoGenerateRegNo,
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || "Unable to complete student admission.");
  }

  await syncFromDatabase(true);
  window.dispatchEvent(new Event("studentflow-data"));
  return {
    id: String(data?.studentId || ""),
    registrationNumber: String(data?.registrationNumber || data?.admissionNumber || admissionNumber),
    loginId: String(data?.loginId || data?.registrationNumber || admissionNumber),
    portalPassword: String(data?.portalPassword || ""),
  };
}
