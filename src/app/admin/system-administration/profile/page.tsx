"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Eye,
  EyeOff,
  Globe,
  GraduationCap,
  ImageIcon,
  KeyRound,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Settings2,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  BRAND_UPDATED_EVENT,
  DEFAULT_INSTITUTE_LOGO,
  DEFAULT_INSTITUTE_NAME,
  fetchBrandSettings,
  readBrandSettings,
  type BrandSettings,
} from "@/lib/brand-settings";
import {
  ActionButton,
  ActionLink,
  AdminWorkspace,
  PageToolbar,
  StatusIndicator,
  useAdminToast,
} from "@/components/admin/ui";

type ProfileRecord = Record<string, unknown>;

function textOf(value: unknown, fallback = ""): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

function KeyValueCell({
  label,
  value,
  icon,
  mono = false,
}: {
  label: string;
  value?: unknown;
  icon?: ReactNode;
  mono?: boolean;
}) {
  const display = textOf(value, "Not provided");
  const isEmpty = display === "Not provided";
  return (
    <div className="flex flex-col gap-1 border-b border-[var(--sa-border)] px-4 py-3 last:border-b-0 sm:px-5">
      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--sa-text-muted)]">
        {icon && <span className="shrink-0 opacity-80">{icon}</span>}
        <span>{label}</span>
      </span>
      <span
        className={`break-words text-[13.5px] font-semibold ${
          mono ? "sa-num" : ""
        } ${isEmpty ? "font-normal text-[var(--sa-text-muted)]" : "text-[var(--sa-text)]"}`}
      >
        {display}
      </span>
    </div>
  );
}

export default function SystemProfilePage() {
  const toast = useAdminToast();
  const [user, setUser] = useState<ProfileRecord | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [institute, setInstitute] = useState<ProfileRecord>({});
  const [settings, setSettings] = useState<ProfileRecord>({});
  const [brand, setBrand] = useState<BrandSettings>({});

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  const loadLocalData = useCallback(() => {
    try {
      const brandSettings = readBrandSettings();
      setBrand(brandSettings);
      setInstitute({
        name: brandSettings.instituteName || "",
        director: brandSettings.principalName || "",
        email: brandSettings.email || "",
        mobile: brandSettings.phone || "",
        address: brandSettings.address || "",
        city: brandSettings.city || "",
        state: brandSettings.state || "",
        postalCode: brandSettings.pincode || "",
        registrationNumber: brandSettings.registrationNumber || "",
        website: brandSettings.website || "",
        academicYear: brandSettings.academicYear || "",
        logoDataUrl: brandSettings.logoDataUrl || "",
      });
      setSettings({
        academicYear: brandSettings.academicYear || "",
        timezone: brandSettings.timezone || "",
        currency: brandSettings.currency || "",
        attendanceMode: brandSettings.attendanceMode || "",
        theme: brandSettings.theme || "",
      });
    } catch {
      // Keep safe defaults
    }
  }, []);

  const loadUser = useCallback(async () => {
    setAuthLoading(true);
    try {
      await fetchBrandSettings();
      loadLocalData();

      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.user) {
          setUser(data.user as ProfileRecord);
          return;
        }
      }
      const rawSession = window.localStorage.getItem("studentflow:session");
      if (rawSession) {
        setUser(JSON.parse(rawSession) as ProfileRecord);
        return;
      }
      setUser(null);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, [loadLocalData]);

  useEffect(() => {
    loadLocalData();
    void loadUser();

    const refreshData = () => {
      loadLocalData();
    };

    window.addEventListener(BRAND_UPDATED_EVENT, refreshData);
    window.addEventListener("studentflow-data", refreshData);
    window.addEventListener("storage", refreshData);

    return () => {
      window.removeEventListener(BRAND_UPDATED_EVENT, refreshData);
      window.removeEventListener("studentflow-data", refreshData);
      window.removeEventListener("storage", refreshData);
    };
  }, [loadLocalData, loadUser]);

  const instituteName =
    textOf(institute.name) || textOf(brand.instituteName) || DEFAULT_INSTITUTE_NAME;
  const principalName =
    textOf(institute.director) || textOf(brand.principalName) || "Principal not added";
  const instituteLogo =
    textOf(brand.logoDataUrl) || textOf(institute.logoDataUrl) || DEFAULT_INSTITUTE_LOGO;

  const userMetadata =
    user?.user_metadata && typeof user.user_metadata === "object"
      ? (user.user_metadata as ProfileRecord)
      : undefined;

  const fullName =
    [user?.first_name, user?.middle_name, user?.last_name]
      .map((part) => textOf(part))
      .filter(Boolean)
      .join(" ") ||
    textOf(user?.full_name) ||
    textOf(user?.name) ||
    textOf(userMetadata?.full_name) ||
    textOf(user?.email) ||
    "Administrator";

  const accountRole =
    textOf(user?.role) ||
    textOf(user?.user_role) ||
    textOf(user?.account_type) ||
    "Administrator";

  const rawCreatedAt = textOf(user?.created_at);
  const createdDate = rawCreatedAt
    ? new Date(rawCreatedAt).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "Not available";

  const activeAcademicYear =
    textOf(institute.academicYear) ||
    textOf(settings.academicYear) ||
    "Academic year not set";

  const handlePasswordChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please fill in all password fields.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    setChangingPassword(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to update password.");
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated", "Your administrator password has been changed.");
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Unable to update password."
      );
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Profile"
        subtitle="Administrator account details, institute identity, branding, and active preferences."
        leading={
          <ActionLink
            href="/admin/system-administration"
            variant="ghost"
            icon={<ArrowLeft className="h-4 w-4" />}
            className="px-2"
          >
            System Admin
          </ActionLink>
        }
        actions={
          <>
            <ActionButton
              variant="secondary"
              icon={<RefreshCw className={`h-3.5 w-3.5 ${authLoading ? "animate-spin" : ""}`} />}
              onClick={() => {
                loadLocalData();
                void loadUser();
              }}
            >
              Refresh
            </ActionButton>
            <ActionLink
              href="/admin/system-administration/settings"
              variant="primary"
              icon={<Settings2 className="h-4 w-4" />}
            >
              Edit Details
            </ActionLink>
          </>
        }
      />

      {/* Flush Institute Identity Banner */}
      <section className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-4 md:px-5">
        <div className="flex min-w-0 items-center gap-4">
          <div
            className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--sa-border)] ${
              instituteLogo ? "bg-white p-0.5" : "bg-[var(--sa-surface-subtle)] p-1.5"
            }`}
          >
            {instituteLogo ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={instituteLogo}
                alt={`${instituteName} logo`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            ) : (
              <Building2 className="h-7 w-7 text-[var(--sa-text-muted)]" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-[18px] font-bold tracking-tight text-[var(--sa-text)]">
                {instituteName}
              </h2>
              <StatusIndicator label={accountRole} tone="info" />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--sa-text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4 text-[var(--sa-text-muted)]" />
                {principalName}
              </span>
              <span className="text-[var(--sa-text-muted)]">·</span>
              <span className="sa-num inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
                {activeAcademicYear}
              </span>
            </div>
          </div>
        </div>

        <ActionLink
          href="/admin/system-administration/settings"
          variant="secondary"
          icon={<Settings2 className="h-3.5 w-3.5" />}
        >
          Update Branding
        </ActionLink>
      </section>

      {/* Main Split Grid: Administrator & Institute Details */}
      <div className="grid grid-cols-1 border-b border-[var(--sa-border)] xl:grid-cols-2">
        {/* Administrator Details */}
        <section className="flex flex-col border-b border-[var(--sa-border)] bg-[var(--sa-surface)] xl:border-b-0 xl:border-r">
          <div className="flex items-center gap-2.5 border-b border-[var(--sa-border)] px-4 py-3.5 md:px-5">
            <UserRound className="h-4 w-4 text-[var(--sa-accent)]" />
            <div>
              <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">
                Administrator Details
              </h3>
              <p className="text-[12px] text-[var(--sa-text-muted)]">
                Authenticated account information
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[var(--sa-border)] sm:grid-cols-2 sm:divide-y-0">
            <div className="divide-y divide-[var(--sa-border)] sm:border-r sm:border-[var(--sa-border)]">
              <KeyValueCell
                label="Full Name"
                value={authLoading ? "Loading..." : fullName}
                icon={<UserRound className="h-3.5 w-3.5" />}
              />
              <KeyValueCell
                label="Email Address"
                value={user?.email}
                icon={<Mail className="h-3.5 w-3.5" />}
              />
              <KeyValueCell
                label="Phone Number"
                value={user?.phone || user?.mobile || user?.phone_number}
                icon={<Phone className="h-3.5 w-3.5" />}
                mono
              />
            </div>
            <div className="divide-y divide-[var(--sa-border)]">
              <KeyValueCell
                label="User ID"
                value={user?.id}
                icon={<ShieldCheck className="h-3.5 w-3.5" />}
                mono
              />
              <KeyValueCell label="Account Role" value={accountRole} />
              <KeyValueCell
                label="Account Created"
                value={createdDate}
                icon={<CalendarDays className="h-3.5 w-3.5" />}
                mono
              />
            </div>
          </div>
        </section>

        {/* Institute Details */}
        <section className="flex flex-col bg-[var(--sa-surface)]">
          <div className="flex items-center gap-2.5 border-b border-[var(--sa-border)] px-4 py-3.5 md:px-5">
            <Building2 className="h-4 w-4 text-[var(--sa-accent)]" />
            <div>
              <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">
                Institute Details
              </h3>
              <p className="text-[12px] text-[var(--sa-text-muted)]">
                Official saved institute information
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2">
            <div className="divide-y divide-[var(--sa-border)] border-b border-[var(--sa-border)] sm:border-b-0 sm:border-r">
              <KeyValueCell
                label="Institute Name"
                value={instituteName}
                icon={<Building2 className="h-3.5 w-3.5" />}
              />
              <KeyValueCell
                label="Principal Name"
                value={principalName}
                icon={<UserRound className="h-3.5 w-3.5" />}
              />
              <KeyValueCell
                label="Registration Number"
                value={institute.registrationNumber || institute.registrationNo}
                mono
              />
              <KeyValueCell
                label="Institute Email"
                value={institute.email}
                icon={<Mail className="h-3.5 w-3.5" />}
              />
              <KeyValueCell
                label="Contact Number"
                value={institute.mobile || institute.phone}
                icon={<Phone className="h-3.5 w-3.5" />}
                mono
              />
              <KeyValueCell
                label="Website"
                value={institute.website}
                icon={<Globe className="h-3.5 w-3.5" />}
              />
            </div>

            <div className="divide-y divide-[var(--sa-border)]">
              <KeyValueCell
                label="Full Address"
                value={institute.address}
                icon={<MapPin className="h-3.5 w-3.5" />}
              />
              <KeyValueCell
                label="City / State"
                value={[institute.city, institute.state]
                  .map((p) => textOf(p))
                  .filter(Boolean)
                  .join(", ")}
              />
              <KeyValueCell
                label="Postal Code"
                value={institute.postalCode || institute.pincode}
                mono
              />
              <KeyValueCell
                label="Country"
                value={institute.country || "India"}
              />
              <KeyValueCell
                label="Academic Year"
                value={institute.academicYear || settings.academicYear}
                icon={<CalendarDays className="h-3.5 w-3.5" />}
                mono
              />
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Split: Branding Card & System Preferences */}
      <div className="grid flex-1 grid-cols-1 bg-[var(--sa-canvas)] xl:grid-cols-[1fr_1.4fr]">
        <section className="flex flex-col border-b border-[var(--sa-border)] bg-[var(--sa-surface)] xl:border-b-0 xl:border-r">
          <div className="flex items-center gap-2.5 border-b border-[var(--sa-border)] px-4 py-3.5 md:px-5">
            <ImageIcon className="h-4 w-4 text-[var(--sa-accent)]" />
            <div>
              <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">
                Institute Branding
              </h3>
              <p className="text-[12px] text-[var(--sa-text-muted)]">
                Official logo displayed across admin and printed documents
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 p-4 md:p-5">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[var(--sa-border)] bg-white p-2">
              {instituteLogo ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={instituteLogo}
                  alt="Official institute logo"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              ) : (
                <Building2 className="h-9 w-9 text-slate-400" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="truncate text-[15px] font-semibold text-[var(--sa-text)]">
                {instituteName}
              </div>
              <StatusIndicator
                label={instituteLogo ? "Official logo uploaded" : "No logo uploaded yet"}
                tone={instituteLogo ? "success" : "neutral"}
              />
              <div className="pt-1">
                <ActionLink
                  href="/admin/system-administration/settings"
                  variant="secondary"
                  icon={<Settings2 className="h-3.5 w-3.5" />}
                >
                  Change Logo
                </ActionLink>
              </div>
            </div>
          </div>
        </section>

        <section className="flex flex-col bg-[var(--sa-surface)]">
          <div className="flex items-center gap-2.5 border-b border-[var(--sa-border)] px-4 py-3.5 md:px-5">
            <Settings2 className="h-4 w-4 text-[var(--sa-accent)]" />
            <div>
              <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">
                System Preferences
              </h3>
              <p className="text-[12px] text-[var(--sa-text-muted)]">
                Current saved application defaults
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 divide-x divide-y divide-[var(--sa-border)]">
            <KeyValueCell label="Theme" value={settings.theme || "Light"} />
            <KeyValueCell
              label="Timezone"
              value={settings.timezone || "Asia/Kolkata"}
              mono
            />
            <KeyValueCell label="Currency" value={settings.currency || "INR"} mono />
            <KeyValueCell
              label="Attendance Mode"
              value={settings.attendanceMode || "Daily"}
            />
          </div>
        </section>
      </div>

      {/* Account Security · Change Password */}
      <section className="border-t border-[var(--sa-border)] bg-[var(--sa-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sa-border)] px-4 py-3.5 md:px-5">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-[var(--sa-accent)]" />
            <div>
              <h3 className="text-[14.5px] font-semibold text-[var(--sa-text)]">
                Account Security
              </h3>
              <p className="text-[12px] text-[var(--sa-text-muted)]">
                Update your administrator sign-in password
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPasswords((prev) => !prev)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[12px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:text-[var(--sa-text)]"
          >
            {showPasswords ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                <span>Hide passwords</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>Show passwords</span>
              </>
            )}
          </button>
        </div>

        <form onSubmit={handlePasswordChange} className="p-4 md:p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label
                htmlFor="sa-current-password"
                className="mb-1.5 block text-[12px] font-medium text-[var(--sa-text-secondary)]"
              >
                Current Password
              </label>
              <input
                id="sa-current-password"
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                autoComplete="current-password"
                className="h-[44px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]"
              />
            </div>

            <div>
              <label
                htmlFor="sa-new-password"
                className="mb-1.5 block text-[12px] font-medium text-[var(--sa-text-secondary)]"
              >
                New Password
              </label>
              <input
                id="sa-new-password"
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                autoComplete="new-password"
                className="h-[44px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]"
              />
            </div>

            <div>
              <label
                htmlFor="sa-confirm-password"
                className="mb-1.5 block text-[12px] font-medium text-[var(--sa-text-secondary)]"
              >
                Confirm New Password
              </label>
              <input
                id="sa-confirm-password"
                type={showPasswords ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                autoComplete="new-password"
                className="h-[44px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]"
              />
            </div>
          </div>

          {passwordError && (
            <p className="mt-3 rounded-lg border border-[var(--sa-danger)]/30 bg-[var(--sa-danger-soft)] px-3 py-2 text-[12.5px] font-medium text-[var(--sa-danger)]">
              {passwordError}
            </p>
          )}

          <div className="mt-4 flex justify-end">
            <ActionButton
              type="submit"
              variant="primary"
              loading={changingPassword}
              icon={<LockKeyhole className="h-3.5 w-3.5" />}
            >
              Update Password
            </ActionButton>
          </div>
        </form>
      </section>
    </AdminWorkspace>
  );
}
