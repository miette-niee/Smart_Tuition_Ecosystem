import { describe, expect, it } from "vitest";
import { resolveApprovedAmount } from "@/services/claims";

describe("resolveApprovedAmount", () => {
  it("defaults to the full requested amount when left blank", () => {
    expect(resolveApprovedAmount("", 65)).toBe(65);
    expect(resolveApprovedAmount("   ", 65)).toBe(65);
  });

  it("accepts a value below the requested amount — a partial approval", () => {
    expect(resolveApprovedAmount("45", 65)).toBe(45);
  });

  it("accepts a value exactly equal to the requested amount", () => {
    expect(resolveApprovedAmount("65", 65)).toBe(65);
  });

  it("rejects a value above the requested amount", () => {
    expect(resolveApprovedAmount("70", 65)).toBe("invalid");
  });

  it("rejects zero and negative amounts", () => {
    expect(resolveApprovedAmount("0", 65)).toBe("invalid");
    expect(resolveApprovedAmount("-10", 65)).toBe("invalid");
  });

  it("rejects non-numeric input", () => {
    expect(resolveApprovedAmount("abc", 65)).toBe("invalid");
  });

  it("rounds to the nearest cent", () => {
    expect(resolveApprovedAmount("45.678", 65)).toBe(45.68);
  });
});
