"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { LoaderThree } from "@/components/ui/loader";

export function NavigationLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);

  // Clear loader once the destination route & search params render
  useEffect(() => {
    setNavigating(false);
  }, [pathname, searchParams]);

  // Show loader immediately on internal route link clicks; auto-clear after 8s if aborted
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const startLoader = () => {
      setNavigating(true);
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => setNavigating(false), 8000);
    };

    const handleClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      if (anchor.closest("[data-no-loader]")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        const current = window.location.pathname + window.location.search;
        const next = dest.pathname + dest.search;
        if (next === current) return;
        startLoader();
      } catch {
        // Ignore malformed URLs
      }
    };

    document.addEventListener("click", handleClick);
    return () => {
      document.removeEventListener("click", handleClick);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  if (!navigating) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Loading page"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-sm pointer-events-none"
    >
      <LoaderThree />
    </div>
  );
}
