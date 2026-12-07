"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PortalComingSoon } from "@/components/auth/PortalComingSoon";
import {
  getLoggedInStaff,
  getStaffSession,
  logoutStaff,
} from "@/lib/staff-portal";

interface StaffIdentity {
  name: string;
  identifier?: string;
}

export default function StaffDashboardPage() {
  const router = useRouter();
  const [identity, setIdentity] = useState<StaffIdentity | null>(null);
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
              name: String(data.user.full_name || "Faculty Member"),
              identifier: data.user.email ? String(data.user.email) : undefined,
            });
            setChecking(false);
            return;
          }
        }
      } catch {
        // Fallback to local session below
      }

      // 2. Fallback to localStorage session saved by /staff/login
      const sessionId = getStaffSession();
      if (sessionId && active) {
        const current = getLoggedInStaff() as {
          name?: string;
          loginId?: string;
        } | null;
        setIdentity({
          name: current?.name ? String(current.name) : "Faculty Member",
          identifier: current?.loginId ? String(current.loginId) : undefined,
        });
        setChecking(false);
        return;
      }

      if (active) {
        setChecking(false);
        router.replace("/staff/login");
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
    logoutStaff();
    router.replace("/staff/login");
  }, [router]);

  if (checking || !identity) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Loading Staff Portal...
      </div>
    );
  }

  return (
    <PortalComingSoon
      role="staff"
      userName={identity.name}
      userIdentifier={identity.identifier}
      onLogout={handleLogout}
    />
  );
}
