"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type AdminTheme = "light" | "dark";

type AdminThemeContextValue = {
  theme: AdminTheme;
  isDark: boolean;
  mounted: boolean;
  setTheme: (next: AdminTheme) => void;
  toggleTheme: () => void;
};

const PRIMARY_STORAGE_KEY = "studentflow:theme";
const LEGACY_STORAGE_KEY = "study-arena-theme";
const THEME_EVENT = "studentflow-theme-updated";

const AdminThemeContext = createContext<AdminThemeContextValue>({
  theme: "light",
  isDark: false,
  mounted: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

function readSavedTheme(): AdminTheme {
  try {
    const primary = window.localStorage.getItem(PRIMARY_STORAGE_KEY);
    if (primary === "dark" || primary === "light") return primary;
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === "dark" || legacy === "light") return legacy;
  } catch {
    // Ignore storage read errors
  }
  return "light";
}

function applyDocumentTheme(next: AdminTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (next === "dark") {
    root.classList.add("sa-dark", "dark-more");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("sa-dark", "dark-more");
    root.style.colorScheme = "light";
  }
}

export function AdminThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AdminTheme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const initial = readSavedTheme();
    setThemeState(initial);
    applyDocumentTheme(initial);
    setMounted(true);

    const syncFromExternal = () => {
      const next = readSavedTheme();
      setThemeState(next);
      applyDocumentTheme(next);
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key !== PRIMARY_STORAGE_KEY && event.key !== LEGACY_STORAGE_KEY) return;
      syncFromExternal();
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(THEME_EVENT, syncFromExternal);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(THEME_EVENT, syncFromExternal);
    };
  }, []);

  const setTheme = useCallback((next: AdminTheme) => {
    setThemeState(next);
    applyDocumentTheme(next);
    try {
      window.localStorage.setItem(PRIMARY_STORAGE_KEY, next);
      window.localStorage.setItem(LEGACY_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota errors
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  return (
    <AdminThemeContext.Provider
      value={{
        theme,
        isDark: theme === "dark",
        mounted,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </AdminThemeContext.Provider>
  );
}

export function useAdminTheme() {
  return useContext(AdminThemeContext);
}
