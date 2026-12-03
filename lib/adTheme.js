// Shared palette for the homepage hero ad (#1). The administrator stores a
// single base color on the offer; the storefront (and the admin preview)
// derive the three-stop gradient and a readable text color from it, so every
// saved color keeps the original poster look without hard-coded green stops.

export const DEFAULT_AD_THEME_COLOR = "#2F4D4C";

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
const LIGHT_TEXT = { r: 0xea, g: 0xeb, b: 0xb8 };
const DARK_TEXT = { r: 0x12, g: 0x1f, b: 0x1e };

const clampChannel = (value) => Math.min(255, Math.max(0, Math.round(value)));

const toRgb = (hex) => {
  const normalized = normalizeThemeColor(hex) || DEFAULT_AD_THEME_COLOR;
  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
};

const toHex = ({ r, g, b }) =>
  `#${[r, g, b]
    .map((value) => clampChannel(value).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();

const mixWithBlack = (rgb, amount) => ({
  r: rgb.r * (1 - amount),
  g: rgb.g * (1 - amount),
  b: rgb.b * (1 - amount),
});

const channelLuminance = (channel) => {
  const value = channel / 255;
  return value <= 0.03928
    ? value / 12.92
    : Math.pow((value + 0.055) / 1.055, 2.4);
};

const luminance = ({ r, g, b }) =>
  0.2126 * channelLuminance(r) +
  0.7152 * channelLuminance(g) +
  0.0722 * channelLuminance(b);

const contrastRatio = (rgbA, rgbB) => {
  const a = luminance(rgbA);
  const b = luminance(rgbB);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
};

/**
 * Returns a valid uppercase #RRGGBB color or an empty string.
 */
export function normalizeThemeColor(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!HEX_PATTERN.test(trimmed)) return "";
  const body = trimmed.replace("#", "");
  const expanded =
    body.length === 3
      ? body
          .split("")
          .map((char) => char + char)
          .join("")
      : body;
  return `#${expanded}`.toUpperCase();
}

/**
 * Returns the gradient and text color used to render the hero ad card.
 */
export function getAdTheme(value) {
  const baseColor = normalizeThemeColor(value) || DEFAULT_AD_THEME_COLOR;
  const base = toRgb(baseColor);
  const isLight = luminance(base) > 0.5;

  // Dark colors keep the original deep poster gradient; light colors use a
  // softer ramp so the chosen color never turns into muddy black.
  const middle = toHex(mixWithBlack(base, isLight ? 0.1 : 0.18));
  const bottom = toHex(mixWithBlack(base, isLight ? 0.28 : 0.67));

  const textColor =
    contrastRatio(base, LIGHT_TEXT) >= contrastRatio(base, DARK_TEXT)
      ? toHex(LIGHT_TEXT)
      : toHex(DARK_TEXT);

  return {
    baseColor,
    textColor,
    gradient: `linear-gradient(180deg, ${baseColor} 0%, ${middle} 52%, ${bottom} 100%)`,
  };
}
