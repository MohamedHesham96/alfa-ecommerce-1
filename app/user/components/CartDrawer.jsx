"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useLanguage } from "../../../context/LanguageContext";
import { getThumbnailUrl } from "../../../utils/functions";
import { MdClose } from "react-icons/md";
import { useState } from "react";
import { usePwa } from "../../components/pwa/PwaProvider";

export default function CartDrawer({
  isOpen = false,
  onClose,
  items = [],
  netTotal = 0,
  itemNum = 0,
  totalDiscount = 0,
  onRemove,
  onQuantityChange,
  freeShippingThreshold = null,
  viewCartHref = "/user/cart",
  checkoutHref = "/user/cart",
}) {
  const { t, locale } = useLanguage();
  const { isOnline } = usePwa();
  const navigate = useRouter();
  const [pendingLineId, setPendingLineId] = useState(null);

  const userId =
    typeof window !== "undefined" ? localStorage.getItem("id") : null;

  // Guest cart entries are the product itself, while signed-in cart lines
  // wrap the product in `item`. The session id can switch before the header
  // replaces one shape with the other, so accept either shape.
  const getProduct = (item) => item?.item ?? item;

  const getName = (product) =>
    locale === "ar" ? product?.nameAr : product?.nameEn;

  const formatPrice = (value) => {
    const num = Number(value);
    if (Number.isNaN(num)) return "";
    return num.toLocaleString("en-US");
  };

  const getThumb = (product) =>
    product?.images
      ? `${process.env.NEXT_PUBLIC_API_IMAGE_BASE_URL}${getThumbnailUrl(
        product.images[0]?.imageUrl,
      )}`
      : null;

  const freeShippingThresholdNum = Number(freeShippingThreshold);
  const hasShippingTarget =
    !Number.isNaN(freeShippingThresholdNum) && freeShippingThresholdNum > 0;
  const remaining =
    hasShippingTarget && netTotal < freeShippingThresholdNum
      ? freeShippingThresholdNum - netTotal
      : 0;
  const progress = hasShippingTarget
    ? Math.min(
      100,
      Math.round((netTotal / freeShippingThresholdNum) * 100),
    )
    : 0;
  const discountAmount = Math.abs(Number(totalDiscount) || 0);

  const handleQuantityChange = async (item, product, newQuantity) => {
    if (!onQuantityChange) return;
    if (newQuantity < 1 || newQuantity === item.quantity) return;
    const lineId = item.itemLineId ?? null;
    setPendingLineId(lineId);
    try {
      await onQuantityChange(item.itemLineId, product?.itemId, newQuantity);
    } finally {
      setPendingLineId(null);
    }
  };

  return (
    <div className={` ${isOpen ? "fixed inset-0 z-[70]" : "hidden pointer-events-none"
      }`} aria-hidden={!isOpen}

    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${isOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
      ></div>

      {/* Drawer */}
      <aside
        className={`absolute top-0 bottom-0 ${locale === "ar" ? "left-0" : "right-0"}  flex h-full w-full max-w-[400px] flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${isOpen ? "translate-x-0" : "translate-x-full"
          }`}
      >
        {/* Header */}
        <header className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
            {t("shoppingCart")}
            {itemNum > 0 && (
              <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-[#FCE8EC] px-2 py-0.5 text-xs font-bold leading-none text-[#CD4354]">
                {itemNum}
              </span>
            )}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-full px-2 py-1 text-sm font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
          >
            <MdClose className="h-5 w-5" />
            {t("close")}
          </button>
        </header>

        {/* Products (scrollable) */}
        <div className="flex-1 overflow-y-auto bg-gray-50/60 px-4 py-3">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-gray-400">
                <MdClose className="h-8 w-8" />
              </span>
              <p className="text-sm text-gray-500">{t("noProductsInCart")}</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {items.map((item, index) => {
                const product = getProduct(item);
                const price = product?.unitPrice
                  ? product.unitPrice
                  : product?.price;
                const oldPrice = product?.oldUnitPrice ?? product?.oldPrice;
                const hasDiscount =
                  price != null &&
                  oldPrice != null &&
                  Number(oldPrice) > 0 &&
                  Number(oldPrice) > Number(price || 0);
                const thumb = getThumb(product);
                const lineId = item.itemLineId ?? null;
                const isPending = pendingLineId !== null && pendingLineId === lineId;
                const canDecrease = Number(item.quantity) > 1;

                return (
                  <li
                    key={index}
                    className="flex items-start gap-2.5 rounded-xl border border-gray-200 bg-white p-2.5 shadow-sm"
                  >
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-100 bg-gray-50 p-1">
                      {thumb ? (
                        <Image
                          alt=""
                          src={thumb}
                          width={64}
                          height={64}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-3xl text-gray-300">
                          <MdClose />
                        </span>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="break-words text-sm font-semibold leading-snug text-gray-900">
                          {getName(product)}
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            onRemove && onRemove(item.itemLineId, product?.itemId)
                          }
                          aria-label={t("remove") || "Remove"}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-lg leading-none text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
                        >
                          ×
                        </button>
                      </div>

                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="inline-flex items-center gap-0.5 rounded-full border border-gray-200 bg-gray-50 p-0.5 text-gray-700">
                          <button
                            type="button"
                            disabled={!canDecrease || isPending}
                            aria-label={`${t("quantity")} −`}
                            onClick={() =>
                              handleQuantityChange(item, product, Number(item.quantity) - 1)
                            }
                            className="flex h-5 w-5 items-center justify-center rounded-full text-sm font-bold leading-none text-gray-500 transition-colors hover:bg-white hover:text-[#CD4354] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-500"
                          >
                            −
                          </button>

                          <span
                            className={`min-w-5 text-center text-xs font-semibold ${
                              isPending ? "text-gray-400" : "text-gray-900"
                            }`}
                          >
                            {item.quantity}
                          </span>

                          <button
                            type="button"
                            disabled={isPending}
                            aria-label={`${t("quantity")} +`}
                            onClick={() =>
                              handleQuantityChange(item, product, Number(item.quantity) + 1)
                            }
                            className="flex h-5 w-5 items-center justify-center rounded-full text-sm font-bold leading-none text-gray-500 transition-colors hover:bg-white hover:text-[#CD4354] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-500"
                          >
                            +
                          </button>
                        </div>
                        <span className="flex shrink-0 flex-col items-end gap-0.5">
                          {hasDiscount ? (
                            <span className="whitespace-nowrap text-xs font-medium text-gray-400 line-through">
                              {formatPrice(oldPrice)} {t("currency")}
                            </span>
                          ) : null}
                          <span className="whitespace-nowrap text-sm font-bold text-[#CD4354]">
                            {formatPrice(price)} {t("currency")}
                          </span>
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Fixed bottom summary */}
        <footer className="border-t border-gray-100 bg-white px-4 pb-3 pt-3 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
          {!isOnline ? (
            <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
              {userId ? t("pwa_cart_offline_error") : t("pwa_cart_local_note")}
            </p>
          ) : null}
          {/* Shipping cost is intentionally hidden in the cart drawer. */}
          <div className="mb-3 border-b border-dashed border-gray-200 pb-3">
            {discountAmount > 0 ? (
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-gray-900">
                  {t("totalDiscount")}
                </span>
                <span className="text-lg font-bold tabular-nums text-emerald-600">
                  <span dir="ltr" className="inline-block">
                    -{formatPrice(discountAmount)}
                  </span>{" "}
                  <span className="text-xs font-semibold">{t("currency")}</span>
                </span>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold text-gray-900">
                {t("Total")}
              </span>
              <span className="text-xl font-bold tabular-nums text-[#CD4354]">
                {items.length === 0 ? 0 : formatPrice(netTotal)}{" "}
                <span className="text-xs font-semibold">{t("currency")}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose && onClose();
                navigate.push(viewCartHref);
              }}
              className="flex flex-1 items-center justify-center rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50"
            >
              {t("view_cart")}
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`flex flex-1 items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold text-white transition-colors ${
                items.length === 0
                  ? "cursor-not-allowed bg-gray-300"
                  : "bg-[#E76E7D] hover:bg-[#CD4354]"
              }`}
            >
              {t("continueShopping")}
            </button>
          </div>
        </footer>
      </aside>
    </div>
  );
}
