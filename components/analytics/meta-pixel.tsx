"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";
import {
  META_PIXEL_ID,
  ensureMetaPixelInitialized,
  trackMetaPageView,
} from "@/lib/meta-pixel";

export function MetaPixel() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedUrlRef = useRef<string | null>(null);
  const isAdminRoute = pathname?.startsWith("/admin") ?? false;

  useEffect(() => {
    if (!META_PIXEL_ID || isAdminRoute) return;
    const query = searchParams?.toString() || "";
    const currentUrl = query ? `${pathname}?${query}` : pathname || "/";
    if (lastTrackedUrlRef.current === currentUrl) return;
    lastTrackedUrlRef.current = currentUrl;

    ensureMetaPixelInitialized();
    trackMetaPageView();
  }, [pathname, searchParams, isAdminRoute]);

  if (!META_PIXEL_ID || isAdminRoute) return null;

  return (
    <>
      <Script
        id="meta-pixel-sdk"
        src="https://connect.facebook.net/en_US/fbevents.js"
        strategy="afterInteractive"
      />
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
          alt=""
        />
      </noscript>
    </>
  );
}
