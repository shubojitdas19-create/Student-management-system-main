export type RegistrationYearFormat = "YYYY" | "YY" | "session" | "none";

export type RegistrationNumberConfig = {
  prefix: string;
  suffix: string;
  separator: string;
  yearFormat: RegistrationYearFormat;
  digits: number;
  nextNumber: number;
};

export const DEFAULT_REG_CONFIG: RegistrationNumberConfig = {
  prefix: "SIE",
  suffix: "",
  separator: "-",
  yearFormat: "YYYY",
  digits: 4,
  nextNumber: 1,
};

export function normalizeRegConfig(
  input?: Partial<RegistrationNumberConfig> | null
): RegistrationNumberConfig {
  const rawYear = String(input?.yearFormat || DEFAULT_REG_CONFIG.yearFormat);
  const yearFormat: RegistrationYearFormat =
    rawYear === "YYYY" || rawYear === "YY" || rawYear === "session" || rawYear === "none"
      ? rawYear
      : DEFAULT_REG_CONFIG.yearFormat;

  const rawSep = input?.separator ?? DEFAULT_REG_CONFIG.separator;
  const separator = rawSep === "-" || rawSep === "/" || rawSep === "" ? rawSep : "-";

  const digitsNum = Number(input?.digits ?? DEFAULT_REG_CONFIG.digits);
  const digits = Number.isFinite(digitsNum)
    ? Math.min(8, Math.max(1, Math.round(digitsNum)))
    : DEFAULT_REG_CONFIG.digits;

  const nextNum = Number(input?.nextNumber ?? DEFAULT_REG_CONFIG.nextNumber);
  const nextNumber = Number.isFinite(nextNum)
    ? Math.max(1, Math.floor(nextNum))
    : DEFAULT_REG_CONFIG.nextNumber;

  return {
    prefix: String(input?.prefix ?? DEFAULT_REG_CONFIG.prefix).trim(),
    suffix: String(input?.suffix ?? DEFAULT_REG_CONFIG.suffix).trim(),
    separator,
    yearFormat,
    digits,
    nextNumber,
  };
}

export function extractRegConfigFromInstitute(
  inst?: Record<string, unknown> | null,
  fallback?: Partial<RegistrationNumberConfig>
): RegistrationNumberConfig {
  if (!inst) return normalizeRegConfig(fallback);
  return normalizeRegConfig({
    prefix:
      inst.reg_prefix !== undefined && inst.reg_prefix !== null
        ? String(inst.reg_prefix)
        : inst.regPrefix !== undefined
          ? String(inst.regPrefix)
          : fallback?.prefix ?? DEFAULT_REG_CONFIG.prefix,
    suffix:
      inst.reg_suffix !== undefined && inst.reg_suffix !== null
        ? String(inst.reg_suffix)
        : inst.regSuffix !== undefined
          ? String(inst.regSuffix)
          : fallback?.suffix ?? DEFAULT_REG_CONFIG.suffix,
    separator:
      inst.reg_separator !== undefined && inst.reg_separator !== null
        ? String(inst.reg_separator)
        : inst.regSeparator !== undefined
          ? String(inst.regSeparator)
          : fallback?.separator ?? DEFAULT_REG_CONFIG.separator,
    yearFormat:
      (inst.reg_year_format as RegistrationYearFormat) ||
      (inst.regYearFormat as RegistrationYearFormat) ||
      fallback?.yearFormat ||
      DEFAULT_REG_CONFIG.yearFormat,
    digits: Number(inst.reg_digits ?? inst.regDigits ?? fallback?.digits ?? DEFAULT_REG_CONFIG.digits),
    nextNumber: Number(
      inst.reg_next_number ?? inst.regNextNumber ?? fallback?.nextNumber ?? DEFAULT_REG_CONFIG.nextNumber
    ),
  });
}

function getYearSegment(
  yearFormat: RegistrationYearFormat,
  academicYear?: string | null
): string {
  if (yearFormat === "none") return "";
  const fullYear = String(new Date().getFullYear());
  if (yearFormat === "YYYY") return fullYear;
  if (yearFormat === "YY") return fullYear.slice(-2);
  const cleanSession = String(academicYear || "").trim();
  if (cleanSession) return cleanSession;
  const yy = Number(fullYear.slice(-2));
  return `${yy}-${String((yy + 1) % 100).padStart(2, "0")}`;
}

export function formatRegistrationNumber(
  rawConfig?: Partial<RegistrationNumberConfig> | null,
  sequenceOverride?: number,
  academicYear?: string | null
): string {
  const cfg = normalizeRegConfig(rawConfig);
  const seq =
    typeof sequenceOverride === "number" && Number.isFinite(sequenceOverride) && sequenceOverride > 0
      ? Math.floor(sequenceOverride)
      : cfg.nextNumber;
  const paddedSeq = String(seq).padStart(cfg.digits, "0");
  const yearSeg = getYearSegment(cfg.yearFormat, academicYear);
  const parts = [cfg.prefix, yearSeg, paddedSeq, cfg.suffix].filter(
    (part) => part !== ""
  );
  return parts.join(cfg.separator);
}
