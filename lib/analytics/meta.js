/**
 * Meta Pixel client helper.
 *
 * Tracking is deliberately limited to the official live storefront origin.
 * The check is an exact origin comparison, so localhost, previews, staging,
 * alternate domains and automated-test environments cannot send Meta events.
 *
 * Events are queued until the Pixel base code is available. All failures are
 * swallowed: Meta must never break cart, checkout or navigation.
 */

import { isAnalyticsTrackablePath } from "./client";
import { getAppConfigValue } from "../appConfigStore";

export const META_PIXEL_ID_SETTING_KEY = "integrations.meta.pixelId";
export const META_PIXEL_SETTING_KEY = "integrations.meta.pixel.enabled";
export const META_CURRENCY_SETTING_KEY = "integrations.meta.currency";

const RAW_META_ORIGIN =
  process.env.NEXT_PUBLIC_META_ORIGIN ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  "";

export const META_PRODUCTION_ORIGIN = normalizeOrigin(RAW_META_ORIGIN);

const MAX_QUEUE_SIZE = 50;
const PIXEL_ID_PATTERN = /^\d{10,20}$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const PURCHASE_STORAGE_PREFIX = "alfa_meta_purchase_";
const EVENT_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,49}$/;

const memoryPurchaseKeys = new Set();
let eventQueue = [];
let lastTrackedPagePath = null;

function isBrowser() {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function normalizeOrigin(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.origin : "";
  } catch {
    return "";
  }
}

export function normalizeMetaPixelId(value) {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim();
  return PIXEL_ID_PATTERN.test(normalized) ? normalized : null;
}

export function getMetaPixelId() {
  try {
    return normalizeMetaPixelId(
      getAppConfigValue(META_PIXEL_ID_SETTING_KEY, ""),
    );
  } catch {
    return null;
  }
}

export function getMetaCurrency() {
  try {
    const value = getAppConfigValue(META_CURRENCY_SETTING_KEY, "");
    if (typeof value !== "string") return null;
    const normalized = value.trim().toUpperCase();
    return CURRENCY_PATTERN.test(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

/**
 * The only approved live storefront origin. An exact string comparison is
 * intentional: no subdomains, ports or protocol variants are accepted.
 */
export function isMetaProductionOrigin() {
  if (!isBrowser()) return false;
  try {
    return window.location.origin === META_PRODUCTION_ORIGIN;
  } catch {
    return false;
  }
}

/**
 * True only when the System Setting is enabled, the current page is on the
 * approved production origin, and the route is trackable. Missing/unavailable
 * configuration fails closed.
 */
export function isMetaTrackingAllowed() {
  if (!isBrowser() || !isMetaProductionOrigin()) return false;
  try {
    if (getAppConfigValue(META_PIXEL_SETTING_KEY, false) !== true) {
      return false;
    }
    if (!getMetaPixelId()) {
      return false;
    }
    return isAnalyticsTrackablePath(window.location.pathname);
  } catch {
    return false;
  }
}

function getFbq() {
  if (!isBrowser()) return null;
  return typeof window.fbq === "function" ? window.fbq : null;
}

function dispatch(command, pixelId, eventName, params, options) {
  const fbq = getFbq();
  if (!fbq || !pixelId) return false;
  try {
    if (options) {
      fbq(command, pixelId, eventName, params, options);
    } else if (params) {
      fbq(command, pixelId, eventName, params);
    } else {
      fbq(command, pixelId, eventName);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Sends any events that were queued before the Pixel script initialized.
 * The Pixel's own queue keeps ordering; the helper only bridges the gap
 * between the React mount and the script injection.
 */
export function flushMetaEventQueue() {
  if (!isBrowser() || !getFbq() || eventQueue.length === 0) return;
  const currentPixelId = getMetaPixelId();
  const queued = eventQueue;
  eventQueue = [];
  for (const item of queued) {
    // Never deliver a queued event to a Pixel ID that is no longer configured.
    if (item.pixelId !== currentPixelId) continue;
    dispatch(item.command, item.pixelId, item.name, item.params, item.options);
  }
}

if (isBrowser()) {
  // The inline Pixel base code calls this as soon as it has initialized the
  // pixel, even if the fbevents.js network request is still in flight.
  window.__alfaMetaPixelFlush = flushMetaEventQueue;
}

function enqueueOrSend(command, eventName, params, options) {
  if (!isMetaTrackingAllowed()) return false;
  if (typeof eventName !== "string" || !EVENT_NAME_PATTERN.test(eventName)) {
    return false;
  }
  const pixelId = getMetaPixelId();
  if (!pixelId) return false;
  const pixelCommand = command === "track" ? "trackSingle" : "trackSingleCustom";
  if (getFbq()) {
    return dispatch(pixelCommand, pixelId, eventName, params, options);
  }
  eventQueue.push({
    command: pixelCommand,
    pixelId,
    name: eventName,
    params,
    options,
  });
  if (eventQueue.length > MAX_QUEUE_SIZE) {
    eventQueue = eventQueue.slice(-MAX_QUEUE_SIZE);
  }
  return true;
}

export function trackMetaStandardEvent(eventName, params, options) {
  return enqueueOrSend("track", eventName, params, options);
}

export function trackMetaCustomEvent(eventName, params, options) {
  return enqueueOrSend("trackCustom", eventName, params, options);
}

/**
 * Fires exactly one PageView per distinct path, even when React StrictMode
 * re-runs the route effect. A full reload resets this module state, which is
 * the correct behavior for a new page view.
 */
export function trackMetaPageView(pathname) {
  if (typeof pathname !== "string") return false;
  if (!isAnalyticsTrackablePath(pathname)) return false;
  if (!isMetaTrackingAllowed()) return false;
  if (lastTrackedPagePath === pathname) return false;
  lastTrackedPagePath = pathname;
  return trackMetaStandardEvent("PageView");
}

function positiveItemId(value) {
  const itemId = Number(value);
  return Number.isInteger(itemId) && itemId > 0 ? itemId : null;
}

function finiteNumber(value, { min = 0 } = {}) {
  if (value === null || value === undefined || value === "") return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= min ? numeric : null;
}

export function trackMetaViewContent({ itemId, name, price } = {}) {
  const normalizedId = positiveItemId(itemId);
  const value = finiteNumber(price);
  const currency = getMetaCurrency();
  if (!normalizedId || value === null || !currency) return false;
  const params = {
    content_ids: [String(normalizedId)],
    content_type: "product",
    value,
    currency,
  };
  const trimmedName = typeof name === "string" ? name.trim() : "";
  if (trimmedName) params.content_name = trimmedName;
  return trackMetaStandardEvent("ViewContent", params);
}

export function trackMetaAddToCart({ itemId, price, quantity } = {}) {
  const normalizedId = positiveItemId(itemId);
  const unitPrice = finiteNumber(price);
  const quantityValue = finiteNumber(quantity, { min: 1 });
  const currency = getMetaCurrency();
  if (!normalizedId || unitPrice === null || quantityValue === null || !currency) {
    return false;
  }
  return trackMetaStandardEvent("AddToCart", {
    content_ids: [String(normalizedId)],
    content_type: "product",
    value: unitPrice * quantityValue,
    currency,
    num_items: quantityValue,
  });
}

function buildContents(lines) {
  if (!Array.isArray(lines) || lines.length === 0) return null;
  const contents = [];
  let numItems = 0;
  for (const line of lines) {
    const id = positiveItemId(line?.itemId);
    const quantity = finiteNumber(line?.quantity, { min: 1 });
    const itemPrice = finiteNumber(line?.unitPrice);
    if (!id || quantity === null || itemPrice === null) return null;
    contents.push({ id: String(id), quantity, item_price: itemPrice });
    numItems += quantity;
  }
  return { contents, numItems };
}

export function trackMetaInitiateCheckout({ items, value } = {}) {
  const built = buildContents(items);
  const total = finiteNumber(value);
  const currency = getMetaCurrency();
  if (!built || total === null || built.contents.length === 0 || !currency) {
    return false;
  }
  return trackMetaStandardEvent("InitiateCheckout", {
    content_ids: built.contents.map((line) => line.id),
    content_type: "product",
    contents: built.contents,
    value: total,
    currency,
    num_items: built.numItems,
  });
}

function readPurchaseMarker(orderId) {
  if (!isBrowser()) return memoryPurchaseKeys.has(orderId);
  try {
    return (
      memoryPurchaseKeys.has(orderId) ||
      window.sessionStorage.getItem(`${PURCHASE_STORAGE_PREFIX}${orderId}`) === "1"
    );
  } catch {
    return memoryPurchaseKeys.has(orderId);
  }
}

function markPurchase(orderId) {
  memoryPurchaseKeys.add(orderId);
  if (!isBrowser()) return;
  try {
    window.sessionStorage.setItem(`${PURCHASE_STORAGE_PREFIX}${orderId}`, "1");
  } catch {
    // Session storage may be unavailable; the in-memory marker still
    // prevents a duplicate event during this page lifetime.
  }
}

/**
 * Browser Purchase. The event id must match the server CAPI event id exactly
 * for Meta to deduplicate the pair. Order history is never used to fire it.
 */
export function trackMetaPurchase(order) {
  if (!isMetaTrackingAllowed()) return false;
  const orderId = order?.orderId;
  if (orderId === null || orderId === undefined || String(orderId).trim() === "") {
    return false;
  }
  const eventId = String(orderId);
  if (readPurchaseMarker(eventId)) return false;

  const value = finiteNumber(order?.netTotal);
  const currency = getMetaCurrency();
  if (value === null || !Array.isArray(order?.orderItemLines) || !currency) {
    return false;
  }

  const built = buildContents(order.orderItemLines);
  if (!built || built.contents.length === 0) return false;

  markPurchase(eventId);
  return trackMetaStandardEvent(
    "Purchase",
    {
      content_ids: built.contents.map((line) => line.id),
      content_type: "product",
      contents: built.contents,
      value,
      currency,
      num_items: built.numItems,
    },
    { eventID: eventId },
  );
}

export function trackMetaWhatsAppClick(location) {
  try {
    const params = {};
    if (typeof location === "string" && location.trim()) {
      params.link_location = location.trim();
    }
    return trackMetaCustomEvent("WhatsAppClick", params);
  } catch {
    return false;
  }
}

function readCookie(name) {
  if (!isBrowser()) return undefined;
  try {
    const prefix = `${name}=`;
    const entry = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(prefix));
    if (!entry) return undefined;
    const raw = entry.slice(prefix.length);
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      // Keep the raw value when it contains an unescaped percent sign.
    }
    return decoded.trim() || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Raw Meta browser identifiers sent with checkout so CAPI can match the
 * server event. These must never be hashed or sent anywhere else.
 */
export function getMetaBrowserIds() {
  return {
    fbp: readCookie("_fbp"),
    fbc: readCookie("_fbc"),
  };
}
