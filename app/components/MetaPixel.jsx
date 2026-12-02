"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

import {
  META_PIXEL_ID,
  isMetaTrackingAllowed,
} from "../../lib/analytics/meta";

/**
 * Official Meta Pixel base code, restricted to the exact live production
 * origin. The snippet intentionally does not send an automatic PageView:
 * AnalyticsProvider owns SPA page-view tracking so there is one PageView per
 * actual navigation and no duplicate first-load event.
 */
const PIXEL_BASE_CODE = `
(function () {
  try {
    if (window.__alfaMetaPixelInitialized) return;
    window.__alfaMetaPixelInitialized = true;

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

    window.fbq('init', '${META_PIXEL_ID}');
    if (typeof window.__alfaMetaPixelFlush === 'function') {
      window.__alfaMetaPixelFlush();
    }
  } catch (error) {
    // Meta must never break the storefront.
  }
})();
`;

export default function MetaPixel({ enabled = false }) {
  const pathname = usePathname();
  const [active, setActive] = useState(false);

  useEffect(() => {
    // The server render cannot prove the browser origin; only enable after an
    // exact client-side origin and System Setting check. Admin and other
    // excluded routes do not even load the Pixel script.
    setActive(Boolean(enabled) && isMetaTrackingAllowed());
  }, [enabled, pathname]);

  if (!active) return null;

  return (
    <Script
      id="alfa-meta-pixel"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{ __html: PIXEL_BASE_CODE }}
    />
  );
}
