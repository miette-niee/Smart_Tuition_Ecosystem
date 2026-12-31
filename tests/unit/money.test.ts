import { describe, expect, it } from "vitest";
import { computeTotals } from "@/services/billing/money";

describe("computeTotals", () => {
  it("adds tax to the amount after the discount, not before", () => {
    const totals = computeTotals(1000, 100, 6);

    expect(totals.taxable).toBe(900);
    expect(totals.taxAmount).toBe(54);
    expect(totals.total).toBe(954);
  });

  it("charges nothing extra when the center has set no tax rate", () => {
    const totals = computeTotals(450, 50, 0);

    expect(totals.taxAmount).toBe(0);
    expect(totals.total).toBe(400);
  });

  it("treats blank fields as zero rather than NaN", () => {
    const totals = computeTotals("620", "", "");

    expect(totals.discount).toBe(0);
    expect(totals.total).toBe(620);
  });

  it("will not let a discount push the bill below zero", () => {
    const totals = computeTotals(200, 500, 6);

    expect(totals.discount).toBe(200);
    expect(totals.total).toBe(0);
  });

  it("ignores a negative amount, discount or rate", () => {
    const totals = computeTotals(-100, -20, -5);

    expect(totals.subtotal).toBe(0);
    expect(totals.discount).toBe(0);
    expect(totals.taxRate).toBe(0);
  });

  it("caps the rate at 100 per cent", () => {
    expect(computeTotals(100, 0, 250).taxRate).toBe(100);
  });

  it("rounds to sen so the figures add up on paper", () => {
    const totals = computeTotals(333.33, 0, 6);

    expect(totals.taxAmount).toBe(20);
    expect(totals.total).toBe(353.33);
  });

  it("handles a discount that leaves an awkward remainder", () => {
    const totals = computeTotals(1250.55, 100.05, 8);

    expect(totals.taxable).toBe(1150.5);
    expect(totals.taxAmount).toBe(92.04);
    expect(totals.total).toBe(1242.54);
  });
});
