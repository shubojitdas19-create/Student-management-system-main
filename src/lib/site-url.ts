"use client";

import { useEffect, useState } from "react";

const LIVE_MAIN_SITE = "https://siddharth-institute.in";
const LOCAL_MAIN_SITE = "http://localhost:3001";

export function useMainWebsiteUrl(path = ""): string {
  const normalizedPath = path && !path.startsWith("/") ? `/${path}` : path;
  const [baseUrl, setBaseUrl] = useState<string>(LIVE_MAIN_SITE);

  useEffect(() => {
    const explicit = process.env.NEXT_PUBLIC_MAIN_SITE_URL;
    if (explicit) {
      setBaseUrl(explicit.replace(/\/+$/, ""));
      return;
    }
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      setBaseUrl(LOCAL_MAIN_SITE);
    }
  }, []);

  return `${baseUrl}${normalizedPath}`;
}
