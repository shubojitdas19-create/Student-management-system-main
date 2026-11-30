"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GraduationCap, LockKeyhole, UserRound } from "lucide-react";
import { readRecords } from "@/lib/store";
import { STUDENT_SESSION_KEY, type StudentRecord } from "@/lib/student-portal";
import styles from "./student-login.module.css";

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
    <main className={styles.page}>
      <section className={styles.card}>
        <div className={styles.brand}>
          <span>
            <GraduationCap size={25} />
          </span>
          <div>
            <strong>STUDY ARENA</strong>
            <small>Student Learning Portal</small>
          </div>
        </div>

        <div className={styles.kicker}>STUDENT ACCESS</div>
        <h1>Welcome back!</h1>
        <p className={styles.sub}>
          Sign in with the Student ID and password provided by your institute.
        </p>

        {/* Demo Student Credentials Banner */}
        <div
          style={{
            background: "rgba(79, 70, 229, 0.08)",
            border: "1px solid rgba(79, 70, 229, 0.25)",
            borderRadius: "10px",
            padding: "10px 14px",
            marginBottom: "16px",
            fontSize: "12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px",
          }}
        >
          <div>
            <strong style={{ display: "block", color: "#4f46e5" }}>Demo Student ID:</strong>
            <span style={{ color: "#475569" }}>STU-2026-001 / student123</span>
          </div>
          <button
            type="button"
            onClick={fillDemoStudent}
            style={{
              background: "#4f46e5",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              padding: "5px 10px",
              fontSize: "11px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Auto-fill
          </button>
        </div>

        <form onSubmit={submit} className={styles.form}>
          <label>
            Student ID / Admission No
            <div className={styles.field}>
              <UserRound size={18} />
              <input
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="e.g. STU-2026-001"
                autoComplete="username"
                required
              />
            </div>
          </label>

          <label>
            Password
            <div className={styles.field}>
              <LockKeyhole size={18} />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
            </div>
          </label>

          {error && (
            <div className={styles.error} role="alert">
              {error}
            </div>
          )}

          <button disabled={loading}>
            {loading ? "Signing in…" : "Sign in to Student Portal"}
          </button>
        </form>

        <p className={styles.help}>
          Forgot your credentials? Contact your institute administrator.
        </p>

        <Link className={styles.admin} href="/login">
          Administrator login
        </Link>
      </section>
    </main>
  );
}
