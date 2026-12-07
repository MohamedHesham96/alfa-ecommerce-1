"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useFeature } from "../../context/AppConfigContext";
import { useLanguage } from "../../context/LanguageContext";
import { getRequest, postRequest } from "../../utils/requestsUtils";

const FEATURE_KEY = "ENABLE_PRODUCT_ADVISOR";
const OPTIONS_ENDPOINT = "/api/public/product-advisor/options";
const RECOMMEND_ENDPOINT = "/api/public/product-advisor/recommend";

/**
 * Local fallback labels for the two selects. The backend remains the source of
 * truth for the choices (and rejects unknown values); keeping a local copy
 * avoids an empty card if the options request is temporarily unavailable.
 */
const FALLBACK_USAGES = [
  { code: "CHANNELS_ANDROID_4K", labelKey: "product_advisor_usage_channels_android_4k" },
  { code: "SATELLITE_RECEIVER", labelKey: "product_advisor_usage_satellite_receiver" },
  { code: "DISH_LNB", labelKey: "product_advisor_usage_dish_lnb" },
];

const FALLBACK_BUDGETS = [
  { code: "UP_TO_1500", labelKey: "product_advisor_budget_up_to_1500" },
  { code: "UP_TO_3000", labelKey: "product_advisor_budget_up_to_3000" },
  { code: "NO_LIMIT", labelKey: "product_advisor_budget_no_limit" },
];

function ChevronIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 24"
      className="pointer-events-none absolute end-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#171735]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 9l5-5 5 5" />
      <path d="M5 15l5 5 5-5" />
    </svg>
  );
}

export default function ProductAdvisor({
  onRecommend,
  onSelection,
  initialUsage = "",
  initialBudget = "",
  autoSubmit = false,
  embedded = false,
}) {
  const enabled = useFeature(FEATURE_KEY);
  const { t, locale } = useLanguage();
  const isArabic = locale === "ar";

  const [options, setOptions] = useState({
    usages: FALLBACK_USAGES,
    budgets: FALLBACK_BUDGETS,
  });
  const [usage, setUsage] = useState(initialUsage);
  const [budget, setBudget] = useState(initialBudget);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [apiDisabled, setApiDisabled] = useState(false);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    getRequest(OPTIONS_ENDPOINT, { suppressErrorToast: true })
      .then((response) => {
        const data = response?.data;
        if (cancelled) return;
        if (Array.isArray(data?.usages) && data.usages.length > 0) {
          setOptions((current) => ({ ...current, usages: data.usages }));
        }
        if (Array.isArray(data?.budgets) && data.budgets.length > 0) {
          setOptions((current) => ({ ...current, budgets: data.budgets }));
        }
      })
      .catch((error) => {
        if (cancelled) return;
        // The feature can be turned off between the public-config refresh and
        // this request. A 400 from the options endpoint means the backend has
        // already closed the feature, so hide the card immediately. Other
        // failures keep the local labels and still let the API validate the
        // submitted codes.
        if (error?.response?.status === 400) {
          setApiDisabled(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  useEffect(() => {
    if (initialUsage) setUsage(initialUsage);
    if (initialBudget) setBudget(initialBudget);
  }, [initialUsage, initialBudget]);

  const labelFor = useMemo(
    () => (option) => {
      if (!option) return "";
      if (option.labelKey) return t(option.labelKey);
      return isArabic
        ? option.labelAr || option.labelEn || ""
        : option.labelEn || option.labelAr || "";
    },
    [isArabic, t],
  );

  const submitSelection = useCallback(async () => {
    const nextErrors = {};
    if (!usage) nextErrors.usage = t("product_advisor_required_usage");
    if (!budget) nextErrors.budget = t("product_advisor_required_budget");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const selectedUsage = options.usages.find((option) => option.code === usage);
    const selectedBudget = options.budgets.find((option) => option.code === budget);

    if (onSelection) {
      onSelection({
        usage,
        budget,
        usageLabel: labelFor(selectedUsage),
        budgetLabel: labelFor(selectedBudget),
      });
      return;
    }

    setSubmitting(true);
    setServerError("");
    try {
      const response = await postRequest(
        RECOMMEND_ENDPOINT,
        { usage, budget },
        "",
        false,
        { suppressErrorToast: true },
      );
      const data = response?.data;
      if (!data) throw new Error("empty recommendation response");

      onRecommend?.({
        items: Array.isArray(data.items) ? data.items : [],
        usage: data.usage,
        budget: data.budget,
        usageLabel: isArabic
          ? data.usageLabelAr || data.usageLabelEn
          : data.usageLabelEn || data.usageLabelAr,
        budgetLabel: isArabic
          ? data.budgetLabelAr || data.budgetLabelEn
          : data.budgetLabelEn || data.budgetLabelAr,
      });
    } catch (error) {
      const apiMessage =
        error?.response?.data?.error?.message ||
        Object.values(error?.response?.data?.error?.details || {})[0];
      setServerError(apiMessage || t("product_advisor_error"));
    } finally {
      setSubmitting(false);
    }
  }, [
    budget,
    isArabic,
    labelFor,
    onRecommend,
    onSelection,
    options.budgets,
    options.usages,
    t,
    usage,
  ]);

  useEffect(() => {
    if (!enabled || apiDisabled || !autoSubmit) return;
    if (autoSubmittedRef.current || !usage || !budget) return;
    autoSubmittedRef.current = true;
    submitSelection();
  }, [apiDisabled, autoSubmit, budget, enabled, submitSelection, usage]);

  if (!enabled || apiDisabled) return null;

  const handleSubmit = (event) => {
    event.preventDefault();
    submitSelection();
  };

  const sectionClass = embedded
    ? "w-full"
    : "mx-auto my-3 w-full max-w-4xl rounded-2xl border border-[#ecebf2] bg-white px-3 py-3 shadow-[0_8px_24px_rgba(32,29,64,0.05)] sm:px-4 sm:py-4";

  const formClass = embedded
    ? "mt-4 grid grid-cols-1 gap-3"
    : "mt-3 grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_auto] md:items-end";

  return (
    <section aria-labelledby="product-advisor-title" className={sectionClass}>
      <h2
        id="product-advisor-title"
        className="text-start text-lg font-bold leading-snug text-[#171735] sm:text-xl"
      >
        {t("product_advisor_title")}
      </h2>
      <p className="mt-0.5 hidden text-start text-xs leading-5 text-[#66667a] sm:block">
        {t("product_advisor_subtitle")}
      </p>

      <form onSubmit={handleSubmit} noValidate className={formClass}>
        <div>
          <label
            htmlFor="product-advisor-usage"
            className="mb-1 block text-start text-xs font-bold text-[#171735]"
          >
            {t("product_advisor_usage_label")}
          </label>
          <div className="relative">
            <select
              id="product-advisor-usage"
              value={usage}
              onChange={(event) => {
                setUsage(event.target.value);
                setErrors((current) => ({ ...current, usage: undefined }));
              }}
              aria-invalid={Boolean(errors.usage)}
              aria-describedby={errors.usage ? "product-advisor-usage-error" : undefined}
              className={`h-10 w-full appearance-none rounded-lg border bg-[#f4f4f9] px-3 pe-9 text-start text-sm font-medium text-[#171735] outline-none transition focus:border-[#CD4354] focus:ring-2 focus:ring-[#CD4354]/20 ${
                errors.usage ? "border-[#CD4354]" : "border-[#e4e3ec]"
              }`}
            >
              <option value="">{t("product_advisor_placeholder")}</option>
              {options.usages.map((option) => (
                <option key={option.code} value={option.code}>
                  {labelFor(option)}
                </option>
              ))}
            </select>
            <ChevronIcon />
          </div>
          {errors.usage ? (
            <p
              id="product-advisor-usage-error"
              role="alert"
              className="mt-1 text-start text-[11px] font-semibold text-[#CD4354]"
            >
              {errors.usage}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="product-advisor-budget"
            className="mb-1 block text-start text-xs font-bold text-[#171735]"
          >
            {t("product_advisor_budget_label")}
          </label>
          <div className="relative">
            <select
              id="product-advisor-budget"
              value={budget}
              onChange={(event) => {
                setBudget(event.target.value);
                setErrors((current) => ({ ...current, budget: undefined }));
              }}
              aria-invalid={Boolean(errors.budget)}
              aria-describedby={errors.budget ? "product-advisor-budget-error" : undefined}
              className={`h-10 w-full appearance-none rounded-lg border bg-[#f4f4f9] px-3 pe-9 text-start text-sm font-medium text-[#171735] outline-none transition focus:border-[#CD4354] focus:ring-2 focus:ring-[#CD4354]/20 ${
                errors.budget ? "border-[#CD4354]" : "border-[#e4e3ec]"
              }`}
            >
              <option value="">{t("product_advisor_placeholder")}</option>
              {options.budgets.map((option) => (
                <option key={option.code} value={option.code}>
                  {labelFor(option)}
                </option>
              ))}
            </select>
            <ChevronIcon />
          </div>
          {errors.budget ? (
            <p
              id="product-advisor-budget-error"
              role="alert"
              className="mt-1 text-start text-[11px] font-semibold text-[#CD4354]"
            >
              {errors.budget}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#CD4354] px-4 text-sm font-bold text-white transition hover:bg-[#b93b4a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#CD4354] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 md:w-auto md:px-6 md:text-base"
        >
          {submitting ? (
            <>
              <span
                aria-hidden="true"
                className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
              />
              {t("product_advisor_submitting")}
            </>
          ) : (
            t("product_advisor_submit")
          )}
        </button>

        {serverError ? (
          <p
            role="alert"
            className={`rounded-lg bg-[#fdf2f4] px-3 py-2 text-start text-xs font-semibold text-[#b42336] ${
              embedded ? "" : "md:col-span-3"
            }`}
          >
            {serverError}
          </p>
        ) : null}
      </form>
    </section>
  );
}
