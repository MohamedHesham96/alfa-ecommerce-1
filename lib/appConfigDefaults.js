/**
 * Safe frontend fallbacks for public configuration values.
 *
 * The operational System Settings are managed by the backend; the
 * frontend-facing ones are delivered through the public config API. The
 * remaining entries are frozen defaults for presentation and legacy feature
 * settings that are no longer admin-configurable; keeping them here preserves
 * the existing storefront behavior when those keys are absent from the public
 * configuration API. The backend remains authoritative for the active
 * settings.
 */
export const DEFAULT_APP_CONFIG = Object.freeze({
  "branding.showPoweredBy": true,

  "catalog.showSku": true,
  "catalog.showStockStatus": true,
  "catalog.productsPerPage": 12,
  "catalog.gridColumns": 4,

  "product.gallery.layout": "THUMBNAILS_SIDE",
  "product.showSpecifications": true,

  "homepage.sections.hero.enabled": true,
  "homepage.sections.siteFeatures.enabled": true,
  "homepage.sections.featuredProducts.enabled": true,
  "homepage.sections.topDiscounted.enabled": true,
  "homepage.sections.top10.enabled": true,
  "homepage.sections.promoBanner.enabled": true,
  "homepage.sections.recommended.enabled": true,
  "homepage.sections.reviews.enabled": true,
  "homepage.sections.recentlyViewed.enabled": true,
  "homepage.sections.newProducts.enabled": true,

  "payments.cashOnDelivery.enabled": true,
  "payments.instapay.enabled": true,
  "payments.instapay.paymentLink": "",
  "instapay.qr": "",
  "payments.bankTransfer.enabled": false,
  "payments.bankTransfer.accountName": "كيرلس ابراهيم عثم ملك",
  "payments.bankTransfer.bankName": "البنك الاهلي المصري",
  "payments.bankTransfer.accountNumber": "00645000894991101010",
  "payments.bankTransfer.iban": "EG840003006450008949911010100",
  "payments.creditCard.enabled": false,

  "pickup.enabled": false,

  // System Setting: shipping.areas.enabled. Disabled unless the backend
  // installation explicitly enables governorate areas.
  "shipping.areas.enabled": false,

  ITEM_DIMENSIONS_ENABLED: false,

  // System Setting: ENABLE_CATEGORIES_TREE. Disabled unless the backend
  // installation explicitly enables hierarchical category navigation.
  ENABLE_CATEGORIES_TREE: false,

  // System Setting: MULTIPLE_USER_ADDRESSES. Disabled unless the backend
  // installation explicitly enables it.
  MULTIPLE_USER_ADDRESSES: false,

  // System Setting: ENABLE_PRODUCT_ADVISOR. Disabled unless the backend
  // installation explicitly enables the advisor card and its API.
  ENABLE_PRODUCT_ADVISOR: false,

  "features.productReviews.enabled": true,
  "features.wishlist.enabled": true,
  "features.customerRegistration.enabled": true,
  "features.discounts.enabled": true,
  "features.orderCancellation.enabled": true,
  "features.salesReport.enabled": false,

  // System Settings: integrations.meta.*. Fail closed when the public
  // configuration API is unavailable; the backend is authoritative.
  "integrations.meta.pixelId": "",
  "integrations.meta.currency": "",
  "integrations.meta.pixel.enabled": false,
});

export function getDefaultAppConfig(key, fallback) {
  if (Object.prototype.hasOwnProperty.call(DEFAULT_APP_CONFIG, key)) {
    return DEFAULT_APP_CONFIG[key];
  }
  return fallback;
}
