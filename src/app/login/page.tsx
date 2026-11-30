"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="auth-brand-mark">S</span>
          <div>
            <strong>STUDY ARENA</strong>
            <small>Student Management</small>
          </div>
        </div>

        <p className="auth-kicker">ADMIN ACCESS</p>
        <h1>Welcome back</h1>
        <p className="auth-subtitle">
          Sign in to manage your institute.
        </p>

        {/* 1-Click Demo Fill Banner */}
        <div
          style={{
            background: "rgba(79, 70, 229, 0.08)",
            border: "1px solid rgba(79, 70, 229, 0.25)",
            borderRadius: "10px",
            padding: "12px 14px",
            marginBottom: "18px",
            fontSize: "12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
          }}
        >
          <div>
            <strong style={{ display: "block", color: "#4f46e5" }}>Demo Admin Credentials:</strong>
            <span style={{ color: "#475569" }}>admin@apexacademy.edu / admin123</span>
          </div>
          <button
            type="button"
            onClick={fillDemoAdmin}
            style={{
              background: "#4f46e5",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              padding: "6px 12px",
              fontSize: "11px",
              fontWeight: 600,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            Auto-fill
          </button>
        </div>

        <form onSubmit={submit}>
          <label>
            Email
            <input
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@apexacademy.edu"
              autoComplete="email"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              name="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </label>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="auth-footer">
          Don&apos;t have an account?{" "}
          <Link href="/signup">
            Create one
          </Link>
        </p>
      </section>
    </main>
  );
}
