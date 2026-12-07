"use client";

import { useState, type FormEvent } from "react";
import { getStaffDirectory, loginStaff } from "@/lib/staff-portal";
import { PremiumAuthShell } from "@/components/auth/PremiumAuthShell";
import { useMainWebsiteUrl } from "@/lib/site-url";

export default function StaffLoginPage() {
  const contactUrl = useMainWebsiteUrl("/contact");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const trimmedId = loginId.trim();
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedId, password: password.trim(), portal: "staff" }),
      });

      const data = await res.json().catch(() => null);
      if (res.ok && data?.user) {
        loginStaff(String(data.user.staff_id || data.user.id));
        window.location.assign("/staff/dashboard");
        return;
      }

      // Local directory fallback only if same-browser local session
      const staffList = getStaffDirectory();
      const enteredId = trimmedId.toUpperCase();
      const enteredPassword = password.trim();

      const staff = staffList.find(
        (item) =>
          String(item.loginId || "").trim().toUpperCase() === enteredId
      );

      if (staff && String(staff.loginPassword || "").trim() === enteredPassword) {
        if (
          String(staff.status || "Active").toLowerCase() !== "active" ||
          staff.portalEnabled === false
        ) {
          setError("Your Staff Portal access is disabled.");
          setLoading(false);
          return;
        }
        loginStaff(String(staff.id));
        window.location.assign("/staff/dashboard");
        return;
      }

      setError(data?.error || "Staff ID not found or incorrect password.");
      setLoading(false);
    } catch (err) {
      console.error("Staff login error:", err);
      setError("Login failed. Please contact the administrator.");
      setLoading(false);
    }
  }

  return (
    <PremiumAuthShell
      portal="staff"
      identifierLabel="Staff Login ID"
      identifierType="text"
      identifierPlaceholder="e.g. SA-AD-TF001"
      identifierAutoComplete="username"
      identifierValue={loginId}
      onIdentifierChange={setLoginId}
      passwordValue={password}
      onPasswordChange={setPassword}
      passwordPlaceholder="Enter your password"
      error={error}
      loading={loading}
      submitLabel="Sign In to Staff Portal"
      loadingLabel="Signing in..."
      onSubmit={handleLogin}
      showPortalSwitcher={false}
      footer={
        <span>
          Need help with your Staff ID? Contact your{" "}
          <a
            href={contactUrl}
            className="font-semibold text-[var(--sa-accent)] no-underline hover:underline"
          >
            institute administrator
          </a>
          .
        </span>
      }
    />
  );
}
