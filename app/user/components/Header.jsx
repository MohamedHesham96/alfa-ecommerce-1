"use client";
import { useLanguage } from "../../../context/LanguageContext";
import { useFeature } from "../../../context/AppConfigContext";
import { MdLanguage, MdOutlineShoppingCart } from "react-icons/md";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { getRequest, postRequest, deleteRequest, logoutRequest } from "../../../utils/requestsUtils";
import { decodeSearchInput } from "../../../utils/functions";
import { isAdminSession, useAuthRole } from "../../../utils/authRole";
import { toast } from "react-toastify";
import { useRefresh } from "../../../context/refreshContext";
import { useMenuOpen } from "../../../context/MenuOpenContext";
import { PiListBold, PiMagnifyingGlassBold, PiPackage, PiUser } from "react-icons/pi";
import CartDrawer from "./CartDrawer";
import HeaderAccountChip from "./HeaderAccountChip";
import AuthModal from "../../components/auth/AuthModal";
import { useCartDrawerOpen } from "../../../context/CartDrawerOpenContext";
// import { useCartDrawerOpen } from "../../../context/CartDrawerOpenContext";

// The auth forms (and their react-select dependency) are only needed after
// the user opens the modal. Loading them lazily keeps ~30 KB of unused
// JavaScript out of the initial homepage bundle.
const SignIn_Form = dynamic(() => import("../../components/SignIn_Form"), {
  ssr: false,
  loading: () => <div className="p-8 text-center text-sm text-gray-500">...</div>,
});

const SignUp_Form = dynamic(() => import("../../components/SignUp_Form"), {
  ssr: false,
  loading: () => <div className="p-8 text-center text-sm text-gray-500">...</div>,
});

function CustomerBarLink({ href, icon, label }) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="group inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 text-[13px] font-semibold text-white/85 transition duration-200 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-white transition-colors duration-200 group-hover:bg-[#d63b4d]">
        {icon}
      </span>
      <span>{label}</span>
    </Link>
  );
}

export default function Header() {
  const { t } = useLanguage();
  const navigate = useRouter();
  const [netTotal, setNetTotal] = useState(0);
  const [shippingCost, setShippingCost] = useState(0);
  const [totalDiscount, setTotalDiscount] = useState(0);
  const [searchInput, setSearchInput] = useState();
  const { locale, setLocale } = useLanguage();
  const [username, setUsername] = useState();
  const [itemNum, setItemNum] = useState(0);
  const [itemLineCount, setItemLineCount] = useState(0);
  const [cartItems, setCartItems] = useState([]);
  const { isCartOpen, setIsCartOpen } = useCartDrawerOpen();
  const { toggleMenu } = useMenuOpen();
  const { refreshKey } = useRefresh();
  const wishlistEnabled = useFeature("features.wishlist.enabled");
  const multipleAddressesEnabled = useFeature("MULTIPLE_USER_ADDRESSES");
  const [defaultAddress, setDefaultAddress] = useState(null);
  const [showSignUp, setShowSignUp] = useState(false);
  const [showSignin, setShowSignIn] = useState(false);
  const [openForm, setOpenForm] = useState(false);
  const {
    isAdmin,
    ready: roleReady,
    hasSession,
  } = useAuthRole();

  const handleLogout = async () => {
    try {
      await logoutRequest();
    } finally {
      navigate.replace("/");
    }
  };

  const closeAuthModal = () => {
    setOpenForm(false);
    setShowSignIn(false);
    setShowSignUp(false);
  };

  const userId =
    typeof window !== "undefined" ? localStorage.getItem("id") : "";
  const changeLanguage = async (newLang) => {
    const validLangs = ["ar", "en"];

    if (!validLangs.includes(newLang)) return;
    setLocale(newLang);
    localStorage.setItem("lang", newLang);

    // Language is a local preference for guests; only persist it server-side
    // when there is an authenticated session.
    if (!localStorage.getItem("id")) return;

    try {
      await postRequest(`/api/users/language/${newLang}`, "", "");
    } catch (err) {
      console.error("Failed to update language", err);
    }
  };
  const getProductInCart = useCallback(async () => {
    try {
      if (!roleReady) return;
      // Read the role synchronously as well: the component may re-render with
      // the freshly stored admin id before useAuthRole's state catches up,
      // which used to fire customer-only cart requests right after login.
      if (isAdmin || isAdminSession()) {
        setNetTotal(0);
        setItemNum(0);
        setItemLineCount(0);
        setCartItems([]);
        setShippingCost(0);
        setTotalDiscount(0);
        return;
      }
      if (userId) {
        const res = await getRequest(`/api/shopCarts`);
        const resData = res.data ?? {};
        const itemLines = Array.isArray(resData.itemLines)
          ? resData.itemLines
          : [];
        const hasLines = itemLines.length > 0;
        // Never display a shipping fee or total for an empty cart, even if
        // an older API response still contains one.
        setNetTotal(hasLines ? Number(resData.netTotal) || 0 : 0);
        // The badge shows total pieces, while the label under the total keeps
        // showing the number of distinct cart lines.
        setItemNum(
          itemLines.reduce(
            (total, line) => total + (Number(line.quantity) || 0),
            0,
          ),
        );
        setItemLineCount(itemLines.length);
        setCartItems(itemLines);
        setShippingCost(hasLines ? Number(resData.shippingCost) || 0 : 0);
        setTotalDiscount(hasLines ? Number(resData.totalDiscount) || 0 : 0);
      } else {
        const cart = JSON.parse(localStorage.getItem("cart") || "[]");
        setItemNum(
          cart.reduce(
            (total, item) => total + (Number(item.quantity) || 0),
            0,
          ),
        );
        setItemLineCount(cart.length);
        if (cart.length) {
          const items = await Promise.all(
            cart.map(async (item) => {
              const res = await getRequest(`/api/public/items/${item.id}`);
              return {
                ...res.data,
                quantity: item.quantity,
              };
            }),
          );
          setCartItems(items);
          const total = items.reduce((acc, item) => {
            const price = Number(item.price) || 0;
            return acc + price * Number(item.quantity || 0);
          }, 0);
          setNetTotal(total);
          setTotalDiscount(
            items.reduce((acc, item) => {
              const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
              const oldUnitPrice = Number(item.oldUnitPrice ?? item.oldPrice ?? 0);
              const discount = Math.max(oldUnitPrice - unitPrice, 0);
              return acc + discount * Number(item.quantity || 0);
            }, 0),
          );
        } else {
          setCartItems([]);
          setNetTotal(0);
          setTotalDiscount(0);
        }
      }
    } catch (err) {
      console.error("Failed to get product in cart", err);
    }
  }, [userId, isAdmin, roleReady]);
  const deleteItemFormCart = async (itemLineId, productID) => {
    try {
      if (isAdmin || isAdminSession()) {
        toast.info(t("adminActionUnavailable"));
        return;
      }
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
  };
  const changeQuantity = async (itemLineId, itemId, newQuantity) => {
    try {
      if (isAdmin || isAdminSession()) {
        toast.info(t("adminActionUnavailable"));
        return;
      }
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
      return;
    }
    getProductInCart();
  };
  useEffect(() => {
    getProductInCart();
  }, [getProductInCart, refreshKey]);
  useEffect(() => {
    if (!roleReady) return;

    // The header renders before the first client auth sync; read the stored
    // profile again whenever the session changes so signing in/out updates
    // the account chip without a full page reload.
    setUsername(hasSession ? localStorage.getItem("firstName") || "" : "");
  }, [roleReady, hasSession]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.pathname.includes("search")) {
      const lastPort = window.location.pathname.split("/").filter(Boolean).pop();
      setSearchInput(decodeSearchInput(lastPort));
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadDefaultAddress = async () => {
      if (!roleReady || !hasSession || isAdmin || !userId) {
        setDefaultAddress(null);
        return;
      }

      try {
        if (multipleAddressesEnabled) {
          const response = await getRequest("/api/users/addresses", {
            suppressErrorToast: true,
          });
          const addresses = Array.isArray(response?.data)
            ? response.data
            : [];
          const preferred =
            addresses.find((address) => address.defaultAddress) ||
            addresses[0] ||
            null;
          if (active) setDefaultAddress(preferred);
        } else {
          const response = await getRequest("/api/users", {
            suppressErrorToast: true,
          });
          const user = response?.data;
          if (active) {
            setDefaultAddress(
              user?.address
                ? {
                    address: user.address,
                    governorate: user.governorate,
                    area: user.area,
                  }
                : null,
            );
          }
        }
      } catch {
        if (active) setDefaultAddress(null);
      }
    };

    loadDefaultAddress();

    return () => {
      active = false;
    };
  }, [roleReady, hasSession, isAdmin, userId, multipleAddressesEnabled]);

  const cartNetTotal = itemLineCount > 0 ? netTotal : 0;
  const formattedNetTotal = `${cartNetTotal.toLocaleString("en-US")} ${t("currency")}`;
  const cartCountLabel = `${itemLineCount.toLocaleString("en-US")} ${
    itemLineCount === 1 ? t("cart_item_singular") : t("cart_item_plural")
  }`;
  const defaultAddressDetails =
    defaultAddress?.address || defaultAddress?.label || "";
  const defaultAddressGovernorate = defaultAddress
    ? locale === "ar"
      ? defaultAddress.governorate?.nameAr
      : defaultAddress.governorate?.nameEn ||
        defaultAddress.governorate?.nameAr
    : "";
  const defaultAddressArea = defaultAddress
    ? locale === "ar"
      ? defaultAddress.area?.nameAr
      : defaultAddress.area?.nameEn || defaultAddress.area?.nameAr
    : "";
  // The chip shows the actual street/address details and the governorate.
  // The saved address label (for example "Home") is intentionally omitted.
  const defaultAddressTitle = [
    defaultAddress?.address,
    defaultAddressArea,
    defaultAddressGovernorate,
  ]
    .filter(Boolean)
    .join(" - ");

  return (
    <header className="bg-[#0d0625] pt-[env(safe-area-inset-top)]">
      <div className="md:flex xs:hidden gap-2 flex-wrap gap-y-1 items-center text-white px-2 py-1 text-xs w-full justify-between">
        <div className="flex flex-wrap justify-start items-center gap-2">
          <Link
            href={"/user/about"}
            prefetch={false}
            className="hover:text-gray-100"
          >
            {t("about_us")}
          </Link>
          <hr
            className="w-[1px] h-4 border-0  bg-gray-300"
          />
          <Link prefetch={false}
            href={"/#footer"}
            className="hover:text-gray-100"
          >
            {t("contact_us")}
          </Link>
          <hr
            className="w-[1px] h-4 border-0  bg-gray-300"
          />
          {isAdmin ? (
            <Link
              href={"/admin/Dashboard"}
              prefetch={false}
              className="font-semibold text-red-300 hover:text-white"
            >
              {t("dashboard")}{" "}
            </Link>
          ) : (
            <Link
              href={"/user/ordershistory"}
              prefetch={false}
              className="hover:text-gray-100"
            >
              {t("orders")}{" "}
            </Link>
          )}
        </div>
        <div className="flex flex-wrap justify-start items-center gap-2">
          {isAdmin ? null : (
            <>
              <Link
                href={"/user/returnorders"}
                prefetch={false}
                className="hover:text-gray-1000"
              >
                {t("returns")}{" "}
              </Link><hr
                className="w-[1px] h-4 border-0  bg-gray-300"
              />
            </>
          )}
          <Link
            href={"/user/about#Guarantee_Policy"}
            prefetch={false}
            className="hover:text-gray-100"
          >
            {t("Guarantee_Policy")}
          </Link><hr
            className="w-[1px] h-4 border-0  bg-gray-300"
          />
          <Link
            href={"/user/about#Return_Policy"}
            prefetch={false}
            className="hover:text-gray-100"
          >
            {t("Return_Policy")}
          </Link>
        </div>

      </div>
      <hr
        className="h-px border-0 bg-gray-600"
      />
      <div className="w-full flex items-center px-3 py-2.5 justify-between flex-wrap gap-y-2 min-w-0 sm:px-5 lg:gap-3">
        <button onClick={toggleMenu} aria-label={t("open_menu")} className="shrink-0 text-white text-3xl xs:block lg:hidden">
          <PiListBold />
        </button>
        <div className="flex min-w-0 items-center gap-2 lg:flex-1 lg:gap-3">
          <Link prefetch={false} href="/" className="flex shrink-0 justify-center items-center ">

            <span className="relative h-10 w-10 sm:h-12 sm:w-12">
              <Image
                src="/Images/logo.png"
                alt={t("logo_alt")}
                fill
                sizes="48px"
                quality={75}
                className="object-contain"
              />
            </span>
            <div className="cursor-pointer min-w-0">
              <span className="whitespace-nowrap text-lg text-white font-bold sm:text-2xl lg:text-3xl">
                {t("alfa_group")}
              </span>
            </div>

          </Link>

          <div
            className="lg:flex xs:hidden items-center justify-start overflow-hidden border border-white/25 bg-white/15 shadow-[0_8px_24px_-16px_rgba(0,0,0,0.65)] backdrop-blur-md min-w-0 flex-1 max-w-[760px] h-[50px] rounded-full p-0 transition-colors focus-within:border-[#E76E7D]/70 focus-within:bg-white/20 focus-within:shadow-[0_0_0_3px_rgba(231,110,125,0.18)]"
          >
            <button
              className="flex h-full w-14 shrink-0 items-center justify-center border-e border-white/15 bg-[radial-gradient(circle_at_30%_25%,#ff8b98_0%,#d63b4d_48%,#a91d35_100%)] text-white transition duration-200 hover:brightness-110 active:brightness-95 focus:outline-none focus-visible:brightness-110 lg:w-16"
              aria-label={t("search")}
              onClick={() => {
                searchInput
                  ? navigate.push("/user/search/" + encodeURIComponent(searchInput))
                  : navigate.push("/");
              }}
            >
              <PiMagnifyingGlassBold
                className="h-6 w-6 drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)] lg:h-7 lg:w-7"
                aria-hidden="true"
              />
            </button>
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  searchInput
                    ? navigate.push("/user/search/" + encodeURIComponent(searchInput))
                    : navigate.push("/");
                }
              }}
              placeholder={t("search_placeholder")}
              type="search"
              enterKeyHint="search"
              className="h-full min-w-0 flex-1 bg-transparent px-4 text-sm font-medium text-white outline-none placeholder:text-sm placeholder:text-white/75 lg:text-[15px]"
            />
          </div>
        </div>

        <div className="flex items-center gap-1 text-white lg:h-[50px] lg:gap-0 lg:rounded-full lg:border lg:border-white/10 lg:bg-white/5 lg:p-1 lg:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.45)]">
          <div className="hidden min-w-0 lg:flex">
            <HeaderAccountChip
              isAdmin={isAdmin}
              hasSession={hasSession}
              username={username}
              wishlistEnabled={wishlistEnabled}
              addressLabel={defaultAddressDetails}
              addressMeta={defaultAddressGovernorate}
              addressTitle={defaultAddressTitle}
              onLogout={handleLogout}
              onClick={() => {
                if (isAdmin) {
                  navigate.push("/admin/Dashboard");
                } else if (userId) {
                  navigate.push("/user/profile");
                } else {
                  setShowSignUp(false);
                  setShowSignIn(true);
                  setOpenForm(true);
                }
              }}
            />
          </div>

          <span
            className="hidden h-7 w-px shrink-0 bg-white/15 lg:block"
            aria-hidden="true"
          />

          <div className="flex items-center gap-1 text-white lg:gap-1">
            {!isAdmin && userId ? (
              <>
                <nav className="hidden items-center lg:flex">
                  <CustomerBarLink
                    href="/user/ordershistory"
                    icon={<PiPackage className="h-4 w-4" />}
                    label={t("orders")}
                  />
                </nav>
                <span
                  className="hidden h-7 w-px shrink-0 bg-white/15 lg:block"
                  aria-hidden="true"
                />
              </>
            ) : null}
            <button
              type="button"
              aria-label={t("change_language")}
              title={t("change_language")}
              onClick={() => {
                const newLocale = locale === "ar" ? "en" : "ar";
                setLocale(newLocale);
                changeLanguage(newLocale);
              }}
              className="group flex h-9 w-9 shrink-0 items-center justify-center gap-1 rounded-full px-0 text-white/90 transition-colors duration-200 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 lg:h-10 lg:w-auto lg:px-1.5"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors duration-200 group-hover:bg-[#d63b4d]">
                <MdLanguage className="h-4 w-4" aria-hidden="true" />
              </span>
              <span
                className="hidden pe-1 text-[11px] font-bold uppercase tracking-wide text-white/75 lg:inline"
                dir="ltr"
              >
                {locale === "ar" ? "AR" : "EN"}
              </span>
            </button>
            <span
              className="hidden h-7 w-px shrink-0 bg-white/15 lg:block"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => {
                if (isAdmin || isAdminSession()) {
                  toast.info(t("adminActionUnavailable"));
                  return;
                }
                setIsCartOpen(true);
              }}
              aria-disabled={isAdmin}
              aria-label={
                isAdmin
                  ? t("adminActionUnavailable")
                  : `${t("cart")}: ${cartCountLabel} - ${formattedNetTotal}`
              }
              title={isAdmin ? t("adminActionUnavailable") : undefined}
              className={`group hidden items-center gap-2 rounded-full py-0 ps-1 pe-2 text-start transition duration-200 lg:flex ${
                isAdmin
                  ? "cursor-not-allowed opacity-60"
                  : "cursor-pointer hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              }`}
            >
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 transition-colors duration-200 group-hover:bg-white/15">
                <MdOutlineShoppingCart className="h-6 w-6" aria-hidden="true" />
                {!isAdmin && itemNum > 0 ? (
                  <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e14a5c] px-1 text-[11px] font-bold leading-none text-white ring-2 ring-[#0d0625]">
                    {itemNum > 99 ? "99+" : itemNum}
                  </span>
                ) : null}
              </span>

              <span aria-hidden="true" className="h-8 w-px shrink-0 bg-white/15" />

              <span className="flex min-w-[5rem] flex-col items-start gap-0.5 whitespace-nowrap pe-1 leading-tight">
                <span className="text-[15px] font-bold tabular-nums text-[#E76E7D]">
                  {isAdmin ? t("admin") : formattedNetTotal}
                </span>
                <span className="text-xs font-medium tabular-nums text-white/65">
                  {isAdmin ? t("dashboard") : cartCountLabel}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isAdmin || isAdminSession()) {
                  toast.info(t("adminActionUnavailable"));
                  return;
                }
                setIsCartOpen(true);
              }}
              aria-disabled={isAdmin}
              aria-label={
                isAdmin
                  ? t("adminActionUnavailable")
                  : `${t("cart")}: ${cartCountLabel} - ${formattedNetTotal}`
              }
              title={isAdmin ? t("adminActionUnavailable") : undefined}
              className={`xs:flex lg:hidden shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/5 py-0.5 ps-0.5 pe-1.5 text-white transition ${
                isAdmin
                  ? "cursor-not-allowed opacity-60"
                  : "hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              }`}
            >
              <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10">
                <MdOutlineShoppingCart className="h-5 w-5" aria-hidden="true" />
                {!isAdmin && itemNum > 0 ? (
                  <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e14a5c] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[#0d0625]">
                    {itemNum > 99 ? "99+" : itemNum}
                  </span>
                ) : null}
              </span>
              <span className="flex min-w-0 flex-col items-start leading-tight whitespace-nowrap">
                <span className="text-[11px] font-bold tabular-nums text-[#E76E7D]">
                  {isAdmin ? t("dashboard") : formattedNetTotal}
                </span>
                <span className="text-[9px] font-medium tabular-nums text-white/65">
                  {isAdmin ? t("admin") : cartCountLabel}
                </span>
              </span>
            </button>

            <button
              type="button"
              aria-label={
                isAdmin
                  ? t("dashboard")
                  : hasSession
                    ? t("personalAccount")
                    : t("login") + " / " + t("register")
              }
              className="xs:flex lg:hidden shrink-0 items-center gap-1 rounded p-1 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              onClick={() => {
                if (isAdmin) {
                  navigate.push("/admin/Dashboard");
                } else if (userId) {
                  navigate.push("/user/profile");
                } else {
                  setShowSignUp(false);
                  setShowSignIn(true);
                  setOpenForm(true);
                }
              }}
            >
              <span className="w-8 h-8">
                <PiUser className="w-full h-full" aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
      </div>
      <div className="relative mx-4 mb-5 flex h-10 items-center justify-start overflow-hidden rounded-full border border-white/25 bg-white/15 p-0 shadow-[0_8px_24px_-16px_rgba(0,0,0,0.65)] backdrop-blur-md transition-colors focus-within:border-[#E76E7D]/70 focus-within:bg-white/20 focus-within:shadow-[0_0_0_3px_rgba(231,110,125,0.18)] sm:mx-6 lg:hidden">
        <button
          className="flex h-full w-14 shrink-0 items-center justify-center border-e border-white/15 bg-[radial-gradient(circle_at_30%_25%,#ff8b98_0%,#d63b4d_48%,#a91d35_100%)] text-white transition duration-200 hover:brightness-110 active:brightness-95 focus:outline-none focus-visible:brightness-110"
          aria-label={t("search")}
          onClick={() => {
            searchInput
              ? navigate.push("/user/search/" + encodeURIComponent(searchInput))
              : navigate.push("/");
          }}
        >
          <PiMagnifyingGlassBold
            className="h-6 w-6 drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]"
            aria-hidden="true"
          />
        </button>
        <input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              searchInput
                ? navigate.push("/user/search/" + encodeURIComponent(searchInput))
                : navigate.push("/");
            }
          }}
          placeholder={t("search_placeholder")}
          type="search"
          enterKeyHint="search"
          className="h-full min-w-0 flex-1 bg-transparent px-4 text-sm font-medium text-white outline-none placeholder:text-sm placeholder:text-white/75"
        />
      </div>

      <AuthModal
        key={showSignUp ? "signup" : "signin"}
        open={openForm}
        onClose={closeAuthModal}
        labelledBy={showSignUp ? "auth-signup-title" : "auth-signin-title"}
      >
        {showSignin ? (
          <SignIn_Form
            popUp={true}
            setShowSignUp={setShowSignUp}
            setShowSignIn={setShowSignIn}
            setOpenForm={setOpenForm}
          />
        ) : showSignUp ? (
          <SignUp_Form
            popUp={true}
            setShowSignIn={setShowSignIn}
            setShowSignUp={setShowSignUp}
            setOpenForm={setOpenForm}
          />
        ) : null}
      </AuthModal>

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        netTotal={netTotal}
        itemNum={itemNum}
        totalDiscount={totalDiscount}
        onRemove={deleteItemFormCart}
        onQuantityChange={changeQuantity}
        freeShippingThreshold={null}
        shippingCost={shippingCost}
      />
    </header>
  );
}
