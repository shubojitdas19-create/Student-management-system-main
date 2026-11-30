
"use client";

import {
  useEffect,
  useState,
} from "react";

import type { ReactNode } from "react";

import Link from "next/link";

import {
  ArrowLeft,
  Building2,
  UserRound,
  Mail,
  Phone,
  MapPin,
  Globe,
  CalendarDays,
  ShieldCheck,
  Settings2,
  GraduationCap,
  ImageIcon,
  RefreshCw,
} from "lucide-react";

import {
  createClient,
} from "@/lib/supabase/client";

import {
  getValidSupabaseUser,
} from "@/lib/supabase/valid-user";

import {
  readRecords,
} from "@/lib/store";

import {
  readBrandSettings,
  BRAND_UPDATED_EVENT,
  type BrandSettings,
} from "@/lib/brand-settings";

import styles from "@/components/system-administration-pages.module.css";

type AnyRecord = Record<string, any>;

function Value({
  label,
  value,
  icon,
}: {
  label: string;
  value?: any;
  icon?: ReactNode;
}) {
  const displayValue =
    value !== undefined &&
    value !== null &&
    String(value).trim() !== ""
      ? String(value)
      : "Not provided";

  return (
    <div className={styles.valueCard}>
      <span>
        {icon}
        {label}
      </span>

      <strong>{displayValue}</strong>
    </div>
  );
}

export default function SystemProfilePage() {
  const [user, setUser] = useState<AnyRecord | null>(null);

  const [authLoading, setAuthLoading] = useState(true);

  const [institute, setInstitute] = useState<AnyRecord>({});

  const [settings, setSettings] = useState<AnyRecord>({});

  const [brand, setBrand] = useState<BrandSettings>({});

  // ==========================================
  // LOAD INSTITUTE AND APPLICATION DATA
  // ==========================================

  const loadLocalData = () => {
    try {
      const academy =
        readRecords("academy-profile")[0] || {};

      const preferences =
        readRecords("settings")[0] || {};

      const brandSettings =
        readBrandSettings();

      setInstitute(academy);

      setSettings(preferences);

      setBrand(brandSettings);
    } catch (error) {
      console.error(
        "Unable to load institute information:",
        error
      );
    }
  };

  // ==========================================
  // LOAD AUTHENTICATED ADMINISTRATOR
  // ==========================================

  const loadUser = async () => {
    try {
      const supabase = createClient();

      const authUser =
        await getValidSupabaseUser(supabase);

      if (!authUser) {
        setUser(null);
        return;
      }

      const {
        data,
        error,
      } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", authUser.id)
        .maybeSingle();

      if (error) {
        throw error;
      }

      setUser({
        ...authUser,
        ...(data || {}),
      });

    } catch (error) {
      console.error(
        "Unable to load administrator profile:",
        error
      );

      setUser(null);

    } finally {
      setAuthLoading(false);
    }
  };

  // ==========================================
  // INITIAL LOAD AND LIVE UPDATES
  // ==========================================

  useEffect(() => {
    loadLocalData();

    void loadUser();

    const refreshData = () => {
      loadLocalData();
    };

    window.addEventListener(
      BRAND_UPDATED_EVENT,
      refreshData
    );

    window.addEventListener(
      "studentflow-data",
      refreshData
    );

    window.addEventListener(
      "storage",
      refreshData
    );

    return () => {
      window.removeEventListener(
        BRAND_UPDATED_EVENT,
        refreshData
      );

      window.removeEventListener(
        "studentflow-data",
        refreshData
      );

      window.removeEventListener(
        "storage",
        refreshData
      );
    };
  }, []);

  // ==========================================
  // DERIVED PROFILE DETAILS
  // ==========================================

  const instituteName =
    institute.name ||
    brand.instituteName ||
    "Your Institution";

  const principalName =
    institute.director ||
    brand.principalName ||
    "Principal not added";

  const instituteLogo =
    brand.logoDataUrl ||
    institute.logoDataUrl ||
    "";

  const fullName =
    [
      user?.first_name,
      user?.middle_name,
      user?.last_name,
    ]
      .filter(Boolean)
      .join(" ") ||

    user?.full_name ||

    user?.name ||

    user?.user_metadata?.full_name ||

    user?.email ||

    "Administrator";

  const accountRole =
    user?.role ||
    user?.user_role ||
    user?.account_type ||
    "Administrator";

  const createdDate =
    user?.created_at
      ? new Date(
          user.created_at
        ).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        })
      : "Not available";

  // ==========================================
  // PAGE UI
  // ==========================================

  return (
    <main className={styles.page}>

      {/* BACK NAVIGATION */}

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
          ACCOUNT & INSTITUTE
        </span>

        <h1>Profile</h1>

        <p>
          View your administrator account,
          institute identity and application details.
        </p>
      </header>

      {/* =====================================
          INSTITUTE IDENTITY CARD
      ====================================== */}

      <section className={styles.identityCard}>

        <div className={styles.logoFrame}>
          {instituteLogo ? (
            <img
              src={instituteLogo}
              alt={`${instituteName} logo`}
            />
          ) : (
            <Building2 size={34} />
          )}
        </div>

        <div className={styles.identityText}>

          <span>
            STUDY ARENA · INSTITUTE PROFILE
          </span>

          <h2>{instituteName}</h2>

          <p>
            <GraduationCap
              size={15}
              style={{
                display: "inline",
                verticalAlign: "middle",
                marginRight: 5,
              }}
            />

            {principalName}

            {" · "}

            {institute.academicYear ||
              settings.academicYear ||
              "Academic year not set"}
          </p>

        </div>

        <Link
          href="/admin/system-administration/settings"
          className={styles.editButton}
        >
          <Settings2 size={16} />

          Edit Details
        </Link>

      </section>

      {/* =====================================
          PROFILE DETAILS
      ====================================== */}

      <div className={styles.columns}>

        {/* ADMINISTRATOR DETAILS */}

        <section className={styles.panel}>

          <div className={styles.panelTitle}>

            <UserRound size={20} />

            <div>
              <h2>Administrator Details</h2>

              <p>
                Authenticated account information
              </p>
            </div>

          </div>

          <div className={styles.values}>

            <Value
              label="Full Name"
              value={
                authLoading
                  ? "Loading..."
                  : fullName
              }
              icon={<UserRound size={15} />}
            />

            <Value
              label="Email Address"
              value={user?.email}
              icon={<Mail size={15} />}
            />

            <Value
              label="Phone Number"
              value={
                user?.phone ||
                user?.mobile ||
                user?.phone_number
              }
              icon={<Phone size={15} />}
            />

            <Value
              label="User ID"
              value={user?.id}
              icon={<ShieldCheck size={15} />}
            />

            <Value
              label="Account Role"
              value={accountRole}
            />

            <Value
              label="Account Created"
              value={createdDate}
              icon={<CalendarDays size={15} />}
            />

          </div>

        </section>

        {/* INSTITUTE DETAILS */}

        <section className={styles.panel}>

          <div className={styles.panelTitle}>

            <Building2 size={20} />

            <div>
              <h2>Institute Details</h2>

              <p>
                Saved institute information
              </p>
            </div>

          </div>

          <div className={styles.values}>

            <Value
              label="Institute Name"
              value={instituteName}
              icon={<Building2 size={15} />}
            />

            <Value
              label="Principal Name"
              value={principalName}
              icon={<UserRound size={15} />}
            />

            <Value
              label="Registration Number"
              value={
                institute.registrationNumber ||
                institute.registrationNo
              }
            />

            <Value
              label="Institute Email"
              value={institute.email}
              icon={<Mail size={15} />}
            />

            <Value
              label="Contact Number"
              value={
                institute.mobile ||
                institute.phone
              }
              icon={<Phone size={15} />}
            />

            <Value
              label="Website"
              value={institute.website}
              icon={<Globe size={15} />}
            />

            <Value
              label="Full Address"
              value={institute.address}
              icon={<MapPin size={15} />}
            />

            <Value
              label="City / State"
              value={[
                institute.city,
                institute.state,
              ]
                .filter(Boolean)
                .join(", ")}
            />

            <Value
              label="Postal Code"
              value={
                institute.postalCode ||
                institute.pincode
              }
            />

            <Value
              label="Country"
              value={institute.country || "India"}
            />

            <Value
              label="Academic Year"
              value={
                institute.academicYear ||
                settings.academicYear
              }
              icon={<CalendarDays size={15} />}
            />

          </div>

        </section>

      </div>

      {/* =====================================
          INSTITUTE LOGO PREVIEW
      ====================================== */}

      <section className={styles.panel}>

        <div className={styles.panelTitle}>

          <ImageIcon size={20} />

          <div>
            <h2>Institute Branding</h2>

            <p>
              Official institute logo used across STUDY ARENA.
            </p>
          </div>

        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            flexWrap: "wrap",
          }}
        >

          <div
            style={{
              width: 100,
              height: 100,
              border: "1px solid #e3e9f3",
              borderRadius: 18,
              background: "#ffffff",
              display: "grid",
              placeItems: "center",
              overflow: "hidden",
              padding: 8,
            }}
          >
            {instituteLogo ? (
              <img
                src={instituteLogo}
                alt="Official institute logo"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                }}
              />
            ) : (
              <Building2
                size={38}
                color="#8492a8"
              />
            )}
          </div>

          <div>
            <strong
              style={{
                display: "block",
                fontSize: 17,
                marginBottom: 7,
              }}
            >
              {instituteName}
            </strong>

            <span
              style={{
                display: "block",
                fontSize: 13,
                color: "#718096",
                marginBottom: 12,
              }}
            >
              {instituteLogo
                ? "Official logo uploaded"
                : "No institute logo uploaded yet"}
            </span>

            <Link
              href="/admin/system-administration/settings"
              className={styles.editButton}
            >
              <Settings2 size={15} />

              Update Branding
            </Link>
          </div>

        </div>

      </section>

      {/* =====================================
          SYSTEM PREFERENCES
      ====================================== */}

      <section className={styles.panel}>

        <div className={styles.panelTitle}>

          <Settings2 size={20} />

          <div>
            <h2>System Preferences</h2>

            <p>
              Current saved application settings
            </p>
          </div>

        </div>

        <div className={styles.preferenceGrid}>

          <Value
            label="Theme"
            value={settings.theme || "Light"}
          />

          <Value
            label="Timezone"
            value={
              settings.timezone ||
              "Asia/Kolkata"
            }
          />

          <Value
            label="Currency"
            value={
              settings.currency ||
              "INR"
            }
          />

          <Value
            label="Attendance Mode"
            value={
              settings.attendanceMode ||
              "Daily"
            }
          />

        </div>

      </section>

      {/* REFRESH DATA */}

      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginTop: 8,
        }}
      >
        <button
          type="button"
          className={styles.lightButton}
          onClick={() => {
            loadLocalData();
            void loadUser();
          }}
        >
          <RefreshCw size={16} />

          Refresh Profile
        </button>
      </div>

    </main>
  );
}
