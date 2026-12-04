export const BRAND_SETTINGS_KEY = "studentflow:brand-settings";
export const BRAND_UPDATED_EVENT = "studentflow-brand-updated";

export const DEFAULT_INSTITUTE_NAME = "Siddharth Institute of English";
export const DEFAULT_INSTITUTE_TAGLINE = "Excellence in English & Academic Education";
export const DEFAULT_INSTITUTE_LOGO = "/branding/siddharth-logo.png";

export function resolveBrandIdentity(brand?: BrandSettings) {
  const rawName = String(brand?.instituteName || "").trim();
  const normalizedName =
    !rawName ||
    rawName === "Your Educational Institute" ||
    rawName === "Your Institution" ||
    rawName.toUpperCase() === "STUDY ARENA"
      ? DEFAULT_INSTITUTE_NAME
      : rawName;
  const rawLogo = String(brand?.logoDataUrl || "").trim();
  return {
    instituteName: normalizedName,
    logoUrl: rawLogo || DEFAULT_INSTITUTE_LOGO,
    principalName: String(brand?.principalName || "").trim() || "Administrator",
    tagline: String(brand?.tagline || "").trim() || DEFAULT_INSTITUTE_TAGLINE,
  };
}

export type BrandSettings = {
  instituteName?: string;
  tagline?: string;
  principalName?: string;
  logoDataUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  principalSignatureUrl?: string;
  receiptHeader?: string;
  receiptFooter?: string;
  registrationNumber?: string;
  website?: string;
  country?: string;
  academicYear?: string;
  timezone?: string;
  currency?: string;
  attendanceMode?: string;
  theme?: string;
  regPrefix?: string;
  regSuffix?: string;
  regSeparator?: string;
  regYearFormat?: string;
  regDigits?: number;
  regNextNumber?: number;
};

export function applyBrandTheme(brand: BrandSettings): void {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  const primary = brand.primaryColor || "#4f46e5";
  const secondary = brand.secondaryColor || "#06b6d4";
  const accent = brand.accentColor || "#10b981";

  root.style.setProperty("--brand-primary", primary);
  root.style.setProperty("--brand-secondary", secondary);
  root.style.setProperty("--brand-accent", accent);

  const hexToRgb = (hex: string) => {
    const clean = hex.replace("#", "");
    if (clean.length === 6) {
      const r = parseInt(clean.substring(0, 2), 16);
      const g = parseInt(clean.substring(2, 4), 16);
      const b = parseInt(clean.substring(4, 6), 16);
      return `${r}, ${g}, ${b}`;
    }
    return "79, 70, 229";
  };

  root.style.setProperty("--brand-primary-rgb", hexToRgb(primary));
}

export function readBrandSettings(): BrandSettings {
  if (typeof window === "undefined") return {};

  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(BRAND_SETTINGS_KEY) || "{}"
    );

    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return {};
    }

    const brand = value as BrandSettings;
    const rawName = String(brand.instituteName || "").trim();
    const normalized: BrandSettings = {
      ...brand,
      instituteName:
        !rawName || rawName === "Your Educational Institute"
          ? DEFAULT_INSTITUTE_NAME
          : rawName,
      logoDataUrl: String(brand.logoDataUrl || "").trim() || DEFAULT_INSTITUTE_LOGO,
    };
    applyBrandTheme(normalized);
    return normalized;
  } catch {
    return {};
  }
}

function mapApiInstituteToBrand(inst: Record<string, unknown>): BrandSettings {
  return {
    instituteName: String(inst.name || DEFAULT_INSTITUTE_NAME),
    tagline: String(inst.tagline || DEFAULT_INSTITUTE_TAGLINE),
    principalName: String(inst.principal_name || ""),
    logoDataUrl: String(inst.logo_url || DEFAULT_INSTITUTE_LOGO),
    primaryColor: String(inst.primary_color || "#4f46e5"),
    secondaryColor: String(inst.secondary_color || "#06b6d4"),
    accentColor: String(inst.accent_color || "#10b981"),
    phone: String(inst.phone || ""),
    email: String(inst.email || ""),
    address: String(inst.address || ""),
    city: String(inst.city || ""),
    state: String(inst.state || ""),
    pincode: String(inst.pincode || ""),
    principalSignatureUrl: String(inst.principal_signature_url || ""),
    receiptHeader: String(inst.receipt_header || ""),
    receiptFooter: String(inst.receipt_footer || ""),
    registrationNumber: String(inst.registration_number || ""),
    website: String(inst.website || ""),
    country: String(inst.country || ""),
    academicYear: String(inst.academic_year || ""),
    timezone: String(inst.timezone || ""),
    currency: String(inst.currency || ""),
    attendanceMode: String(inst.attendance_mode || ""),
    theme: String(inst.theme || ""),
    regPrefix:
      inst.reg_prefix !== undefined && inst.reg_prefix !== null
        ? String(inst.reg_prefix)
        : "SIE",
    regSuffix:
      inst.reg_suffix !== undefined && inst.reg_suffix !== null
        ? String(inst.reg_suffix)
        : "",
    regSeparator:
      inst.reg_separator !== undefined && inst.reg_separator !== null
        ? String(inst.reg_separator)
        : "-",
    regYearFormat: String(inst.reg_year_format || "YYYY"),
    regDigits: Number(inst.reg_digits || 4),
    regNextNumber: Math.max(1, Number(inst.reg_next_number || 1)),
  };
}

export async function fetchBrandSettings(): Promise<BrandSettings> {
  if (typeof window === "undefined") return {};

  try {
    const res = await fetch("/api/institute", { cache: "no-store" });
    if (!res.ok) return readBrandSettings();

    const data = await res.json();
    if (data.institute) {
      const brand = mapApiInstituteToBrand(data.institute);
      window.localStorage.setItem(BRAND_SETTINGS_KEY, JSON.stringify(brand));
      applyBrandTheme(brand);
      window.dispatchEvent(new Event(BRAND_UPDATED_EVENT));
      return brand;
    }
  } catch (err) {
    console.error("Failed to fetch brand from server:", err);
  }

  return readBrandSettings();
}

export async function saveBrandSettings(value: BrandSettings): Promise<BrandSettings> {
  if (typeof window === "undefined") return value;

  const res = await fetch("/api/institute", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: value.instituteName,
      tagline: value.tagline,
      principal_name: value.principalName,
      logo_url: value.logoDataUrl,
      primary_color: value.primaryColor,
      secondary_color: value.secondaryColor,
      accent_color: value.accentColor,
      phone: value.phone,
      email: value.email,
      address: value.address,
      city: value.city,
      state: value.state,
      pincode: value.pincode,
      principal_signature_url: value.principalSignatureUrl,
      receipt_header: value.receiptHeader,
      receipt_footer: value.receiptFooter,
      registration_number: value.registrationNumber,
      website: value.website,
      country: value.country,
      academic_year: value.academicYear,
      timezone: value.timezone,
      currency: value.currency,
      attendance_mode: value.attendanceMode,
      theme: value.theme,
      reg_prefix: value.regPrefix,
      reg_suffix: value.regSuffix,
      reg_separator: value.regSeparator,
      reg_year_format: value.regYearFormat,
      reg_digits: value.regDigits,
      reg_next_number: value.regNextNumber,
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || "Failed to save institute settings to database.");
  }

  const synced = data?.institute
    ? mapApiInstituteToBrand(data.institute)
    : value;
  window.localStorage.setItem(BRAND_SETTINGS_KEY, JSON.stringify(synced));
  applyBrandTheme(synced);
  window.dispatchEvent(new Event(BRAND_UPDATED_EVENT));
  return synced;
}
