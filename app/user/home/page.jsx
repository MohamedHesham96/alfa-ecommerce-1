"use client";

// ==============================
// Imports - React / Next.js
// ==============================
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";

// ==============================
// Imports - Components
// ==============================
import BestPick from "./components/BestPick";
import ImageSlider from "./components/ImageSlider";
import CategoriesSection from "./components/CategoriesSection";
import DeferredMount from "./components/DeferredMount";
import PromoAdCard from "./components/PromoAdCard";
import AdHeroSkeleton from "./components/skeletons/AdHeroSkeleton";
import BestPickSkeleton from "./components/skeletons/BestPickSkeleton";
import Link from "next/link";

// Everything below the hero is mounted on demand (see DeferredMount) and its
// JavaScript is split into separate chunks. This keeps the initial hydration
// focused on the header, hero, and the sections a visitor can actually see.
const ProductShowcase = dynamic(() => import("./components/ProductShowcase"));
const Top10Products = dynamic(() => import("./components/Top10Products"));
const SiteFeatures = dynamic(() => import("./components/SiteFeatures"));
const TopDiscounted = dynamic(() => import("./components/TopDiscounted"));
const ProductAdsSlider = dynamic(() => import("./components/ProductAdsSlider"));
const ReviewsClients = dynamic(() => import("./components/ReviewsClients"));
const FeaturedProducts = dynamic(() => import("./components/FeatuerProducts"));

// ==============================
// Imports - Contexts / hooks
// ==============================
import { useLanguage } from "../../../context/LanguageContext";
import { useFeature } from "../../../context/AppConfigContext";

// ==============================
// Imports - Utilities / helpers
// ==============================
import {
  getFeatuerProducts,
  getProductDetails,
  getSliderImage,
  getTopApplianceProducts,
} from "../../../utils/functions";
import { getRequest } from "../../../utils/requestsUtils";
import { productPath } from "../../../lib/seo";
import { getAdTheme } from "../../../lib/adTheme";

// ==============================
// Constants
// ==============================
const IMAGE_BASE_URL = process.env.NEXT_PUBLIC_API_IMAGE_BASE_URL;
const formatAdImageUrl = (imageUrl) => IMAGE_BASE_URL + imageUrl;

const AD_RANGE = { min: 1, max: 5 };

// id of the "Home Appliances" category used by the top products section
const HOME_APPLIANCES_CATEGORY_ID = 9;
const TOP_PRODUCTS_COUNT = 10;
const TOP_PRODUCTS_HREF = `/categories/home-appliances`;

const EMPTY_ADS = {
  ad1: {
    itemId: "",
    imageUrl: "",
    themeColor: "",
  },
  ad2: {
    itemId: "",
    imageUrl: "",
    title: "",
    titleAr: "",

  },
  ad3: {
    itemId: "",
    imageUrl: "",
    title: "",
    titleAr: "",

  },
  ad4: {
    itemId: "",
    imageUrl: "",
    title: "",
    titleAr: "",

  },
  ad5: {
    itemId: "",
    imageUrl: "",
    title: "",
    titleAr: "",

  },
};

const buildAdsMap = (adsList = []) => {
  const adsMap = {};
  adsList.forEach((ad) => {
    if (ad.number >= AD_RANGE.min && ad.number <= AD_RANGE.max) {
      adsMap[`ad${ad.number}`] = {
        imageUrl: ad.imageUrl,
        itemId: ad.itemId,
        title: ad.title,
        titleAr: ad.titleAr,
        themeColor: ad.themeColor || "",
      };
    }
  });
  return adsMap;
};

// ==============================
// Above-the-fold hero
// ==============================
// Server-rendered when slider images are provided by app/page.js. The hero
// image must not wait for the below-the-fold homepage requests.
function HomeHero({
  imagesSliders,
  ads,
  ad1Product,
  categories,
  topLast30DayItems,
  heroLoading,
  t,
  locale,
}) {
  const hasAd = Boolean(ads.ad1.imageUrl);
  const adTheme = getAdTheme(ads.ad1.themeColor);
  const adHref = ads.ad1.itemId
    ? productPath({
        ...ad1Product,
        itemId: ads.ad1.itemId,
        nameEn: ad1Product.nameEn || ads.ad1.title,
        nameAr: ad1Product.nameAr || ads.ad1.titleAr,
      })
    : "/products";

  return (
    <div className="py-7">
      <div className="flex lg:flex-row xs:flex-col justify-around gap-4 items-stretch w-full">
        {/* Slider */}
        <div className="flex w-full lg:w-[40%] xs:w-full">
          <ImageSlider sliderImages={imagesSliders} />
        </div>

        <div className="flex flex-col  gap-3 lg:w-[60%] xs:w-full">
          <div className="w-full h-full">
            <div className="flex md:flex-row xs:flex-col gap-3 justify-center items-stretch h-full  w-full">
              {heroLoading && !hasAd ? (
                <AdHeroSkeleton />
              ) : (
                <div className="group xl:w-[580px] lg:w-[500px] xs:w-full h-[350px] rounded-2xl  cursor-pointer
                flex flex-col justify-between items-center relative overflow-hidden"
                  style={{
                    backgroundImage: adTheme.gradient,
                    color: adTheme.textColor,
                  }}
                >
                  <Link
                    href={adHref}
                    prefetch={false}
                    className="flex h-full w-[230px] flex-col items-center"
                  >
                    <div className="w-full shrink-0 min-h-[110px] text-center p-5">
                      <span className="text-sm">{t("Special_Offer")} </span>
                      {ad1Product && (
                        <div className="flex flex-col items-center gap-2 my-3 px-4 text-center">
                          <p className="text-2xl font-semibold">
                            {locale === "ar"
                              ? ad1Product.nameAr : ad1Product.nameEn
                            }
                          </p>
                          <div className="flex items-center gap-2">

                            <span className="text-sm ">
                              {ad1Product.price?.toLocaleString("en-US")}.00{" "}
                              {t("currency")}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                    {/* The card keeps its fixed 350px height. This box takes
                        whatever space is left below the text, and
                        object-contain shows the whole ad image instead of
                        cropping it. */}
                    <div className="w-[230px] min-h-0 flex-1 relative">
                      {hasAd ? (
                        <Image
                          src={formatAdImageUrl(ads.ad1.imageUrl)}
                          alt={t("advertisement")}
                          fill
                          sizes="230px"
                          quality={75}
                          className="object-contain"
                        />
                      ) : null}
                    </div>

                  </Link>
                </div>
              )}

              {/* Categories come from the server and must not wait for the
                  live product/offer requests. */}
              <CategoriesSection categories={categories} />
            </div>
          </div>

          {/* Best pick of the week */}
          <div>
            {heroLoading && !topLast30DayItems.length ? (
              <BestPickSkeleton />
            ) : (
              <BestPick Products={topLast30DayItems} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ==============================
// Reusable components
// ==============================
export default function Homepage({
  initialSliderImages = [],
  initialCategories = [],
  initialOffers = [],
}) {
  // ==============================
  // Contexts and hooks
  // ==============================
  const { t, locale } = useLanguage();
  const heroEnabled = useFeature("homepage.sections.hero.enabled");
  const siteFeaturesEnabled = useFeature("homepage.sections.siteFeatures.enabled");
  const featuredProductsEnabled = useFeature("homepage.sections.featuredProducts.enabled");
  const topDiscountedEnabled = useFeature("homepage.sections.topDiscounted.enabled");
  const top10Enabled = useFeature("homepage.sections.top10.enabled");
  const promoBannerEnabled = useFeature("homepage.sections.promoBanner.enabled");
  const recommendedEnabled = useFeature("homepage.sections.recommended.enabled");
  const reviewsEnabled = useFeature("homepage.sections.reviews.enabled");
  const recentlyViewedEnabled = useFeature("homepage.sections.recentlyViewed.enabled");
  const newProductsEnabled = useFeature("homepage.sections.newProducts.enabled");

  // ==============================
  // State
  // ==============================
  const [imagesSliders, setImagesSliders] = useState(initialSliderImages);
  const [categories, setCategories] = useState(initialCategories);
  const [offers, setOffers] = useState(initialOffers);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [newProducts, setNewProducts] = useState([]);
  const [topHomeApplianceItems, setTopHomeApplianceItems] = useState([]);
  const [mustWatchedItems, setMustWatchedItems] = useState([]);
  const [topSoldItems, setTopSoldItems] = useState([]);
  const [topDiscountedItems, setTopDiscountedItems] = useState([]);
  const [topLast30DayItems, setTopLast30DayItems] = useState([]);
  const [items, setItems] = useState();
  const [topRatingItems, setTopRatingItems] = useState();
  const [recentWatchedProducts, setRecentWatchedProducts] = useState([]);
  const [ads, setAds] = useState(() => ({
    ...EMPTY_ADS,
    ...buildAdsMap(initialOffers),
  }));
  const [ad1Product, setAd1Product] = useState({
    nameEn: "",
    nameAr: "",
    brand: "",
  });
  const [ad3Product, setAd3Product] = useState({
    name: "",
    brand: "",
  });
  const [ad4Product, setAd4Product] = useState({
    name: "",
    brand: "",
  });
  const [ad5Product, setAd5Product] = useState({
    name: "",
    brand: "",
  });
  // The hero has its own skeleton so it never waits for the eight
  // below-the-fold catalogue requests. Prices are always fetched live.
  const [heroLoading, setHeroLoading] = useState(true);
  const [contentLoading, setContentLoading] = useState(true);
  const [error, setError] = useState(false);
  const requestIdRef = useRef(0);
  const offersRef = useRef(initialOffers);
  const slidersRef = useRef(initialSliderImages);
  const categoriesRef = useRef(initialCategories);
  const sliderRefreshInFlightRef = useRef(false);
  const offersRefreshInFlightRef = useRef(false);
  const [productType, setProductType] = useState("mustWatchedItems");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const isLoggedInRef = useRef(false);

  // ==============================
  // API / data fetching logic
  // ==============================
  // The slider list is admin-managed, so it must not be served from the
  // 5-minute ISR snapshot or the service-worker cache. Refresh it after
  // hydration and whenever the visitor returns to the tab.
  const refreshSliderImages = useCallback(async (shouldApply = () => true) => {
    if (sliderRefreshInFlightRef.current) return;
    sliderRefreshInFlightRef.current = true;
    try {
      const sliderRes = await getSliderImage();
      if (!shouldApply() || !Array.isArray(sliderRes)) return;
      if (JSON.stringify(sliderRes) === JSON.stringify(slidersRef.current)) return;
      slidersRef.current = sliderRes;
      setImagesSliders(sliderRes);
    } catch (error) {
      // Keep the current slider on transient failures.
    } finally {
      sliderRefreshInFlightRef.current = false;
    }
  }, []);

  // Offers own the hero ad image and the promo banners. They are edited from
  // the admin panel too, so they must not stay on the 5-minute ISR snapshot or
  // the service-worker cache. Refresh after hydration and when the visitor
  // returns to the tab; return the latest list so callers can use it.
  const refreshOffers = useCallback(async (shouldApply = () => true) => {
    if (offersRefreshInFlightRef.current) {
      return { list: offersRef.current, changed: false };
    }
    offersRefreshInFlightRef.current = true;
    try {
      const offersRes = await getRequest("/api/public/offers");
      const offersList = Array.isArray(offersRes?.data) ? offersRes.data : null;
      if (!shouldApply() || offersList === null) {
        return { list: offersRef.current, changed: false };
      }
      const changed =
        JSON.stringify(offersList) !== JSON.stringify(offersRef.current);
      if (changed) {
        offersRef.current = offersList;
        setOffers(offersList);
        setAds({ ...EMPTY_ADS, ...buildAdsMap(offersList) });
      }
      return { list: offersList, changed };
    } catch (error) {
      // Keep the current ads on transient failures.
      return { list: offersRef.current, changed: false };
    } finally {
      offersRefreshInFlightRef.current = false;
    }
  }, []);

  // Ad text and prices come from the linked product, not from the offer
  // record. Reload them whenever the offer list changes so a new image is
  // never shown beside the previous product's name or price.
  const loadAdProducts = useCallback(
    async (offersList, shouldApply = () => true) => {
      const itemIdFor = (number) =>
        offersList.find((ad) => ad.number === number)?.itemId || null;

      const fetchProduct = async (number) => {
        const itemId = itemIdFor(number);
        if (!itemId) return null;
        try {
          const res = await getProductDetails(itemId);
          return res?.data || null;
        } catch (error) {
          console.error(`Failed to fetch ad${number} product:`, error);
          return null;
        }
      };

      const [ad1, ad3, ad4, ad5] = await Promise.all([
        fetchProduct(1),
        fetchProduct(3),
        fetchProduct(4),
        fetchProduct(5),
      ]);

      if (!shouldApply()) return;

      setAd1Product(ad1 || { nameEn: "", nameAr: "", brand: "" });
      [ad3, ad4, ad5].forEach((adProduct, index) => {
        [setAd3Product, setAd4Product, setAd5Product][index]({
          name: adProduct?.nameEn || "",
          brand: adProduct?.brand || "",
          seoCode: adProduct?.seoCode || null,
          itemId: adProduct?.itemId || null,
        });
      });
    },
    [],
  );

  const fetchHomepageData = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const isStale = () => requestId !== requestIdRef.current;

    const safeRequest = async (label, request, fallback) => {
      try {
        return await request();
      } catch (err) {
        console.error(`Failed to fetch ${label}:`, err);
        return fallback;
      }
    };

    const EMPTY_CONTENT = { data: { content: [] } };
    const EMPTY_LIST = { data: [] };

    try {
      setError(false);
      setHeroLoading(true);
      setContentLoading(true);

      // app/page.js provides the server-rendered slider and offers for the
      // first paint, but the route shell is cached for a few minutes.
      // Refresh both right after hydration so admin adds/deletes/edits appear
      // immediately instead of waiting for the next ISR revalidation.
      refreshSliderImages(() => !isStale());
      const { list: offersList } = await refreshOffers(() => !isStale());
      if (isStale()) return;

      // Hero data: offer images (now refreshed), live ad prices, and the
      // best-pick prices. Keeping prices client-side avoids stale pricing.
      const heroPromise = (async () => {
        const [last30] = await Promise.all([
          safeRequest(
            "topRatedLast30Days",
            () => getRequest("/api/public/items/topRated/last30Days"),
            EMPTY_CONTENT,
          ),
          loadAdProducts(offersList, () => !isStale()),
        ]);

        if (isStale()) return;

        setTopLast30DayItems(last30?.data?.content || []);
      })();

      await heroPromise;
      if (isStale()) return;
      setHeroLoading(false);

      // Start below-the-fold catalogue requests only after the hero is ready
      // so they do not compete with the LCP image and hero text.
      const [
        categoryRes,
        productsRes,
        newProductsRes,
        topHomeApplianceItemsRes,
        topRatingProductsRes,
        mustWatchedRes,
        topDiscountedRes,
        soldItemRes,
        recentWatchedProductsRes,
      ] = await Promise.all([
        categoriesRef.current.length
          ? Promise.resolve(null)
          : safeRequest(
              "itemCategory",
              () => getRequest("/api/public/itemCategory/latest"),
              EMPTY_LIST,
            ),
        safeRequest("featuredProducts", () => getFeatuerProducts(12), EMPTY_CONTENT),
        safeRequest("recentItems", () => getRequest("/api/public/items/recent"), EMPTY_LIST),
        safeRequest(
          "topApplianceProducts",
          () => getTopApplianceProducts(HOME_APPLIANCES_CATEGORY_ID, TOP_PRODUCTS_COUNT),
          [],
        ),
        safeRequest("topRated", () => getRequest("/api/public/items/topRated"), EMPTY_CONTENT),
        safeRequest("topWatched", () => getRequest("/api/public/items/topWatched"), EMPTY_CONTENT),
        safeRequest("topDiscounted", () => getRequest("/api/public/items/topDiscounted"), EMPTY_CONTENT),
        safeRequest("topSold", () => getRequest("/api/public/items/topSold"), EMPTY_CONTENT),
        isLoggedInRef.current
          ? safeRequest(
              "recentWatchedItems",
              () => getRequest("/api/users/recentWatchedItems"),
              EMPTY_LIST,
            )
          : Promise.resolve(EMPTY_LIST),
      ]);

      if (isStale()) return;

      if (categoryRes?.data) {
        categoriesRef.current = categoryRes.data;
        setCategories(categoryRes.data);
      }
      setFeaturedProducts(productsRes?.data?.content || []);
      setNewProducts(newProductsRes?.data || []);
      setTopHomeApplianceItems(topHomeApplianceItemsRes || []);

      const topRatedContent = topRatingProductsRes?.data?.content || [];
      setItems(mustWatchedRes?.data?.content);
      setTopRatingItems(topRatedContent);

      setMustWatchedItems(mustWatchedRes?.data?.content || []);
      setTopDiscountedItems(topDiscountedRes?.data?.content || []);
      setTopSoldItems(soldItemRes?.data?.content || []);
      setRecentWatchedProducts(recentWatchedProductsRes?.data || []);
    } catch (err) {
      console.error("Failed to fetch homepage data:", err);
      if (!isStale()) setError(true);
    } finally {
      if (!isStale()) {
        setHeroLoading(false);
        setContentLoading(false);
      }
    }
  }, [refreshSliderImages, refreshOffers, loadAdProducts]);

  // ==============================
  // Event handlers
  // ==============================
  const handleShowPopularProducts = () => {
    setItems(topRatingItems);
    setProductType("popularProducts");
  };
  const handleShowTopSoldItems = () => {
    setItems(topSoldItems);
    setProductType("topSoldItems");
  };
  const handleShowMustWatchedItems = () => {
    setItems(mustWatchedItems);
    setProductType("mustWatchedItems");
  };

  // ==============================
  // useEffect
  // ==============================
  useEffect(() => {
    const hasSession = Boolean(localStorage.getItem("id"));
    const isAdmin = localStorage.getItem("role") === "ADMIN";
    // Recently viewed products are customer-account data. Do not request
    // /api/users/recentWatchedItems with an admin session.
    const loggedInCustomer = hasSession && !isAdmin;

    isLoggedInRef.current = loggedInCustomer;
    setIsLoggedIn(loggedInCustomer);
  }, []);

  useEffect(() => {
    fetchHomepageData();

    return () => {
      requestIdRef.current += 1;
    };
  }, [fetchHomepageData]);

  // The admin edits sliders and ads in another tab. When the visitor comes
  // back to the storefront, pick up the new content instead of showing the
  // old hero.
  useEffect(() => {
    const refreshWhenVisible = async () => {
      if (document.visibilityState !== "visible") return;

      refreshSliderImages();
      const { list, changed } = await refreshOffers();

      if (changed) loadAdProducts(list);
    };

    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [refreshSliderImages, refreshOffers, loadAdProducts]);

  // Return / JSX
  // ==============================
  return (
    <div className="w-full px-3 ">
      {error && (
        <div className="w-full flex justify-center items-center gap-3 py-5 text-sm text-red-600">
          <span>{t("home_load_error")}</span>
          <button
            type="button"
            onClick={fetchHomepageData}
            className="rounded-full bg-[#CD4354] hover:bg-[#c13b4a] text-white px-4 py-1.5 font-semibold"
          >
            {t("try_again")}
          </button>
        </div>
      )}

      {heroEnabled ? (
        <HomeHero
          imagesSliders={imagesSliders}
          ads={ads}
          ad1Product={ad1Product}
          categories={categories}
          topLast30DayItems={topLast30DayItems}
          heroLoading={heroLoading}
          t={t}
          locale={locale}
        />
      ) : null}

      {contentLoading ? (
        // The hero is already visible. A full skeleton grid here added hundreds
        // of DOM nodes to hydrate for content the visitor cannot see yet.
        <div
          className="w-full min-h-[3200px] flex items-start justify-center pt-16"
          aria-busy="true"
          aria-live="polite"
        >
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#CD4354] border-t-transparent" />
        </div>
      ) : (
        <DeferredMount minHeight={1600}>
        <>

      {/* ========================= Site Features ========================= */}
      {siteFeaturesEnabled ? <SiteFeatures /> : null}

      {/* ========================= Featured Products ========================= */}
      {(featuredProductsEnabled || recentlyViewedEnabled || newProductsEnabled || topDiscountedEnabled || top10Enabled) ? (
      <div className=" flex lg:flex-row xs:flex-col my-10 gap-5 items-start w-full mt-20">
        <div className="xs:order-2 lg:order-1 flex flex-col xs:w-full lg:w-auto items-center gap-5">
          {/* بتظهر للمتسجلين دخول بس */}
          {recentlyViewedEnabled && isLoggedIn && (
            <ProductShowcase Products={recentWatchedProducts} title={"recentViewed"} />
          )}
          <div className="w-full lg:flex-col sm:flex-row xs:flex-col flex gap-5">
            <div className="relative mt-2 h-[660px] w-full overflow-hidden rounded-3xl bg-white lg:w-[280px]">
              {ads.ad2.imageUrl && (
                <Image
                  src={IMAGE_BASE_URL + ads.ad2.imageUrl}
                  alt={t("advertisement")}
                  fill
                  sizes="280px"
                  quality={75}
                  className="object-contain lg:object-cover"
                />
              )}
            </div>
            {newProductsEnabled ? (
              <section id="newProducts" className="w-full">
                <div className="w-full h-[660px] ">
                  <ProductShowcase Products={newProducts} title={"latest_products"} />
                </div>
              </section>
            ) : null}
          </div>
        </div>
        <section className="w-full min-w-0 xs:order-1 lg:order-2">
          {featuredProductsEnabled ? (
            <>
              <div className="w-full flex xl:flex-row xs:flex-col justify-between items-center gap-2">
                <div className="w-full">
                  <h2 className="flex items-center font-semibold gap-2 text-2xl mb-1">
                    {t("featured_products")}
                  </h2>
                </div>
                <div className="flex items-center gap-5 xl:justify-end xs:justify-start w-full md:text-sm xl:text-base  font-semibold">
                  <button
                    className={`items-center  justify-center rounded-full p-1  hover:text-red-600 hover:scale-105 duration-200 ${productType === "mustWatchedItems" ? "text-red-600" : "text-black"}`}
                    onClick={handleShowMustWatchedItems}
                  >
                    {t("Most_viewed_products")}
                  </button>
                  <button
                    className={` items-center justify-center rounded-full p-1  hover:text-red-600 hover:scale-105 ${productType === "popularProducts" ? "text-red-600" : "text-black"} duration-200`}
                    onClick={handleShowPopularProducts}
                  >
                    {t("popular_products")}
                  </button>

                  <button
                    className={`items-center  justify-center rounded-full p-1  hover:text-red-600 hover:scale-105 duration-200 ${productType === "topSoldItems" ? "text-red-600" : "text-black"}`}
                    onClick={handleShowTopSoldItems}
                  >
                    {t("Top_selling")}
                  </button>
                </div>
              </div>

              <div className="xs:mt-6 md:mt-5">
                <FeaturedProducts Products={items || []} type={"FeaturedProducts"} />
              </div>
            </>
          ) : null}

          {topDiscountedEnabled ? (
            <TopDiscounted Products={topDiscountedItems || []} />
          ) : null}

          <div className="flex xl:flex-row xs:flex-col mt-10 gap-5 justify-between  items-start w-full">
            <div className="w-full max-w-[670px] shrink-0 h-[500px] bg-white rounded-3xl">
              <ProductAdsSlider offers={offers} />
            </div>
            {top10Enabled ? (
              <div className="flex flex-col items-center gap-5 w-full">
                <Top10Products
                  Products={topHomeApplianceItems}
                  section={"top_appliances"}
                  href={TOP_PRODUCTS_HREF}
                />
              </div>
            ) : null}

          </div>
        </section>
      </div>
      ) : null}
        </>
        </DeferredMount>
      )}

      {contentLoading ? null : (
        <DeferredMount minHeight={1600}>
        <>

      {/* ========================= Promo Banner ========================= */}
      {promoBannerEnabled ? (
        <section className="my-20 md:my-28">
          <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
            <PromoAdCard ad={ads.ad3} product={ad3Product} t={t} locale={locale} />
            <PromoAdCard ad={ads.ad4} product={ad4Product} t={t} locale={locale} />
            <PromoAdCard ad={ads.ad5} product={ad5Product} t={t} locale={locale} />
          </div>
        </section>
      ) : null}

      {/* ========================= More Recommended Products ========================= */}
      {recommendedEnabled ? (
      <section id="newProducts" className="w-full  mt-20">
        <div className="w-full flex justify-between items-center">

          <div>
            <h2 className="flex items-center font-semibold gap-2 xs:text-base md:text-xl mb-1">
              {t("morerecommendedproducts")}
            </h2>
            {/* <hr className="w-24 h-1 border-0 rounded-full bg-gradient-to-l from-red-200 via-red-400 to-red-200" /> */}
          </div>
          <div className="text-xs font-semibold">
            <Link prefetch={false} href="/user/products/section/morerecommendedproducts">{t("shopMore")} </Link>
            <hr className="bg-red-500 h-[2px] border-none w-auto " />
          </div>

        </div>

        <div className="my-10">
          <FeaturedProducts Products={featuredProducts || []} type={"MoreRecommended"} />
        </div>
      </section>
      ) : null}
      {reviewsEnabled ? <ReviewsClients /> : null}
        </>
        </DeferredMount>
      )}
    </div>
  );
}
