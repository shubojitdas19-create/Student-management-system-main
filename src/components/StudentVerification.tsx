"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_INSTITUTE_NAME,
  fetchBrandSettings,
  resolveBrandIdentity,
} from "@/lib/brand-settings";
import styles from "./admin/student-verification.module.css";

type VerificationState =
  | "loading"
  | "login"
  | "denied"
  | "not-found"
  | "ready"
  | "error";

type RecordData = Record<string, unknown>;

function display(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  return String(value);
}

function formatDate(value: unknown): string {
  if (!value) return "—";

  const date = new Date(String(value));

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function DetailSection({
  title,
  details,
}: {
  title: string;
  details: [string, unknown][];
}) {
  const visible = details.filter(
    ([, value]) =>
      value !== null &&
      value !== undefined &&
      String(value).trim() !== ""
  );

  if (!visible.length) return null;

  return (
    <section className={styles.section}>
      <h2>{title}</h2>

      <div className={styles.details}>
        {visible.map(([label, value]) => (
          <div className={styles.detailItem} key={label}>
            <span>{label}</span>
            <strong>{display(value)}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function StudentVerification({
  studentId,
}: {
  studentId: string;
}) {
  const [state, setState] = useState<VerificationState>("loading");
  const [message, setMessage] = useState("");
  const [student, setStudent] = useState<RecordData | null>(null);
  const [family, setFamily] = useState<RecordData | null>(null);
  const [batch, setBatch] = useState<RecordData | null>(null);
  const [instituteName, setInstituteName] = useState(DEFAULT_INSTITUTE_NAME);

  useEffect(() => {
    void fetchBrandSettings().then((remote) => {
      const resolved = resolveBrandIdentity(remote);
      if (resolved.instituteName) setInstituteName(resolved.instituteName);
    });
  }, []);

  useEffect(() => {
    let alive = true;

    async function verifyStudent() {
      try {
        setState("loading");
        const res = await fetch(
          `/api/verify/student/${encodeURIComponent(studentId)}`,
          { cache: "no-store" }
        );

        if (!alive) return;

        if (res.status === 401) {
          setState("login");
          return;
        }
        if (res.status === 403) {
          setState("denied");
          return;
        }
        if (res.status === 404) {
          setState("not-found");
          return;
        }

        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.student) {
          throw new Error(data?.error || "Unable to verify this student record.");
        }

        setStudent(data.student as RecordData);
        setFamily((data.family as RecordData) || null);
        setBatch((data.batch as RecordData) || null);
        setState("ready");
      } catch (error) {
        if (!alive) return;
        setMessage(
          error instanceof Error
            ? error.message
            : "Unable to verify this student record."
        );
        setState("error");
      }
    }

    if (!studentId) {
      setState("not-found");
    } else {
      void verifyStudent();
    }

    return () => {
      alive = false;
    };
  }, [studentId]);

  const fullName = student
    ? String(
        student.full_name ||
          [student.first_name, student.middle_name, student.last_name]
            .filter(Boolean)
            .join(" ") ||
          "Student"
      )
    : "";

  const studentDetails: [string, unknown][] = student
    ? [
        ["Student ID", student.id],
        ["Registration Number", student.admission_number],
        ["Full Name", fullName],
        ["Date of Birth", formatDate(student.dob)],
        ["Gender", student.gender],
        ["Phone Number", student.phone],
        ["Email Address", student.email],
        ["Address", student.address],
        ["Admission Date", formatDate(student.admission_date)],
        ["Student Status", student.status],
        ["Batch", batch?.name],
      ]
    : [];

  const familyDetails: [string, unknown][] = family
    ? [
        ["Father Name", family.father_name],
        ["Father Contact", family.father_phone],
        ["Father Email", family.father_email],
        ["Mother Name", family.mother_name],
        ["Guardian Name", family.guardian_name],
        ["Guardian Contact", family.guardian_phone],
        ["Parent Address", family.address],
      ]
    : [];

  const batchDetails: [string, unknown][] = batch
    ? [
        ["Batch Name", batch.name],
        ["Batch Code", batch.code],
        ["Course", batch.course_name],
        ["Academic Year", batch.academic_year],
        ["Batch Status", batch.status],
      ]
    : [];

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <header className={styles.brand}>
          <span>{instituteName}</span>
          <small>STUDENT RECORD VERIFICATION</small>
        </header>

        {state === "loading" && (
          <div className={styles.state}>
            <div className={styles.loader} />
            <h1>Verifying Student</h1>
            <p>Loading the student&apos;s official institute record...</p>
          </div>
        )}

        {state === "login" && (
          <div className={styles.state}>
            <h1>Authorised Login Required</h1>
            <p>
              This QR code is connected to a private student
              record. Please sign in with an authorised institute
              account to view the complete profile.
            </p>

            <a
              href={`/login?next=${encodeURIComponent(
                `/verify/student/${studentId}`
              )}`}
            >
              Sign In
            </a>
          </div>
        )}

        {state === "denied" && (
          <div className={styles.state}>
            <h1>Access Denied</h1>
            <p>
              Your account is not connected to an institute.
              Contact your administrator.
            </p>
          </div>
        )}

        {state === "not-found" && (
          <div className={styles.state}>
            <h1>Student Record Not Found</h1>
            <p>
              The requested student record could not be found
              in your institute.
            </p>
          </div>
        )}

        {state === "error" && (
          <div className={styles.state}>
            <h1>Verification Error</h1>
            <p>{message}</p>
          </div>
        )}

        {state === "ready" && student && (
          <>
            <div className={styles.verified}>
              <span>✓</span>

              <div>
                <strong>Student Record Verified</strong>
                <small>
                  Authenticated institutional database record
                </small>
              </div>
            </div>

            <div className={styles.profileHeader}>
              <div className={styles.avatar}>
                {student.photo_url ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={String(student.photo_url)}
                    alt={fullName}
                  />
                ) : (
                  <span>
                    {fullName.charAt(0).toUpperCase() || "S"}
                  </span>
                )}
              </div>

              <div>
                <h1>{fullName || "Student"}</h1>

                <p>
                  Registration No.{" "}
                  {display(student.admission_number)}
                </p>

                <span className={styles.status}>
                  {display(student.status)}
                </span>
              </div>
            </div>

            <DetailSection
              title="Student Information"
              details={studentDetails}
            />

            <DetailSection
              title="Parent & Family Information"
              details={familyDetails}
            />

            <DetailSection
              title="Batch & Academic Information"
              details={batchDetails}
            />

            <div className={styles.privacy}>
              <strong>Privacy & Verification</strong>
              <p>
                This profile is displayed only after successful
                authentication and institute-level access
                verification. Only information available in the
                connected database can be displayed.
              </p>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
