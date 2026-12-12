"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Refreshes server component data when the tab regains focus or visibility.
 * There is no polling timer, so idle tabs do not query the database.
 */
export function LiveRefresh() {
  const router = useRouter();

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };

    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  return null;
}
