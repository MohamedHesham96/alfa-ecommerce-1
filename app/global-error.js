"use client";

import { useEffect, useState } from "react";

import {
  isRecoverableLoadError,
  reloadForStaleBuild,
} from "../utils/errorRecovery";

/**
 * Root error boundary.
 *
 * Next.js replaces the root layout with this file, so it cannot rely on the
 * app's providers, Tailwind output, or splash.css. Everything the screen needs
 * is kept in this module: copy, inline SVG icons, and the brand styles.
 */
const COPY = {
  ar: {
    title: "تعذّر تحميل الصفحة",
    description:
      "حصلت مشكلة غير متوقعة أثناء تحميل الصفحة. جرّب إعادة التحميل، أو ارجع للصفحة السابقة.",
    reload: "إعادة التحميل",
    back: "رجوع",
    safeNote: "بياناتك وسلتك في أمان",
    updateTitle: "فيه تحديث جديد للموقع",
    updateDescription:
      "نزّلنا نسخة أحدث من الموقع. إعادة التحميل هتوصلك لآخر نسخة.",
    updateAction: "تحديث الصفحة",
    reference: "رقم المرجع",
  },
  en: {
    title: "This page couldn't load",
    description:
      "Something unexpected happened while loading this page. Reload to try again, or go back.",
    reload: "Reload",
    back: "Back",
    safeNote: "Your data and cart are safe",
    updateTitle: "A new version is available",
    updateDescription:
      "We've shipped a newer version of the site. Reload to get the latest one.",
    updateAction: "Update page",
    reference: "Reference",
  },
};

const ERROR_STYLES = `
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    min-height: 100dvh;
    background: #08040e;
    color: #fff;
    font-family: "Segoe UI", "Noto Sans Arabic", "Noto Kufi Arabic", Tahoma, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .alfa-error-shell {
    position: fixed;
    inset: 0;
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow-x: hidden;
    overflow-y: auto;
    padding: max(1.25rem, env(safe-area-inset-top)) 1.25rem max(1.25rem, env(safe-area-inset-bottom));
    background: #08040e;
    color: #fff;
    text-align: center;
    isolation: isolate;
    outline: none;
    -webkit-tap-highlight-color: transparent;
  }
  .alfa-error-backdrop {
    position: fixed;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    background: radial-gradient(120% 90% at 50% 0%, #2c0c1a 0%, #150813 40%, #07040c 100%);
    pointer-events: none;
  }
  .alfa-error-orb {
    position: absolute;
    border-radius: 9999px;
    filter: blur(74px);
    opacity: 0.62;
    will-change: transform;
  }
  .alfa-error-orb--a {
    top: -13rem;
    inset-inline-end: -9rem;
    width: 34rem;
    height: 34rem;
    background: radial-gradient(circle, rgba(225, 74, 92, 0.72), transparent 66%);
    animation: alfa-error-drift-a 14s ease-in-out infinite alternate;
  }
  .alfa-error-orb--b {
    bottom: -12rem;
    inset-inline-start: -10rem;
    width: 31rem;
    height: 31rem;
    background: radial-gradient(circle, rgba(160, 38, 66, 0.55), transparent 68%);
    animation: alfa-error-drift-b 17s ease-in-out infinite alternate;
  }
  .alfa-error-glow {
    position: absolute;
    top: 37%;
    left: 50%;
    width: min(76vw, 620px);
    aspect-ratio: 1;
    transform: translate(-50%, -50%);
    border-radius: 9999px;
    background: radial-gradient(circle, rgba(255, 92, 108, 0.16), transparent 64%);
    filter: blur(18px);
  }
  .alfa-error-grid {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(rgba(255, 255, 255, 0.045) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.045) 1px, transparent 1px);
    background-size: 54px 54px;
    opacity: 0.42;
    -webkit-mask-image: radial-gradient(ellipse at center, #000 6%, transparent 72%);
    mask-image: radial-gradient(ellipse at center, #000 6%, transparent 72%);
  }
  .alfa-error-watermark {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    color: transparent;
    font-size: clamp(14rem, 42vw, 31rem);
    font-weight: 800;
    line-height: 1;
    -webkit-text-stroke: 1px rgba(255, 92, 108, 0.12);
    pointer-events: none;
    user-select: none;
  }
  .alfa-error-inner {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    max-width: 40rem;
    margin: auto;
    padding: 1rem 0;
    animation: alfa-error-rise 0.9s cubic-bezier(0.22, 0.61, 0.36, 1) both;
  }
  .alfa-error-eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 0.55rem;
    margin: 0;
    color: rgba(255, 255, 255, 0.46);
    font-size: 0.64rem;
    font-weight: 600;
    letter-spacing: 0.3em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .alfa-error-dot {
    width: 0.42rem;
    height: 0.42rem;
    flex: none;
    border-radius: 9999px;
    background: #ff5c6c;
    box-shadow: 0 0 0 4px rgba(225, 74, 92, 0.13), 0 0 16px rgba(255, 92, 108, 0.9);
    animation: alfa-error-blink 1.9s ease-in-out infinite;
  }
  .alfa-error-logo-stage {
    position: relative;
    display: grid;
    place-items: center;
    width: 9.25rem;
    height: 9.25rem;
    margin-top: 1.9rem;
  }
  .alfa-error-halo {
    position: relative;
    z-index: 2;
    display: grid;
    place-items: center;
    width: 6.7rem;
    height: 6.7rem;
    border-radius: 9999px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    background:
      radial-gradient(circle at 30% 18%, rgba(255, 255, 255, 0.17), transparent 58%),
      rgba(255, 255, 255, 0.035);
    box-shadow:
      0 0 0 1px rgba(255, 92, 108, 0.13),
      0 28px 70px -22px rgba(255, 46, 70, 0.62),
      inset 0 1px 0 rgba(255, 255, 255, 0.2);
    -webkit-backdrop-filter: blur(16px);
    backdrop-filter: blur(16px);
    animation: alfa-error-float 5.5s ease-in-out infinite;
  }
  .alfa-error-halo::before {
    position: absolute;
    inset: -9px;
    content: "";
    border: 1.5px solid rgba(255, 255, 255, 0.1);
    border-top-color: #ff8391;
    border-inline-end-color: rgba(255, 92, 108, 0.55);
    border-radius: 9999px;
    animation: alfa-error-spin 4.8s linear infinite;
  }
  .alfa-error-ring {
    position: absolute;
    inset: 0;
    border: 1px solid rgba(255, 92, 108, 0.3);
    border-radius: 9999px;
    opacity: 0;
    animation: alfa-error-pulse 3.4s ease-out infinite;
  }
  .alfa-error-ring--2 { animation-delay: 1.7s; }
  .alfa-error-logo {
    width: 4.5rem;
    height: 4.5rem;
    object-fit: contain;
    filter: drop-shadow(0 12px 26px rgba(255, 46, 70, 0.42));
  }
  .alfa-error-badge {
    position: absolute;
    inset-inline-end: 0.4rem;
    bottom: 0.55rem;
    z-index: 3;
    display: grid;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 9999px;
    background: linear-gradient(145deg, #ff5c6c, #cd4354);
    color: #fff;
    box-shadow: 0 0 0 3px #0c0612, 0 12px 28px rgba(225, 74, 92, 0.5);
    animation: alfa-error-float 6s ease-in-out infinite;
  }
  .alfa-error-badge svg { width: 1rem; height: 1rem; }
  .alfa-error-title {
    max-width: 38rem;
    margin: 1.15rem 0 0;
    color: #fff;
    font-size: clamp(1.65rem, 5.2vw, 2.55rem);
    font-weight: 800;
    line-height: 1.45;
    letter-spacing: -0.01em;
    text-wrap: balance;
  }
  .alfa-error-tagline {
    max-width: 31rem;
    margin: 0.75rem 0 0;
    color: rgba(255, 255, 255, 0.62);
    font-size: 0.92rem;
    line-height: 1.95;
    text-wrap: balance;
  }
  .alfa-error-safe {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    max-width: 100%;
    margin: 1.3rem 0 0;
    padding: 0.5rem 0.9rem;
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: 9999px;
    background: rgba(255, 255, 255, 0.04);
    color: rgba(255, 255, 255, 0.62);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.4;
    -webkit-backdrop-filter: blur(8px);
    backdrop-filter: blur(8px);
  }
  .alfa-error-safe svg {
    flex: none;
    width: 1rem;
    height: 1rem;
    color: #8fe3bd;
  }
  .alfa-error-actions {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    margin-top: 1.6rem;
  }
  .alfa-error-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    width: 100%;
    max-width: 18rem;
    min-height: 2.8rem;
    padding: 0.65rem 1.25rem;
    border: 0;
    border-radius: 9999px;
    font: inherit;
    font-size: 0.85rem;
    font-weight: 800;
    line-height: 1.2;
    cursor: pointer;
    transition: background 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
  }
  .alfa-error-button svg { flex: none; width: 1rem; height: 1rem; }
  .alfa-error-button--primary {
    background: #fff;
    color: #1c0710;
    box-shadow:
      0 16px 38px -14px rgba(255, 92, 108, 0.85),
      0 0 0 1px rgba(255, 255, 255, 0.08);
  }
  .alfa-error-button--primary:hover {
    background: #ffe9ec;
    box-shadow:
      0 20px 44px -14px rgba(255, 92, 108, 0.95),
      0 0 0 1px rgba(255, 255, 255, 0.12);
    transform: translateY(-1px);
  }
  .alfa-error-button--ghost {
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: transparent;
    color: rgba(255, 255, 255, 0.85);
  }
  .alfa-error-button--ghost:hover {
    background: rgba(255, 255, 255, 0.07);
    transform: translateY(-1px);
  }
  .alfa-error-button:active { transform: translateY(0); }
  .alfa-error-button:focus-visible {
    outline: 2px solid #ff9aa5;
    outline-offset: 4px;
  }
  .alfa-error-reference {
    margin: 1.1rem 0 0;
    color: rgba(255, 255, 255, 0.36);
    font-size: 0.68rem;
    letter-spacing: 0.02em;
  }
  .alfa-error-reference code {
    color: rgba(255, 255, 255, 0.52);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  .alfa-error-back-arrow { transform: scaleX(1); }
  [dir="rtl"] .alfa-error-back-arrow { transform: scaleX(-1); }
  @keyframes alfa-error-rise {
    from { opacity: 0; filter: blur(6px); transform: translateY(18px); }
    to { opacity: 1; filter: blur(0); transform: translateY(0); }
  }
  @keyframes alfa-error-float {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-7px); }
  }
  @keyframes alfa-error-spin { to { transform: rotate(360deg); } }
  @keyframes alfa-error-pulse {
    0% { opacity: 0; transform: scale(0.58); }
    28% { opacity: 0.65; }
    100% { opacity: 0; transform: scale(1.32); }
  }
  @keyframes alfa-error-blink {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.35; }
  }
  @keyframes alfa-error-drift-a {
    from { transform: translate3d(0, 0, 0) scale(1); }
    to { transform: translate3d(-4rem, 3rem, 0) scale(1.12); }
  }
  @keyframes alfa-error-drift-b {
    from { transform: translate3d(0, 0, 0) scale(1.06); }
    to { transform: translate3d(3rem, -2.5rem, 0) scale(1); }
  }
  @media (min-width: 640px) {
    .alfa-error-actions { flex-direction: row; justify-content: center; }
    .alfa-error-button { width: auto; min-width: 11rem; }
  }
  @media (max-height: 620px) {
    .alfa-error-logo-stage { width: 7.4rem; height: 7.4rem; margin-top: 0.9rem; }
    .alfa-error-halo { width: 5.35rem; height: 5.35rem; }
    .alfa-error-title { margin-top: 0.75rem; font-size: clamp(1.55rem, 5vw, 2.1rem); }
    .alfa-error-tagline { margin-top: 0.45rem; font-size: 0.82rem; line-height: 1.75; }
    .alfa-error-safe { margin-top: 0.9rem; }
    .alfa-error-actions { margin-top: 1.1rem; }
  }
  @media (prefers-reduced-motion: reduce) {
    .alfa-error-orb,
    .alfa-error-halo,
    .alfa-error-halo::before,
    .alfa-error-ring,
    .alfa-error-badge,
    .alfa-error-dot,
    .alfa-error-inner { animation: none !important; }
  }
`;

function WarningIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-3-6.7" />
      <path d="M21 3v6h-6" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="alfa-error-back-arrow"
    >
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </svg>
  );
}

export default function GlobalError({ error }) {
  const [locale, setLocale] = useState("ar");
  const staleBuild = isRecoverableLoadError(error);
  const digest =
    typeof error?.digest === "string" && error.digest ? error.digest : null;
  const copy = COPY[locale] || COPY.ar;

  useEffect(() => {
    let savedLanguage = null;

    try {
      savedLanguage = window.localStorage.getItem("lang");
    } catch {
      savedLanguage = null;
    }

    if (savedLanguage === "ar" || savedLanguage === "en") {
      setLocale(savedLanguage);
    }
  }, []);

  useEffect(() => {
    console.error("Global error boundary caught an error:", error);

    // The root layout failed while the tab was on an older build. One guarded
    // reload lets the browser pick up matching HTML and JS chunks.
    if (isRecoverableLoadError(error)) {
      reloadForStaleBuild();
    }
  }, [error]);

  const handleReload = () => {
    window.location.reload();
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    window.location.assign(new URL("/", window.location.origin).href);
  };

  const title = staleBuild ? copy.updateTitle : copy.title;
  const description = staleBuild
    ? copy.updateDescription
    : copy.description;
  const reloadLabel = staleBuild ? copy.updateAction : copy.reload;

  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <title>{`${title} | Alfa Group`}</title>
        <style dangerouslySetInnerHTML={{ __html: ERROR_STYLES }} />
      </head>
      <body>
        <div
          className="alfa-error-shell"
          role="alert"
          aria-labelledby="global-error-title"
          aria-describedby="global-error-description"
          tabIndex={-1}
          data-testid="global-error-screen"
        >
          <div className="alfa-error-backdrop" aria-hidden="true">
            <span className="alfa-error-orb alfa-error-orb--a" />
            <span className="alfa-error-orb alfa-error-orb--b" />
            <span className="alfa-error-glow" />
            <span className="alfa-error-grid" />
            <span className="alfa-error-watermark" dir="ltr">
              !
            </span>
          </div>

          <div className="alfa-error-inner">
            <p className="alfa-error-eyebrow">
              <span className="alfa-error-dot" aria-hidden="true" />
              <span>ALFA GROUP TECHNOLOGY</span>
            </p>

            <div className="alfa-error-logo-stage">
              <span className="alfa-error-ring alfa-error-ring--1" aria-hidden="true" />
              <span className="alfa-error-ring alfa-error-ring--2" aria-hidden="true" />
              <span className="alfa-error-halo">
                <img
                  src="/Images/logo.png"
                  alt=""
                  width="88"
                  height="88"
                  className="alfa-error-logo"
                  loading="eager"
                  decoding="async"
                />
              </span>
              <span className="alfa-error-badge" aria-hidden="true">
                <WarningIcon />
              </span>
            </div>

            <h1 id="global-error-title" className="alfa-error-title">
              {title}
            </h1>

            <p id="global-error-description" className="alfa-error-tagline">
              {description}
            </p>

            <p className="alfa-error-safe">
              <ShieldIcon />
              <span>{copy.safeNote}</span>
            </p>

            <div className="alfa-error-actions">
              <button
                type="button"
                onClick={handleReload}
                className="alfa-error-button alfa-error-button--primary"
              >
                <RefreshIcon />
                <span>{reloadLabel}</span>
              </button>

              <button
                type="button"
                onClick={handleBack}
                className="alfa-error-button alfa-error-button--ghost"
              >
                <ArrowIcon />
                <span>{copy.back}</span>
              </button>
            </div>

            {digest ? (
              <p className="alfa-error-reference">
                {copy.reference}: <code dir="ltr">{digest}</code>
              </p>
            ) : null}
          </div>
        </div>
      </body>
    </html>
  );
}
