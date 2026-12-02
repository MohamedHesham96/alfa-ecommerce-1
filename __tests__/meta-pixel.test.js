const PRODUCTION_ORIGIN = "https://alfagrouptech.com";
const PIXEL_ID = "2330167427824034";
const CURRENCY = "EGP";

function setLocation(origin, pathname) {
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { origin, pathname },
  });
}

function loadMeta({
  pixelEnabled = true,
  pixelId = PIXEL_ID,
  currency = CURRENCY,
} = {}) {
  let meta;
  process.env.NEXT_PUBLIC_META_ORIGIN = PRODUCTION_ORIGIN;
  jest.isolateModules(() => {
    const store = require("../lib/appConfigStore");
    store.initializeAppConfig(
      {
        "integrations.meta.pixel.enabled": pixelEnabled,
        "integrations.meta.pixelId": pixelId,
        "integrations.meta.currency": currency,
      },
      1,
    );
    meta = require("../lib/analytics/meta");
  });
  return meta;
}

describe("Meta Pixel helper production restrictions", () => {
  beforeEach(() => {
    jest.resetModules();
    sessionStorage.clear();
    setLocation("http://localhost:3000", "/products/example");
    window.fbq = jest.fn();
  });

  afterEach(() => {
    delete window.fbq;
  });

  it("never sends events outside the exact live production origin", () => {
    const meta = loadMeta();
    expect(meta.trackMetaStandardEvent("PageView")).toBe(false);
    expect(window.fbq).not.toHaveBeenCalled();
  });

  it("never sends when the System Setting is disabled", () => {
    setLocation(PRODUCTION_ORIGIN, "/products/example");
    const meta = loadMeta({ pixelEnabled: false });

    expect(meta.trackMetaStandardEvent("PageView")).toBe(false);
    expect(window.fbq).not.toHaveBeenCalled();
  });

  it("never sends when the admin Pixel ID is missing or invalid", () => {
    setLocation(PRODUCTION_ORIGIN, "/products/example");
    const meta = loadMeta({ pixelId: "not-a-pixel" });

    expect(meta.trackMetaStandardEvent("PageView")).toBe(false);
    expect(window.fbq).not.toHaveBeenCalled();
  });

  it("does not send value events without an admin currency", () => {
    setLocation(PRODUCTION_ORIGIN, "/products/example");
    const meta = loadMeta({ currency: "" });

    expect(
      meta.trackMetaViewContent({ itemId: 123, name: "Receiver", price: 150 }),
    ).toBe(false);
    expect(window.fbq).not.toHaveBeenCalled();
  });

  it("never accepts www or http variants", () => {
    setLocation("https://www.alfagrouptech.com", "/");
    let meta = loadMeta();
    expect(meta.trackMetaStandardEvent("PageView")).toBe(false);

    setLocation("http://alfagrouptech.com", "/");
    meta = loadMeta();
    expect(meta.trackMetaStandardEvent("PageView")).toBe(false);
    expect(window.fbq).not.toHaveBeenCalled();
  });

  it("never tracks admin routes on the production origin", () => {
    setLocation(PRODUCTION_ORIGIN, "/admin/Dashboard");
    const meta = loadMeta();
    expect(meta.trackMetaPageView("/admin/Dashboard")).toBe(false);
    expect(window.fbq).not.toHaveBeenCalled();
  });

  it("sends a product ViewContent with the real item id and price", () => {
    setLocation(PRODUCTION_ORIGIN, "/products/example");
    const meta = loadMeta();

    expect(
      meta.trackMetaViewContent({ itemId: 123, name: "Receiver", price: 150 }),
    ).toBe(true);

    expect(window.fbq).toHaveBeenCalledWith(
      "trackSingle",
      PIXEL_ID,
      "ViewContent",
      {
        content_ids: ["123"],
        content_type: "product",
        content_name: "Receiver",
        value: 150,
        currency: "EGP",
      },
    );
  });

  it("queues events until fbq exists and flushes exactly once", () => {
    setLocation(PRODUCTION_ORIGIN, "/products/example");
    delete window.fbq;
    const meta = loadMeta();

    expect(meta.trackMetaAddToCart({ itemId: 9, price: 20, quantity: 2 })).toBe(
      true,
    );
    expect(window.fbq).toBeUndefined();

    window.fbq = jest.fn();
    meta.flushMetaEventQueue();

    expect(window.fbq).toHaveBeenCalledTimes(1);
    expect(window.fbq).toHaveBeenCalledWith(
      "trackSingle",
      PIXEL_ID,
      "AddToCart",
      {
        content_ids: ["9"],
        content_type: "product",
        value: 40,
        currency: "EGP",
        num_items: 2,
      },
    );
  });

  it("fires one PageView per path even when effects re-run", () => {
    setLocation(PRODUCTION_ORIGIN, "/");
    const meta = loadMeta();

    expect(meta.trackMetaPageView("/")).toBe(true);
    expect(meta.trackMetaPageView("/")).toBe(false);
    expect(window.fbq).toHaveBeenCalledTimes(1);
  });

  it("fires Purchase with Meta eventID and never twice for the same order", () => {
    setLocation(PRODUCTION_ORIGIN, "/user/cart");
    const meta = loadMeta();
    const order = {
      orderId: 77,
      netTotal: 320.5,
      orderItemLines: [
        { itemId: 123, quantity: 2, unitPrice: 150 },
        { itemId: 456, quantity: 1, unitPrice: 20.5 },
      ],
    };

    expect(meta.trackMetaPurchase(order)).toBe(true);
    expect(meta.trackMetaPurchase(order)).toBe(false);

    expect(window.fbq).toHaveBeenCalledTimes(1);
    expect(window.fbq).toHaveBeenCalledWith(
      "trackSingle",
      PIXEL_ID,
      "Purchase",
      {
        content_ids: ["123", "456"],
        content_type: "product",
        contents: [
          { id: "123", quantity: 2, item_price: 150 },
          { id: "456", quantity: 1, item_price: 20.5 },
        ],
        value: 320.5,
        currency: "EGP",
        num_items: 3,
      },
      { eventID: "77" },
    );
    expect(sessionStorage.getItem("alfa_meta_purchase_77")).toBe("1");
  });

  it("uses the custom WhatsAppClick event on user interaction", () => {
    setLocation(PRODUCTION_ORIGIN, "/");
    const meta = loadMeta();

    meta.trackMetaWhatsAppClick("floating_home");

    expect(window.fbq).toHaveBeenCalledWith(
      "trackSingleCustom",
      PIXEL_ID,
      "WhatsAppClick",
      {
        link_location: "floating_home",
      },
    );
  });
});
