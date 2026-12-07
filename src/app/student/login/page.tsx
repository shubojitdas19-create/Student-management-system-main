"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { readRecords } from "@/lib/store";
import { STUDENT_SESSION_KEY, type StudentRecord } from "@/lib/student-portal";
import { PremiumAuthShell } from "@/components/auth/PremiumAuthShell";
import { useMainWebsiteUrl } from "@/lib/site-url";

export default function StudentLoginPage() {
  const router = useRouter();
  const contactUrl = useMainWebsiteUrl("/contact");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const trimmedId = loginId.trim();

      // 1. Authenticate against live MySQL database first
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedId, password, portal: "student" }),
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.user) {
        localStorage.setItem(
          STUDENT_SESSION_KEY,
          JSON.stringify({
            studentId: `STU-${data.user.id}`,
            dbId: data.user.id,
            admissionNo: data.user.admission_no || trimmedId,
            name: data.user.full_name,
            loggedInAt: new Date().toISOString(),
          })
        );
        router.replace("/student/dashboard");
        return;
      }

      // 2. Fallback to locally synced record only if password matches configured loginPassword
      const students = readRecords("students") as StudentRecord[];
      const student = students.find((item) =>
        [
          String(item.loginId || ""),
          String(item.admissionNo || ""),
          String(item.admission_number || ""),
          String(item.email || ""),
        ]
          .map((v) => v.trim().toLowerCase())
          .includes(trimmedId.toLowerCase())
      );

      if (student && student.loginPassword && String(student.loginPassword) === password) {
        localStorage.setItem(
          STUDENT_SESSION_KEY,
          JSON.stringify({
            studentId: String(student.id),
            admissionNo: student.admissionNo,
            name: student.name,
            loggedInAt: new Date().toISOString(),
          })
        );
        router.replace("/student/dashboard");
        return;
      }

      setError(
        data?.error ||
          "Invalid Student ID or password. Please contact your institute administration."
      );
    } catch {
      setError("Unable to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PremiumAuthShell
      portal="student"
      identifierLabel="Registration No. / Student ID"
      identifierType="text"
      identifierPlaceholder="e.g. SIE-2026-0001"
      identifierAutoComplete="username"
      identifierValue={loginId}
      onIdentifierChange={setLoginId}
      passwordValue={password}
      onPasswordChange={setPassword}
      passwordPlaceholder="Enter your password"
      error={error}
      loading={loading}
      submitLabel="Sign In to Student Portal"
      loadingLabel="Signing in..."
      onSubmit={submit}
      showPortalSwitcher={false}
      footer={
        <span>
          Need your Student ID or password? Contact your{" "}
          <a
            href={contactUrl}
            className="font-semibold text-[var(--sa-accent)] no-underline hover:underline"
          >
            institute desk
          </a>
          .
        </span>
      }
    />
  );
}
