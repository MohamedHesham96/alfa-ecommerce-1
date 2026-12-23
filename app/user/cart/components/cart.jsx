"use client";
// import { FaArrowLeft, FaArrowRight } from "react-icons/fa";
import { useLanguage } from "../../../../context/LanguageContext";
import {
  useAppConfig,
  useFeature,
} from "../../../../context/AppConfigContext";
import { usePwa } from "../../../components/pwa/PwaProvider";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { AiFillSafetyCertificate } from "react-icons/ai";
import {
  getRequest,
  postRequest,
  deleteRequest,
} from "../../../../utils/requestsUtils";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { useRefresh } from "../../../../context/refreshContext";
import CartTable from "./CartTable";
import Select from "react-select";
import Link from "next/link";
import FulfillmentOptions from "./FulfillmentOptions";
import DeliveryAddressSelector from "./DeliveryAddressSelector";
import AddAddressDialog from "./AddAddressDialog";
import OrderConfirmationDialog from "./OrderConfirmationDialog";
import BankTransferDetails from "../../components/BankTransferDetails";
import {
  FULFILLMENT_TYPE,
  buildOrderPayload,
  calculateCheckoutTotals,
  isDeliveryAddressSelectionMissing,
  isPickupSelectionMissing,
} from "./checkoutFulfillment";
import { beginCriticalOperation } from "../../../../lib/pwa/criticalOperation";
import { getCrossTabCoordinator } from "../../../../lib/pwa/crossTab";
import {
  getMetaBrowserIds,
  trackMetaInitiateCheckout,
  trackMetaPurchase,
} from "../../../../lib/analytics/meta";

function toMetaCartLine(line) {
  const product = line?.item ?? line;
  return {
    // The product id is always itemId; item.id/iLineId are not Meta ids.
    itemId: product?.itemId ?? line?.itemId,
    quantity: Number(line?.quantity),
    unitPrice: Number(
      line?.unitPrice ?? product?.unitPrice ?? product?.price,
    ),
  };
}

function isValidMetaCartLine(line) {
  const itemId = Number(line?.itemId);
  return (
    Number.isInteger(itemId) &&
    itemId > 0 &&
    Number.isFinite(line?.quantity) &&
    line.quantity > 0 &&
    Number.isFinite(line?.unitPrice) &&
    line.unitPrice >= 0
  );
}

export default function Cart({ setShowSignIn }) {
  const { t, locale } = useLanguage();
  const { triggerRefresh } = useRefresh();
  const { isOnline } = usePwa();
  const [items, setItems] = useState([]);
  const [loadError, setLoadError] = useState(false);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [summery, setSummery] = useState({
    totalOrder: "",
    totalDiscount: "",
    shappingCost: "",
    netTotal: "",
    address: "",
    addressDetails: "",
    governorateNameAr: "",
    governorateNameEn: "",
    areaNameAr: "",
    areaNameEn: "",
    governorateId: null,
    areaId: null,
  });

  const [itemNum, setItemNum] = useState(0);
  const userId =
    typeof window !== "undefined" ? localStorage.getItem("id") : null;
  // const { locale } = useLanguage();

  const [loading, setLoading] = useState(true);
  const navigate = useRouter();
  const [paymentMethod, setPaymentMethod] = useState();
  const [paymentMethodError, setPaymentMethodError] = useState(false);
  const instapayEnabled = useAppConfig("payments.instapay.enabled", true);
  const bankTransferEnabled = useAppConfig(
    "payments.bankTransfer.enabled",
    false,
  );
  const cashOnDeliveryEnabled = useAppConfig(
    "payments.cashOnDelivery.enabled",
    true,
  );
  const creditCardEnabled = useAppConfig("payments.creditCard.enabled", false);
  const pickupEnabled = useAppConfig("pickup.enabled", false);
  const multipleAddressesEnabled = useFeature("MULTIPLE_USER_ADDRESSES");
  const [fulfillmentType, setFulfillmentType] = useState(
    FULFILLMENT_TYPE.DELIVERY,
  );
  const [pickupPlaceId, setPickupPlaceId] = useState(null);
  const [pickupPlaces, setPickupPlaces] = useState([]);
  const [pickupLoading, setPickupLoading] = useState(false);
  const [pickupError, setPickupError] = useState(false);
  const [deliveryAddresses, setDeliveryAddresses] = useState([]);
  const [deliveryAddressId, setDeliveryAddressId] = useState(null);
  const [deliveryAddressLoading, setDeliveryAddressLoading] = useState(false);
  const [deliveryAddressError, setDeliveryAddressError] = useState(false);
  const [addressDialogOpen, setAddressDialogOpen] = useState(false);
  const [shippingQuote, setShippingQuote] = useState(null);
  const [shippingQuoteLoading, setShippingQuoteLoading] = useState(false);
  const paymentMethodOptions = [
    ...(instapayEnabled
      ? [{ value: "INSTAPAY", label: t("INSTAPAY") }]
      : []),
    ...(bankTransferEnabled
      ? [
          {
            value: "BANK_TRANSFER",
            label: t("BANK_TRANSFER"),
          },
        ]
      : []),
    ...(cashOnDeliveryEnabled
      ? [{ value: "CASH_ON_DELIVERY", label: t("CASH_ON_DELIVERY") }]
      : []),
    ...(creditCardEnabled
      ? [{ value: "CREDIT_CARD", label: t("CREDIT_CARD") }]
      : []),
  ];
  const synced = useRef(false);
  const initiateCheckoutSignatureRef = useRef(null);
  const placingOrderRef = useRef(false);

  const translate = (key, fallbackAr, fallbackEn) => {
    const translated = t(key);
    if (translated && translated !== key) return translated;
    return locale === "en" ? fallbackEn : fallbackAr;
  };

  const isPickupSelected =
    pickupEnabled && fulfillmentType === FULFILLMENT_TYPE.PICKUP;

  const selectedDeliveryAddress = deliveryAddresses.find(
    (address) =>
      String(address.userAddressId) === String(deliveryAddressId),
  );
  const deliveryGovernorateId = isPickupSelected
    ? null
    : multipleAddressesEnabled
      ? selectedDeliveryAddress?.governorateId ??
        selectedDeliveryAddress?.governorate?.governorateId ??
        null
      : summery.governorateId;

  // The area is fixed by the selected saved address or the legacy profile.
  // Checkout never offers an area selector and never sends an override.
  const persistedDeliveryAreaId = multipleAddressesEnabled
    ? selectedDeliveryAddress?.areaId ??
      selectedDeliveryAddress?.area?.areaId ??
      null
    : summery.areaId;

  const shippingAreaMissing =
    !isPickupSelected &&
    shippingQuote?.areaRequired === true &&
    (shippingQuote?.shippingCost === null ||
      shippingQuote?.shippingCost === undefined);

  const cartShippingCost = Number(summery.shappingCost || 0);
  const quotedShippingCost =
    shippingQuote &&
    shippingQuote.shippingCost !== null &&
    shippingQuote.shippingCost !== undefined
      ? Number(shippingQuote.shippingCost)
      : null;
  const displayedShippingCost = isPickupSelected
    ? 0
    : shippingAreaMissing
      ? null
      : quotedShippingCost ?? cartShippingCost;

  const checkoutDisabled =
    !isOnline ||
    items.length === 0 ||
    paymentMethodOptions.length === 0 ||
    (Boolean(userId) &&
      pickupEnabled &&
      fulfillmentType === FULFILLMENT_TYPE.PICKUP &&
      (isPickupSelectionMissing({
        pickupEnabled,
        fulfillmentType,
        pickupPlaceId,
      }) ||
        pickupLoading ||
        pickupError ||
        pickupPlaces.length === 0)) ||
    (Boolean(userId) &&
      multipleAddressesEnabled &&
      fulfillmentType !== FULFILLMENT_TYPE.PICKUP &&
      (deliveryAddressLoading ||
        isDeliveryAddressSelectionMissing({
          multipleAddressesEnabled,
          fulfillmentType,
          addresses: deliveryAddresses,
          addressId: deliveryAddressId,
        }))) ||
    (Boolean(userId) &&
      fulfillmentType !== FULFILLMENT_TYPE.PICKUP &&
      Boolean(deliveryGovernorateId) &&
      (shippingQuoteLoading || shippingAreaMissing));

  const selectedPickupPlace = pickupPlaces.find(
    (place) => String(place.pickupPlaceId) === String(pickupPlaceId),
  );
  const checkoutTotals = calculateCheckoutTotals({
    total: summery.totalOrder,
    shippingCost: displayedShippingCost ?? cartShippingCost,
    // Recalculate from subtotal + the currently displayed shipping fee so a
    // change of governorate/area updates the total immediately.
    netTotal: null,
    fulfillmentType: isPickupSelected
      ? FULFILLMENT_TYPE.PICKUP
      : FULFILLMENT_TYPE.DELIVERY,
  });

  const discountNumber = Number(summery.totalDiscount ?? 0);
  const discountValue = Math.abs(discountNumber).toLocaleString("en-US");
  const signedDiscount = `${discountNumber > 0 ? "-" : ""}${discountValue}`;

  const selectedDeliveryGovernorateName = selectedDeliveryAddress
    ? locale === "ar"
      ? selectedDeliveryAddress.governorate?.nameAr ||
        selectedDeliveryAddress.governorate?.nameEn
      : selectedDeliveryAddress.governorate?.nameEn ||
        selectedDeliveryAddress.governorate?.nameAr
    : null;
  const selectedDeliveryAreaName = selectedDeliveryAddress
    ? locale === "ar"
      ? selectedDeliveryAddress.area?.nameAr ||
        selectedDeliveryAddress.area?.nameEn
      : selectedDeliveryAddress.area?.nameEn ||
        selectedDeliveryAddress.area?.nameAr
    : null;
  const legacyGovernorateName =
    locale === "ar"
      ? summery.governorateNameAr || summery.governorateNameEn
      : summery.governorateNameEn || summery.governorateNameAr;
  const legacyAreaName =
    locale === "ar"
      ? summery.areaNameAr || summery.areaNameEn
      : summery.areaNameEn || summery.areaNameAr;
  const legacyRegion = [legacyGovernorateName, legacyAreaName]
    .filter(Boolean)
    .join(" — ");
  const hasSelectedSavedAddress =
    multipleAddressesEnabled && Boolean(selectedDeliveryAddress);
  const confirmationRegion = hasSelectedSavedAddress
    ? [selectedDeliveryGovernorateName, selectedDeliveryAreaName]
        .filter(Boolean)
        .join(" — ")
    : legacyRegion;
  const confirmationAddressDetails = hasSelectedSavedAddress
    ? selectedDeliveryAddress.address || ""
    : legacyRegion
      ? summery.addressDetails || ""
      : "";
  const confirmationAddress = isPickupSelected
    ? [selectedPickupPlace?.name, selectedPickupPlace?.address]
        .filter(Boolean)
        .join(" — ")
    : hasSelectedSavedAddress
      ? confirmationRegion
      : confirmationRegion || summery.address;

  const confirmationTotal = shippingAreaMissing
    ? "--"
    : `${checkoutTotals.netTotal.toLocaleString("en-US")} ${t("currency")}`;

  const loadPickupPlaces = useCallback(async () => {
    setPickupLoading(true);
    setPickupError(false);
    try {
      const res = await getRequest("/api/pickup-places/active");
      setPickupPlaces(Array.isArray(res.data) ? res.data : []);
    } catch {
      setPickupPlaces([]);
      setPickupError(true);
    } finally {
      setPickupLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!pickupEnabled) {
      setFulfillmentType(FULFILLMENT_TYPE.DELIVERY);
      setPickupPlaceId(null);
      setPickupPlaces([]);
      setPickupError(false);
      return;
    }
    if (fulfillmentType === FULFILLMENT_TYPE.PICKUP) {
      if (userId) {
        loadPickupPlaces();
      } else {
        setPickupPlaces([]);
        setPickupError(false);
      }
    }
  }, [pickupEnabled, fulfillmentType, loadPickupPlaces, userId]);

  useEffect(() => {
    if (
      pickupPlaceId &&
      !pickupPlaces.some(
        (place) => String(place.pickupPlaceId) === String(pickupPlaceId),
      )
    ) {
      setPickupPlaceId(null);
    }
  }, [pickupPlaces, pickupPlaceId]);

  const loadDeliveryAddresses = useCallback(async () => {
    setDeliveryAddressLoading(true);
    setDeliveryAddressError(false);
    try {
      const response = await getRequest("/api/users/addresses");
      const list = Array.isArray(response.data) ? response.data : [];
      setDeliveryAddresses(list);
      return list;
    } catch {
      setDeliveryAddresses([]);
      setDeliveryAddressError(true);
      return [];
    } finally {
      setDeliveryAddressLoading(false);
    }
  }, []);

  const handleAddressCreated = useCallback(async () => {
    const previousIds = new Set(
      deliveryAddresses.map((address) => String(address.userAddressId)),
    );
    const list = await loadDeliveryAddresses();
    if (!list.length) return;
    const created = previousIds.size
      ? list.find(
          (address) => !previousIds.has(String(address.userAddressId)),
        )
      : list[list.length - 1];
    const preferred =
      created || list.find((address) => address.defaultAddress) || list[0];
    if (preferred) setDeliveryAddressId(preferred.userAddressId);
  }, [deliveryAddresses, loadDeliveryAddresses]);

  useEffect(() => {
    if (!multipleAddressesEnabled || !userId) {
      setDeliveryAddresses([]);
      setDeliveryAddressId(null);
      setDeliveryAddressError(false);
      return;
    }
    loadDeliveryAddresses();
  }, [multipleAddressesEnabled, userId, loadDeliveryAddresses]);

  useEffect(() => {
    if (!multipleAddressesEnabled) return;
    if (!deliveryAddresses.length) {
      setDeliveryAddressId(null);
      return;
    }
    if (
      deliveryAddressId &&
      deliveryAddresses.some(
        (address) =>
          String(address.userAddressId) === String(deliveryAddressId),
      )
    ) {
      return;
    }
    const preferred =
      deliveryAddresses.find((address) => address.defaultAddress) ||
      deliveryAddresses[0];
    setDeliveryAddressId(preferred?.userAddressId ?? null);
  }, [deliveryAddresses, deliveryAddressId, multipleAddressesEnabled]);

  // Ask the backend for the authoritative fee of the address-fixed
  // governorate/area. This also covers saved addresses whose governorate is
  // not the default one, where the persisted cart shipping value would be
  // stale. The area cannot be changed from checkout.
  useEffect(() => {
    setShippingQuote(null);
    setShippingQuoteLoading(false);
    if (isPickupSelected || !deliveryGovernorateId) return;

    let active = true;
    const areaQuery =
      persistedDeliveryAreaId !== null &&
      persistedDeliveryAreaId !== undefined
        ? `&areaId=${encodeURIComponent(persistedDeliveryAreaId)}`
        : "";
    const governorateQuery = encodeURIComponent(deliveryGovernorateId);

    setShippingQuoteLoading(true);
    getRequest(
      `/api/public/shipping/quote?governorateId=${governorateQuery}${areaQuery}`,
      { suppressErrorToast: true },
    )
      .then((response) => {
        if (active) setShippingQuote(response?.data ?? null);
      })
      .catch(() => {
        if (active) setShippingQuote(null);
      })
      .finally(() => {
        if (active) setShippingQuoteLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    isPickupSelected,
    deliveryGovernorateId,
    persistedDeliveryAreaId,
  ]);

  const getProductInCart = useCallback(async (options = {}) => {
    const silent = Boolean(options?.silent);
    try {
      if (!silent) setLoadError(false);
      if (userId) {
        if (!silent) setLoading(true);

        const res = await getRequest("/api/shopCarts");
        const rseData = res.data;
        setItems(rseData.itemLines);
        setItemNum(rseData.itemLines.length);
        setSummery((prev) => ({
          ...prev,
          totalOrder: rseData.total,
          totalDiscount: rseData.totalDiscount,
          shappingCost: rseData.shippingCost,
          netTotal: rseData.netTotal,
          address: [
            rseData.user?.governorate?.nameAr,
            rseData.user?.address,
          ]
            .filter(Boolean)
            .join(" "),
          addressDetails: rseData.user?.address || "",
          governorateNameAr: rseData.user?.governorate?.nameAr || "",
          governorateNameEn: rseData.user?.governorate?.nameEn || "",
          areaNameAr: rseData.user?.area?.nameAr || "",
          areaNameEn: rseData.user?.area?.nameEn || "",
          governorateId:
            rseData.user?.governorate?.governorateId ?? null,
          areaId:
            rseData.user?.areaId ?? rseData.user?.area?.areaId ?? null,
        }));
      } else {
        const cart = JSON.parse(localStorage.getItem("cart") || "[]");

        const items = await Promise.all(
          cart.map(async (item) => {
            const res = await getRequest(`/api/public/items/${item.id}`);

            return {
              ...res.data, // 👈 مهم جدًا
              quantity: item.quantity,
            };
          }),
        );
        setItems(items); // 👈 مهم
        setItemNum(items.length);
        // `totalOrder` must be the sum of the actual selling price (after the
        // item discount), matching the backend's `total`. `totalDiscount` is
        // informational and must not be subtracted again.
        const subtotal = items.reduce((acc, item) => {
          const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
          return acc + unitPrice * Number(item.quantity ?? 0);
        }, 0);
        const totalDiscount = items.reduce((acc, item) => {
          const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
          const oldUnitPrice = Number(item.oldUnitPrice ?? item.oldPrice ?? 0);
          const discount = Math.max(oldUnitPrice - unitPrice, 0);
          return acc + discount * Number(item.quantity ?? 0);
        }, 0);
        setSummery((prev) => ({
          ...prev,
          totalOrder: subtotal,
          totalDiscount: totalDiscount,
          netTotal: subtotal,
        }));
      }
    } catch (error) {
      // Do not render an empty cart as if the server had confirmed it. This
      // is especially important while offline or during an API outage.
      if (!silent) setLoadError(true);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    const syncCart = async () => {
      try {
        if (!userId) return;
        if (synced.current) return;

        const cart = JSON.parse(localStorage.getItem("cart") || "[]");

        if (!cart.length) return;

        await Promise.all(
          cart.map((item) =>
            postRequest(
              `/api/shopCarts/addLine`,
              {
                itemId: item.id,
                quantity: item.quantity,
              },
              "",
            ),
          ),
        );
        getProductInCart();
        localStorage.removeItem("cart");

        synced.current = true; // 👈 بعد النجاح
      } catch (error) {
      }
    };

    syncCart();
  }, [userId, getProductInCart]);

  const deleteItemFormCart = async (itemLineId, productID) => {
    try {
      if (userId) {
        await deleteRequest(
          `/api/shopCarts/deleteLine/${itemLineId}`,
          t("message"),
          { suppressSuccessToast: true },
        );
      } else {
        let cart = JSON.parse(localStorage.getItem("cart") || "[]");

        cart = cart.filter((item) => Number(item.id) !== Number(productID));

        localStorage.setItem("cart", JSON.stringify(cart));
      }
    } catch {
      return;
    }
    getProductInCart();
    triggerRefresh();
  };

  const changeQuantity = async (itemLineId, itemId, newQuantity) => {
    const existingItem = items.find((item) => {
      const product = item?.item ?? item;
      const matchesLine =
        itemLineId != null &&
        item?.itemLineId != null &&
        Number(item.itemLineId) === Number(itemLineId);
      const matchesProduct =
        Number(product?.itemId ?? product?.id) === Number(itemId);
      return matchesLine || (item?.itemLineId == null && matchesProduct);
    });
    const existingProduct = existingItem?.item ?? existingItem;
    const previousQuantity = Number(existingItem?.quantity ?? 0);
    const quantityDelta = Number(newQuantity) - previousQuantity;

    if (existingItem && quantityDelta !== 0) {
      const unitPrice = Number(
        existingProduct?.unitPrice ?? existingProduct?.price ?? 0,
      );
      const oldUnitPrice = Number(
        existingProduct?.oldUnitPrice ?? existingProduct?.oldPrice ?? 0,
      );
      const discountPerUnit = Math.max(oldUnitPrice - unitPrice, 0);

      setItems((prev) =>
        prev.map((item) => {
          const product = item?.item ?? item;
          const matchesLine =
            itemLineId != null &&
            item?.itemLineId != null &&
            Number(item.itemLineId) === Number(itemLineId);
          const matchesProduct =
            Number(product?.itemId ?? product?.id) === Number(itemId);
          if (!(matchesLine || (item?.itemLineId == null && matchesProduct))) {
            return item;
          }
          return {
            ...item,
            quantity: newQuantity,
            ...(item?.totalPrice != null
              ? { totalPrice: unitPrice * Number(newQuantity) }
              : {}),
          };
        }),
      );

      setSummery((prev) => ({
        ...prev,
        totalOrder: Number(prev.totalOrder || 0) + unitPrice * quantityDelta,
        totalDiscount:
          Number(prev.totalDiscount || 0) + discountPerUnit * quantityDelta,
      }));
    }

    try {
      if (userId) {
        await postRequest(
          `/api/shopCarts/changeQuantity`,
          {
            itemLineId: itemLineId,
            quantity: newQuantity,
          },
          "",
        );
      } else {
        let cart = JSON.parse(localStorage.getItem("cart") || "[]");

        cart = cart.map((item) =>
          Number(item.id) === Number(itemId)
            ? { ...item, quantity: newQuantity }
            : item,
        );

        localStorage.setItem("cart", JSON.stringify(cart));
      }
    } catch {
      getProductInCart({ silent: true });
      return;
    }
    getProductInCart({ silent: true });
    triggerRefresh();
  };
  const placeOrder = async () => {
    // Guard the in-flight window (double confirm clicks) before the request.
    if (placingOrderRef.current) return;
    placingOrderRef.current = true;
    // A service-worker update may not reload the page while an order is in
    // flight: the request must be allowed to reach a definitive server result.
    const releaseCriticalOperation = beginCriticalOperation("checkout");
    const crossTab = getCrossTabCoordinator();
    let releaseCrossTabCheckout = null;
    try {
      if (userId) {
        if (items.length != 0) {
          if (!paymentMethod) {
            setPaymentMethodError(true);
            return;
          }
          if (isPickupSelected && !pickupPlaceId) {
            toast.error(t("select_pickup_place"));
            return;
          }
          setLoading(true);
          // Hold a cross-tab checkout lock. The update gate cannot be acquired
          // while this lock is held, even from another tab.
          if (crossTab) {
            releaseCrossTabCheckout = await crossTab.beginCheckout("order");
          }
          const metaIds = getMetaBrowserIds();
          const response = await postRequest(
            `/api/users/orders/place-order`,
            buildOrderPayload({
              paymentMethod,
              fulfillmentType: isPickupSelected
                ? FULFILLMENT_TYPE.PICKUP
                : FULFILLMENT_TYPE.DELIVERY,
              pickupPlaceId,
              addressId: multipleAddressesEnabled
                ? deliveryAddressId
                : null,
              fbp: metaIds.fbp,
              fbc: metaIds.fbc,
            }),
            "",
          );
          // Fire before navigation. The order response is the source of truth
          // for ids, line quantities/prices and the final net total.
          const order = response?.data;
          if (order) {
            try {
              trackMetaPurchase(order);
            } catch {
              // Meta tracking must never block the order navigation.
            }
          }
          // The order cleared the cart on the server. Notify the persistent
          // header/bottom-nav (which live outside this page) so their cart
          // badge and drawer refetch the now-empty cart instead of keeping
          // the pre-checkout totals.
          triggerRefresh();
          navigate.push("/user/ordershistory");
        } else {
          toast.error(t("noProductsInCart"));
        }
      } else {
        setShowSignIn(true);
      }
    } catch (error) {
    } finally {
      if (releaseCrossTabCheckout) releaseCrossTabCheckout();
      releaseCriticalOperation();
      placingOrderRef.current = false;
      setLoading(false);
    }
  };

  const requestOrderConfirmation = () => {
    if (!userId) {
      setShowSignIn(true);
      return;
    }
    if (items.length === 0) {
      toast.error(t("noProductsInCart"));
      return;
    }
    if (!paymentMethod) {
      setPaymentMethodError(true);
      return;
    }
    if (isPickupSelected && !pickupPlaceId) {
      toast.error(t("select_pickup_place"));
      return;
    }
    // Checkout starts when the confirmation dialog is actually opened, not
    // when the cart renders. One event per distinct cart state prevents
    // repeated clicks/re-renders from inflating InitiateCheckout.
    try {
      const metaItems = items.map(toMetaCartLine);
      if (metaItems.length > 0 && metaItems.every(isValidMetaCartLine)) {
        const signature = `${Number(checkoutTotals.netTotal)}|${metaItems
          .map((line) => `${line.itemId}:${line.quantity}:${line.unitPrice}`)
          .join(",")}`;
        if (initiateCheckoutSignatureRef.current !== signature) {
          const tracked = trackMetaInitiateCheckout({
            items: metaItems,
            value: Number(checkoutTotals.netTotal),
          });
          if (tracked) initiateCheckoutSignatureRef.current = signature;
        }
      }
    } catch {
      // Opening the confirmation dialog must never depend on Meta.
    }
    setCheckoutModalOpen(true);
  };

  useEffect(() => {
    getProductInCart();
  }, [getProductInCart]);
  return (
    <div className="xl:p-10 xs:p-7  ">
      {loading && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <Image
            src="/Images/logo.png"
            alt=""
            className="w-[100px] h-[100px]  border-t-transparent rounded-full animate-pulse"
            width={100}
            height={100}
            priority
          />
        </div>
      )}

      {!isOnline || loadError ? (
        <div
          data-testid="cart-offline-notice"
          role="status"
          className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900"
        >
          {!isOnline
            ? userId
              ? translate(
                  "pwa_cart_offline_error",
                  "تعذر تحميل سلة الحساب دون اتصال. أعد الاتصال لعرض السلة وإتمام الطلب.",
                  "Your account cart could not be loaded offline. Reconnect to view it and complete checkout.",
                )
              : translate(
                  "pwa_cart_local_note",
                  "سلة الضيف محفوظة على هذا الجهاز. سجّل الدخول عند توفر الاتصال لمزامنتها.",
                  "Your guest cart is saved on this device. Sign in when you are online to sync it.",
                )
            : translate(
                "pwa_cart_load_error",
                "تعذر تحميل السلة. حاول مرة أخرى.",
                "The cart could not be loaded. Please try again.",
              )}
        </div>
      ) : null}
      {/* <div className="flex justify-between py-5">
        <div className="">
          <h1 className="text-4xl font-bold mb-2"> {t("shoppingCart")} </h1>
          <span className="text-sm text-gray-500 font-semibold">
            {t("inYourCart") + " " + itemNum + " " + t("products")}
          </span>
        </div>
        <Link
          href="/"
          className="md:text-sm xs:text-xs font-semibold text-red-600 flex items-center gap-2"
        >
          <h1>{t("continueShopping")} </h1>
          <span className="">
            {locale === "ar" ? <FaArrowLeft /> : <FaArrowRight />}
          </span>
        </Link>
      </div> */}
      <div className="flex lg:flex-row xs:flex-col gap-5 ">
        <CartTable items={items} loading={loading} onRemove={deleteItemFormCart} onQuantityChange={changeQuantity} />
        <div className="lg:w-[40%]  xs:w-full">
          {loading ? (
            // Skeleton rows
            <div className="w-full rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-7">
              <div className="mb-6 flex items-center gap-2.5 border-b border-gray-100 pb-4">
                <span className="h-6 w-1 rounded-full bg-[#e14a5c]" aria-hidden="true" />
                <h1 className="text-xl font-bold text-gray-900 md:text-2xl">{t("cartTotals")}</h1>
              </div>
              <div className="flex justify-between items-center mb-5">
                <span className="text-gray-600"> {t("totalProducts")} </span>
                <span className="h-4 bg-gray-200 rounded animate-pulse w-20">
                  {" "}
                </span>
              </div>
              <hr className="my-5"></hr>
              <div className="flex justify-between items-center mb-5">
                <span className="text-gray-600">{t("ShippingTo")} </span>
                <span className="h-4 bg-gray-200 rounded animate-pulse w-20">
                  {" "}
                </span>
              </div>

              <div className="flex justify-between items-center mb-5">
                <span className="text-gray-600">{t("shippingCost")} </span>
                <span className="h-4 bg-gray-200 rounded animate-pulse w-20">
                  {" "}
                </span>
              </div>
              <div className="flex justify-between items-center mb-5">
                <span className="text-gray-600">{t("payment_method")} </span>
                <span className="h-4 bg-gray-200 rounded animate-pulse w-20">
                  {" "}
                </span>
              </div>
              <hr className="my-6" />
              <div className="flex justify-between items-center text-2xl font-semibold">
                <span>{t("Total")} </span>
                <span className="h-4 bg-gray-200 rounded animate-pulse w-20"></span>
              </div>
              <button
                className={`flex justify-center items-center w-full  py-2 rounded-full mt-10 text-white   ${items.length === 0
                    ? "bg-gray-400 cursor-not-allowed"
                    : "bg-red-600 hover:bg-red-700"
                  }`}
              >
                {t("proceedToCheckout")}
              </button>

            </div>
          ) : (
            <div className="w-full rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-7">
              <div className="mb-6 flex items-center gap-2.5 border-b border-gray-100 pb-4">
                <span className="h-6 w-1 rounded-full bg-[#e14a5c]" aria-hidden="true" />
                <h1 className="text-xl font-bold text-gray-900 md:text-2xl">{t("cartTotals")}</h1>
              </div>

              {pickupEnabled ? (
                <FulfillmentOptions
                  pickupEnabled={pickupEnabled}
                  fulfillmentType={fulfillmentType}
                  onChange={(nextType) => {
                    setFulfillmentType(nextType);
                    if (nextType !== FULFILLMENT_TYPE.PICKUP) {
                      setPickupPlaceId(null);
                    }
                  }}
                  pickupPlaces={pickupPlaces}
                  pickupPlaceId={pickupPlaceId}
                  onSelectPickupPlace={(place) =>
                    setPickupPlaceId(place.pickupPlaceId)
                  }
                  pickupLoading={pickupLoading}
                  pickupError={pickupError}
                  onRetry={loadPickupPlaces}
                  signedIn={Boolean(userId)}
                />
              ) : null}

              {
                userId ?
                  (<div>
                    {isPickupSelected ? (
                      <div className="mb-5 rounded-xl border border-gray-200 bg-gray-50 p-3">
                        <div className="flex justify-between items-start gap-3">
                          <span>{t("pickup_location")}</span>
                          <span className="font-semibold text-gray-600 text-end">
                            {selectedPickupPlace?.name || "—"}
                          </span>
                        </div>
                        {selectedPickupPlace?.address ? (
                          <p className="mt-1 text-xs leading-5 text-gray-500">
                            {selectedPickupPlace.address}
                          </p>
                        ) : null}
                      </div>
                    ) : multipleAddressesEnabled ? (
                      <DeliveryAddressSelector
                        addresses={deliveryAddresses}
                        selectedId={deliveryAddressId}
                        onSelect={setDeliveryAddressId}
                        loading={deliveryAddressLoading}
                        error={deliveryAddressError}
                        onRetry={loadDeliveryAddresses}
                        onAddAddress={() => setAddressDialogOpen(true)}
                        signedIn={Boolean(userId)}
                      />
                    ) : (
                      <div className="flex justify-between items-center mb-5">
                        <span className="">{t("ShippingTo")} </span>
                        <span className="font-semibold text-gray-600">{summery.address} </span>
                      </div>
                    )}
                    {shippingAreaMissing ? (
                      <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-800">
                        <p className="font-semibold">
                          {t("area_required_profile")}
                        </p>
                        <Link
                          href="/user/profile"
                          className="mt-1 inline-block font-semibold text-red-700 underline"
                        >
                          {t("update_from_profile")}
                        </Link>
                      </div>
                    ) : null}
                  </div>

                  ) : (
                    ""
                  )
              }

              <div className="mb-5">
                <div className="flex flex-col gap-1.5">
                  <label className="block text-sm font-semibold text-gray-700">
                    {t("payment_method")}
                  </label>

                  <Select
                    options={paymentMethodOptions}
                    value={paymentMethod}
                    onChange={(selectedOption) => {
                      setPaymentMethod(selectedOption);
                      setPaymentMethodError(false);
                    }}
                    required
                    placeholder={t("select")}
                    isRtl={locale === "ar"}
                    className={`w-full rounded-xl border bg-white ${
                      paymentMethodError ? "border-red-500" : "border-gray-200"
                    }`}
                    //  onMenuOpen={() => {}}
                    isSearchable={false}
                    aria-invalid={paymentMethodError}
                    aria-describedby={
                      paymentMethodError ? "payment-method-error" : undefined
                    }
                    styles={{
                      control: (provided) => ({
                        ...provided,
                        border: "none",
                        minHeight: "44px",
                        boxShadow: "none",
                        background: "transparent",
                        fontWeight: "600",
                        height: "100%",
                        width: "100%",
                      }),
                    option: (provided) => ({
                      ...provided,
                      // backgroundColor: '#b91c1c',
                      color: "white",
                      fontSize: "18px",
                      fontWeight: "600",
                    }),
                    input: (base) => ({
                      ...base,
                      color: "#374151",
                    }),
                    option: (base, state) => ({
                      ...base,
                      backgroundColor: state.isSelected
                        ? "#dc2626"
                        : state.isFocused
                          ? "#fee2e2"
                          : "#ffffff",
                      color: state.isSelected ? "#ffffff" : "#374151",
                      cursor: "pointer",
                      padding: "10px",
                      "&:hover": {
                        backgroundColor: state.isSelected
                          ? "#dc2626"
                          : "#fee2e2",
                      },
                    }),
                  }}
                />
                </div>
                {paymentMethodError ? (
                  <p
                    id="payment-method-error"
                    role="alert"
                    className="mt-1 text-end text-xs font-semibold text-red-600"
                  >
                    {t("selectPaymentMethod")}
                  </p>
                ) : null}
              </div>

              <BankTransferDetails
                paymentMethod={paymentMethod}
                className="mb-5"
              />

              <div className="rounded-2xl border border-gray-100 bg-gray-50/80 p-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-gray-600">
                      {t("totalProducts") + " " + `[${itemNum}]`}
                    </span>
                    <span className="text-sm font-semibold text-gray-900">
                      {checkoutTotals.subtotal.toLocaleString("en-US") +
                        " " +
                        t("currency")}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-gray-600">{t("shippingCost")}</span>
                    <span className="text-sm font-semibold text-gray-900">
                      {items.length === 0
                        ? 0
                        : displayedShippingCost == null
                          ? "--"
                          : displayedShippingCost.toLocaleString("en-US") +
                            " " +
                            t("currency")}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-gray-600">{t("totalDiscount")}</span>
                    <span
                      className={`text-sm font-semibold ${
                        discountNumber > 0 ? "text-[#e14a5c]" : "text-gray-900"
                      }`}
                    >
                      <span dir="ltr">{signedDiscount}</span> {t("currency")}
                    </span>
                  </div>

                  {isPickupSelected ? (
                    <p className="rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-700">
                      {t("pickup_shipping_free")}
                    </p>
                  ) : null}

                  <div className="flex items-center justify-between gap-4 border-t border-gray-200 pt-3">
                    <span className="text-base font-bold text-gray-900">
                      {t("Total")}
                    </span>
                    <span className="text-lg font-bold text-[#da643b] md:text-xl">
                      {items.length === 0
                        ? 0
                        : shippingAreaMissing
                          ? "--"
                          : checkoutTotals.netTotal.toLocaleString("en-US") +
                            " " +
                            t("currency")}
                    </span>
                  </div>
                </div>
              </div>
              <button
                disabled={checkoutDisabled}
                className={`mt-5 flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold text-white transition-colors ${
                  checkoutDisabled
                    ? "bg-gray-400 cursor-not-allowed"
                    : "bg-[#E76E7D] hover:bg-[#CD4354]"
                }`}
                onClick={requestOrderConfirmation}
              >
                {t("proceedToCheckout")}
              </button>

            </div>
          )}
        </div>
      </div>

      {addressDialogOpen ? (
        <AddAddressDialog
          onClose={() => setAddressDialogOpen(false)}
          onCreated={handleAddressCreated}
        />
      ) : null}

      <OrderConfirmationDialog
        open={checkoutModalOpen}
        onClose={() => setCheckoutModalOpen(false)}
        onConfirm={() => {
          setCheckoutModalOpen(false);
          placeOrder();
        }}
        itemCount={itemNum}
        fulfillmentLabel={
          isPickupSelected ? t("PICKUP") : t("DELIVERY")
        }
        addressLabel={
          isPickupSelected ? t("pickup_location") : t("ShippingTo")
        }
        address={confirmationAddress}
        addressDetailsLabel={t("address")}
        addressDetails={confirmationAddressDetails}
        paymentMethodLabel={paymentMethod?.label}
        total={confirmationTotal}
      />
    </div>
  );
}
