export const BRAND_SETTINGS_KEY = "studentflow:brand-settings";
export const BRAND_UPDATED_EVENT = "studentflow-brand-updated";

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

  // Convert hex to rgb for rgba() styling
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
    applyBrandTheme(brand);
    return brand;
  } catch {
    return {};
  }
}

export async function fetchBrandSettings(): Promise<BrandSettings> {
  if (typeof window === "undefined") return {};

  try {
    const res = await fetch("/api/institute");
    if (!res.ok) return readBrandSettings();

    const data = await res.json();
    if (data.institute) {
      const inst = data.institute;
      const brand: BrandSettings = {
        instituteName: inst.name || "Apex Coaching Academy",
        tagline: inst.tagline || "",
        principalName: inst.principal_name || "",
        logoDataUrl: inst.logo_url || "",
        primaryColor: inst.primary_color || "#4f46e5",
        secondaryColor: inst.secondary_color || "#06b6d4",
        accentColor: inst.accent_color || "#10b981",
        phone: inst.phone || "",
        email: inst.email || "",
        address: inst.address || "",
        city: inst.city || "",
        state: inst.state || "",
        pincode: inst.pincode || "",
        principalSignatureUrl: inst.principal_signature_url || "",
        receiptHeader: inst.receipt_header || "",
        receiptFooter: inst.receipt_footer || "",
      };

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

export async function saveBrandSettings(value: BrandSettings): Promise<void> {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(
    BRAND_SETTINGS_KEY,
    JSON.stringify(value)
  );

  applyBrandTheme(value);
  window.dispatchEvent(new Event(BRAND_UPDATED_EVENT));

  try {
    await fetch("/api/institute", {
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
      }),
    });
  } catch (error) {
    console.error("Failed to save brand to remote database:", error);
  }
}
