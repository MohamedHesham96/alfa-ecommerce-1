"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FaCheckCircle, FaHeart, FaTimesCircle, FaUser } from "react-icons/fa";
import {
  FiAlertCircle,
  FiMapPin,
  FiSave,
  FiSend,
  FiShield,
  FiUser,
} from "react-icons/fi";
import { IoLocationSharp } from "react-icons/io5";
import { LuLoader } from "react-icons/lu";
import { MdEmail, MdLock, MdPhoneEnabled } from "react-icons/md";
import { PiSignOutBold } from "react-icons/pi";
import { RiShoppingBag4Fill } from "react-icons/ri";
import { TbTruckReturn } from "react-icons/tb";
import Select from "react-select";
import { toast } from "react-toastify";
import { useLanguage } from "../../../../context/LanguageContext";
import { useFeature } from "../../../../context/AppConfigContext";
import {
  getRequest,
  putRequest,
  logoutRequest,
} from "../../../../utils/requestsUtils";
import ResetPasswordForm from "./ResetPasswordForm";
import SavedAddresses from "./SavedAddresses";
import DeliveryAreaSelect from "../../components/DeliveryAreaSelect";
import {
  findAreaById,
  shouldShowAreaSelector,
} from "../../components/deliveryAreas";
import { useGovernorateAreas } from "../../components/useGovernorateAreas";

const inputClassName =
  "w-full rounded-lg border border-gray-200 bg-gray-50/70 px-2.5 py-1.5 text-xs text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-red-400 focus:bg-white focus:ring-2 focus:ring-red-100 sm:text-sm";

export default function Profile() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [governorateId, setGovernorateId] = useState("");
  const [governorate, setGovernorate] = useState("");
  const [areaId, setAreaId] = useState("");
  const [isActive, setIsActive] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingActivation, setIsSendingActivation] = useState(false);
  const navigate = useRouter();
  const { t, locale } = useLanguage();
  const wishlistEnabled = useFeature("features.wishlist.enabled");
  const multipleAddressesEnabled = useFeature("MULTIPLE_USER_ADDRESSES");
  const areasEnabled = useFeature("shipping.areas.enabled");
  const [governorates, setGovernorates] = useState([]);
  const [value, setValue] = useState();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const {
    areas,
    loading: areasLoading,
    error: areasError,
    reload: reloadAreas,
    loadedFor: areasLoadedFor,
  } = useGovernorateAreas(
    governorateId,
    areasEnabled && !multipleAddressesEnabled,
  );

  const displayName =
    `${firstName || ""} ${lastName || ""}`.trim() || username || "";
  const initials =
    `${firstName?.[0] || ""}${lastName?.[0] || ""}`
      .trim()
      .toUpperCase() ||
    username?.[0]?.toUpperCase() ||
    "U";

  const getUserData = useCallback(async () => {
    try {
      const responce = await getRequest("/api/users");
      const resData = responce.data;
      setFirstName(resData.firstName || "");
      setLastName(resData.lastName || "");
      setUsername(resData.username || "");
      setPhone(resData.phone || "");
      setAddress(resData.address || "");
      setEmail(resData.email || "");
      setIsActive(Boolean(resData.active));
      setGovernorateId(resData.governorate?.governorateId ?? "");
      setGovernorate(
        resData.governorate
          ? locale === "ar"
            ? resData.governorate.nameAr
            : resData.governorate.nameEn
          : "",
      );
      setAreaId(resData.areaId ?? resData.area?.areaId ?? "");
    } catch (error) {
      // Profile load errors are handled by the shared request utility.
    } finally {
      setIsLoading(false);
    }
  }, [locale]);

  const updateProfile = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    if (areasEnabled && !multipleAddressesEnabled && areasLoading) {
      toast.error(t("loading_areas"));
      return;
    }
    if (areasEnabled && !multipleAddressesEnabled && areasError) {
      toast.error(t("areas_load_error"));
      return;
    }
    if (
      areasEnabled &&
      !multipleAddressesEnabled &&
      shouldShowAreaSelector(areas) &&
      !areaId
    ) {
      toast.error(t("area_required"));
      return;
    }
    setIsSaving(true);
    try {
      await putRequest(
        `/api/users`,
        {
          username: username,
          firstName: firstName,
          lastName: lastName,
          phone: phone,
          address: address,
          governorateId: value
            ? value.value
            : governorateId
              ? Number(governorateId)
              : null,
          areaId:
            areasEnabled &&
            !multipleAddressesEnabled &&
            shouldShowAreaSelector(areas) &&
            areaId
              ? Number(areaId)
              : null,
        },
        t("message"),
      );
      await getUserData();
    } catch (err) {
      // Error toast is handled by the shared request utility.
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendActivationEmail = async () => {
    if (!email || isSendingActivation) return;
    setIsSendingActivation(true);
    try {
      const response = await getRequest(
        `/api/auth/active-email/${encodeURIComponent(email)}`,
      );
      toast.success(response?.message || t("activationEmailSent"));
    } catch (error) {
      const message =
        error?.response?.data?.error?.message ||
        error?.response?.data?.message ||
        t("activationEmailError");
      toast.error(message);
    } finally {
      setIsSendingActivation(false);
    }
  };

  const getGovernorate = useCallback(async () => {
    try {
      const res = await getRequest("/api/public/governorates");
      const data = Array.isArray(res?.data) ? res.data : [];

      const formatted = data.map((item) => ({
        value: item.governorateId,
        label: locale === "ar" ? item.nameAr : item.nameEn,
      }));

      setGovernorates(formatted);
    } catch (error) {
      console.error("Error loading governorates:", error);
    }
  }, [locale]);

  useEffect(() => {
    // Load the options even when the customer has no governorate yet (for
    // example a fresh signup without a saved/legacy address).
    getGovernorate();
  }, [getGovernorate]);

  useEffect(() => {
    if (!governorateId) {
      setValue(undefined);
      return;
    }
    const selectedGovernorate = governorates.find(
      (item) => String(item.value) === String(governorateId),
    );
    if (selectedGovernorate) {
      setValue(selectedGovernorate);
    }
  }, [governorates, governorateId]);

  useEffect(() => {
    if (!areasEnabled || multipleAddressesEnabled || areasLoading) return;
    if (areasLoadedFor !== String(governorateId)) return;
    if (areaId && !findAreaById(areas, areaId)) {
      setAreaId("");
    }
  }, [
    areas,
    areasLoading,
    areasLoadedFor,
    areasEnabled,
    multipleAddressesEnabled,
    areaId,
    governorateId,
  ]);

  useEffect(() => {
    getUserData();
  }, [getUserData]);

  const navItemClass =
    "group flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-gray-600 transition hover:bg-red-50 hover:text-red-600 sm:text-sm";
  const navIconClass =
    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-50 text-sm text-gray-500 transition group-hover:bg-red-100 group-hover:text-red-600";

  return (
    <div className="min-h-screen bg-[#fafafa] px-3 py-3 sm:px-4 sm:py-4 lg:px-6 lg:py-5">
      <ResetPasswordForm
        isFormOpen={isFormOpen}
        setIsFormOpen={setIsFormOpen}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:gap-4">
        {/* Sidebar */}
        <aside className="w-full lg:sticky lg:top-3 lg:w-[30%] xl:w-[27%]">
          <div className="rounded-2xl border border-gray-100 bg-white p-3.5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] sm:p-4">
            <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-red-600 to-red-500 text-sm font-bold text-white shadow-md shadow-red-600/20">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-gray-900 sm:text-sm">
                  {displayName || t("personalAccount")}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-gray-500">
                  {email}
                </p>
              </div>
            </div>

            <nav className="mt-3 flex flex-col gap-0.5">
              <div className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-red-600 to-red-500 px-2 py-1.5 text-xs font-semibold text-white shadow-md shadow-red-600/20 sm:text-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm">
                  <FaUser />
                </span>
                <span>{t("personalAccount")}</span>
              </div>

              <Link href="/user/ordershistory" className={navItemClass}>
                <span className={navIconClass}>
                  <RiShoppingBag4Fill />
                </span>
                <span>{t("orderHistory")}</span>
              </Link>

              <Link href="/user/returnorders" className={navItemClass}>
                <span className={navIconClass}>
                  <TbTruckReturn />
                </span>
                <span>{t("returns")}</span>
              </Link>

              {wishlistEnabled ? (
                <Link href="/user/wishlist" className={navItemClass}>
                  <span className={navIconClass}>
                    <FaHeart />
                  </span>
                  <span>{t("wishlist")}</span>
                </Link>
              ) : null}
            </nav>

            <hr className="my-3 border-gray-100" />

            <button
              type="button"
              onClick={async () => {
                await logoutRequest();
                localStorage.setItem("id", "");
                localStorage.setItem("accessToken", "");
                localStorage.setItem("refreshToken", "");
                localStorage.setItem("firstName", "");
                localStorage.setItem("role", "");
                localStorage.setItem("systemSettingsAccess", "false");
                navigate.push("/");
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-xs font-semibold text-red-600 transition hover:bg-red-50 sm:text-sm"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-50 text-sm text-red-600">
                <PiSignOutBold />
              </span>
              <span>{t("logout")}</span>
            </button>
          </div>
        </aside>

        {/* Main content */}
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {/* Profile summary */}
          <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
            <div className="bg-gradient-to-br from-red-50/80 via-white to-white p-3.5 sm:p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-red-600 to-red-500 text-lg font-bold text-white shadow-lg shadow-red-600/20 ${
                      !isLoading && isActive !== null
                        ? isActive
                          ? "ring-2 ring-emerald-200 ring-offset-2"
                          : "ring-2 ring-red-200 ring-offset-2"
                        : ""
                    }`}
                  >
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <h1 className="truncate text-lg font-bold text-gray-900 sm:text-xl">
                      {displayName}
                    </h1>
                    <p className="mt-0.5 break-all text-xs text-gray-500 sm:text-sm">
                      {email}
                    </p>
                    {!isLoading && (
                      <p className="mt-1 text-[11px] leading-4 text-gray-500">
                        {t("profileSubtitle")}
                      </p>
                    )}
                  </div>
                </div>

                {!isLoading && isActive !== null ? (
                  <div
                    className={`flex w-full shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 shadow-sm sm:w-auto ${
                      isActive
                        ? "border-emerald-200 bg-emerald-50/90"
                        : "border-red-200 bg-red-50/90"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                        isActive ? "bg-emerald-100" : "bg-red-100"
                      }`}
                    >
                      {isActive ? (
                        <FaCheckCircle
                          className="h-6 w-6 text-emerald-600"
                          aria-hidden="true"
                        />
                      ) : (
                        <FaTimesCircle
                          className="h-6 w-6 text-red-600"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-col leading-tight">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wide ${
                          isActive ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {t("accountStatus")}
                      </span>
                      <span
                        className={`mt-0.5 whitespace-nowrap text-sm font-extrabold ${
                          isActive ? "text-emerald-800" : "text-red-800"
                        }`}
                      >
                        {isActive
                          ? t("accountActive")
                          : t("accountInactive")}
                      </span>
                    </span>
                  </div>
                ) : null}
              </div>

              {!isLoading && isActive === false ? (
                <div className="mt-3 flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50/70 p-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-100 text-sm text-red-600">
                      <FiAlertCircle />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-red-900 sm:text-sm">
                        {t("activationRequiredTitle")}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-4 text-red-700">
                        {t("activationRequiredDescription")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSendActivationEmail}
                    disabled={isSendingActivation || !email}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm shadow-red-600/20 transition hover:bg-red-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 sm:text-xs"
                  >
                    {isSendingActivation ? (
                      <LuLoader className="animate-spin" aria-hidden="true" />
                    ) : (
                      <FiSend aria-hidden="true" />
                    )}
                    {isSendingActivation
                      ? t("sendingActivationEmail")
                      : t("sendActivationEmail")}
                  </button>
                </div>
              ) : null}
            </div>

            <div className="border-t border-gray-100 p-3.5 sm:p-4">
              <div className="mb-2 flex items-center gap-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-50 text-[10px] text-red-600">
                  <FiShield aria-hidden="true" />
                </span>
                <h2 className="text-xs font-bold text-gray-900 sm:text-sm">
                  {t("contactInformation")}
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="flex min-w-0 items-start gap-2 rounded-xl border border-gray-100 bg-gray-50/70 p-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-sm text-red-600 shadow-sm">
                    <MdEmail />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">
                      {t("email")}
                    </p>
                    <p className="mt-0.5 break-all text-xs font-semibold text-gray-800 sm:text-sm">
                      {email || "-"}
                    </p>
                  </div>
                </div>

                <div className="flex min-w-0 items-start gap-2 rounded-xl border border-gray-100 bg-gray-50/70 p-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-sm text-red-600 shadow-sm">
                    <MdPhoneEnabled />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">
                      {t("phoneNumber")}
                    </p>
                    <p className="mt-0.5 break-all text-xs font-semibold text-gray-800 sm:text-sm">
                      {phone || "-"}
                    </p>
                  </div>
                </div>

                <div className="flex min-w-0 items-start gap-2 rounded-xl border border-gray-100 bg-gray-50/70 p-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-sm text-red-600 shadow-sm">
                    <FiMapPin />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">
                      {t("governorate")}
                    </p>
                    <p className="mt-0.5 break-all text-xs font-semibold text-gray-800 sm:text-sm">
                      {governorate || "-"}
                    </p>
                  </div>
                </div>

                <div className="flex min-w-0 items-start gap-2 rounded-xl border border-gray-100 bg-gray-50/70 p-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-sm text-red-600 shadow-sm">
                    <IoLocationSharp />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">
                      {t("address")}
                    </p>
                    <p className="mt-0.5 break-words text-xs font-semibold text-gray-800 sm:text-sm">
                      {address || "-"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Edit personal information */}
          <section className="w-full rounded-2xl border border-gray-100 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
            <div className="flex flex-wrap items-start justify-between gap-2 p-3.5 sm:p-4">
              <div className="flex items-start gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-50 text-sm text-red-600">
                  <FiUser aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    {t("editPersonalInfo")}
                  </h2>
                  <p className="mt-0.5 text-[11px] leading-4 text-gray-500">
                    {t("personalInfoDescription")}
                  </p>
                </div>
              </div>
            </div>
            <hr className="border-gray-100" />

            <form className="p-3.5 sm:p-4" onSubmit={updateProfile}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-600">
                    {t("firstName")}
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    className={inputClassName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-600">
                    {t("lastName")}
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    className={inputClassName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-600">
                    {t("username")}
                  </label>
                  <input
                    type="text"
                    value={username}
                    className={inputClassName}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-600">
                    {t("phoneNumber")}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    className={inputClassName}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>

                {!multipleAddressesEnabled ? (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-gray-600">
                        {t("governorate")}
                      </label>
                      <div className="rounded-lg border border-gray-200 bg-gray-50/70">
                        <Select
                          options={governorates}
                          value={value}
                          onChange={(option) => {
                            setValue(option);
                            setGovernorateId(option?.value ?? "");
                            // Never carry an area across governorates.
                            setAreaId("");
                          }}
                          isSearchable={false}
                          placeholder=""
                          styles={{
                            control: (provided) => ({
                              ...provided,
                              border: "none",
                              boxShadow: "none",
                              background: "transparent",
                              fontWeight: "600",
                              minHeight: "34px",
                              width: "100%",
                            }),
                            valueContainer: (provided) => ({
                              ...provided,
                              paddingLeft: 10,
                              paddingRight: 10,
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
                    </div>

                    {!multipleAddressesEnabled &&
                    areasEnabled &&
                    governorateId ? (
                      <div className="flex flex-col gap-1.5">
                        <DeliveryAreaSelect
                          id="profile-area"
                          areas={areas}
                          value={areaId}
                          onChange={(nextAreaId) => setAreaId(nextAreaId ?? "")}
                          loading={areasLoading}
                          error={areasError}
                          onRetry={reloadAreas}
                          required
                        />
                      </div>
                    ) : null}

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-gray-600">
                        {t("address")}
                      </label>
                      <input
                        type="text"
                        value={address}
                        className={inputClassName}
                        onChange={(e) => setAddress(e.target.value)}
                      />
                    </div>
                  </>
                ) : null}
              </div>

              <div className="mt-4 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-red-600/20 transition hover:bg-red-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
                >
                  {isSaving ? (
                    <LuLoader className="animate-spin" aria-hidden="true" />
                  ) : (
                    <FiSave aria-hidden="true" />
                  )}
                  {isSaving ? t("saving") : t("saveChanges")}
                </button>
              </div>
            </form>
          </section>

          {multipleAddressesEnabled ? (
            <SavedAddresses onChanged={getUserData} />
          ) : null}

          {/* Password */}
          <section className="w-full rounded-2xl border border-gray-100 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 sm:p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-50 text-sm text-red-600">
                  <MdLock />
                </span>
                <div>
                  <p className="text-sm font-bold text-gray-900">{t("password")}</p>
                  <p className="mt-0.5 text-[11px] leading-4 text-gray-500">
                    {t("passwordSecurityDescription")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-semibold text-red-600 transition hover:bg-red-100 sm:text-xs"
                onClick={() => {
                  setIsFormOpen(true);
                }}
              >
                {t("updatePassword")}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
