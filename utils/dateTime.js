const pad = (value) => String(value).padStart(2, "0");

/**
 * Formats a date/time with English (Latin) digits and a 12-hour clock,
 * always including the meridiem next to the time (`ص`/`م` for Arabic,
 * `AM`/`PM` for English): `DD/MM/YYYY HH:mm AM`.
 */
export function formatEnglishDateTime(value, fallback = "--", locale) {
  if (value === null || value === undefined || value === "") return fallback;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  const hours24 = date.getHours();
  const hours12 = pad(hours24 % 12 || 12);
  const suffix =
    locale === "ar"
      ? hours24 >= 12
        ? "م"
        : "ص"
      : hours24 >= 12
        ? "PM"
        : "AM";
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${hours12}:${pad(date.getMinutes())} ${suffix}`;
}

/**
 * Formats a date in English digits as `DD/MM/YYYY` without a time.
 * Prefer `formatEnglishDateTime` when displaying dates to the user.
 */
export function formatEnglishDate(value, fallback = "--") {
  if (value === null || value === undefined || value === "") return fallback;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}
