"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  CalendarCheck,
  ChartNoAxesCombined,
  Clock,
  GraduationCap,
  LogOut,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import {
  BRAND_UPDATED_EVENT,
  DEFAULT_INSTITUTE_LOGO,
  DEFAULT_INSTITUTE_NAME,
  fetchBrandSettings,
  readBrandSettings,
  resolveBrandIdentity,
  type BrandSettings,
} from "@/lib/brand-settings";
import { useMainWebsiteUrl } from "@/lib/site-url";

interface PortalComingSoonProps {
  role: "student" | "staff";
  userName: string;
  userIdentifier?: string;
  onLogout: () => void | Promise<void>;
}

const ROLE_CONFIG = {
  student: {
    badge: "Student Portal",
    title: "Your Student Portal is Under Development",
    subtitle:
      "We are actively building your dedicated online workspace for Siddhartha Institute for English. It will be available soon.",
    icon: GraduationCap,
    features: [
      {
        icon: CalendarCheck,
        title: "Attendance & Batch Schedule",
        desc: "View your daily offline class attendance and timings.",
      },
      {
        icon: BookOpen,
        title: "Study Notes & Assignments",
        desc: "Access class-wise grammar sheets and practice work.",
      },
      {
        icon: ChartNoAxesCombined,
        title: "Weekly Tests & Scorecards",
        desc: "Track weekly grammar test marks and semester progress.",
      },
    ],
  },
  staff: {
    badge: "Staff & Faculty Portal",
    title: "Your Staff Portal is Under Development",
    subtitle:
      "We are actively building your dedicated teacher & staff workspace for Siddhartha Institute for English. It will be available soon.",
    icon: Briefcase,
    features: [
      {
        icon: CalendarCheck,
        title: "Batch Attendance",
        desc: "Mark daily classroom attendance quickly from any device.",
      },
      {
        icon: BookOpen,
        title: "Classwork & Materials",
        desc: "Share grammar notes and homework with your assigned batches.",
      },
      {
        icon: ChartNoAxesCombined,
        title: "Test Marks & Reports",
        desc: "Record weekly grammar test and semester scores smoothly.",
      },
    ],
  },
} as const;

export function PortalComingSoon({
  role,
  userName,
  userIdentifier,
  onLogout,
}: PortalComingSoonProps) {
  const [brand, setBrand] = useState<BrandSettings>({});
  const [loggingOut, setLoggingOut] = useState(false);
  const mainWebsiteUrl = useMainWebsiteUrl("/");

  useEffect(() => {
    const loadBrand = () => setBrand(readBrandSettings());
    loadBrand();
    void fetchBrandSettings().then((remote) => {
      if (remote && (remote.instituteName || remote.logoDataUrl)) {
        setBrand(remote);
      }
    });
    window.addEventListener(BRAND_UPDATED_EVENT, loadBrand);
    return () => window.removeEventListener(BRAND_UPDATED_EVENT, loadBrand);
  }, []);

  const { instituteName, logoUrl } = resolveBrandIdentity(brand);
  const displayInstitute = instituteName || DEFAULT_INSTITUTE_NAME;
  const displayLogo = logoUrl || DEFAULT_INSTITUTE_LOGO;
  const config = ROLE_CONFIG[role];
  const RoleIcon = config.icon;

  async function handleSignOut() {
    setLoggingOut(true);
    await onLogout();
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={displayLogo}
              alt={displayInstitute}
              className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">
                {displayInstitute}
              </p>
              <p className="text-[11px] font-semibold text-amber-700">
                {config.badge}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={loggingOut}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0f2b5b] via-[#1d4ed8] to-[#d99b26]" />

          <div className="space-y-6 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                <Clock className="h-3.5 w-3.5" />
                <span>Under Development · Coming Soon</span>
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                <RoleIcon className="h-3.5 w-3.5 text-[#0f2b5b]" />
                <span>
                  Signed in as {userName}
                  {userIdentifier ? ` (${userIdentifier})` : ""}
                </span>
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                {config.title}
              </h1>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                {config.subtitle}
              </p>
            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0f2b5b]">
                <Sparkles className="h-3.5 w-3.5 text-[#d99b26]" />
                <span>What&apos;s Coming Soon</span>
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {config.features.map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div
                      key={feat.title}
                      className="rounded-lg border border-slate-200/80 bg-white p-3.5"
                    >
                      <Icon className="h-4 w-4 text-[#0f2b5b]" />
                      <p className="mt-2 text-xs font-semibold text-slate-900">
                        {feat.title}
                      </p>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
                        {feat.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <a
                href={mainWebsiteUrl}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#0f2b5b] px-4 text-xs font-semibold text-white no-underline transition-colors hover:bg-[#0a1f44]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Main Website</span>
              </a>

              <a
                href="https://wa.me/917384536117"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-xs font-semibold text-emerald-800 no-underline transition-colors hover:bg-emerald-100"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>Contact Institute Desk on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
