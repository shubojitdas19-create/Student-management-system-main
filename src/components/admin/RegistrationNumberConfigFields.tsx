"use client";

import { Hash } from "lucide-react";
import {
  formatRegistrationNumber,
  type RegistrationNumberConfig,
  type RegistrationYearFormat,
} from "@/lib/registration-number";

const FIELD_CLASS =
  "h-[42px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const LABEL_CLASS =
  "mb-1.5 block text-[12px] font-semibold text-[var(--sa-text-secondary)]";

export function RegistrationNumberConfigFields({
  value,
  onChange,
  academicYear,
  idPrefix = "regcfg",
}: {
  value: RegistrationNumberConfig;
  onChange: (next: RegistrationNumberConfig) => void;
  academicYear?: string;
  idPrefix?: string;
}) {
  const sampleFirst = formatRegistrationNumber(value, value.nextNumber, academicYear);
  const sampleSecond = formatRegistrationNumber(value, value.nextNumber + 1, academicYear);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-canvas)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] text-[var(--sa-accent)]">
            <Hash className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[12px] font-medium text-[var(--sa-text-muted)]">
              Live Preview (Next Allotted Registration No. / Student ID)
            </div>
            <div className="sa-num mt-0.5 truncate text-[15px] font-bold tracking-tight text-[var(--sa-text)]">
              {sampleFirst}
            </div>
          </div>
        </div>
        <div className="text-[11.5px] text-[var(--sa-text-muted)]">
          Following:{" "}
          <code className="sa-num rounded bg-[var(--sa-surface)] px-1.5 py-0.5 font-semibold text-[var(--sa-text-secondary)]">
            {sampleSecond}
          </code>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor={`${idPrefix}-prefix`} className={LABEL_CLASS}>
            Prefix
          </label>
          <input
            id={`${idPrefix}-prefix`}
            value={value.prefix}
            onChange={(e) => onChange({ ...value, prefix: e.target.value.toUpperCase() })}
            placeholder="e.g. SIE or REG (optional)"
            className={`${FIELD_CLASS} sa-num`}
          />
        </div>

        <div>
          <label htmlFor={`${idPrefix}-year`} className={LABEL_CLASS}>
            Year Segment
          </label>
          <select
            id={`${idPrefix}-year`}
            value={value.yearFormat}
            onChange={(e) =>
              onChange({
                ...value,
                yearFormat: e.target.value as RegistrationYearFormat,
              })
            }
            className={FIELD_CLASS}
          >
            <option value="YYYY">Full Year ({new Date().getFullYear()})</option>
            <option value="YY">Short Year ({String(new Date().getFullYear()).slice(-2)})</option>
            <option value="session">Academic Session ({academicYear || "2026-27"})</option>
            <option value="none">No Year</option>
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-sep`} className={LABEL_CLASS}>
            Separator
          </label>
          <select
            id={`${idPrefix}-sep`}
            value={value.separator}
            onChange={(e) => onChange({ ...value, separator: e.target.value })}
            className={FIELD_CLASS}
          >
            <option value="-">Hyphen (-)</option>
            <option value="/">Slash (/)</option>
            <option value="">None</option>
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-digits`} className={LABEL_CLASS}>
            Number Padding
          </label>
          <select
            id={`${idPrefix}-digits`}
            value={String(value.digits)}
            onChange={(e) => onChange({ ...value, digits: Number(e.target.value) || 4 })}
            className={FIELD_CLASS}
          >
            <option value="2">2 digits (01)</option>
            <option value="3">3 digits (001)</option>
            <option value="4">4 digits (0001)</option>
            <option value="5">5 digits (00001)</option>
            <option value="6">6 digits (000001)</option>
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-next`} className={LABEL_CLASS}>
            Next Sequence Number
          </label>
          <input
            id={`${idPrefix}-next`}
            type="number"
            min={1}
            value={value.nextNumber}
            onChange={(e) =>
              onChange({
                ...value,
                nextNumber: Math.max(1, Math.floor(Number(e.target.value) || 1)),
              })
            }
            className={`${FIELD_CLASS} sa-num`}
          />
        </div>

        <div>
          <label htmlFor={`${idPrefix}-suffix`} className={LABEL_CLASS}>
            Suffix
          </label>
          <input
            id={`${idPrefix}-suffix`}
            value={value.suffix}
            onChange={(e) => onChange({ ...value, suffix: e.target.value.toUpperCase() })}
            placeholder="e.g. ENG (optional)"
            className={`${FIELD_CLASS} sa-num`}
          />
        </div>
      </div>

      <p className="text-[11.5px] leading-relaxed text-[var(--sa-text-muted)]">
        New admissions and enquiry conversions automatically allot the next Registration Number using this format and assign it as the student&apos;s login ID alongside an auto-generated password.
      </p>
    </div>
  );
}
