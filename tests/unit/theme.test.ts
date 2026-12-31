import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, isTheme, resolveTheme } from "@/lib/theme";

describe("theme preference", () => {
  it("accepts only light, dark or system", () => {
    expect(isTheme("dark")).toBe(true);
    expect(isTheme("system")).toBe(true);
    expect(isTheme("Dark")).toBe(false);
    expect(isTheme("midnight")).toBe(false);
    expect(isTheme(undefined)).toBe(false);
  });

  it("falls back to light for anything unrecognised", () => {
    expect(DEFAULT_THEME).toBe("light");
    expect(resolveTheme(null)).toBe("light");
    expect(resolveTheme("purple")).toBe("light");
    expect(resolveTheme("system")).toBe("system");
  });
});
