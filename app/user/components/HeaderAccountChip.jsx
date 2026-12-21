"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  FiChevronLeft,
  FiChevronRight,
  FiHeart,
  FiMapPin,
} from "react-icons/fi";
import { PiArrowUUpLeft, PiSignOutBold, PiUser } from "react-icons/pi";

import { useLanguage } from "../../../context/LanguageContext";

const MENU_ID = "header-account-menu";

export default function HeaderAccountChip({
  isAdmin,
  hasSession,
  username,
  wishlistEnabled = false,
  addressLabel,
  addressMeta,
  addressTitle,
  onClick,
  onLogout,
}) {
  const { t, locale } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const Chevron = locale === "ar" ? FiChevronLeft : FiChevronRight;
  const isAdminLabel = Boolean(isAdmin);
  const isGuestLabel = !isAdminLabel && !username;
  const isSignedIn = Boolean(hasSession || username);
  const showAddress = !isAdminLabel && Boolean(addressLabel);
  const showWishlist = Boolean(wishlistEnabled) && !isAdminLabel;
  const showReturns = !isAdminLabel && isSignedIn;
  const showLogout =
    !isAdminLabel && isSignedIn && typeof onLogout === "function";
  const hasMenuItems = showWishlist || showReturns || showLogout;
  const displayName = isAdminLabel
    ? t("dashboard")
    : username || `${t("login")} / ${t("register")}`;
  const ariaLabel = isAdmin
    ? t("dashboard")
    : hasSession || username
      ? `${t("personalAccount")} - ${displayName}${
          showAddress ? ` - ${t("default_address_label")}: ${addressLabel}` : ""
        }`
      : `${t("login")} / ${t("register")}`;

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleTrigger = () => {
    if (isAdminLabel || !hasMenuItems) {
      setOpen(false);
      onClick?.();
      return;
    }
    setOpen((current) => !current);
  };

  const handleAccountAction = () => {
    setOpen(false);
    onClick?.();
  };

  const handleLogoutAction = () => {
    setOpen(false);
    onLogout?.();
  };

  const menuItemClass =
    "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start text-[13px] font-semibold text-[#5f1520] transition hover:bg-[#fff5f6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#CD4354]/40";
  const menuIconClass =
    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#fff5f6] text-[#CD4354]";
  const logoutItemClass =
    "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start text-[13px] font-semibold text-[#b8243b] transition hover:bg-[#fff1f2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#CD4354]/40";
  const logoutIconClass =
    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#fff1f2] text-[#b8243b]";

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        ref={triggerRef}
        aria-label={ariaLabel}
        title={showAddress ? addressTitle : undefined}
        aria-haspopup={hasMenuItems ? "menu" : undefined}
        aria-expanded={hasMenuItems ? open : undefined}
        aria-controls={hasMenuItems && open ? MENU_ID : undefined}
        onClick={handleTrigger}
        className="group inline-flex h-10 items-center gap-2.5 rounded-full px-2 text-start text-white transition duration-200 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors duration-200 group-hover:bg-[#d63b4d]">
          <PiUser className="h-4 w-4" aria-hidden="true" />
        </span>

        <span className="flex min-w-0 flex-col items-start pe-1 leading-tight">
          {!isAdmin && username ? (
            <span className="text-[10px] font-semibold text-white/60">
              {t("hello")}
            </span>
          ) : null}
          <span
            className={`${
              isGuestLabel ? "whitespace-nowrap" : "max-w-[130px] truncate"
            } text-sm font-bold text-white`}
          >
            {displayName}
          </span>
        </span>

        {showAddress ? (
          <>
            <span
              className="h-9 w-px shrink-0 bg-white/15"
              aria-hidden="true"
            />
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
                <FiMapPin className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="text-[9px] font-bold text-white/60">
                  {t("default_address_label")}
                </span>
                <span className="max-w-[180px] truncate text-xs font-bold text-white">
                  {addressLabel}
                  {addressMeta ? ` · ${addressMeta}` : ""}
                </span>
              </span>
            </span>
          </>
        ) : null}

        {showAddress || hasMenuItems ? (
          <Chevron
            className={`me-1 h-3.5 w-3.5 shrink-0 text-white/40 transition group-hover:text-white ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        ) : null}
      </button>

      {open && hasMenuItems ? (
        <div
          id={MENU_ID}
          role="menu"
          aria-label={ariaLabel}
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="absolute start-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-[#f1d7dc] bg-white p-1.5 shadow-[0_20px_50px_-18px_rgba(13,6,37,0.55)]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleAccountAction}
            className={menuItemClass}
          >
            <span className={menuIconClass}>
              <PiUser className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              {isSignedIn
                ? t("personalAccount")
                : `${t("login")} / ${t("register")}`}
            </span>
          </button>

          <div
            role="separator"
            className="my-1 h-px bg-[#f1d7dc]"
            aria-hidden="true"
          />

          {showWishlist ? (
            <Link
              href="/user/wishlist"
              prefetch={false}
              role="menuitem"
              onClick={() => setOpen(false)}
              className={menuItemClass}
            >
              <span className={menuIconClass}>
                <FiHeart className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{t("wishlist")}</span>
            </Link>
          ) : null}

          {showReturns ? (
            <Link
              href="/user/returnorders"
              prefetch={false}
              role="menuitem"
              onClick={() => setOpen(false)}
              className={menuItemClass}
            >
              <span className={menuIconClass}>
                <PiArrowUUpLeft className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{t("returns")}</span>
            </Link>
          ) : null}

          {showLogout ? (
            <>
              <div
                role="separator"
                className="my-1 h-px bg-[#f1d7dc]"
                aria-hidden="true"
              />
              <button
                type="button"
                role="menuitem"
                onClick={handleLogoutAction}
                className={logoutItemClass}
              >
                <span className={logoutIconClass}>
                  <PiSignOutBold className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>{t("logout")}</span>
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
