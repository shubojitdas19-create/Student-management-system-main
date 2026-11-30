"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { getStaffDirectory, loginStaff } from "@/lib/staff-portal";
import { PremiumAuthShell } from "@/components/auth/PremiumAuthShell";

export default function StaffLoginPage() {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const staffList = getStaffDirectory();

      const enteredId = loginId.trim().toUpperCase();
      const enteredPassword = password.trim();

      const staff = staffList.find(
        (item) =>
          String(item.loginId || "").trim().toUpperCase() === enteredId
      );

      if (!staff) {
        setError("Staff ID not found. Check your Login ID.");
        setLoading(false);
        return;
      }

      if (String(staff.loginPassword || "").trim() !== enteredPassword) {
        setError("Incorrect password. Please try again.");
        setLoading(false);
        return;
      }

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
