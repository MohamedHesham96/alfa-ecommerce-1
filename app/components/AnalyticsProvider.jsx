"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import {
  setAnalyticsEnabled,
  startAnalytics,
  trackPageView,
} from "../../lib/analytics/client";
import {
  META_PIXEL_ID_SETTING_KEY,
  META_PIXEL_SETTING_KEY,
  trackMetaPageView,
} from "../../lib/analytics/meta";
import { useAppConfig } from "../../context/AppConfigContext";
import MetaPixel from "./MetaPixel";

/**
 * Mounts the anonymous-friendly storefront tracker once for the whole app.
 * Admin dashboard routes are explicitly disabled so admin activity never
 * enters storefront analytics.
 */
export default function AnalyticsProvider() {
  const pathname = usePathname();
  const metaPixelEnabled = useAppConfig(META_PIXEL_SETTING_KEY, false);
  const metaPixelId = useAppConfig(META_PIXEL_ID_SETTING_KEY, "");

  useEffect(() => {
    const stop = startAnalytics();
    return () => stop?.();
  }, []);

  useEffect(() => {
    const isAdminArea =
      typeof pathname === "string" && pathname.startsWith("/admin");
    setAnalyticsEnabled(!isAdminArea);
    if (!isAdminArea) {
      trackPageView(pathname);
    }
  }, [pathname]);

  useEffect(() => {
    if (!metaPixelEnabled) return;
    if (typeof pathname === "string" && pathname.startsWith("/admin")) return;
    // The helper performs its own System Setting, exact production-origin and
    // route checks, and de-duplicates StrictMode effect re-runs.
    try {
      trackMetaPageView(pathname);
    } catch {
      // Meta must never disturb first-party analytics.
    }
  }, [pathname, metaPixelEnabled]);

  return (
    <MetaPixel
      enabled={Boolean(metaPixelEnabled)}
      pixelId={metaPixelId}
    />
  );
}
