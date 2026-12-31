import { describe, expect, it } from "vitest";
import { DEFAULT_HIGHLIGHT, highlightHex, isHighlightKey, resolveHighlight } from "@/lib/highlight";

describe("highlight colours", () => {
  it("accepts only a listed hue paired with deep or pastel", () => {
    expect(isHighlightKey("pink-pastel")).toBe(true);
    expect(isHighlightKey("blue-deep")).toBe(true);
    expect(isHighlightKey("pink")).toBe(false);
    expect(isHighlightKey("red-deep")).toBe(false);
    expect(isHighlightKey("pink-pastel-extra")).toBe(false);
    expect(isHighlightKey(42)).toBe(false);
  });

  it("falls back to yellow when nothing valid is stored", () => {
    expect(DEFAULT_HIGHLIGHT).toBe("yellow-deep");
    expect(resolveHighlight(null)).toBe("yellow-deep");
    expect(resolveHighlight("#ff00ff")).toBe("yellow-deep");
    expect(resolveHighlight("green-pastel")).toBe("green-pastel");
  });

  it("gives each shade its own colour", () => {
    expect(highlightHex("yellow-deep")).toBe("#facc15");
    expect(highlightHex("yellow-pastel")).not.toBe(highlightHex("yellow-deep"));
  });
});
