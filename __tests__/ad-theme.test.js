import {
  DEFAULT_AD_THEME_COLOR,
  getAdTheme,
  normalizeThemeColor,
} from "../lib/adTheme";

describe("homepage ad theme", () => {
  it("normalizes supported hex formats and rejects invalid values", () => {
    expect(normalizeThemeColor("#2f4d4c")).toBe("#2F4D4C");
    expect(normalizeThemeColor("abc")).toBe("#AABBCC");
    expect(normalizeThemeColor("not-a-color")).toBe("");
    expect(normalizeThemeColor(null)).toBe("");
  });

  it("keeps the shipped green look for the default color", () => {
    const theme = getAdTheme(DEFAULT_AD_THEME_COLOR);

    expect(theme.baseColor).toBe("#2F4D4C");
    expect(theme.textColor).toBe("#EAEBB8");
    expect(theme.gradient).toContain("#2F4D4C");
    expect(theme.gradient).toContain("#101919");
  });

  it("derives a dark gradient and light text for dark colors", () => {
    const theme = getAdTheme("#7A1F2B");

    expect(theme.baseColor).toBe("#7A1F2B");
    expect(theme.textColor).toBe("#EAEBB8");
  });

  it("derives a light gradient and dark text for light colors", () => {
    const theme = getAdTheme("#F5D547");

    expect(theme.baseColor).toBe("#F5D547");
    expect(theme.textColor).toBe("#121F1E");
  });

  it("falls back to the default theme for invalid input", () => {
    expect(getAdTheme("").baseColor).toBe(DEFAULT_AD_THEME_COLOR);
    expect(getAdTheme("javascript:alert(1)").baseColor).toBe(
      DEFAULT_AD_THEME_COLOR,
    );
  });
});
