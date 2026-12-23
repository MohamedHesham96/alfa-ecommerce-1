"use client";

import { useEffect, useMemo, useState } from "react";
import { FiMapPin, FiX } from "react-icons/fi";
import Select from "react-select";
import { toast } from "react-toastify";

import { useLanguage } from "../../../../context/LanguageContext";
import { useFeature } from "../../../../context/AppConfigContext";
import { getRequest, postRequest } from "../../../../utils/requestsUtils";
import DeliveryAreaSelect from "../../components/DeliveryAreaSelect";
import {
  findAreaById,
  shouldShowAreaSelector,
} from "../../components/deliveryAreas";
import { useGovernorateAreas } from "../../components/useGovernorateAreas";

const EMPTY_FORM = {
  label: "",
  address: "",
  governorateId: "",
  areaId: "",
  defaultAddress: true,
};

export default function AddAddressDialog({ onClose, onCreated }) {
  const { t, locale } = useLanguage();
  const areasEnabled = useFeature("shipping.areas.enabled");
  const [form, setForm] = useState(EMPTY_FORM);
  const [governorates, setGovernorates] = useState([]);
  const [saving, setSaving] = useState(false);

  const {
    areas,
    loading: areasLoading,
    error: areasError,
    reload: reloadAreas,
    loadedFor: areasLoadedFor,
  } = useGovernorateAreas(form.governorateId, areasEnabled);

  useEffect(() => {
    let active = true;
    getRequest("/api/public/governorates", { suppressErrorToast: true })
      .then((response) => {
        if (!active) return;
        const list = Array.isArray(response.data) ? response.data : [];
        setGovernorates(list);
      })
      .catch(() => {
        if (active) setGovernorates([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const governorateOptions = useMemo(
    () =>
      governorates.map((governorate) => ({
        value: governorate.governorateId,
        label:
          locale === "ar" ? governorate.nameAr : governorate.nameEn,
      })),
    [governorates, locale],
  );

  const selectedGovernorate = useMemo(
    () =>
      governorateOptions.find(
        (option) => String(option.value) === String(form.governorateId),
      ) || null,
    [governorateOptions, form.governorateId],
  );

  useEffect(() => {
    if (areasLoading || !form.areaId) return;
    if (areasLoadedFor !== String(form.governorateId)) return;
    if (!findAreaById(areas, form.areaId)) {
      setForm((previous) => ({ ...previous, areaId: "" }));
    }
  }, [areas, areasLoading, areasLoadedFor, form.areaId, form.governorateId]);

  const setField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!form.address.trim() || !form.governorateId) {
      toast.error(t("field_required"));
      return;
    }
    if (areasEnabled && areasLoading) {
      toast.error(t("loading_areas"));
      return;
    }
    if (areasEnabled && areasError) {
      toast.error(t("areas_load_error"));
      return;
    }
    if (areasEnabled && shouldShowAreaSelector(areas) && !form.areaId) {
      toast.error(t("area_required"));
      return;
    }

    const payload = {
      label: form.label.trim() || null,
      address: form.address.trim(),
      governorateId: Number(form.governorateId),
      areaId:
        areasEnabled && shouldShowAreaSelector(areas) && form.areaId
          ? Number(form.areaId)
          : null,
      defaultAddress: Boolean(form.defaultAddress),
    };

    setSaving(true);
    try {
      await postRequest("/api/users/addresses", payload, "", true);
      await onCreated?.();
      setSaving(false);
      onClose?.();
    } catch {
      // The shared request utility displays backend validation errors.
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-address-title"
    >
      <button
        type="button"
        aria-label={t("close")}
        onClick={() => {
          if (!saving) onClose?.();
        }}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />

      <div className="relative z-10 max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-start gap-3 border-b border-gray-100 px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fff5f6] text-[#CD4354]">
            <FiMapPin className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="add-address-title"
              className="text-lg font-bold text-gray-900"
            >
              {t("addNewAddress")}
            </h2>
            <p className="mt-1 text-xs leading-5 text-gray-500">
              {t("selectDeliveryAddress")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!saving) onClose?.();
            }}
            disabled={saving}
            aria-label={t("close")}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#CD4354]/40 disabled:opacity-50"
          >
            <FiX className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-gray-500">
                {t("addressLabel")}{" "}
                <span className="font-normal">
                  ({t("addressLabelOptional")})
                </span>
              </label>
              <input
                type="text"
                value={form.label}
                maxLength={100}
                placeholder={t("addressLabelPlaceholder")}
                onChange={(event) => setField("label", event.target.value)}
                className="rounded-lg border border-gray-300 bg-white p-2 text-sm outline-none focus:border-red-400"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-gray-500">
                {t("governorate")}
              </label>
              <div className="rounded-lg border border-gray-300 bg-white">
                <Select
                  inputId="checkout-add-address-governorate"
                  options={governorateOptions}
                  value={selectedGovernorate}
                  onChange={(option) =>
                    setForm((previous) => ({
                      ...previous,
                      governorateId: option?.value ?? "",
                      areaId: "",
                    }))
                  }
                  isSearchable={false}
                  isRtl={locale === "ar"}
                  placeholder={t("selectGovernorate")}
                  noOptionsMessage={() => t("no_data")}
                  styles={{
                    control: (provided) => ({
                      ...provided,
                      border: "none",
                      boxShadow: "none",
                      background: "transparent",
                      minHeight: "40px",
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
                    }),
                  }}
                />
              </div>
            </div>

            {areasEnabled && form.governorateId ? (
              <div className="sm:col-span-2">
                <DeliveryAreaSelect
                  id="checkout-add-address-area"
                  areas={areas}
                  value={form.areaId}
                  onChange={(areaId) => setField("areaId", areaId ?? "")}
                  loading={areasLoading}
                  error={areasError}
                  onRetry={reloadAreas}
                  disabled={saving}
                  required
                />
              </div>
            ) : null}

            <div className="flex flex-col gap-2 sm:col-span-2">
              <label className="text-xs font-semibold text-gray-500">
                {t("address")}
              </label>
              <input
                type="text"
                value={form.address}
                maxLength={500}
                onChange={(event) => setField("address", event.target.value)}
                className="rounded-lg border border-gray-300 bg-white p-2 text-sm outline-none focus:border-red-400"
                autoComplete="street-address"
              />
            </div>
          </div>

          <label className="mt-4 flex w-fit items-center gap-2 text-xs font-semibold text-gray-700">
            <input
              type="checkbox"
              checked={form.defaultAddress}
              onChange={(event) =>
                setField("defaultAddress", event.target.checked)
              }
              className="h-4 w-4 rounded border-gray-300 accent-red-600"
            />
            {t("setAsDefault")}
          </label>

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => {
                if (!saving) onClose?.();
              }}
              disabled={saving}
              className="rounded-full border border-gray-300 bg-white px-5 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-red-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
            >
              {saving ? t("saveChanges") : t("save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
