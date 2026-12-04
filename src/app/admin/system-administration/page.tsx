"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import { readRecords } from "@/lib/store";
import {
  BRAND_UPDATED_EVENT,
  DEFAULT_INSTITUTE_NAME,
  fetchBrandSettings,
  readBrandSettings,
} from "@/lib/brand-settings";
import {
  AdminWorkspace,
  KpiStrip,
  PageToolbar,
} from "@/components/admin/ui";

export default function SystemAdministrationHubPage() {
  const [instituteName, setInstituteName] = useState(DEFAULT_INSTITUTE_NAME);
  const [academicYear, setAcademicYear] = useState("2026-27");
  const [currency, setCurrency] = useState("INR");
  const [themeLabel, setThemeLabel] = useState("Light");

  useEffect(() => {
    const sync = () => {
      try {
        const academy = readRecords("academy-profile")[0] || {};
        const prefs = readRecords("settings")[0] || {};
        const brand = readBrandSettings();
        setInstituteName(
          String(brand.instituteName || academy.name || DEFAULT_INSTITUTE_NAME)
        );
        setAcademicYear(
          String(brand.academicYear || prefs.academicYear || academy.academicYear || "2026-27")
        );
        setCurrency(String(brand.currency || prefs.currency || "INR"));
        setThemeLabel(String(brand.theme || prefs.theme || "Light"));
      } catch {
        // Keep safe defaults
      }
    };
    sync();
    void fetchBrandSettings().then(sync);
    window.addEventListener(BRAND_UPDATED_EVENT, sync);
    window.addEventListener("studentflow-data", sync);
    return () => {
      window.removeEventListener(BRAND_UPDATED_EVENT, sync);
      window.removeEventListener("studentflow-data", sync);
    };
  }, []);

  return (
    <AdminWorkspace>
      <PageToolbar
        title="System Administration"
        subtitle="Manage your institute identity, administrator profile, and core workspace preferences."
      />

      <KpiStrip
        columns={4}
        items={[
          {
            id: "institute",
            label: "Active Institute",
            value: instituteName,
            hint: "Displayed across admin & portals",
            icon: <Building2 className="h-4 w-4" />,
            tone: "accent",
          },
          {
            id: "year",
            label: "Academic Year",
            value: academicYear,
            hint: "Default session period",
          },
          {
            id: "currency",
            label: "Currency",
            value: currency,
            hint: "Billing & report format",
          },
          {
            id: "theme",
            label: "Default Theme",
            value: themeLabel,
            hint: "Workspace appearance",
          },
        ]}
      />

      <div className="flex flex-1 flex-col justify-between bg-[var(--sa-canvas)]">
        <section className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2 md:p-5">
          <Link
            href="/admin/system-administration/profile"
            className="group flex flex-col justify-between gap-5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-5 no-underline transition-colors hover:border-[var(--sa-accent)]/40 hover:bg-[var(--sa-surface-hover)]"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-accent)]">
                  <UserRound className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
                  Account &amp; Institute
                </span>
              </div>
              <div>
                <h2 className="text-[17px] font-semibold tracking-tight text-[var(--sa-text)]">
                  Profile
                </h2>
                <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--sa-text-muted)]">
                  View your authenticated administrator details, official institute record, logo branding, and active preferences.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--sa-border)] pt-3.5 text-[13px] font-semibold text-[var(--sa-accent)]">
              <span>View Profile</span>
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
          </Link>

          <Link
            href="/admin/system-administration/settings"
            className="group flex flex-col justify-between gap-5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-5 no-underline transition-colors hover:border-[var(--sa-accent)]/40 hover:bg-[var(--sa-surface-hover)]"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-accent)]">
                  <SlidersHorizontal className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sa-text-muted)]">
                  Configuration
                </span>
              </div>
              <div>
                <h2 className="text-[17px] font-semibold tracking-tight text-[var(--sa-text)]">
                  Settings
                </h2>
                <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--sa-text-muted)]">
                  Update institute details, upload the official brand logo, manage contact details, and configure application defaults.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--sa-border)] pt-3.5 text-[13px] font-semibold text-[var(--sa-accent)]">
              <span>Manage Settings</span>
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
          </Link>
        </section>

        <footer className="flex items-center gap-2.5 border-t border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 py-3 text-[12.5px] text-[var(--sa-text-muted)] md:px-5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--sa-text-muted)]" />
          <span>
            System Administration contains Profile and Settings. User management, roles, and audit tools are not included here.
          </span>
        </footer>
      </div>
    </AdminWorkspace>
  );
}
