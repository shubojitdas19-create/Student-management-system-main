"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PortalComingSoon } from "@/components/auth/PortalComingSoon";
import {
  getLoggedInStudent,
  logoutStudent,
  STUDENT_SESSION_KEY,
  studentDisplayName,
} from "@/lib/student-portal";

interface StudentIdentity {
  name: string;
  identifier?: string;
}

export default function StudentDashboardPage() {
  const router = useRouter();
  const [identity, setIdentity] = useState<StudentIdentity | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    async function verifySession() {
      // 1. Check live server cookie session first
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.user && active) {
            setIdentity({
              name: String(data.user.full_name || "Student"),
              identifier: data.user.admission_no
                ? String(data.user.admission_no)
                : undefined,
            });
            setChecking(false);
            return;
          }
        }
      } catch {
        // Fallback to local session below
      }

      // 2. Fallback to localStorage session saved by /student/login
      try {
        const raw = window.localStorage.getItem(STUDENT_SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            name?: string;
            admissionNo?: string;
            studentId?: string;
          };
          if (parsed && (parsed.name || parsed.studentId) && active) {
            setIdentity({
              name: String(parsed.name || "Student"),
              identifier: parsed.admissionNo || parsed.studentId,
            });
            setChecking(false);
            return;
          }
        }
      } catch {
        // ignore JSON errors
      }

      const localStudent = getLoggedInStudent();
      if (localStudent && active) {
        setIdentity({
          name: studentDisplayName(localStudent),
          identifier: localStudent.admissionNo || localStudent.loginId,
        });
        setChecking(false);
        return;
      }

      if (active) {
        setChecking(false);
        router.replace("/student/login");
      }
    }

    void verifySession();
    return () => {
      active = false;
    };
  }, [router]);

  const handleLogout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore network error
    }
    logoutStudent();
    router.replace("/student/login");
  }, [router]);

  if (checking || !identity) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Loading Student Portal...
      </div>
    );
  }

  return (
    <PortalComingSoon
      role="student"
      userName={identity.name}
      userIdentifier={identity.identifier}
      onLogout={handleLogout}
    />
  );
}
