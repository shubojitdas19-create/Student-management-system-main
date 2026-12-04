
"use client";

import { useCallback, useEffect, useState } from "react";
import { GraduationCap } from "lucide-react";

import { readRecords } from "@/lib/store";

import {
  BRAND_UPDATED_EVENT,
  DEFAULT_INSTITUTE_LOGO,
  DEFAULT_INSTITUTE_NAME,
  fetchBrandSettings,
  readBrandSettings,
  resolveBrandIdentity,
  type BrandSettings,
} from "@/lib/brand-settings";

import styles from "./StudentInstitutionFooter.module.css";

type InstituteProfile = {
  name: string;
  director: string;
  logoDataUrl: string;
};

const defaultInstitute: InstituteProfile = {
  name: "",
  director: "",
  logoDataUrl: "",
};

export default function StudentInstitutionFooter() {
  const [institute, setInstitute] =
    useState<InstituteProfile>(defaultInstitute);

  const [brand, setBrand] =
    useState<BrandSettings>({});

  const loadBrand = useCallback(() => {
    try {
      const profile = readRecords("academy-profile")[0];
      const branding = readBrandSettings();

      // Convert unknown database values into strings
      setInstitute({
        name: String(profile?.name || ""),
        director: String(profile?.director || ""),
        logoDataUrl: String(profile?.logoDataUrl || ""),
      });

      setBrand(branding);
    } catch (error) {
      console.error(
        "Student institution footer loading error:",
        error
      );
    }
  }, []);

  useEffect(() => {
    loadBrand();
    void fetchBrandSettings().then(() => loadBrand());

    window.addEventListener(
      "storage",
      loadBrand
    );

    window.addEventListener(
      "focus",
      loadBrand
    );

    window.addEventListener(
      BRAND_UPDATED_EVENT,
      loadBrand
    );

    window.addEventListener(
      "studentflow-data",
      loadBrand
    );

    return () => {
      window.removeEventListener(
        "storage",
        loadBrand
      );

      window.removeEventListener(
        "focus",
        loadBrand
      );

      window.removeEventListener(
        BRAND_UPDATED_EVENT,
        loadBrand
      );

      window.removeEventListener(
        "studentflow-data",
        loadBrand
      );
    };
  }, [loadBrand]);

  const resolved = resolveBrandIdentity(brand);

  const institutionName =
    institute.name ||
    resolved.instituteName ||
    DEFAULT_INSTITUTE_NAME;

  const principalName =
    institute.director ||
    brand.principalName ||
    "Principal not added";

  const logo =
    resolved.logoUrl ||
    institute.logoDataUrl ||
    DEFAULT_INSTITUTE_LOGO;

  return (
    <footer className={styles.footer}>

      <div className={styles.identity}>

        <div className={styles.logo}>
          {logo ? (
            <img
              src={logo}
              alt={`${institutionName} logo`}
            />
          ) : (
            <GraduationCap size={25} />
          )}
        </div>

        <div className={styles.details}>

          <h3>{institutionName}</h3>

          <p>
            Principal: {principalName}
          </p>

          <span>
            Student Portal · Your learning, organized.
          </span>

        </div>

      </div>

      <div className={styles.bottom}>

        <span>
          © {new Date().getFullYear()}
        </span>

        <span>
          {institutionName}
        </span>

        <span>
          Official Student Portal
        </span>

      </div>

    </footer>
  );
}
