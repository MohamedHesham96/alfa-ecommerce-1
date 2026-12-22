"use client";
import { useState } from "react";
import Select from "react-select";
import { useLanguage } from "../../../../context/LanguageContext";
import { MdCancel } from "react-icons/md";
import Image from "next/image";
import { postRequest } from "../../../../utils/requestsUtils";

const selectStyles = {
  control: (provided, state) => ({
    ...provided,
    minHeight: "44px",
    borderRadius: "12px",
    border: `1px solid ${state.isFocused ? "#e14a5c" : "#e5e7eb"}`,
    backgroundColor: "#ffffff",
    boxShadow: state.isFocused ? "0 0 0 3px rgba(225, 74, 92, 0.12)" : "none",
    fontWeight: 600,
    fontSize: "14px",
    transition: "border-color 150ms ease, box-shadow 150ms ease",
    "&:hover": {
      borderColor: state.isFocused ? "#e14a5c" : "#fca5a5",
    },
  }),
  valueContainer: (provided) => ({
    ...provided,
    padding: "0 12px",
  }),
  singleValue: (provided) => ({
    ...provided,
    color: "#111827",
  }),
  placeholder: (provided) => ({
    ...provided,
    color: "#9ca3af",
    fontWeight: 400,
  }),
  indicatorSeparator: () => ({ display: "none" }),
  dropdownIndicator: (provided) => ({
    ...provided,
    color: "#9ca3af",
    padding: "6px",
    "&:hover": {
      color: "#e14a5c",
    },
  }),
  menu: (provided) => ({
    ...provided,
    zIndex: 60,
    borderRadius: "12px",
    border: "1px solid #f3f4f6",
    overflow: "hidden",
    boxShadow: "0 16px 40px -16px rgba(0, 0, 0, 0.28)",
  }),
  menuList: (provided) => ({
    ...provided,
    padding: "4px",
    maxHeight: "200px",
  }),
  option: (provided, state) => ({
    ...provided,
    borderRadius: "8px",
    padding: "9px 10px",
    fontSize: "14px",
    cursor: "pointer",
    backgroundColor: state.isSelected
      ? "#e14a5c"
      : state.isFocused
        ? "#fee2e2"
        : "#ffffff",
    color: state.isSelected ? "#ffffff" : "#374151",
    fontWeight: state.isSelected ? 600 : 400,
    "&:active": {
      backgroundColor: state.isSelected ? "#e14a5c" : "#fecaca",
    },
  }),
};

export default function ProductReturnForm({
  productdata,
  isOpenPopup,
  setOpenPopup,
}) {
  const [reasonMessage, setReasonMessage] = useState("");
  const [quantity, setQuantity] = useState(null);
  const [reason, setReason] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { t, locale } = useLanguage();

  const quantityOptions = Array.from(
    { length: productdata.quantity },
    (_, i) => ({ value: i + 1, label: i + 1 }),
  );
  const reasons = [
    "DAMAGED",
    "DEFECTIVE",
    "WRONG_ITEM",
    "MISSING_ACCESSORIES",
    "NOT_AS_DESCRIBED",
    "PERFORMANCE_ISSUES",
    "CONNECTIVITY_ISSUES",
    "COMPATIBILITY_ISSUES",
    "SOFTWARE_ISSUES",
    "CHANGED_MIND",
    "FOUND_BETTER_PRICE",
    "ORDERED_BY_MISTAKE",
    "ARRIVED_LATE",
    "WARRANTY_CLAIM",
    "OTHER",
  ];

  const ReasonOptions = reasons.map((reason) => ({
    value: reason,
    label: t(reason),
  }));

  const closePopup = () => {
    setOpenPopup(false);
    setQuantity(null);
    setReason(null);
    setReasonMessage("");
  };

  const returnOrder = async () => {
    if (!quantity?.value || !reason?.value || !reasonMessage?.trim()) return;
    setIsSubmitting(true);
    try {
      await postRequest(
        "/api/users/return-orders",
        {
          orderItemLineId: productdata.id,
          quantity: quantity.value,
          reason: reason.value,
          reasonMessage: reasonMessage.trim(),
        },
        t("message"),
      );
      closePopup();
    } catch (error) {
      console.log(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const canSubmit =
    Boolean(quantity?.value) &&
    Boolean(reason?.value) &&
    Boolean(reasonMessage?.trim()) &&
    !isSubmitting;

  return (
    <div
      className={`fixed inset-0 z-50 ${
        isOpenPopup ? "flex" : "hidden"
      } items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm`}
      onClick={(event) => {
        if (event.target === event.currentTarget) closePopup();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-return-title"
        className="my-auto max-h-[90vh] w-full max-w-[480px] overflow-y-auto rounded-3xl border border-gray-100 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-6 py-4">
          <h2
            id="product-return-title"
            className="text-lg font-bold text-gray-900"
          >
            {t("return_order")}
          </h2>
          <button
            type="button"
            aria-label={t("close")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-xl text-[#e14a5c] transition-colors hover:bg-red-100"
            onClick={closePopup}
          >
            <MdCancel />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-gray-50/70 p-3.5">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-100 bg-white">
              <Image
                src={productdata.image}
                width={80}
                height={80}
                alt={productdata.name || ""}
                className="h-full w-full object-contain p-1"
              />
            </div>
            <div className="min-w-0">
              <p className="text-base font-semibold leading-snug text-gray-900 break-words">
                {productdata.name}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-gray-700">
              {t("Select_quantity")}
            </label>
            <Select
              options={quantityOptions}
              isSearchable={false}
              isRtl={locale === "ar"}
              value={quantity}
              onChange={(selectedOption) => {
                setQuantity(selectedOption);
              }}
              placeholder={t("select")}
              styles={selectStyles}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-gray-700">
              {t("Reason_for_return")}
            </label>
            <Select
              isSearchable={false}
              isRtl={locale === "ar"}
              options={ReasonOptions}
              value={reason}
              onChange={(selectedOption) => {
                setReason(selectedOption);
              }}
              placeholder={t("select")}
              styles={selectStyles}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="return-reason-message"
              className="block text-sm font-semibold text-gray-700"
            >
              {t("message_reason")}
            </label>
            <textarea
              id="return-reason-message"
              rows={4}
              value={reasonMessage}
              onChange={(event) => setReasonMessage(event.target.value)}
              className="min-h-[110px] w-full rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#e14a5c] focus:ring-4 focus:ring-red-50"
            ></textarea>
          </div>

          <button
            type="button"
            disabled={!canSubmit}
            className="h-11 w-full rounded-xl bg-[#e14a5c] text-sm font-bold text-white transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-gray-300"
            onClick={returnOrder}
          >
            {t("return")}
          </button>
        </div>
      </div>
    </div>
  );
}
