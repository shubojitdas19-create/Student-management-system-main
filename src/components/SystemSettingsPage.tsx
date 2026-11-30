"use client";

import { type ChangeEvent, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Globe,
  ImagePlus,
  RotateCcw,
  Save,
  Settings2,
} from "lucide-react";
import { readRecords, upsertRecord } from "@/lib/store";
import { readBrandSettings, saveBrandSettings } from "@/lib/brand-settings";
import {
  ActionButton,
  ActionLink,
  AdminWorkspace,
  PageToolbar,
  useAdminToast,
} from "@/components/admin/ui";

type FormState = {
  name: string;
  director: string;
  registrationNumber: string;
  email: string;
  mobile: string;
  website: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  academicYear: string;
  timezone: string;
  currency: string;
  attendanceMode: string;
  theme: string;
};

const defaults: FormState = {
  name: "",
  director: "",
  registrationNumber: "",
  email: "",
  mobile: "",
  website: "",
  address: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  academicYear: "2026-27",
  timezone: "Asia/Kolkata",
  currency: "INR",
  attendanceMode: "Daily",
  theme: "Light",
};

async function optimizeLogo(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file.");
  }

  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Logo file must be smaller than 8 MB.");
  }

  const source = await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Unable to read this image."));
    };

    img.src = url;
  });

  const scale = Math.min(1, 640 / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Image processing is not available.");
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL("image/webp", 0.75);
}

const inputClass =
  "h-[44px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const textareaClass =
  "w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2.5 text-[13.5px] leading-relaxed text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";

const labelClass =
  "block text-[12px] font-semibold text-[var(--sa-text-secondary)] mb-1.5";

export default function SystemSettingsPage() {
  const toast = useAdminToast();

  const [form, setForm] = useState<FormState>(defaults);
  const [logo, setLogo] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const academy = readRecords("academy-profile")[0] || {};
      const settings = readRecords("settings")[0] || {};
      const brand = readBrandSettings();

      setForm({
        name: String(academy.name || brand.instituteName || ""),
        director: String(academy.director || brand.principalName || ""),
        registrationNumber: String(
          academy.registrationNumber || academy.registrationNo || ""
        ),
        email: String(academy.email || ""),
        mobile: String(academy.mobile || academy.phone || ""),
        website: String(academy.website || ""),
        address: String(academy.address || ""),
        city: String(academy.city || ""),
        state: String(academy.state || ""),
        postalCode: String(academy.postalCode || academy.pincode || ""),
        country: String(academy.country || "India"),
        academicYear: String(
          settings.academicYear || academy.academicYear || "2026-27"
        ),
        timezone: String(settings.timezone || "Asia/Kolkata"),
        currency: String(settings.currency || "INR"),
        attendanceMode: String(settings.attendanceMode || "Daily"),
        theme: String(settings.theme || "Light"),
      });

      setLogo(brand.logoDataUrl || String(academy.logoDataUrl || ""));
    } catch {
      setError("Unable to load existing settings.");
    }
  }, []);

  const update = (key: keyof FormState, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setSaved(false);
    setError("");
  };

  const chooseLogo = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");
    setSaved(false);

    try {
      const optimized = await optimizeLogo(file);
      setLogo(optimized);
      toast.info("Logo preview ready", "Click Save All Settings to apply changes.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo upload failed.");
    }

    event.target.value = "";
  };

  const clearLogo = () => {
    setLogo("");
    setSaved(false);
  };

  const save = () => {
    if (saving) return;

    setError("");
    setSaved(false);

    if (!form.name.trim()) {
      setError("Institute name is required.");
      return;
    }

    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError("Please enter a valid institute email.");
      return;
    }

    setSaving(true);

    try {
      const academyRecords = readRecords("academy-profile");
      const settingsRecords = readRecords("settings");

      const existingAcademy = academyRecords[0];
      const existingSettings = settingsRecords[0];

      const academyResult = upsertRecord(
        "academy-profile",
        {
          name: form.name.trim(),
          director: form.director.trim(),
          registrationNumber: form.registrationNumber,
          email: form.email,
          mobile: form.mobile,
          website: form.website,
          address: form.address,
          city: form.city,
          state: form.state,
          postalCode: form.postalCode,
          country: form.country,
          academicYear: form.academicYear,
          logoDataUrl: logo,
        },
        existingAcademy?.id
      );

      if (!academyResult?.id) {
        throw new Error("Institute information could not be saved.");
      }

      const settingsResult = upsertRecord(
        "settings",
        {
          theme: form.theme,
          timezone: form.timezone,
          academicYear: form.academicYear,
          currency: form.currency,
          attendanceMode: form.attendanceMode,
        },
        existingSettings?.id
      );

      if (!settingsResult?.id) {
        throw new Error("Application preferences could not be saved.");
      }

      void saveBrandSettings({
        instituteName: form.name.trim(),
        principalName: form.director.trim(),
        logoDataUrl: logo,
      });

      const verifyAcademy = readRecords("academy-profile")[0];
      const verifySettings = readRecords("settings")[0];
      const verifyBrand = readBrandSettings();

      if (
        verifyAcademy?.name !== form.name.trim() ||
        verifyAcademy?.director !== form.director.trim()
      ) {
        throw new Error("Institute information verification failed.");
      }

      if (
        verifySettings?.theme !== form.theme ||
        verifySettings?.currency !== form.currency
      ) {
        throw new Error("Application settings verification failed.");
      }

      if (
        verifyBrand.instituteName !== form.name.trim() ||
        verifyBrand.principalName !== form.director.trim()
      ) {
        throw new Error("Institute branding verification failed.");
      }

      const nextTheme = form.theme === "Dark" ? "dark" : "light";
      localStorage.setItem("studentflow:theme", nextTheme);
      document.documentElement.classList.toggle("dark-more", nextTheme === "dark");
      document.documentElement.classList.toggle("sa-dark", nextTheme === "dark");

      window.dispatchEvent(new Event("studentflow-theme-updated"));
      window.dispatchEvent(new Event("studentflow-data"));
      window.dispatchEvent(new Event("studentflow-brand-updated"));

      setSaved(true);
      toast.success(
        "Settings saved",
        "Institute branding and application preferences have been updated."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save settings. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminWorkspace>
      <PageToolbar
        title="Settings"
        subtitle="Update institute identity, official logo, contact information, and workspace defaults."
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
          <ActionButton
            variant="primary"
            loading={saving}
            icon={saved ? <CheckCircle2 className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            onClick={save}
          >
            {saved ? "Saved" : "Save All Settings"}
          </ActionButton>
        }
      />

      {error && (
        <div className="flex items-center gap-2 border-b border-[var(--sa-danger)]/25 bg-[var(--sa-danger-soft)] px-4 py-2.5 text-[13px] text-[var(--sa-danger)] md:px-5">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {saved && !error && (
        <div className="flex items-center gap-2 border-b border-[var(--sa-success)]/25 bg-[var(--sa-success-soft)] px-4 py-2.5 text-[13px] text-[var(--sa-success)] md:px-5">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            All settings saved successfully. Institute branding and preferences have been updated.
          </span>
        </div>
      )}

      <div className="flex-1 divide-y divide-[var(--sa-border)] bg-[var(--sa-surface)]">
        {/* Section 1: Institute Branding */}
        <section className="grid grid-cols-1 gap-6 px-4 py-6 md:px-5 lg:grid-cols-[300px_1fr]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[var(--sa-text)]">
              <Building2 className="h-4 w-4 text-[var(--sa-accent)]" />
              <h2>Institute Branding</h2>
            </div>
            <p className="text-[12.5px] leading-relaxed text-[var(--sa-text-muted)]">
              Upload your official logo used in the admin sidebar, profile, ID cards, certificates, and reports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-canvas)] p-4">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[var(--sa-border)] bg-white p-2">
              {logo ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={logo}
                  alt="Institute logo preview"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              ) : (
                <Building2 className="h-9 w-9 text-slate-400" />
              )}
            </div>

            <div className="min-w-[200px] flex-1 space-y-2.5">
              <div>
                <div className="text-[14px] font-semibold text-[var(--sa-text)]">
                  Institute Logo
                </div>
                <p className="text-[12.5px] text-[var(--sa-text-muted)]">
                  Upload PNG, JPG, or WEBP up to 8 MB. Images are automatically optimized before saving.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ActionButton
                  type="button"
                  variant="primary"
                  icon={<ImagePlus className="h-4 w-4" />}
                  onClick={() => fileRef.current?.click()}
                >
                  Upload Logo
                </ActionButton>
                {logo && (
                  <ActionButton
                    type="button"
                    variant="secondary"
                    icon={<RotateCcw className="h-3.5 w-3.5" />}
                    onClick={clearLogo}
                  >
                    Remove Logo
                  </ActionButton>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={chooseLogo}
              />
            </div>
          </div>
        </section>

        {/* Section 2: Institute Information */}
        <section className="grid grid-cols-1 gap-6 px-4 py-6 md:px-5 lg:grid-cols-[300px_1fr]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[var(--sa-text)]">
              <Building2 className="h-4 w-4 text-[var(--sa-accent)]" />
              <h2>Institute Information</h2>
            </div>
            <p className="text-[12.5px] leading-relaxed text-[var(--sa-text-muted)]">
              Manage your institute&apos;s official name, leadership, contact details, and physical address.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-name" className={labelClass}>
                Institute / Academy Name *
              </label>
              <input
                id="set-name"
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                placeholder="Enter institute name"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="set-director" className={labelClass}>
                Principal Name
              </label>
              <input
                id="set-director"
                value={form.director}
                onChange={(e) => update("director", e.target.value)}
                placeholder="Enter principal name"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="set-reg" className={labelClass}>
                Registration Number
              </label>
              <input
                id="set-reg"
                value={form.registrationNumber}
                onChange={(e) => update("registrationNumber", e.target.value)}
                placeholder="Registration / affiliation number"
                className={`${inputClass} sa-num`}
              />
            </div>

            <div>
              <label htmlFor="set-email" className={labelClass}>
                Institute Email
              </label>
              <input
                id="set-email"
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                placeholder="institute@example.com"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="set-mobile" className={labelClass}>
                Contact Number
              </label>
              <input
                id="set-mobile"
                value={form.mobile}
                onChange={(e) => update("mobile", e.target.value)}
                placeholder="+91..."
                className={`${inputClass} sa-num`}
              />
            </div>

            <div>
              <label htmlFor="set-website" className={labelClass}>
                Website
              </label>
              <input
                id="set-website"
                value={form.website}
                onChange={(e) => update("website", e.target.value)}
                placeholder="https://example.com"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="set-address" className={labelClass}>
                Full Address
              </label>
              <textarea
                id="set-address"
                value={form.address}
                onChange={(e) => update("address", e.target.value)}
                rows={3}
                placeholder="Building, street, locality"
                className={textareaClass}
              />
            </div>

            <div>
              <label htmlFor="set-city" className={labelClass}>
                City
              </label>
              <input
                id="set-city"
                value={form.city}
                onChange={(e) => update("city", e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="set-state" className={labelClass}>
                State
              </label>
              <input
                id="set-state"
                value={form.state}
                onChange={(e) => update("state", e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="set-postal" className={labelClass}>
                Postal Code
              </label>
              <input
                id="set-postal"
                value={form.postalCode}
                onChange={(e) => update("postalCode", e.target.value)}
                className={`${inputClass} sa-num`}
              />
            </div>

            <div>
              <label htmlFor="set-country" className={labelClass}>
                Country
              </label>
              <input
                id="set-country"
                value={form.country}
                onChange={(e) => update("country", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* Section 3: Application Preferences */}
        <section className="grid grid-cols-1 gap-6 px-4 py-6 md:px-5 lg:grid-cols-[300px_1fr]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[var(--sa-text)]">
              <Settings2 className="h-4 w-4 text-[var(--sa-accent)]" />
              <h2>Application Preferences</h2>
            </div>
            <p className="text-[12.5px] leading-relaxed text-[var(--sa-text-muted)]">
              Configure academic session defaults, regional timezone, currency format, and admin theme.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-year" className={labelClass}>
                Academic Year
              </label>
              <input
                id="set-year"
                value={form.academicYear}
                onChange={(e) => update("academicYear", e.target.value)}
                placeholder="2026-27"
                className={`${inputClass} sa-num`}
              />
            </div>

            <div>
              <label htmlFor="set-tz" className={labelClass}>
                Timezone
              </label>
              <select
                id="set-tz"
                value={form.timezone}
                onChange={(e) => update("timezone", e.target.value)}
                className={inputClass}
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-currency" className={labelClass}>
                Currency
              </label>
              <select
                id="set-currency"
                value={form.currency}
                onChange={(e) => update("currency", e.target.value)}
                className={inputClass}
              >
                <option value="INR">INR – Indian Rupee</option>
                <option value="USD">USD – US Dollar</option>
                <option value="BDT">BDT – Bangladeshi Taka</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-attendance" className={labelClass}>
                Attendance Mode
              </label>
              <select
                id="set-attendance"
                value={form.attendanceMode}
                onChange={(e) => update("attendanceMode", e.target.value)}
                className={inputClass}
              >
                <option value="Daily">Daily</option>
                <option value="Period-wise">Period-wise</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-theme" className={labelClass}>
                Admin Theme
              </label>
              <select
                id="set-theme"
                value={form.theme}
                onChange={(e) => update("theme", e.target.value)}
                className={inputClass}
              >
                <option value="Light">Light Classic</option>
                <option value="Dark">Dark</option>
              </select>
            </div>
          </div>
        </section>
      </div>

      {/* Sticky Bottom Save Action Bar */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--sa-border)] bg-[var(--sa-surface)]/95 px-4 py-3 backdrop-blur-md md:px-5">
        <span className="inline-flex items-center gap-2 text-[12.5px] text-[var(--sa-text-muted)]">
          <Globe className="h-4 w-4 shrink-0" />
          <span>
            Changes are saved to this browser&apos;s workspace and synced with institute branding.
          </span>
        </span>
        <ActionButton
          type="button"
          variant="primary"
          loading={saving}
          icon={saved ? <CheckCircle2 className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          onClick={save}
          className="w-full sm:w-auto"
        >
          {saving ? "Saving Settings..." : saved ? "Saved Successfully" : "Save All Settings"}
        </ActionButton>
      </div>
    </AdminWorkspace>
  );
}
