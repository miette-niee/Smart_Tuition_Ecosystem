import { describe, expect, it } from "vitest";
import { DEFAULT_UI_STYLE, isUiStyle, resolveUiStyle } from "@/lib/uiStyle";

describe("ui style preference", () => {
  it("accepts only flat or soft", () => {
    expect(isUiStyle("soft")).toBe(true);
    expect(isUiStyle("flat")).toBe(true);
    expect(isUiStyle("glass")).toBe(false);
    expect(isUiStyle(null)).toBe(false);
  });

  it("falls back to flat", () => {
    expect(DEFAULT_UI_STYLE).toBe("flat");
    expect(resolveUiStyle(undefined)).toBe("flat");
    expect(resolveUiStyle("soft")).toBe("soft");
  });
});
