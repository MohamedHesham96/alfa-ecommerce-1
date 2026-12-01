"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FaHourglassStart } from "react-icons/fa";
import { MdLanguage, MdMenu, MdStorefront } from "react-icons/md";

import { useIdContext } from "../../../context/idContext.jsx";
import { useLanguage } from "../../../context/LanguageContext.js";
import {
  getRequest,
  postRequest,
} from "../../../utils/requestsUtils.js";
import { useNamePageInAdminContext } from "../../../context/namePageInAdmin.jsx";
import ThemeSwitcher from "./ThemeSwitcher";

const PAGE_STATE_MAP = {
  "Categories Management": "categories_management",
  "Products Management": "products_management",
  "Orders Management": "orders_management",
  "Dashboard Overview": "dashboard_overview",
  "Homepage Management": "homepage_management",
  "Website Analytics": "website_analytics",
  "Sales Report": "sales_report",
  "Users Management": "users_management",
  "Admins Management": "admins_management",
  "Contact Management": "contact_management",
  "Returns Management": "returns_management",
  "ShippingCost Management": "ShippingCost_management",
  "System Settings": "system_settings",
  "Pickup Places Management": "pickup_places_management",
};

const SECTION_MAP = {
  dashboard_overview: "nav_overview",
  homepage_management: "nav_overview",
  website_analytics: "nav_overview",
  sales_report: "nav_sales",
  categories_management: "nav_catalog",
  products_management: "nav_catalog",
  orders_management: "nav_sales",
  returns_management: "nav_sales",
  ShippingCost_management: "nav_sales",
  users_management: "nav_customers",
  admins_management: "nav_administration",
  contact_management: "nav_administration",
  system_settings: "nav_administration",
  pickup_places_management: "nav_administration",
};

function initialsOf(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "A";
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function Header({ page_title, onMenuClick }) {
  const { locale, setLocale } = useLanguage();
  const { selectedNamePage, setSelectedNamePage } = useNamePageInAdminContext();
  const { setSelectedState } = useIdContext();
  const { t } = useLanguage();
  const navigate = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState({ name: "", role: "" });
  const [pendingOrders, setPendingOrders] = useState(0);

  useEffect(() => {
    const mapped = PAGE_STATE_MAP[selectedNamePage];
    if (mapped && mapped !== selectedNamePage) {
      setSelectedNamePage(mapped);
    }
  }, [selectedNamePage, setSelectedNamePage]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const first = localStorage.getItem("firstName") || "";
    const last = localStorage.getItem("lastName") || "";
    setUser({
      name:
        `${first} ${last}`.trim() ||
        localStorage.getItem("username") ||
        localStorage.getItem("email") ||
        "",
      role: localStorage.getItem("role") || "",
    });
  }, []);

  // Keep the pending-orders badge current while the admin moves between
  // pages, returns to the tab, or leaves it open for a while.
  useEffect(() => {
    let active = true;

    const loadPendingOrders = async () => {
      try {
        const response = await getRequest("/api/admin/orders/states", {
          suppressErrorToast: true,
        });
        if (!active) return;
        const pending = response?.data?.find(
          (row) => row.state === "PENDING",
        );
        setPendingOrders(Number(pending?.count) || 0);
      } catch {
        // The badge is supplementary; keep the last known count on failure.
      }
    };

    loadPendingOrders();
    const interval = window.setInterval(loadPendingOrders, 60000);
    const onFocus = () => loadPendingOrders();
    window.addEventListener("focus", onFocus);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [pathname]);

  const changeLanguage = async (newLang) => {
    const validLangs = ["ar", "en"];

    if (!validLangs.includes(newLang)) return;
    setLocale(newLang);
    try {
      await postRequest(`/api/users/language/${newLang}`, "", "");
      setLocale(newLang);

      localStorage.setItem("lang", newLang);
    } catch (err) {
      console.error("Failed to update language", err);
    }
  };

  const pageKey = PAGE_STATE_MAP[selectedNamePage] ?? selectedNamePage;
  const sectionKey = SECTION_MAP[pageKey];
  const title = sectionKey ? t(sectionKey) : t("platform_mang");
  const roleLabel = user.role
    ? t(user.role === "ADMIN" ? "super_admin" : "user_label")
    : t("admin");

  const openPendingOrders = () => {
    setSelectedState("PENDING");
    navigate.push("/admin/orders");
    setSelectedNamePage("Orders Management");
  };

  const pendingOrdersLabel =
    pendingOrders > 0
      ? `${t("pending_orders")}: ${pendingOrders}`
      : t("pending_orders");

  return (
    <header className="admin-topbar">
      <div className="admin-topbar-heading">
        <button
          type="button"
          className="admin-icon-btn admin-mobile-only"
          onClick={onMenuClick}
          aria-label={t("open_menu")}
        >
          <MdMenu className="text-xl" />
        </button>
        <div className="min-w-0">
          <p className="admin-topbar-eyebrow">{t("platform_mang")}</p>
          <h1 id="page-title" className="admin-topbar-title">
            {title}
          </h1>
        </div>
      </div>

      <div className="admin-topbar-actions">
        <button
          type="button"
          className="admin-notification-btn"
          onClick={openPendingOrders}
          aria-label={pendingOrdersLabel}
          title={pendingOrdersLabel}
        >
          <FaHourglassStart aria-hidden="true" />
          {pendingOrders > 0 ? (
            <span className="admin-notification-badge" aria-hidden="true">
              {pendingOrders > 99 ? "99+" : pendingOrders}
            </span>
          ) : null}
        </button>

        <Link
          href="/"
          className="admin-storefront-link"
          title={t("view_storefront")}
          aria-label={t("view_storefront")}
        >
          <span className="text-lg" aria-hidden="true">
            <MdStorefront />
          </span>
          <span className="admin-storefront-link-label">
            {t("view_storefront")}
          </span>
        </Link>

        <ThemeSwitcher />

        <button
          type="button"
          className="admin-language-switch"
          onClick={() => {
            const newLocale = locale === "ar" ? "en" : "ar";
            setLocale(newLocale);
            changeLanguage(newLocale);
          }}
          aria-label={t("change_language")}
          title={t("change_language")}
        >
          <MdLanguage className="text-base" />
          <span>{locale === "ar" ? "EN" : "AR"}</span>
        </button>

        <div className="admin-topbar-user">
          <span className="admin-topbar-avatar" aria-hidden="true">
            {initialsOf(user.name)}
          </span>
          <div className="min-w-0">
            <p className="admin-topbar-user-name">
              {user.name || t("admin")}
            </p>
            <p className="admin-topbar-user-role">{roleLabel}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
