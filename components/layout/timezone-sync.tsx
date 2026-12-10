"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Keeps the `tz` cookie equal to the browser's timezone so the server
 * groups food, water and workouts by the user's *local* day.
 */
export function TimezoneSync({ serverTimezone }: { serverTimezone: string }) {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && tz !== serverTimezone) {
      const secure = location.protocol === "https:" ? "; secure" : "";
      document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax${secure}`;
      router.refresh();
    }
  }, [serverTimezone, router]);
  return null;
}
