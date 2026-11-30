
import { createClient } from "@/lib/supabase/client";
import { getValidSupabaseUser } from "@/lib/supabase/valid-user";
import { readRecords, writeRecords } from "@/lib/store";
import type { DataRecord } from "@/lib/store";

export type ConversionInput = {
  admissionNumber: string;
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

export async function getAdmissionContext() {
  const supabase = createClient();
  const user = await getValidSupabaseUser(supabase);

  if (!user) {
    throw new Error("Your login session has expired. Please sign in again.");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("institute_id")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw new Error(error.message);

  if (!profile?.institute_id) {
    throw new Error("Your account is not linked to an institute.");
  }

  return {
    supabase,
    user,
    instituteId: String(profile.institute_id),
  };
}

export async function loadAdmissionEnquiries() {
  const { supabase, instituteId } = await getAdmissionContext();

  const { data, error } = await supabase
    .from("enquiries")
    .select("*")
    .eq("institute_id", instituteId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (data || []).map((row: any) => ({
    ...row,
    id: String(row.id),
    name: row.student_name || row.name || "",
    studentName: row.student_name || row.name || "",
    course: row.interested_course || row.course || "",
    phone: row.phone || "",
    email: row.email || "",
    message: row.message || "",
    source: row.source || "Website",
    status: row.status || "New",
    createdAt: row.created_at || "",
  }));
}

export async function loadAdmissionBatches() {
  const { supabase, instituteId } = await getAdmissionContext();

  const { data, error } = await supabase
    .from("batches")
    .select("id,name")
    .eq("institute_id", instituteId)
    .order("name");

  if (error) throw new Error(error.message);

  return (data || []).map((row: any) => ({
    id: String(row.id),
    name: String(row.name || ""),
  }));
}

export async function updateEnquiryStatus(
  enquiryId: string,
  status: string
) {
  const { supabase, instituteId } = await getAdmissionContext();

  const { error } = await supabase
    .from("enquiries")
    .update({ status })
    .eq("id", enquiryId)
    .eq("institute_id", instituteId);

  if (error) throw new Error(error.message);
}

export async function convertEnquiryToStudent(
  enquiryId: string,
  details: ConversionInput
) {
  const {
    supabase,
    instituteId,
  } = await getAdmissionContext();

  const admissionNumber = details.admissionNumber.trim();

  if (!admissionNumber) {
    throw new Error("Admission number is required.");
  }

  if (!details.batchId) {
    throw new Error("Please select a batch.");
  }

  const {
    data: enquiry,
    error: enquiryError,
  } = await supabase
    .from("enquiries")
    .select("*")
    .eq("id", enquiryId)
    .eq("institute_id", instituteId)
    .maybeSingle();

  if (enquiryError) throw new Error(enquiryError.message);
  if (!enquiry) throw new Error("Enquiry not found.");

  if (enquiry.status === "Converted") {
    throw new Error("This enquiry has already been converted.");
  }

  const studentName = String(
    enquiry.student_name || enquiry.name || ""
  ).trim();

  if (!studentName) {
    throw new Error("Student name is missing.");
  }

  const parts = studentName.split(/\s+/).filter(Boolean);
  const firstName = parts[0] || "";
  const lastName = parts.length > 1 ? parts[parts.length - 1] : "";
  const middleName =
    parts.length > 2 ? parts.slice(1, -1).join(" ") : "";

  const { data: duplicate, error: duplicateError } = await supabase
    .from("students")
    .select("id")
    .eq("institute_id", instituteId)
    .eq("admission_number", admissionNumber)
    .maybeSingle();

  if (duplicateError) throw new Error(duplicateError.message);

  if (duplicate) {
    throw new Error("This admission number is already in use.");
  }

  const { data: batch, error: batchError } = await supabase
    .from("batches")
    .select("id,name")
    .eq("id", details.batchId)
    .eq("institute_id", instituteId)
    .maybeSingle();

  if (batchError) throw new Error(batchError.message);
  if (!batch) throw new Error("Selected batch was not found.");

  const now = new Date().toISOString();

  const familyPayload = {
    institute_id: instituteId,
    family_name:
      details.familyName.trim() ||
      details.guardianName.trim() ||
      `${studentName} Family`,
    father_name: details.fatherName.trim() || null,
    mother_name: details.motherName.trim() || null,
    guardian_name: details.guardianName.trim() || null,
    phone: details.parentPhone.trim() || enquiry.phone || null,
    email: details.parentEmail.trim() || enquiry.email || null,
    address: details.address.trim() || null,
  };

  const {
    data: family,
    error: familyError,
  } = await supabase
    .from("families")
    .insert(familyPayload)
    .select("id")
    .single();

  if (familyError) {
    throw new Error(`Family creation failed: ${familyError.message}`);
  }

  const studentPayload = {
    institute_id: instituteId,
    admission_number: admissionNumber,
    first_name: firstName,
    middle_name: middleName || null,
    last_name: lastName || null,
    phone: enquiry.phone || null,
    status: "active",
    family_id: family.id,
    batch_id: batch.id,
  };

  const {
    data: student,
    error: studentError,
  } = await supabase
    .from("students")
    .insert(studentPayload)
    .select("id")
    .single();

  if (studentError) {
    // Remove the newly-created family if student creation fails.
    await supabase
      .from("families")
      .delete()
      .eq("id", family.id)
      .eq("institute_id", instituteId);

    throw new Error(`Student creation failed: ${studentError.message}`);
  }

  const {
    error: enquiryUpdateError,
  } = await supabase
    .from("enquiries")
    .update({ status: "Converted" })
    .eq("id", enquiryId)
    .eq("institute_id", instituteId);

  if (enquiryUpdateError) {
    throw new Error(
      `Student was created, but enquiry status could not be updated: ${enquiryUpdateError.message}. Please refresh and update the enquiry status manually.`
    );
  }

  // Keep the existing Academic Management localStorage listing compatible.
  const familyRecord: DataRecord = {
    id: String(family.id),
    createdAt: now,
    updatedAt: now,
    familyName: familyPayload.family_name,
    family_name: familyPayload.family_name,
    fatherName: details.fatherName.trim(),
    father_name: details.fatherName.trim(),
    motherName: details.motherName.trim(),
    mother_name: details.motherName.trim(),
    guardianName: details.guardianName.trim(),
    guardian_name: details.guardianName.trim(),
    phone: familyPayload.phone || "",
    email: familyPayload.email || "",
    address: details.address.trim(),
  };

  const studentRecord: DataRecord = {
    id: String(student.id),
    createdAt: now,
    updatedAt: now,
    name: studentName,
    firstName,
    first_name: firstName,
    middleName,
    middle_name: middleName,
    lastName,
    last_name: lastName,
    admissionNo: admissionNumber,
    admission_number: admissionNumber,
    phone: String(enquiry.phone || ""),
    studentPhone: String(enquiry.phone || ""),
    status: "active",
    batchId: String(batch.id),
    batch_id: String(batch.id),
    classBatch: String(batch.name || ""),
    course: String(enquiry.interested_course || ""),
    familyId: String(family.id),
    family_id: String(family.id),
    familyName: familyPayload.family_name,
    fatherName: details.fatherName.trim(),
    motherName: details.motherName.trim(),
    guardianName: details.guardianName.trim(),
    parentPhone: String(familyPayload.phone || ""),
    parentEmail: String(familyPayload.email || ""),
    admissionDate: details.admissionDate || now.slice(0, 10),
    sourceEnquiryId: enquiryId,
  };

  const families = readRecords("families");
  const students = readRecords("students");

  writeRecords("families", [
    familyRecord,
    ...families.filter((item) => item.id !== familyRecord.id),
  ]);

  writeRecords("students", [
    studentRecord,
    ...students.filter((item) => item.id !== studentRecord.id),
  ]);

  const localEnquiries = readRecords("enquiries");
  writeRecords(
    "enquiries",
    localEnquiries.map((item) =>
      item.id === enquiryId
        ? {
            ...item,
            status: "Converted",
            convertedStudentId: String(student.id),
            admissionNo: admissionNumber,
            updatedAt: now,
          }
        : item
    )
  );

  window.dispatchEvent(new Event("studentflow-data"));

  return student;
}
