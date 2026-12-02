"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

import {
  isMetaTrackingAllowed,
  normalizeMetaPixelId,
} from "../../lib/analytics/meta";

/**
 * Official Meta Pixel base code, restricted to the exact live production
 * origin and the admin-configured Pixel ID. The snippet intentionally does
 * not send an automatic PageView: AnalyticsProvider owns SPA page-view
 * tracking so there is one PageView per actual navigation.
 */
function buildPixelBaseCode(pixelId) {
  return `
(function () {
  try {
    if (!window.__alfaMetaPixelInitialized || typeof window.__alfaMetaPixelInitialized !== 'object') {
      window.__alfaMetaPixelInitialized = {};
    }
    if (window.__alfaMetaPixelInitialized['${pixelId}']) return;
    window.__alfaMetaPixelInitialized['${pixelId}'] = true;

    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = '2.0';
      n.queue = [];
      t = b.createElement(e);
      t.async = true;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');

    window.fbq('init', '${pixelId}');
    if (typeof window.__alfaMetaPixelFlush === 'function') {
      window.__alfaMetaPixelFlush();
    }
  } catch (error) {
    // Meta must never break the storefront.
  }
})();
`;
}

export default function MetaPixel({ enabled = false, pixelId = "" }) {
  const pathname = usePathname();
  const activePixelId = normalizeMetaPixelId(pixelId);
  const [active, setActive] = useState(false);

  useEffect(() => {
    // The server render cannot prove the browser origin; only enable after an
    // exact client-side origin and System Setting check. Admin and other
    // excluded routes do not even load the Pixel script.
    setActive(Boolean(enabled) && Boolean(activePixelId) && isMetaTrackingAllowed());
  }, [enabled, activePixelId, pathname]);

  if (!active || !activePixelId) return null;

  return (
    <Script
      id="alfa-meta-pixel"
      key={activePixelId}
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{ __html: buildPixelBaseCode(activePixelId) }}
    />
  );
}
