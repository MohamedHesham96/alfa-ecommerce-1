"use client";
import Image from "next/image";
import { MdCancel } from "react-icons/md";
import { getRequest, postRequest } from "../../../../utils/requestsUtils";
import { useCallback, useEffect, useState } from "react";
import { useIdContext } from "../../../../context/idContext";
import { useRouter } from "next/navigation";
import { FaBox, FaCheck, FaTruck } from "react-icons/fa";
import { FiDownload } from "react-icons/fi";
import { getThumbnailUrl } from "../../../../utils/functions";
import { TfiTimer } from "react-icons/tfi";
import ProductReturnForm from './ProductReturnForm'
import { useLanguage } from "../../../../context/LanguageContext";
import { useAppConfig, useFeature } from "../../../../context/AppConfigContext";
import BankTransferDetails from "../../components/BankTransferDetails";
import InstapayPaymentCard from "../../components/InstapayPaymentCard";
export default function OrderDetails({ orderId }) {
  const [order, setOrder] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [orderSummary, setOrderSummary] = useState({
    code: "",
    total: "",
    state: "",
    createdDate: "",
    itemsNum: "",
    totalDiscount: "",
    totalOrder: "",
    paymentMethod: "",
    shippingCost: "",
    address: "",
    governorate: null,
    area: null,
    fulfillmentType: "DELIVERY",
    pickupPlaceName: "",
    pickupPlaceDescription: "",
    pickupPlaceAddress: "",
    pickupPlacePhone: "",
    pickupPlaceWorkingHours: "",
    invoiceUrl: "",
  });
  
  const [isOpenPopup, setOpenPopup] = useState(false);
  const [stepDates, setStepDates] = useState({});
  const { setSelectedProductId } = useIdContext();
  const navigate = useRouter();
  const { t ,locale} = useLanguage();
  const orderCancellationEnabled = useFeature(
    "features.orderCancellation.enabled",
  );
  const pickupEnabled = useAppConfig("pickup.enabled", false);


  const steps = [
    { key: "PENDING", icon: <TfiTimer size={20} />, label: t("order_created") },
    { key: "PROCESSING", icon: <FaBox size={20} />, label: t("PROCESSING") },
    { key: "SHIPPED", icon: <FaTruck size={20} />, label: t("SHIPPED") },
    { key: "DELIVERED", icon: <FaCheck size={20} />, label: t("DELIVERED") },
  ];
  const [activeStep, setActiveStep] = useState();
  const [productdata, setProductData] = useState({
    id: "",
    image: "",
    name: "",
    quantity: "",
  });
  const getOrder = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await getRequest(`/api/orders/${orderId}`);
      const resData = res.data;
      setOrder(resData.orderItemLines);
      setOrderSummary((prev) => ({
        ...prev,
        code: resData.code || "",
        total: resData.total,
        state: resData.state,
        createdDate: resData.createdDate,
        itemsNum: resData.orderItemLines.length,
        totalDiscount: resData.totalDiscount,
        totalOrder: resData.netTotal,
        paymentMethod: resData.paymentMethod,
        shippingCost: resData.shippingCost,
        address: resData.address || "",
        governorate: resData.user?.governorate || null,
        area: resData.user?.area || null,
        fulfillmentType: resData.fulfillmentType || "DELIVERY",
        pickupPlaceName: resData.pickupPlaceName || "",
        pickupPlaceDescription: resData.pickupPlaceDescription || "",
        pickupPlaceAddress: resData.pickupPlaceAddress || "",
        pickupPlacePhone: resData.pickupPlacePhone || "",
        pickupPlaceWorkingHours: resData.pickupPlaceWorkingHours || "",
        invoiceUrl: resData.invoiceUrl || "",
      }));
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [orderId]);
  const orderCancel = async () => {
    try {
      if (orderSummary.state === "PENDING")
        await postRequest(
          `/api/orders/${orderId}/cancel`,
          "",
          t("message"),
        );
      window.location.reload();

    } catch (error) {
    }
  };


  useEffect(() => {
    getOrder();
  }, [getOrder]);
  useEffect(() => {
    let cancelled = false;
    const loadHistory = async () => {
      try {
        const res = await getRequest(`/api/orders/${orderId}/history`);
        const entries = Array.isArray(res?.data) ? res.data : [];
        const latestByState = {};
        for (const entry of entries) {
          if (!entry?.state || !entry?.changedDate) continue;
          const time = new Date(entry.changedDate).getTime();
          if (Number.isNaN(time)) continue;
          if (!latestByState[entry.state] || time > latestByState[entry.state].time) {
            latestByState[entry.state] = { time, date: entry.changedDate };
          }
        }
        if (!cancelled) setStepDates(latestByState);
      } catch {
        if (!cancelled) setStepDates({});
      }
    };
    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [orderId]);
  useEffect(() => {
    if (orderSummary.state === "PENDING") {
      setActiveStep(1);
    } else if (orderSummary.state === "PROCESSING") {
      setActiveStep(2);
    } else if (orderSummary.state === "SHIPPED") {
      setActiveStep(3);
    } else if (orderSummary.state === "DELIVERED") {
      setActiveStep(4);
    } else {
      setActiveStep(0);
    }
  }, [orderSummary.state]);

  const formatNumericDate = (value) => {
    if (!value) return "";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "";
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");
    const rawHours = parsed.getHours();
    const hours = String(rawHours % 12 || 12).padStart(2, "0");
    const minutes = String(parsed.getMinutes()).padStart(2, "0");
    const suffix =
      locale === "ar"
        ? rawHours >= 12
          ? "م"
          : "ص"
        : rawHours >= 12
          ? "PM"
          : "AM";
    return `${year}/${month}/${day} ${hours}:${minutes} ${suffix}`;
  };
  const dateOnly = formatNumericDate(orderSummary.createdDate);
  const formatStepDate = (value) => formatNumericDate(value) || null;
  const currentStep = Number(activeStep) || 0;
  const progressPercent =
    steps.length > 1
      ? Math.min(Math.max((currentStep - 1) / (steps.length - 1), 0), 1) * 100
      : 0;
  const governorateName = (
    locale === "ar"
      ? orderSummary.governorate?.nameAr || orderSummary.governorate?.nameEn
      : orderSummary.governorate?.nameEn || orderSummary.governorate?.nameAr
  )?.trim();
  const areaName = (
    locale === "ar"
      ? orderSummary.area?.nameAr || orderSummary.area?.nameEn
      : orderSummary.area?.nameEn || orderSummary.area?.nameAr
  )?.trim();
  const discountNumber = Number(orderSummary.totalDiscount ?? 0);
  const discountValue = Math.abs(discountNumber).toLocaleString("en-US");
  const signedDiscount = `${discountNumber > 0 ? "-" : ""}${discountValue}`;

  if (loading) {
    return (
      <div className="w-full h-full p-5" aria-busy="true">
        <div className="mb-6 h-16 animate-pulse rounded-2xl bg-white" />
        <div className="flex md:flex-row xs:flex-col gap-7">
          <div className="h-[420px] w-full animate-pulse rounded-3xl bg-white md:w-[60%]" />
          <div className="h-[420px] w-full animate-pulse rounded-3xl bg-white md:w-[40%]" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="w-full h-full p-5">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
          <p className="text-sm font-semibold text-red-700">
            {t("orderDetailsLoadError")}
          </p>
          <button
            type="button"
            onClick={getOrder}
            className="mt-4 rounded-lg bg-[#e14a5c] px-4 py-2 text-sm font-semibold text-white hover:bg-red-600"
          >
            {t("retry")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-full space-y-6 px-4 py-6 md:px-7">
      <ProductReturnForm productdata ={productdata}  isOpenPopup ={isOpenPopup} setOpenPopup={setOpenPopup}/>
      <div className="rounded-3xl border border-gray-100 bg-white px-4 py-6 shadow-sm md:px-8">
        <div className="relative">
          <div
            className="absolute left-0 right-0 top-[19px] h-0.5 rounded-full bg-gray-200"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-[#e14a5c] transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="relative flex w-full justify-between">
            {steps.map((step, index) => {
              const isActive = index + 1 <= currentStep;
              const stepDate = formatStepDate(stepDates[step.key]?.date);
              return (
                <div
                  key={step.key}
                  className="flex min-w-0 flex-1 flex-col items-center px-1"
                >
                  {/* الدائرة المحيطة بالأيقونة */}
                  <div
                    className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm transition-all duration-300 ${
                      isActive
                        ? "border-2 border-[#e14a5c] ring-4 ring-red-50"
                        : "border-2 border-gray-200"
                    }`}
                  >
                    {/* الأيقونة (ملونة حسب المرحلة النشطة) */}
                    <div
                      className={
                        isActive ? "text-[#e14a5c]" : "text-gray-400"
                      }
                    >
                      {step.icon}
                    </div>
                  </div>
                  {/* العنوان تحت الأيقونة */}
                  <span
                    className={`mt-2 text-center text-xs font-semibold transition-opacity ${
                      isActive
                        ? "text-[#e14a5c] opacity-100"
                        : "text-gray-500 opacity-70"
                    }`}
                  >
                    {step.label}
                  </span>
                  {stepDate ? (
                    <span
                      dir="ltr"
                      className={`mt-1.5 inline-flex max-w-full items-center justify-center rounded-full border px-2 py-0.5 text-center text-[10px] font-medium leading-4 md:text-[11px] ${
                        isActive
                          ? "border-red-100 bg-red-50 text-[#e14a5c]"
                          : "border-gray-100 bg-gray-50 text-gray-500"
                      }`}
                    >
                      {stepDate}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="relative flex md:flex-row xs:flex-col gap-6 ">
        {/* ── Mobile (XS) card layout ─────────────────────────────── */}
        <div className="xs:flex md:hidden flex-col gap-0 w-full rounded-3xl border border-gray-100 bg-white overflow-hidden shadow-sm">
          {order.map((product, index) => {
            const productImage = `${process.env.NEXT_PUBLIC_API_IMAGE_BASE_URL}${getThumbnailUrl(
              product.item?.images?.[0]?.imageUrl
            )}`;
            const openProduct = () => {
              setSelectedProductId(product.item.itemId);
              navigate.push(`/user/productdetails/${product.item.itemId}`);
            };
            return (
              <div key={index} className="flex p-3.5 border-b border-gray-100 last:border-b-0">
                <div className="flex gap-3 w-full">
                  <div
                    className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-50 cursor-pointer"
                    onClick={openProduct}
                  >
                    <Image
                      alt=""
                      src={productImage}
                      width={80}
                      height={80}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col">
                    <div
                      className="flex items-start justify-between gap-2 cursor-pointer"
                      onClick={openProduct}
                    >
                      <h1 className="font-semibold text-base text-gray-900 leading-snug break-words">
                        {localStorage.locale === "ar"
                          ? product.item.nameAr
                          : product.item.nameEn}
                      </h1>
                    </div>

                    <div className="flex flex-col divide-y divide-dotted divide-gray-200 mt-1.5">
                      <div className="flex items-center justify-between py-2">
                        <span className="text-sm text-gray-500">
                          {t("price")}
                        </span>
                        <span className="text-sm font-medium text-gray-900">
                          {product.unitPrice.toLocaleString("en-US")}{" "}
                          {t("currency")}
                          {product.oldUnitPrice ? (
                            <span className="text-xs text-gray-500 line-through mx-2">
                              {product.oldUnitPrice.toLocaleString("en-US")}{" "}
                              {t("currency")}
                            </span>
                          ) : (
                            ""
                          )}
                        </span>
                      </div>

                      {/* <div className="flex items-center justify-between py-2">
                        <span className="text-sm text-gray-500">
                          {t("discount")}
                        </span>
                        {product.oldUnitPrice ? (
                          <span className="bg-red-600 text-sm px-2 py-0.5 text-white rounded-md">
                            {(
                              ((product.oldUnitPrice - product.unitPrice) /
                                product.oldUnitPrice) *
                              100
                            ).toFixed()}
                            %
                          </span>
                        ) : (
                          "--"
                        )}
                      </div> */}

                      <div className="flex items-center justify-between py-2">
                        <span className="text-sm text-gray-500">
                          {t("quantity")}
                        </span>
                        <div className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white px-3 py-1 text-gray-700 min-w-[50px]">
                          <span className="font-medium text-sm">
                            {product.quantity}
                          </span>
                        </div>
                      </div>

                      {orderSummary.state === "DELIVERED" ? (
                        <div className="flex items-center justify-between py-2">
                          <span className="text-sm text-gray-500">
                            {t("Returned_quantity")}
                          </span>
                          <div className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white px-3 py-1 text-gray-700 min-w-[50px]">
                            <span className="font-medium text-sm">
                              {product.returnedQuantity}
                            </span>
                          </div>
                        </div>
                      ) : (
                        ""
                      )}

                      <div className="flex items-center justify-between py-2">
                        <span className="text-sm text-gray-500">
                          {t("total")}
                        </span>
                        <span className="text-sm font-bold text-[#da643b]">
                          {product.totalPrice.toLocaleString("en-US")}{" "}
                          {t("currency")}
                        </span>
                      </div>
                    </div>

                    {orderSummary.state === "DELIVERED" ? (
                      <button
                        className={`${product.returnedQuantity !== product.quantity
                            ? "bg-red-600"
                            : "bg-gray-500 cursor-not-allowed"
                          } px-3 py-1.5 text-sm text-center rounded-lg text-white mt-2 self-end`}
                        onClick={() => {
                          if (
                            product.returnedQuantity !== product.quantity
                          ) {
                            setOpenPopup(true);
                            setProductData((prev) => ({
                              ...prev,
                              id: product.itemLineId,
                              image:
                                process.env.NEXT_PUBLIC_API_IMAGE_BASE_URL +
                                getThumbnailUrl(
                                  product.item?.images?.[0]?.imageUrl                                   
                                ),
                              name:
                                localStorage.locale === "ar"
                                  ? product.item.nameAr
                                  : product.item.nameEn,
                              quantity: product.quantity,
                            }));
                          }
                        }}
                      >
                        {t("return")}
                      </button>
                    ) : (
                      ""
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Desktop / Tablet table layout ───────────────────────── */}
        <div className="xs:hidden md:block relative min-w-0 flex-1 overflow-hidden rounded-3xl border border-gray-100 bg-white p-2.5 shadow-sm">
          <div className="order-items-scroll max-h-[728px] w-full overflow-y-auto overflow-x-auto">
            <table className="w-full">
              <thead className="sticky top-0 z-10 bg-gray-50/95 text-justify uppercase tracking-wide backdrop-blur">
                <tr className="h-12 border-b border-gray-100">
                  <th className="px-4 text-xs font-bold text-gray-500">{t("product")}</th>
                  <th className="px-4 text-xs font-bold text-gray-500">{t("price")}</th>
                  {/* <th className="px-5 text-start">{t("discount")}</th> */}
                  <th className="px-4 text-xs font-bold text-gray-500">{t("quantity")}</th>
                  {orderSummary.state === "DELIVERED" ? (
                    <th className="px-4 text-xs font-bold text-gray-500">{t("Returned_quantity")} </th>
                  ) : (
                    ""
                  )}
                  <th className="px-4 text-end text-xs font-bold text-gray-500">{t("total")}</th>
                  {orderSummary.state === "DELIVERED" ? (
                    <th className="px-4"> </th>
                  ) : (
                    ""
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white text-sm w-full">
                {order.map((product, index) => {
                  return (
                    <tr
                      key={index}
                      className="h-[68px] transition-colors hover:bg-gray-50/70"
                    >
                      <td
                        className="py-2 px-4 cursor-pointer"
                        onClick={() => {
                          setSelectedProductId(product.item.itemId);
                          navigate.push(
                            `/user/productdetails/${product.item.nameEn}/${product.item.itemId}`,
                          );
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-50">
                            <Image
                              alt=""
                              src={`${process.env.NEXT_PUBLIC_API_IMAGE_BASE_URL}${getThumbnailUrl(
                                product.item.images[0]?.imageUrl
                              )}`}
                              width={48}
                              height={48}
                              className="h-full w-full object-contain"
                            />
                          </div>

                          <h1 className="line-clamp-1 max-w-[240px] font-semibold text-sm text-gray-900">
                            {localStorage.locale === "ar"
                              ? product.item.nameAr
                              : product.item.nameEn}
                          </h1>
                        </div>
                      </td>
                      <td className="py-2 px-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-semibold text-gray-900">
                            {product.unitPrice.toLocaleString("en-US")}{" "}
                            {t("currency")}
                          </span>

                          {product.oldUnitPrice ? (
                            <span className="text-xs text-gray-500 line-through">
                              {product.oldUnitPrice.toLocaleString("en-US")}{" "}
                              {t("currency")}
                            </span>
                          ) : (
                            ""
                          )}
                        </div>
                      </td>

                      <td className="py-2 px-4">
                        <div className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-gray-700 min-w-[44px]">
                          <span className="font-medium text-sm">
                            {product.quantity}
                          </span>
                        </div>
                      </td>
                      {orderSummary.state === "DELIVERED" ? (
                        <td className="text-center">
                          <div className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-gray-700 min-w-[44px]">
                            <span className="font-medium text-sm">
                              {product.returnedQuantity}
                            </span>
                          </div>
                        </td>
                      ) : (
                        ""
                      )}
                      <td className="py-2 px-4 text-end">
                        <span className="font-semibold text-[#da643b]">
                          {product.totalPrice.toLocaleString("en-US")}{" "}
                          {t("currency")}
                        </span>
                      </td>
                      {orderSummary.state === "DELIVERED" ? (
                        <td className="py-2 px-4 text-end">
                          <button
                            className={`${product.returnedQuantity !== product.quantity
                                ? "bg-[#e14a5c] hover:bg-red-600"
                                : "bg-gray-500 cursor-not-allowed"
                              } px-3 py-1 text-sm text-center rounded-full text-white transition-colors`}
                          onClick={() => {
                            if (
                              product.returnedQuantity !== product.quantity
                            ) {
                              setOpenPopup(true);
                              setProductData((prev) => ({
                                ...prev,
                                id: product.itemLineId,
                                image:
                                  process.env.NEXT_PUBLIC_API_IMAGE_BASE_URL +
                                  getThumbnailUrl(
                                    product.item?.images?.[0]?.imageUrl
                                  ),
                                name:
                                  localStorage.locale === "ar"
                                    ? product.item.nameAr
                                    : product.item.nameEn,
                                quantity: product.quantity,
                              }));
                            }
                          }}
                        >
                          {t("return")}
                        </button>
                      </td>
                    ) : (
                      ""
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>


        <div className="xs:w-full md:w-[34%] lg:w-[32%]">
          <div className="w-full rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-7">
            <div className="mb-6 flex items-center justify-between gap-3 border-b border-gray-100 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="h-6 w-1 rounded-full bg-[#e14a5c]" aria-hidden="true" />
                <h1 className="text-xl font-bold text-gray-900 md:text-2xl">{t("orderSummary")} </h1>
              </div>
              {orderSummary.state === "CANCELLED" ? (
                <h1 className="flex items-center gap-2 text-base font-bold text-red-600 md:text-lg">
                  <MdCancel />
                  {t("CANCELLED")}
                </h1>
              ) : (
                ""
              )}
            </div>

            {orderSummary.code ? (
              <div className="mb-4 flex items-center justify-between gap-4">
                <span className="text-sm text-gray-500">{t("order_number")}</span>
                <span className="text-sm font-semibold text-gray-900" dir="ltr">
                  {orderSummary.code}
                </span>
              </div>
            ) : null}

            <div className="mb-4 flex items-center justify-between gap-4">
              <span className="text-sm text-gray-500"> {t("createdDate")}</span>
              <span className="text-sm font-semibold text-gray-900" dir="ltr">{dateOnly}</span>
            </div>

            <div className="mb-4 flex items-center justify-between gap-4">
              <span className="text-sm text-gray-500 font">{t("payment_method")}</span>
              <span className="text-sm font-semibold text-gray-900">{t(orderSummary.paymentMethod)}</span>
            </div>

            <BankTransferDetails
              paymentMethod={orderSummary.paymentMethod}
              className="mb-5"
            />

            <InstapayPaymentCard
              paymentMethod={orderSummary.paymentMethod}
              orderState={orderSummary.state}
              className="mb-5"
            />

            {pickupEnabled ? (
              <div className="flex justify-between items-center mb-5">
                <span className="text-gray-600">{t("fulfillment_type")}</span>
                <span className="font-semibold">
                  {t(
                    orderSummary.fulfillmentType === "PICKUP"
                      ? "pickup"
                      : "delivery",
                  )}
                </span>
              </div>
            ) : null}

            {orderSummary.fulfillmentType === "DELIVERY" ? (
              <>
                {governorateName ? (
                  <div className="mb-4 flex items-center justify-between gap-4">
                    <span className="text-sm text-gray-500">{t("governorate")}</span>
                    <span className="text-sm font-semibold text-gray-900 text-end">
                      {governorateName}
                    </span>
                  </div>
                ) : null}
                {areaName ? (
                  <div className="mb-4 flex items-center justify-between gap-4">
                    <span className="text-sm text-gray-500">{t("area")}</span>
                    <span className="text-sm font-semibold text-gray-900 text-end">
                      {areaName}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between items-start gap-4 mb-5">
                  <span className="text-gray-600">{t("shipping_to")}</span>
                  <span className="font-semibold text-end max-w-[60%] break-words">
                    {orderSummary.address || "—"}
                  </span>
                </div>
              </>
            ) : null}

            {orderSummary.fulfillmentType === "PICKUP" ? (
              <div className="mb-5 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <h2 className="text-sm font-bold text-gray-900">
                  {t("pickup_details")}
                </h2>
                <p className="mt-2 text-sm font-semibold text-gray-800">
                  {orderSummary.pickupPlaceName || "—"}
                </p>
                {orderSummary.pickupPlaceDescription ? (
                  <p className="mt-1 text-xs leading-5 text-gray-600">
                    {orderSummary.pickupPlaceDescription}
                  </p>
                ) : null}
                <div className="mt-3 space-y-1.5 text-xs text-gray-700">
                  <p>
                    <span className="font-semibold">{t("address")}:</span>{" "}
                    {orderSummary.pickupPlaceAddress || "—"}
                  </p>
                  <p>
                    <span className="font-semibold">
                      {t("contact_phone")}:
                    </span>{" "}
                    <span dir="ltr">
                      {orderSummary.pickupPlacePhone || "—"}
                    </span>
                  </p>
                  <p>
                    <span className="font-semibold">
                      {t("working_hours")}:
                    </span>{" "}
                    {orderSummary.pickupPlaceWorkingHours || "—"}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="rounded-2xl border border-gray-100 bg-gray-50/80 p-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-gray-600">
                    {t("totalProducts")}{" "}
                    <span className="font-semibold text-gray-900">
                      [{orderSummary.itemsNum}]
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-gray-900">
                    {Number(orderSummary.total ?? 0).toLocaleString("en-US") +
                      " " +
                      t("currency")}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-gray-600">{t("shippingCost")}</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {Number(orderSummary.shippingCost ?? 0).toLocaleString("en-US") +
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

                <div className="flex items-center justify-between gap-4 border-t border-gray-200 pt-3">
                  <span className="text-base font-bold text-gray-900">
                    {t("Total")}
                  </span>
                  <span className="text-lg font-bold text-[#e14a5c] md:text-xl">
                    {orderSummary.totalOrder.toLocaleString("en-US") +
                      " " +
                      t("currency")}
                  </span>
                </div>
              </div>
            </div>
            {orderSummary.state === "DELIVERED" && orderSummary.invoiceUrl ? (
              <a
                href={orderSummary.invoiceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full h-10 mt-5 items-center justify-center gap-2 rounded-full bg-[#e14a5c] text-sm font-semibold text-white transition-colors hover:bg-red-600"
              >
                <FiDownload aria-hidden="true" />
                {t("download_invoice")}
              </a>
            ) : null}
            {orderCancellationEnabled && orderSummary.state !== "DELIVERED" ? (
              <button
                className={`w-full h-10 mt-5 rounded-full font-semibold text-white transition-colors ${orderSummary.state === "PENDING"
                    ? "bg-[#e14a5c] hover:bg-red-600"
                    : "bg-gray-500 cursor-not-allowed"
                  }`}
                onClick={orderCancel}
              >
                {t("order_cancel")}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
