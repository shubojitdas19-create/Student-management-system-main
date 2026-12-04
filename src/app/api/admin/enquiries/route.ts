import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import { generateStudentPortalPassword } from "@/lib/portal-credentials";
import {
  allocateRegistrationNumber,
  commitRegistrationSequence,
} from "@/lib/registration-number-server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

interface EnquiryRow extends RowDataPacket {
  id: number;
  institute_id: number;
  student_name: string;
  phone: string | null;
  email: string | null;
  interested_course: string | null;
  source: string;
  status: string;
  notes: string | null;
  follow_up_date: string | null;
  created_at: string;
  updated_at: string;
}

interface BatchRow extends RowDataPacket {
  id: number;
  name: string;
}

function parseNumericId(val: unknown, prefix: string): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(String(val).replace(prefix, "").trim());
  return Number.isFinite(num) && num > 0 ? num : null;
}

export async function GET() {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const enquiries = await dbQuery<EnquiryRow[]>(
      "SELECT * FROM enquiries WHERE institute_id = 1 ORDER BY id DESC"
    );
    return NextResponse.json({ success: true, enquiries });
  } catch (error) {
    console.error("Error loading enquiries:", error);
    return NextResponse.json(
      { error: "Failed to load enquiries from database." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const body = await request.json();

    if (body.action === "convert") {
      const enquiryId = Number(body.enquiryId || body.id);
      const requestedRegNo = String(
        body.registrationNumber ||
          body.registration_no ||
          body.admissionNumber ||
          body.admission_no ||
          ""
      ).trim();
      const batchId = parseNumericId(body.batchId ?? body.batch_id, "BAT-");

      if (!enquiryId || !batchId) {
        return NextResponse.json(
          { error: "Enquiry ID and Batch are required." },
          { status: 400 }
        );
      }

      const [enqRows, batchRows] = await Promise.all([
        dbQuery<EnquiryRow[]>(
          "SELECT * FROM enquiries WHERE id = ? AND institute_id = 1 LIMIT 1",
          [enquiryId]
        ),
        dbQuery<BatchRow[]>(
          "SELECT id, name FROM batches WHERE id = ? AND institute_id = 1 LIMIT 1",
          [batchId]
        ),
      ]);

      const enquiry = enqRows[0];
      if (!enquiry) {
        return NextResponse.json({ error: "Enquiry not found." }, { status: 404 });
      }
      if (enquiry.status === "Converted") {
        return NextResponse.json(
          { error: "This enquiry has already been converted." },
          { status: 409 }
        );
      }
      const batch = batchRows[0];
      if (!batch) {
        return NextResponse.json({ error: "Selected batch not found." }, { status: 404 });
      }

      let familyId: number | null = null;
      const hasFamily = [
        body.familyName,
        body.fatherName,
        body.motherName,
        body.guardianName,
        body.parentPhone,
        body.parentEmail,
      ].some((v) => String(v || "").trim());

      if (hasFamily) {
        const famName =
          String(body.familyName || body.guardianName || body.fatherName || "").trim() ||
          `${enquiry.student_name.split(/\s+/)[0]} Family`;
        const famRes = await dbQuery<ResultSetHeader>(
          `INSERT INTO families (
            institute_id, family_name, father_name, mother_name, guardian_name, phone, email, address
          ) VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
          [
            famName,
            body.fatherName || null,
            body.motherName || null,
            body.guardianName || null,
            body.parentPhone || enquiry.phone || null,
            body.parentEmail || enquiry.email || null,
            body.address || null,
          ]
        );
        familyId = famRes.insertId;
      }

      const parts = enquiry.student_name.split(/\s+/).filter(Boolean);
      const firstName = parts[0] || enquiry.student_name;
      const middleName = parts.length > 2 ? parts.slice(1, -1).join(" ") : null;
      const lastName = parts.length > 1 ? parts[parts.length - 1] : null;
      const { registrationNo, usedAutoSequence } = await allocateRegistrationNumber({
        manualNumber: requestedRegNo,
        autoGenerate: body.autoGenerateRegNo === true || !requestedRegNo,
      });
      const portalLoginId = registrationNo;
      const portalPassword =
        String(body.portal_password || body.portalPassword || "").trim() ||
        generateStudentPortalPassword();

      try {
        const stuRes = await dbQuery<ResultSetHeader>(
          `INSERT INTO students (
            institute_id, admission_no, full_name, first_name, middle_name, last_name,
            batch_id, batch_name, phone, email, guardian_name, father_name, mother_name,
            guardian_phone, guardian_email, address, portal_login_id, portal_password, family_id, status, admission_date
          ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', COALESCE(?, CURDATE()))`,
          [
            registrationNo,
            enquiry.student_name,
            firstName,
            middleName,
            lastName,
            batch.id,
            batch.name,
            enquiry.phone || null,
            enquiry.email || body.parentEmail || null,
            body.guardianName || null,
            body.fatherName || null,
            body.motherName || null,
            body.parentPhone || enquiry.phone || null,
            body.parentEmail || enquiry.email || null,
            body.address || null,
            portalLoginId,
            portalPassword,
            familyId,
            body.admissionDate ? String(body.admissionDate).slice(0, 10) : null,
          ]
        );

        await commitRegistrationSequence(usedAutoSequence);

        await dbQuery<ResultSetHeader>(
          "UPDATE enquiries SET status = 'Converted' WHERE id = ? AND institute_id = 1",
          [enquiryId]
        );

        return NextResponse.json({
          success: true,
          studentId: stuRes.insertId,
          registrationNumber: registrationNo,
          admissionNumber: registrationNo,
          loginId: portalLoginId,
          portalPassword,
        });
      } catch (err: unknown) {
        if ((err as { code?: string }).code === "ER_DUP_ENTRY") {
          return NextResponse.json(
            { error: "This Registration Number is already in use." },
            { status: 409 }
          );
        }
        throw err;
      }
    }

    const studentName = String(
      body.student_name || body.name || body.studentName || ""
    ).trim();
    if (!studentName) {
      return NextResponse.json(
        { error: "Student name is required." },
        { status: 400 }
      );
    }

    const result = await dbQuery<ResultSetHeader>(
      `INSERT INTO enquiries (
        institute_id, student_name, phone, email, interested_course,
        source, status, notes, follow_up_date
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        studentName,
        body.phone ?? null,
        body.email ?? null,
        body.interested_course ?? body.course ?? null,
        body.source || "Website",
        body.status || "New",
        body.notes ?? body.message ?? null,
        body.follow_up_date ?? body.followUpDate ?? null,
      ]
    );

    const created = await dbQuery<EnquiryRow[]>(
      "SELECT * FROM enquiries WHERE id = ? LIMIT 1",
      [result.insertId]
    );

    return NextResponse.json({
      success: true,
      enquiryId: result.insertId,
      enquiry: created[0] || null,
    });
  } catch (error) {
    console.error("Error in enquiries POST:", error);
    return NextResponse.json(
      { error: "Failed to save enquiry." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "Enquiry ID required." }, { status: 400 });
    }

    const updates: string[] = [];
    const params: unknown[] = [];
    const assign = (col: string, val: unknown) => {
      if (val !== undefined) {
        updates.push(`\`${col}\` = ?`);
        params.push(val);
      }
    };

    assign("student_name", body.student_name ?? body.name ?? body.studentName);
    assign("phone", body.phone);
    assign("email", body.email);
    assign("interested_course", body.interested_course ?? body.course);
    assign("source", body.source);
    assign("status", body.status);
    assign("notes", body.notes ?? body.message);
    assign("follow_up_date", body.follow_up_date ?? body.followUpDate);

    if (updates.length > 0) {
      params.push(id);
      await dbQuery<ResultSetHeader>(
        `UPDATE enquiries SET ${updates.join(", ")} WHERE id = ? AND institute_id = 1`,
        params
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating enquiry:", error);
    return NextResponse.json(
      { error: "Failed to update enquiry." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "Enquiry ID required." }, { status: 400 });
    }

    await dbQuery<ResultSetHeader>(
      "DELETE FROM enquiries WHERE id = ? AND institute_id = 1",
      [id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting enquiry:", error);
    return NextResponse.json(
      { error: "Failed to delete enquiry." },
      { status: 500 }
    );
  }
}
