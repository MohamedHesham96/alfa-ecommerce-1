"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MdFavoriteBorder } from "react-icons/md";

import { getRequest } from "../../../../utils/requestsUtils";
import AdminModal from "../../components/ui/AdminModal";
import AnalyticsProductThumb from "./AnalyticsProductThumb";
import SectionEmpty from "./SectionEmpty";

const PAGE_SIZE = 10;

export default function WishlistProductsDialog({
  open,
  onClose,
  totals,
  period,
  year,
  t,
  locale,
  formatNumber,
}) {
  const [products, setProducts] = useState([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const scrollRef = useRef(null);
  const requestIdRef = useRef(0);
  const loadingRef = useRef(false);
  const pageRef = useRef(-1);
  const hasMoreRef = useRef(false);

  const buildUrl = useCallback(
    (pageNumber) => {
      const yearQuery =
        period === "YEAR" && year ? `&year=${encodeURIComponent(year)}` : "";
      return `/api/admin/analytics/wishlist-products?period=${encodeURIComponent(
        period || "TODAY",
      )}&page=${pageNumber}&size=${PAGE_SIZE}${yearQuery}`;
    },
    [period, year],
  );

  const loadPage = useCallback(
    async (pageNumber, { reset = false } = {}) => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      const requestId = ++requestIdRef.current;
      setLoading(true);
      setError(false);
      try {
        const response = await getRequest(buildUrl(pageNumber), {
          suppressErrorToast: true,
        });
        if (requestId !== requestIdRef.current) return;
        const data = response?.data ?? {};
        const rows = Array.isArray(data.products) ? data.products : [];
        setProducts((previous) => {
          const base = reset ? [] : previous;
          const seen = new Set(base.map((product) => product.itemId));
          return [
            ...base,
            ...rows.filter((product) => !seen.has(product.itemId)),
          ];
        });
        pageRef.current = pageNumber;
        const more = Boolean(data.hasMore);
        hasMoreRef.current = more;
        setHasMore(more);
        setTotalProducts(Number(data.totalProducts) || 0);
      } catch {
        if (requestId === requestIdRef.current) setError(true);
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          loadingRef.current = false;
        }
      }
    },
    [buildUrl],
  );

  useEffect(() => {
    if (!open) {
      requestIdRef.current += 1;
      loadingRef.current = false;
      setLoading(false);
      return;
    }

    requestIdRef.current += 1;
    loadingRef.current = false;
    pageRef.current = -1;
    hasMoreRef.current = true;
    setProducts([]);
    setTotalProducts(0);
    setHasMore(true);
    setError(false);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    void loadPage(0, { reset: true });
  }, [open, loadPage]);

  const loadMore = useCallback(() => {
    if (loadingRef.current || !hasMoreRef.current) return;
    void loadPage(pageRef.current + 1);
  }, [loadPage]);

  const handleBodyScroll = useCallback(
    (event) => {
      const element = event.currentTarget;
      const remaining =
        element.scrollHeight - element.scrollTop - element.clientHeight;
      if (remaining <= 96) {
        loadMore();
      }
    },
    [loadMore],
  );

  const progress = t("analytics_wishlist_products_progress")
    .replace("{shown}", formatNumber(products.length))
    .replace("{total}", formatNumber(totalProducts));

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      size="lg"
      title={t("analytics_wishlist_products_title")}
      description={t("analytics_wishlist_products_desc")}
      bodyRef={scrollRef}
      onBodyScroll={handleBodyScroll}
    >
      <div className="flex flex-wrap gap-2">
        <span className="analytics-chip">
          <strong>{formatNumber(totals?.additions)}</strong>
          {t("analytics_wishlist_additions_unit")}
        </span>
        <span className="analytics-chip">
          <strong>{formatNumber(totals?.uniqueVisitors)}</strong>
          {t("analytics_visitors_label")}
        </span>
      </div>

      {products.length === 0 && !loading && !error ? (
        <SectionEmpty
          title={t("analytics_wishlist_products_empty")}
          icon={<MdFavoriteBorder />}
        />
      ) : null}

      {products.length === 0 && loading ? (
        <p className="py-8 text-center text-sm text-[var(--admin-muted)]">
          {t("loading")}
        </p>
      ) : null}

      {products.length === 0 && error ? (
        <div
          className="mt-4 flex flex-col items-center gap-2 text-center"
          role="alert"
        >
          <p className="text-sm text-[var(--admin-danger-text)]">
            {t("analytics_wishlist_products_load_error")}
          </p>
          <button
            type="button"
            className="admin-btn admin-btn-secondary admin-btn-sm"
            onClick={loadMore}
          >
            {t("analytics_retry")}
          </button>
        </div>
      ) : null}

      {products.length > 0 ? (
        <ol className="mt-3 flex flex-col gap-1">
          {products.map((product, index) => {
            const name =
              locale === "ar"
                ? product.nameAr || product.nameEn
                : product.nameEn || product.nameAr;
            return (
              <li key={product.itemId} className="analytics-product-row">
                <span className="analytics-product-rank" aria-hidden="true">
                  {formatNumber(index + 1)}
                </span>
                <AnalyticsProductThumb
                  imageUrl={product.imageUrl}
                  name={name}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[var(--admin-ink)]">
                    {name}
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--admin-muted)]">
                    {formatNumber(product.uniqueVisitors)}{" "}
                    {t("analytics_unique_viewers")}
                  </span>
                </span>
                <span className="shrink-0 text-end">
                  <span className="block text-base font-bold text-[var(--admin-ink)]">
                    {formatNumber(product.additions)}
                  </span>
                  <span className="block text-[11px] font-medium text-[var(--admin-muted)]">
                    {t("analytics_wishlist_additions_unit")}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      ) : null}

      {products.length > 0 ? (
        <div
          className="mt-3 flex flex-col items-center gap-2"
          aria-live="polite"
        >
          {error ? (
            <div className="flex flex-col items-center gap-2 text-center">
              <p className="text-sm text-[var(--admin-danger-text)]">
                {t("analytics_wishlist_products_load_error")}
              </p>
              <button
                type="button"
                className="admin-btn admin-btn-secondary admin-btn-sm"
                onClick={loadMore}
              >
                {t("analytics_retry")}
              </button>
            </div>
          ) : null}
          {loading ? (
            <p className="text-sm text-[var(--admin-muted)]">{t("loading")}</p>
          ) : null}
          {!loading && !error && hasMore ? (
            <button
              type="button"
              className="admin-btn admin-btn-secondary admin-btn-sm"
              onClick={loadMore}
            >
              {t("analytics_wishlist_load_more")}
            </button>
          ) : null}
          {totalProducts > 0 ? (
            <p className="text-xs text-[var(--admin-muted)]">{progress}</p>
          ) : null}
        </div>
      ) : null}
    </AdminModal>
  );
}
