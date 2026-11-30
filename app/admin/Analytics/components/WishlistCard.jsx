"use client";

import { useState } from "react";
import {
  MdFavoriteBorder,
  MdLeaderboard,
  MdPlaylistAddCheck,
} from "react-icons/md";

import InfoTip from "./InfoTip";
import SectionEmpty from "./SectionEmpty";
import WishlistProductsDialog from "./WishlistProductsDialog";

export default function WishlistCard({
  wishlist,
  period,
  year,
  t,
  locale,
  formatNumber,
}) {
  const [productsOpen, setProductsOpen] = useState(false);
  const visitors = Number(wishlist?.uniqueVisitors) || 0;
  const additions = Number(wishlist?.additions) || 0;

  return (
    <>
      <section className="admin-card">
        <div className="admin-card-header">
          <div>
            <h2 className="admin-card-title flex items-center gap-2">
              {t("analytics_wishlist_activity")}
              <InfoTip text={t("analytics_wishlist_tooltip")} />
            </h2>
            <p className="admin-card-description">
              {t("analytics_wishlist_desc")}
            </p>
          </div>
        </div>
        <div className="admin-card-body">
          {additions === 0 && visitors === 0 ? (
            <SectionEmpty
              title={t("analytics_empty_wishlist")}
              icon={<MdFavoriteBorder />}
            />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="analytics-wishlist-stat">
                <span
                  className="admin-stat-icon admin-tone-rose"
                  aria-hidden="true"
                >
                  <MdFavoriteBorder />
                </span>
                <div className="min-w-0">
                  <p className="admin-stat-label">
                    {t("analytics_wishlist_visitors")}
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[var(--admin-ink)]">
                    {formatNumber(visitors)}
                  </p>
                </div>
              </div>
              <div className="analytics-wishlist-stat">
                <span
                  className="admin-stat-icon admin-tone-green"
                  aria-hidden="true"
                >
                  <MdPlaylistAddCheck />
                </span>
                <div className="min-w-0">
                  <p className="admin-stat-label">
                    {t("analytics_wishlist_additions")}
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[var(--admin-ink)]">
                    {formatNumber(additions)}
                  </p>
                </div>
              </div>
              {additions > 0 ? (
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary admin-btn-sm self-start"
                  onClick={() => setProductsOpen(true)}
                  aria-haspopup="dialog"
                >
                  <MdLeaderboard aria-hidden="true" />
                  {t("analytics_wishlist_products_button")}
                </button>
              ) : null}
            </div>
          )}
        </div>
      </section>

      {productsOpen ? (
        <WishlistProductsDialog
          open
          onClose={() => setProductsOpen(false)}
          totals={wishlist}
          period={period}
          year={year}
          t={t}
          locale={locale}
          formatNumber={formatNumber}
        />
      ) : null}
    </>
  );
}
