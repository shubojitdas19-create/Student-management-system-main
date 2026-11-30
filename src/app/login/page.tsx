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

  // Stay inside the portal if already logged in until explicitly signed out
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("studentflow:session");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { email?: string; role?: string };
      if (!parsed?.email && !parsed?.role) return;

      if (parsed.role === "student") {
        router.replace("/student/dashboard");
        return;
      }
      const lastPath = window.localStorage.getItem("studentflow:lastAdminPath");
      const target =
        lastPath && lastPath.startsWith("/admin") && !lastPath.startsWith("//")
          ? lastPath
          : "/admin";
      router.replace(target);
    } catch {
      // ignore invalid session
    }
  }, [router]);

  const fillDemoAdmin = () => {
    setEmail("admin@apexacademy.edu");
    setPassword("admin123");
    setError("");
  };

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

      // Save session in localStorage for local components
      if (typeof window !== "undefined") {
        localStorage.setItem(
          "studentflow:session",
          JSON.stringify({
            email: data.user.email,
            name: data.user.full_name,
            role: data.user.role,
            timestamp: Date.now(),
          })
        );
      }

      router.push(data.redirectTo || "/admin");
      router.refresh();
    } catch {
      setError("Something went wrong. Please check your database connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PremiumAuthShell
      portal="admin"
      identifierLabel="Work Email"
      identifierType="email"
      identifierPlaceholder="admin@apexacademy.edu"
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
      demo={{
        label: "Demo Admin Access",
        identifier: "admin@apexacademy.edu",
        password: "admin123",
        onFill: fillDemoAdmin,
      }}
      footer={
        <>
          Don&apos;t have an institute account?{" "}
          <Link
            href="/signup"
            className="font-semibold text-[var(--sa-accent)] no-underline hover:underline"
          >
            Create one
          </Link>
        </>
      }
    />
  );
}
