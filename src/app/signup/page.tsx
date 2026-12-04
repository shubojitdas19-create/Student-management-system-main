"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";
import "@/app/admin/admin-tokens.css";
import {
  fetchBrandSettings,
  readBrandSettings,
  resolveBrandIdentity,
  type BrandSettings,
} from "@/lib/brand-settings";

export default function Signup() {
  const [brand, setBrand] = useState<BrandSettings>({});

  useEffect(() => {
    setBrand(readBrandSettings());
    void fetchBrandSettings().then((remote) => {
      if (remote && (remote.instituteName || remote.logoDataUrl)) {
        setBrand(remote);
      }
    });
  }, []);

  const { instituteName, logoUrl } = resolveBrandIdentity(brand);

  return (
    <main
      data-sa-ui="v2"
      className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-[var(--sa-canvas)] px-4 py-8 text-[var(--sa-text)]"
    >
      <div className="w-full max-w-[440px] rounded-2xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-6 shadow-[var(--sa-shadow-md)] sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--sa-border)] bg-white p-1">
            {logoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={logoUrl}
                alt={instituteName}
                className="h-full w-full object-contain"
              />
            ) : (
              <ShieldCheck className="h-5 w-5 text-[var(--sa-accent)]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold text-[var(--sa-text)]">
              {instituteName}
            </div>
            <div className="text-[12px] text-[var(--sa-text-muted)]">
              Institute Administration Portal
            </div>
          </div>
        </div>

        <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--sa-accent-soft)] text-[var(--sa-accent)]">
          <LockKeyhole className="h-5 w-5" />
        </div>

        <h1 className="text-[22px] font-bold tracking-tight text-[var(--sa-text)]">
          Invite-Only Access
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[var(--sa-text-secondary)]">
          Administrator and staff accounts for {instituteName} are provisioned
          directly by the institute administrator inside System Administration.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href="/login"
            className="sa-btn-primary inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--sa-accent)] px-4 text-[14px] font-semibold text-white no-underline transition-colors hover:bg-[var(--sa-accent-hover)]"
          >
            <span>Go to Admin Sign In</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/admission"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-4 text-[13.5px] font-medium text-[var(--sa-text)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)]"
          >
            <span>Open Admission Enquiry Form</span>
          </Link>

          <Link
            href="/"
            className="mt-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 text-[13px] font-medium text-[var(--sa-text-muted)] no-underline hover:text-[var(--sa-text)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to home</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
