"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PremiumAuthShell } from "@/components/auth/PremiumAuthShell";

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Verify against server cookie session before auto-redirecting so expired cookies never loop
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        const data = await res.json().catch(() => null);
        const user = (res.ok ? data?.user : null) as {
          role?: string;
          staff_id?: number;
        } | null;
        if (!user) {
          try {
            window.localStorage.removeItem("studentflow:session");
          } catch {
            // ignore
          }
          return;
        }
        if (user.role === "student") {
          router.replace("/student/dashboard");
          return;
        }
        if (user.staff_id) {
          router.replace("/staff/dashboard");
          return;
        }
        const nextParam = new URLSearchParams(window.location.search).get("next");
        const safeNext =
          nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
            ? nextParam
            : null;
        const lastPath = window.localStorage.getItem("studentflow:lastAdminPath");
        const target =
          safeNext ||
          (lastPath && lastPath.startsWith("/admin") && !lastPath.startsWith("//")
            ? lastPath
            : "/admin");
        router.replace(target);
      })
      .catch(() => {
        // stay on login page
      });
    return () => {
      active = false;
    };
  }, [router]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setError(data.error || "Authentication failed.");
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem(
          "studentflow:session",
          JSON.stringify({
            id: data.user.id,
            email: data.user.email,
            name: data.user.full_name,
            role: data.user.role,
            timestamp: Date.now(),
          })
        );
      }

      const nextParam =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null;
      const safeNext =
        nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
          ? nextParam
          : null;

      router.push(safeNext || data.redirectTo || "/admin");
      router.refresh();
    } catch {
      setError("Unable to reach authentication service. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PremiumAuthShell
      portal="admin"
      showPortalSwitcher={false}
      identifierLabel="Work Email"
      identifierType="email"
      identifierPlaceholder="Enter your administrator email"
      identifierAutoComplete="email"
      identifierValue={email}
      onIdentifierChange={setEmail}
      passwordValue={password}
      onPasswordChange={setPassword}
      passwordPlaceholder="Enter your password"
      error={error}
      loading={loading}
      submitLabel="Sign In to Console"
      loadingLabel="Signing in..."
      onSubmit={submit}
      footer={
        <>
          Prospective student or parent?{" "}
          <Link
            href="/admission"
            className="font-semibold text-[var(--sa-accent)] no-underline hover:underline"
          >
            Submit an admission enquiry
          </Link>
        </>
      }
    />
  );
}
