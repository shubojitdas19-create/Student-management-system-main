
"use client";

import {
  ChangeEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import Link from "next/link";

import {
  ArrowLeft,
  Building2,
  ImagePlus,
  Save,
  RotateCcw,
  CheckCircle2,
  Settings2,
  Globe,
  AlertCircle,
} from "lucide-react";

import {
  readRecords,
  upsertRecord,
} from "@/lib/store";

import {
  readBrandSettings,
  saveBrandSettings,
} from "@/lib/brand-settings";

import styles from "./system-administration-pages.module.css";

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

  const source = await new Promise<HTMLImageElement>(
    (resolve, reject) => {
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
    }
  );

  const scale = Math.min(
    1,
    640 / Math.max(source.width, source.height)
  );

  const canvas = document.createElement("canvas");

  canvas.width = Math.max(
    1,
    Math.round(source.width * scale)
  );

  canvas.height = Math.max(
    1,
    Math.round(source.height * scale)
  );

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Image processing is not available.");
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.drawImage(
    source,
    0,
    0,
    canvas.width,
    canvas.height
  );

  return canvas.toDataURL("image/webp", 0.75);
}

export default function SystemSettingsPage() {
  const [form, setForm] = useState<FormState>(defaults);

  const [logo, setLogo] = useState("");

  const [saved, setSaved] = useState(false);

  const [error, setError] = useState("");

  const [saving, setSaving] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);

  // ==========================================
  // LOAD EXISTING SETTINGS
  // ==========================================

  useEffect(() => {
    try {
      const academy = readRecords("academy-profile")[0] || {};
      const settings = readRecords("settings")[0] || {};

      const brand = readBrandSettings();

      setForm({
        name: String(
          academy.name ||
          brand.instituteName ||
          ""
        ),

        director: String(
          academy.director ||
          brand.principalName ||
          ""
        ),

        registrationNumber: String(
          academy.registrationNumber ||
          academy.registrationNo ||
          ""
        ),

        email: String(academy.email || ""),

        mobile: String(
          academy.mobile ||
          academy.phone ||
          ""
        ),

        website: String(academy.website || ""),

        address: String(academy.address || ""),

        city: String(academy.city || ""),

        state: String(academy.state || ""),

        postalCode: String(
          academy.postalCode ||
          academy.pincode ||
          ""
        ),

        country: String(academy.country || "India"),

        academicYear: String(
          settings.academicYear ||
          academy.academicYear ||
          "2026-27"
        ),

        timezone: String(
          settings.timezone || "Asia/Kolkata"
        ),

        currency: String(
          settings.currency || "INR"
        ),

        attendanceMode: String(
          settings.attendanceMode || "Daily"
        ),

        theme: String(
          settings.theme || "Light"
        ),
      });

      setLogo(
        brand.logoDataUrl ||
        String(academy.logoDataUrl || "")
      );
    } catch (err) {
      console.error("Settings loading error:", err);

      setError("Unable to load existing settings.");
    }
  }, []);

  // ==========================================
  // UPDATE FORM
  // ==========================================

  const update = (
    key: keyof FormState,
    value: string
  ) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));

    setSaved(false);
    setError("");
  };

  // ==========================================
  // LOGO UPLOAD
  // ==========================================

  const chooseLogo = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setSaved(false);

    try {
      const optimized = await optimizeLogo(file);

      setLogo(optimized);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Logo upload failed."
      );
    }

    event.target.value = "";
  };

  const clearLogo = () => {
    setLogo("");
    setSaved(false);
  };

  // ==========================================
  // SAVE ALL SETTINGS
  // ==========================================

  const save = () => {
    if (saving) return;

    setError("");
    setSaved(false);

    if (!form.name.trim()) {
      setError("Institute name is required.");
      return;
    }

    if (
      form.email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
    ) {
      setError("Please enter a valid institute email.");
      return;
    }

    setSaving(true);

    try {
      // STEP 1: READ EXISTING RECORDS

      const academyRecords = readRecords("academy-profile");
      const settingsRecords = readRecords("settings");

      const existingAcademy = academyRecords[0];
      const existingSettings = settingsRecords[0];

      // STEP 2: SAVE INSTITUTE INFORMATION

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
        throw new Error(
          "Institute information could not be saved."
        );
      }

      // STEP 3: SAVE APPLICATION PREFERENCES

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
        throw new Error(
          "Application preferences could not be saved."
        );
      }

      // STEP 4: SAVE SHARED BRAND SETTINGS

      saveBrandSettings({
        instituteName: form.name.trim(),

        principalName: form.director.trim(),

        logoDataUrl: logo,
      });

      // STEP 5: VERIFY SAVED DATA

      const verifyAcademy = readRecords("academy-profile")[0];

      const verifySettings = readRecords("settings")[0];

      const verifyBrand = readBrandSettings();

      if (
        verifyAcademy?.name !== form.name.trim() ||
        verifyAcademy?.director !== form.director.trim()
      ) {
        throw new Error(
          "Institute information verification failed."
        );
      }

      if (
        verifySettings?.theme !== form.theme ||
        verifySettings?.currency !== form.currency
      ) {
        throw new Error(
          "Application settings verification failed."
        );
      }

      if (
        verifyBrand.instituteName !== form.name.trim() ||
        verifyBrand.principalName !== form.director.trim()
      ) {
        throw new Error(
          "Institute branding verification failed."
        );
      }

      // STEP 6: APPLY THEME

      localStorage.setItem(
        "studentflow:theme",
        form.theme === "Dark" ? "dark" : "light"
      );

      document.documentElement.classList.toggle(
        "dark-more",
        form.theme === "Dark"
      );

      window.dispatchEvent(
        new Event("studentflow-theme-updated")
      );

      // STEP 7: UPDATE SIDEBAR AND OTHER COMPONENTS

      window.dispatchEvent(
        new Event("studentflow-data")
      );

      window.dispatchEvent(
        new Event("studentflow-brand-updated")
      );

      // STEP 8: SHOW SUCCESS

      setSaved(true);

      console.log(
        "STUDY ARENA: All settings saved successfully."
      );

    } catch (err) {
      console.error("Settings save error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save settings. Please try again."
      );

    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // PAGE UI
  // ==========================================

  return (
    <main className={styles.page}>

      <Link
        href="/admin/system-administration"
        className={styles.back}
      >
        <ArrowLeft size={17} />
        System Administration
      </Link>

      {/* PAGE HEADER */}

      <header className={styles.heading}>
        <span className={styles.eyebrow}>
          SYSTEM CONFIGURATION
        </span>

        <h1>Settings</h1>

        <p>
          Update institute identity, branding and
          core application preferences.
        </p>
      </header>

      {/* ERROR MESSAGE */}

      {error && (
        <div className={styles.error}>
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* SUCCESS MESSAGE */}

      {saved && (
        <div className={styles.success}>
          <CheckCircle2 size={18} />

          All settings saved successfully.
          Institute branding and application preferences
          have been updated.
        </div>
      )}

      {/* =====================================
          INSTITUTE BRANDING
      ====================================== */}

      <section className={styles.panel}>

        <div className={styles.panelTitle}>
          <Building2 size={21} />

          <div>
            <h2>Institute Branding</h2>

            <p>
              Upload the official institute logo used
              across the admin workspace.
            </p>
          </div>
        </div>

        <div className={styles.brandEditor}>

          <div className={styles.logoPreview}>
            {logo ? (
              <img
                src={logo}
                alt="Institute logo preview"
              />
            ) : (
              <Building2 size={38} />
            )}
          </div>

          <div className={styles.logoActions}>

            <strong>Institute Logo</strong>

            <p>
              Upload PNG, JPG or WEBP image.
              The image will be optimized before saving.
            </p>

            <div className={styles.buttonRow}>

              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus size={17} />
                Upload Logo
              </button>

              {logo && (
                <button
                  type="button"
                  className={styles.lightButton}
                  onClick={clearLogo}
                >
                  <RotateCcw size={16} />
                  Remove Logo
                </button>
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

      {/* =====================================
          INSTITUTE INFORMATION
      ====================================== */}

      <section className={styles.panel}>

        <div className={styles.panelTitle}>
          <Building2 size={21} />

          <div>
            <h2>Institute Information</h2>

            <p>
              Manage your institute's official information.
            </p>
          </div>
        </div>

        <div className={styles.formGrid}>

          <label>
            Institute / Academy Name *

            <input
              value={form.name}
              onChange={(e) =>
                update("name", e.target.value)
              }
              placeholder="Enter institute name"
            />
          </label>

          <label>
            Principal Name

            <input
              value={form.director}
              onChange={(e) =>
                update("director", e.target.value)
              }
              placeholder="Enter principal name"
            />
          </label>

          <label>
            Registration Number

            <input
              value={form.registrationNumber}
              onChange={(e) =>
                update("registrationNumber", e.target.value)
              }
              placeholder="Registration / affiliation number"
            />
          </label>

          <label>
            Institute Email

            <input
              type="email"
              value={form.email}
              onChange={(e) =>
                update("email", e.target.value)
              }
              placeholder="institute@example.com"
            />
          </label>

          <label>
            Contact Number

            <input
              value={form.mobile}
              onChange={(e) =>
                update("mobile", e.target.value)
              }
              placeholder="+91..."
            />
          </label>

          <label>
            Website

            <input
              value={form.website}
              onChange={(e) =>
                update("website", e.target.value)
              }
              placeholder="https://example.com"
            />
          </label>

          <label className={styles.full}>
            Full Address

            <textarea
              value={form.address}
              onChange={(e) =>
                update("address", e.target.value)
              }
              rows={3}
              placeholder="Building, street, locality"
            />
          </label>

          <label>
            City

            <input
              value={form.city}
              onChange={(e) =>
                update("city", e.target.value)
              }
            />
          </label>

          <label>
            State

            <input
              value={form.state}
              onChange={(e) =>
                update("state", e.target.value)
              }
            />
          </label>

          <label>
            Postal Code

            <input
              value={form.postalCode}
              onChange={(e) =>
                update("postalCode", e.target.value)
              }
            />
          </label>

          <label>
            Country

            <input
              value={form.country}
              onChange={(e) =>
                update("country", e.target.value)
              }
            />
          </label>

        </div>
      </section>

      {/* =====================================
          APPLICATION PREFERENCES
      ====================================== */}

      <section className={styles.panel}>

        <div className={styles.panelTitle}>
          <Settings2 size={21} />

          <div>
            <h2>Application Preferences</h2>

            <p>
              Configure common application defaults.
            </p>
          </div>
        </div>

        <div className={styles.formGrid}>

          <label>
            Academic Year

            <input
              value={form.academicYear}
              onChange={(e) =>
                update("academicYear", e.target.value)
              }
              placeholder="2026-27"
            />
          </label>

          <label>
            Timezone

            <select
              value={form.timezone}
              onChange={(e) =>
                update("timezone", e.target.value)
              }
            >
              <option value="Asia/Kolkata">
                Asia/Kolkata (IST)
              </option>

              <option value="UTC">
                UTC
              </option>
            </select>
          </label>

          <label>
            Currency

            <select
              value={form.currency}
              onChange={(e) =>
                update("currency", e.target.value)
              }
            >
              <option value="INR">
                INR – Indian Rupee
              </option>

              <option value="USD">
                USD – US Dollar
              </option>

              <option value="BDT">
                BDT – Bangladeshi Taka
              </option>
            </select>
          </label>

          <label>
            Attendance Mode

            <select
              value={form.attendanceMode}
              onChange={(e) =>
                update("attendanceMode", e.target.value)
              }
            >
              <option value="Daily">
                Daily
              </option>

              <option value="Period-wise">
                Period-wise
              </option>
            </select>
          </label>

          <label>
            Admin Theme

            <select
              value={form.theme}
              onChange={(e) =>
                update("theme", e.target.value)
              }
            >
              <option value="Light">
                Light Classic
              </option>

              <option value="Dark">
                Dark
              </option>
            </select>
          </label>

        </div>
      </section>

      {/* =====================================
          SAVE SETTINGS
      ====================================== */}

      <div className={styles.saveBar}>

        <span>
          <Globe size={16} />

          Changes are saved in this browser's
          STUDY ARENA workspace.
        </span>

        <button
          type="button"
          className={styles.primaryButton}
          onClick={save}
          disabled={saving}
        >
          {saving ? (
            <>
              <span className={styles.spinner} />
              Saving Settings...
            </>
          ) : saved ? (
            <>
              <CheckCircle2 size={17} />
              Saved Successfully
            </>
          ) : (
            <>
              <Save size={17} />
              Save All Settings
            </>
          )}
        </button>

      </div>

    </main>
  );
}
