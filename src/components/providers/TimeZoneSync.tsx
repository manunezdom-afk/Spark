"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const COOKIE = "spark_tz";
const ONE_YEAR = 60 * 60 * 24 * 365;

/** Le cuenta al servidor la zona horaria del navegador, para que «hoy» sea hoy. */
export function TimeZoneSync() {
  const router = useRouter();
  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!zone) return;
    const entry = `${COOKIE}=${encodeURIComponent(zone)}`;
    if (document.cookie.split("; ").includes(entry)) return;
    document.cookie = `${entry}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
    router.refresh();
  }, [router]);
  return null;
}
