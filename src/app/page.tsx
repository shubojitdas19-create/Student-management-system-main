"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  ClipboardList,
  GraduationCap,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import "@/app/admin/admin-tokens.css";
import {
  DEFAULT_INSTITUTE_LOGO,
  DEFAULT_INSTITUTE_NAME,
  DEFAULT_INSTITUTE_TAGLINE,
  fetchBrandSettings,
  readBrandSettings,
  resolveBrandIdentity,
  type BrandSettings,
} from "@/lib/brand-settings";

export default function HomePage() {
  const router = useRouter();
  const [brand, setBrand] = useState<BrandSettings>({});
  const [signedInUser, setSignedInUser] = useState<{
    full_name?: string;
    role?: string;
  } | null>(null);

  useEffect(() => {
    setBrand(readBrandSettings());
    void fetchBrandSettings().then((remote) => {
      if (remote && (remote.instituteName || remote.logoDataUrl)) {
        setBrand(remote);
      }
    });

    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (data?.user) {
          setSignedInUser(data.user);
        }
      })
      .catch(() => {
        // not signed in
      });
  }, []);

  const { instituteName, logoUrl, tagline } = resolveBrandIdentity(brand);
  const resolvedLogo = logoUrl || DEFAULT_INSTITUTE_LOGO;
  const academicYear = brand.academicYear || "2026-27";

  const handleOpenConsole = () => {
    if (signedInUser?.role === "student") {
      router.push("/student/dashboard");
      return;
    }
    router.push(signedInUser ? "/admin" : "/login");
  };

  return (
    <main
      data-sa-ui="v2"
      className="flex min-h-[100dvh] w-full flex-col bg-[var(--sa-canvas)] text-[var(--sa-text)]"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--sa-border)] bg-[var(--sa-surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5 no-underline"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--sa-border)] bg-white p-0.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolvedLogo}
                alt={`${instituteName} logo`}
                className="h-full w-full object-contain"
              />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-bold tracking-[-0.015em] text-[var(--sa-text)] sm:text-[15px]">
                {instituteName || DEFAULT_INSTITUTE_NAME}
              </span>
              <span className="hidden truncate text-[11.5px] text-[var(--sa-text-muted)] sm:block">
                {tagline || DEFAULT_INSTITUTE_TAGLINE}
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/admission"
              className="hidden min-h-[40px] items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3.5 text-[13px] font-semibold text-[var(--sa-text-secondary)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] sm:inline-flex"
            >
              Admission Enquiry
            </Link>
            <button
              type="button"
              onClick={handleOpenConsole}
              className="sa-btn-primary inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[var(--sa-accent)] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--sa-accent-hover)]"
            >
              <span>{signedInUser ? "Open Console" : "Admin Sign In"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Hero */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 py-1.5 text-[12px] font-semibold text-[var(--sa-accent)] shadow-[var(--sa-shadow-sm)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Academic Session {academicYear}</span>
            </div>

            <h1
              className="mt-4 text-[clamp(1.9rem,4vw,3rem)] font-bold leading-[1.12] tracking-[-0.03em] text-[var(--sa-text)]"
              style={{ textWrap: "balance" }}
            >
              {instituteName || DEFAULT_INSTITUTE_NAME}
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-[1.65] text-[var(--sa-text-secondary)] sm:text-[16px]">
              {tagline || DEFAULT_INSTITUTE_TAGLINE}. Manage admissions,
              batches, attendance, tuition fees, examinations, and official
              student records from one dedicated portal.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={handleOpenConsole}
                className="sa-btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--sa-accent)] px-5 text-[14.5px] font-semibold text-white transition-all hover:bg-[var(--sa-accent-hover)] active:scale-[0.98]"
              >
                <LockKeyhole className="h-4 w-4" />
                <span>
                  {signedInUser
                    ? `Continue as ${signedInUser.full_name || "Administrator"}`
                    : "Sign In to Admin Console"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <Link
                href="/admission"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--sa-border-strong)] bg-[var(--sa-surface)] px-5 text-[14.5px] font-semibold text-[var(--sa-text)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)] active:scale-[0.98]"
              >
                <ClipboardList className="h-4 w-4 text-[var(--sa-accent)]" />
                <span>Online Admission Enquiry</span>
              </Link>
            </div>

            {/* Institute Contact Strip (when configured) */}
            {(brand.phone || brand.email || brand.address || brand.city) && (
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--sa-border)] pt-5 text-[13px] text-[var(--sa-text-muted)]">
                {brand.phone && (
                  <a
                    href={`tel:${brand.phone}`}
                    className="inline-flex items-center gap-1.5 text-[var(--sa-text-secondary)] no-underline hover:text-[var(--sa-accent)]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[var(--sa-accent)]" />
                    <span>{brand.phone}</span>
                  </a>
                )}
                {brand.email && (
                  <a
                    href={`mailto:${brand.email}`}
                    className="inline-flex items-center gap-1.5 text-[var(--sa-text-secondary)] no-underline hover:text-[var(--sa-accent)]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[var(--sa-accent)]" />
                    <span>{brand.email}</span>
                  </a>
                )}
                {(brand.city || brand.address) && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[var(--sa-accent)]" />
                    <span>
                      {[brand.address, brand.city, brand.state]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right Branded Portal Overview Card */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-[var(--sa-border)] bg-[var(--sa-surface)] shadow-[var(--sa-shadow-md)]">
              <div className="flex items-center gap-3.5 border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60 px-5 py-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--sa-border)] bg-white p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolvedLogo}
                    alt={`${instituteName} crest`}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[14.5px] font-bold text-[var(--sa-text)]">
                    Official Management Portal
                  </div>
                  <div className="text-[12px] text-[var(--sa-text-muted)]">
                    Authorized Administration Workspace
                  </div>
                </div>
              </div>

              <div className="divide-y divide-[var(--sa-border)]">
                {[
                  {
                    icon: Users,
                    title: "Admissions & Student Directory",
                    desc: "Manage student profiles, guardians, families, and registration numbers.",
                  },
                  {
                    icon: GraduationCap,
                    title: "Batches, Attendance & Exams",
                    desc: "Schedule classes, record daily roll calls, and publish results.",
                  },
                  {
                    icon: Wallet,
                    title: "Fees, Fines & Accounting",
                    desc: "Track tuition collections, fee receipts, income, and expenses.",
                  },
                  {
                    icon: Building2,
                    title: "ID Cards, Notices & Reports",
                    desc: "Issue QR-verified cards, announcements, and audit-ready exports.",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3.5 px-5 py-3.5"
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--sa-accent-soft)] text-[var(--sa-accent)]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold text-[var(--sa-text)]">
                          {item.title}
                        </div>
                        <div className="mt-0.5 text-[12.5px] leading-relaxed text-[var(--sa-text-muted)]">
                          {item.desc}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--sa-border)] bg-[var(--sa-surface)]">
        <div className="mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-4 text-[12px] text-[var(--sa-text-muted)] max-w-6xl sm:px-6">
          <span>
            © {new Date().getFullYear()} {instituteName || DEFAULT_INSTITUTE_NAME}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--sa-accent)]" />
            <span>Role-protected administration session</span>
          </span>
        </div>
      </footer>
    </main>
  );
}
