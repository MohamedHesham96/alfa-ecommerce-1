"use client";

import { ToastContainer } from "react-toastify";
import { useLanguage } from "../../context/LanguageContext";

// Mirror the toast placement for RTL: Arabic sits bottom-left, English
// bottom-right. Keep the content direction in sync with the page language.
const POSITION_BY_LOCALE = {
  ar: "bottom-left",
  en: "bottom-right",
};

export default function AppToastContainer() {
  const { locale } = useLanguage();
  const isRtl = locale === "ar";

  return (
    <ToastContainer
      position={POSITION_BY_LOCALE[locale] || POSITION_BY_LOCALE.ar}
      rtl={isRtl}
    />
  );
}
