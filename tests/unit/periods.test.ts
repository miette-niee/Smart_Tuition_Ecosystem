import { describe, expect, it } from "vitest";
import {
  defaultDueDateForPeriod,
  creatableBillingPeriods,
  startOfNextBillingPeriod,
} from "@/services/billing/periods";

describe("startOfNextBillingPeriod", () => {
  it("snaps to the first day of the following month", () => {
    expect(startOfNextBillingPeriod(new Date("2026-08-03T09:00:00Z")).toISOString()).toBe(
      "2026-09-01T00:00:00.000Z",
    );
  });

  it("gives the same boundary on the last day of the month", () => {
    expect(startOfNextBillingPeriod(new Date("2026-08-31T23:59:00Z")).toISOString()).toBe(
      "2026-09-01T00:00:00.000Z",
    );
  });

  it("rolls over the year in December", () => {
    expect(startOfNextBillingPeriod(new Date("2026-12-15T00:00:00Z")).toISOString()).toBe(
      "2027-01-01T00:00:00.000Z",
    );
  });
});

describe("defaultDueDateForPeriod", () => {
  it("defaults to the 30th of the billing month", () => {
    expect(defaultDueDateForPeriod("2026-08")).toBe("2026-08-30");
  });

  it("falls back to the last day of a short month rather than overflowing", () => {
    expect(defaultDueDateForPeriod("2026-02")).toBe("2026-02-28");
  });

  it("falls back to the last day of a 29-day February in a leap year", () => {
    expect(defaultDueDateForPeriod("2028-02")).toBe("2028-02-29");
  });

  it("uses the 30th for every other 30-or-31-day month", () => {
    expect(defaultDueDateForPeriod("2026-04")).toBe("2026-04-30");
    expect(defaultDueDateForPeriod("2026-01")).toBe("2026-01-30");
  });
});

describe("creatableBillingPeriods", () => {
  it("labels every option with the month name only, no year", () => {
    const options = creatableBillingPeriods(new Date("2026-08-07T00:00:00Z"));
    expect(options.map((option) => option.label)).toEqual([
      "June",
      "July",
      "August",
    ]);
  });

  it("still carries the year in the value, even across a year boundary", () => {
    const options = creatableBillingPeriods(new Date("2026-01-15T00:00:00Z"));
    expect(options.map((option) => option.value)).toEqual([
      "2025-11",
      "2025-12",
      "2026-01",
    ]);
  });
});
