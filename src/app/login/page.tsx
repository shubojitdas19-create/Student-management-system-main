"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
  X,
} from "lucide-react";
import { PremiumAuthShell } from "@/components/auth/PremiumAuthShell";

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Forgot Password / Email OTP Reset Modal State
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState<"email" | "verify" | "done">("email");
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPass, setResetNewPass] = useState("");
  const [resetConfirmPass, setResetConfirmPass] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetInfo, setResetInfo] = useState("");
  const [resetBusy, setResetBusy] = useState(false);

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

  function openResetModal() {
    setResetEmail(email.trim());
    setResetOtp("");
    setResetNewPass("");
    setResetConfirmPass("");
    setResetError("");
    setResetInfo("");
    setResetStep("email");
    setResetOpen(true);
  }

  async function handleSendOtp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setResetError("");
    setResetInfo("");
    const targetEmail = resetEmail.trim().toLowerCase();
    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      setResetError("Please enter a valid administrator email.");
      return;
    }

    setResetBusy(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setResetError(data?.error || "Unable to send verification code.");
        return;
      }
      setResetInfo(
        data?.message ||
          "Verification code sent. Please check your inbox (and spam folder)."
      );
      setResetStep("verify");
    } catch {
      setResetError("Network error while sending verification code.");
    } finally {
      setResetBusy(false);
    }
  }

  async function handleResetPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setResetError("");
    if (!/^\d{6}$/.test(resetOtp.trim())) {
      setResetError("Please enter the 6-digit verification code.");
      return;
    }
    if (resetNewPass.length < 8) {
      setResetError("New password must be at least 8 characters.");
      return;
    }
    if (resetNewPass !== resetConfirmPass) {
      setResetError("Passwords do not match.");
      return;
    }

    setResetBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: resetEmail.trim().toLowerCase(),
          otp: resetOtp.trim(),
          newPassword: resetNewPass,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setResetError(data?.error || "Unable to reset password.");
        return;
      }
      setEmail(
        data?.loginEmail
          ? String(data.loginEmail)
          : resetEmail.trim().toLowerCase()
      );
      setPassword("");
      setResetStep("done");
    } catch {
      setResetError("Network error while resetting password.");
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <>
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
        onForgotPassword={openResetModal}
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

      {resetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-reset-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#0f2b5b] via-[#1d4ed8] to-[#d99b26]" />
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0f2b5b]">
                  <ShieldCheck className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2
                    id="admin-reset-title"
                    className="text-base font-bold text-slate-950"
                  >
                    Reset Admin Password
                  </h2>
                  <p className="text-xs text-slate-500">
                    Email OTP verification · Expires in 10 mins
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetOpen(false)}
                aria-label="Close password reset"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              {resetError && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{resetError}</span>
                </div>
              )}

              {resetStep === "email" && (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <p className="text-xs leading-relaxed text-slate-600">
                    Enter your registered administrator email address. We will
                    send a 6-digit verification code to confirm your identity.
                  </p>
                  <div>
                    <label
                      htmlFor="reset-admin-email"
                      className="mb-1.5 block text-xs font-semibold text-slate-800"
                    >
                      Administrator Email
                    </label>
                    <div className="relative flex h-11 items-center rounded-xl border border-slate-300 bg-white px-3 focus-within:border-[#0f2b5b] focus-within:ring-2 focus-within:ring-[#0f2b5b]/15">
                      <Mail className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" />
                      <input
                        id="reset-admin-email"
                        type="email"
                        required
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="admin@siddharth-institute.in"
                        className="h-full w-full border-0 bg-transparent text-sm text-slate-900 outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={resetBusy}
                    className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0f2b5b] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0a1f44] disabled:opacity-60"
                  >
                    {resetBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {resetBusy ? "Sending Code..." : "Send Verification Code"}
                    </span>
                  </button>
                </form>
              )}

              {resetStep === "verify" && (
                <form onSubmit={handleResetPassword} className="space-y-3.5">
                  {resetInfo && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
                      {resetInfo}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="reset-otp"
                      className="mb-1 block text-xs font-semibold text-slate-800"
                    >
                      6-Digit Verification Code
                    </label>
                    <input
                      id="reset-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={resetOtp}
                      onChange={(e) =>
                        setResetOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="123456"
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-center font-mono text-lg font-bold tracking-[0.35em] text-slate-900 outline-none focus:border-[#0f2b5b] focus:ring-2 focus:ring-[#0f2b5b]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reset-new-password"
                      className="mb-1 block text-xs font-semibold text-slate-800"
                    >
                      New Password (min. 8 characters)
                    </label>
                    <div className="relative flex h-11 items-center rounded-xl border border-slate-300 bg-white px-3 focus-within:border-[#0f2b5b] focus-within:ring-2 focus-within:ring-[#0f2b5b]/15">
                      <KeyRound className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" />
                      <input
                        id="reset-new-password"
                        type="password"
                        minLength={8}
                        required
                        value={resetNewPass}
                        onChange={(e) => setResetNewPass(e.target.value)}
                        placeholder="Enter new password"
                        className="h-full w-full border-0 bg-transparent text-sm text-slate-900 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reset-confirm-password"
                      className="mb-1 block text-xs font-semibold text-slate-800"
                    >
                      Confirm New Password
                    </label>
                    <input
                      id="reset-confirm-password"
                      type="password"
                      minLength={8}
                      required
                      value={resetConfirmPass}
                      onChange={(e) => setResetConfirmPass(e.target.value)}
                      placeholder="Re-enter new password"
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0f2b5b] focus:ring-2 focus:ring-[#0f2b5b]/15"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setResetStep("email");
                        setResetError("");
                      }}
                      className="cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-slate-600 hover:text-[#0f2b5b]"
                    >
                      Resend / Change Email
                    </button>
                    <button
                      type="submit"
                      disabled={resetBusy}
                      className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0f2b5b] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0a1f44] disabled:opacity-60"
                    >
                      {resetBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>{resetBusy ? "Resetting..." : "Reset Password"}</span>
                    </button>
                  </div>
                </form>
              )}

              {resetStep === "done" && (
                <div className="space-y-4 py-2 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-6 w-6" />
                  </span>
                  <div className="space-y-1">
                    <p className="text-base font-bold text-slate-950">
                      Password Updated
                    </p>
                    <p className="text-xs text-slate-600">
                      Your administrator password has been reset. You can now
                      sign in with your new password.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setResetOpen(false)}
                    className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-xl bg-[#0f2b5b] px-4 text-sm font-semibold text-white hover:bg-[#0a1f44]"
                  >
                    Back to Sign In
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
