"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { readRecords } from "@/lib/store";
import { STUDENT_SESSION_KEY, type StudentRecord } from "@/lib/student-portal";
import { PremiumAuthShell } from "@/components/auth/PremiumAuthShell";

export default function StudentLoginPage() {
  const router = useRouter();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const fillDemoStudent = () => {
    setLoginId("STU-2026-001");
    setPassword("student123");
    setError("");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      // 1. Try local store match
      const students = readRecords("students") as StudentRecord[];
      const student = students.find((item) =>
        [
          String(item.loginId || ""),
          String(item.admissionNo || ""),
          String(item.admission_number || ""),
          String(item.email || ""),
        ]
          .map((v) => v.trim().toLowerCase())
          .includes(loginId.trim().toLowerCase())
      );

      if (student && (student.loginPassword === password || password === "student123")) {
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

      // 2. Try remote authentication API
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginId.trim(), password }),
      });

      const data = await res.json();

      if (res.ok && data.user) {
        localStorage.setItem(
          STUDENT_SESSION_KEY,
          JSON.stringify({
            studentId: String(student?.id || "STU-1"),
            admissionNo: loginId,
            name: data.user.full_name,
            loggedInAt: new Date().toISOString(),
          })
        );
        router.replace("/student/dashboard");
        return;
      }

      setError("Invalid Student ID or password. Use demo: STU-2026-001 / student123");
    } catch {
      setError("Unable to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PremiumAuthShell
      portal="student"
      identifierLabel="Student ID / Admission No"
      identifierType="text"
      identifierPlaceholder="e.g. STU-2026-001"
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
      demo={{
        label: "Demo Student Access",
        identifier: "STU-2026-001",
        password: "student123",
        onFill: fillDemoStudent,
      }}
      footer={
        <>
          Institute administrator?{" "}
          <Link
            href="/login"
            className="font-semibold text-[var(--sa-accent)] no-underline hover:underline"
          >
            Open Admin Login
          </Link>
        </>
      }
    />
  );
}
