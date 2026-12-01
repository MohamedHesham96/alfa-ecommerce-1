"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiRefreshCw,
  FiShield,
} from "react-icons/fi";

import { useLanguage } from "../context/LanguageContext";
import {
  isRecoverableLoadError,
  reloadForStaleBuild,
} from "../utils/errorRecovery";

/**
 * Route-level error boundary.
 *
 * Rendered inside the root layout, so the storefront providers (language,
 * theme, config) are still available. It keeps the same dark brand stage as
 * the launch splash so an unexpected failure never feels like a dead end.
 */
export default function Error({ error }) {
  const { t } = useLanguage();
  const rootRef = useRef(null);
  const staleBuild = isRecoverableLoadError(error);
  const digest =
    typeof error?.digest === "string" && error.digest ? error.digest : null;

  useEffect(() => {
    console.error("Route error boundary caught an error:", error);

    // A stale tab pairing old HTML with a new build cannot be repaired by
    // re-rendering the segment; reload once to fetch matching assets.
    if (isRecoverableLoadError(error)) {
      reloadForStaleBuild();
    }
  }, [error]);

  useEffect(() => {
    const focusTimer = window.setTimeout(() => {
      rootRef.current?.focus({ preventScroll: true });
    }, 80);

    return () => window.clearTimeout(focusTimer);
  }, []);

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

  const title = staleBuild
    ? t("error_page_update_title")
    : t("error_page_title");
  const description = staleBuild
    ? t("error_page_update_description")
    : t("error_page_description");
  const reloadLabel = staleBuild
    ? t("error_page_update_action")
    : t("error_page_reload");

  return (
    <div
      ref={rootRef}
      className="splash-shell splash-shell--standalone error-shell"
      role="alert"
      aria-labelledby="route-error-title"
      aria-describedby="route-error-description"
      tabIndex={-1}
      data-testid="route-error-screen"
    >
      <div className="splash-backdrop" aria-hidden="true">
        <span className="splash-orb splash-orb--a" />
        <span className="splash-orb splash-orb--b" />
        <span className="splash-glow" />
        <span className="splash-grid" />
        <span className="error-code" dir="ltr">
          !
        </span>
      </div>

      <div className="splash-inner error-inner">
        <p className="splash-eyebrow splash-enter splash-enter--1">
          <span className="splash-live-dot" aria-hidden="true" />
          <span>ALFA GROUP TECHNOLOGY</span>
        </p>

        <div className="splash-logo-stage error-logo-stage splash-enter splash-enter--2">
          <span className="splash-ring splash-ring--1" aria-hidden="true" />
          <span className="splash-ring splash-ring--2" aria-hidden="true" />
          <span className="splash-logo-halo">
            <Image
              src="/Images/logo.png"
              alt=""
              width={88}
              height={88}
              className="h-[4.25rem] w-[4.25rem] object-contain drop-shadow-[0_12px_26px_rgba(255,46,70,0.42)] sm:h-20 sm:w-20"
              loading="eager"
              fetchPriority="high"
            />
          </span>
          <span className="error-badge" aria-hidden="true">
            <FiAlertTriangle className="h-4 w-4" />
          </span>
        </div>

        <h1
          id="route-error-title"
          className="splash-title error-title splash-enter splash-enter--3"
        >
          {title}
        </h1>

        <p
          id="route-error-description"
          className="splash-tagline splash-enter splash-enter--4"
        >
          {description}
        </p>

        <p className="error-assurance splash-enter splash-enter--5">
          <FiShield aria-hidden="true" className="h-4 w-4" />
          <span>{t("error_page_safe_note")}</span>
        </p>

        <div className="error-actions splash-enter splash-enter--6">
          <button
            type="button"
            onClick={handleReload}
            className="splash-skip error-primary group"
          >
            <FiRefreshCw
              aria-hidden="true"
              className="h-4 w-4 transition-transform duration-300 group-hover:rotate-180"
            />
            <span>{reloadLabel}</span>
          </button>

          <button type="button" onClick={handleBack} className="error-back group">
            <FiArrowLeft
              aria-hidden="true"
              className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5 rtl:rotate-180 rtl:group-hover:translate-x-0.5"
            />
            <span>{t("error_page_back")}</span>
          </button>
        </div>

        {digest ? (
          <p className="error-reference">
            {t("error_page_reference")}: <code dir="ltr">{digest}</code>
          </p>
        ) : null}
      </div>
    </div>
  );
}
