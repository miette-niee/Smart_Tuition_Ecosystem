import { describe, expect, it, vi, beforeEach } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const {
  overtimeMinutesForDay,
  computeOvertimePay,
  getOvertimeRateSettings,
  setOvertimeRateSettings,
  OT_WAGE_THRESHOLD,
  OT_MONTHLY_HOUR_CAP,
} = await import("@/services/payroll/overtime");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("overtimeMinutesForDay", () => {
  it("is 0 with no clock-out", () => {
    expect(overtimeMinutesForDay(null)).toBe(0);
  });

  it("is 0 clocking out at or before 6PM", () => {
    expect(overtimeMinutesForDay(new Date("2026-08-10T17:30:00+08:00"))).toBe(0);
    expect(overtimeMinutesForDay(new Date("2026-08-10T18:00:00+08:00"))).toBe(0);
  });

  it("counts minutes clocked out past 6PM", () => {
    expect(overtimeMinutesForDay(new Date("2026-08-10T22:00:00+08:00"))).toBe(240);
    expect(overtimeMinutesForDay(new Date("2026-08-10T18:15:00+08:00"))).toBe(15);
  });
});

describe("computeOvertimePay", () => {
  const noRates = {
    belowThresholdRateRm: null,
    belowThresholdMultiplier: null,
    aboveThresholdRateRm: null,
    aboveThresholdMultiplier: null,
  };

  it("is zeroed out with no overtime minutes", () => {
    expect(computeOvertimePay(0, 2500, noRates)).toEqual({ hours: 0, rate: 0, amount: 0 });
  });

  it("uses the statutory 1.5x formula under the threshold with no override", () => {
    const result = computeOvertimePay(240, 3000, noRates);
    expect(result.hours).toBe(4);
    expect(result.rate).toBeCloseTo(21.63, 2);
    expect(result.amount).toBeCloseTo(4 * 21.63, 1);
  });

  it("uses the admin override rate under the threshold when one is set", () => {
    const result = computeOvertimePay(120, 2500, { ...noRates, belowThresholdRateRm: 10 });
    expect(result).toEqual({ hours: 2, rate: 10, amount: 20 });
  });

  it("uses a formula-mode multiplier under the threshold when set", () => {
    const result = computeOvertimePay(240, 3000, { ...noRates, belowThresholdMultiplier: 2 });
    expect(result.hours).toBe(4);
    expect(result.rate).toBeCloseTo(28.85, 2);
    expect(result.amount).toBeCloseTo(4 * 28.85, 1);
  });

  it("prefers a flat rate over a multiplier when both are somehow set", () => {
    const result = computeOvertimePay(120, 2500, {
      ...noRates,
      belowThresholdRateRm: 10,
      belowThresholdMultiplier: 2,
    });
    expect(result).toEqual({ hours: 2, rate: 10, amount: 20 });
  });

  it("treats exactly RM4,000 as the no-OT side of the threshold", () => {
    expect(computeOvertimePay(120, OT_WAGE_THRESHOLD, noRates)).toEqual({ hours: 0, rate: 0, amount: 0 });
  });

  it("pays no overtime above the threshold when no admin rate is set", () => {
    expect(computeOvertimePay(240, 5000, noRates)).toEqual({ hours: 0, rate: 0, amount: 0 });
  });

  it("pays the admin-set rate above the threshold when one is set", () => {
    const result = computeOvertimePay(60, 5000, { ...noRates, aboveThresholdRateRm: 15 });
    expect(result).toEqual({ hours: 1, rate: 15, amount: 15 });
  });

  it("pays a formula-mode multiplier above the threshold when set", () => {
    const result = computeOvertimePay(60, 5000, { ...noRates, aboveThresholdMultiplier: 2 });
    expect(result.hours).toBe(1);
    expect(result.rate).toBeCloseTo(48.08, 2);
    expect(result.amount).toBeCloseTo(48.08, 1);
  });

  it("caps payable hours at the statutory monthly limit", () => {
    const wayOverMinutes = (OT_MONTHLY_HOUR_CAP + 20) * 60;
    const result = computeOvertimePay(wayOverMinutes, 2000, { ...noRates, belowThresholdRateRm: 10 });
    expect(result.hours).toBe(OT_MONTHLY_HOUR_CAP);
    expect(result.amount).toBe(OT_MONTHLY_HOUR_CAP * 10);
  });
});

describe("getOvertimeRateSettings / setOvertimeRateSettings", () => {
  it("returns null for all four fields when nothing is stored", async () => {
    db.systemSetting.findMany.mockResolvedValue([]);
    expect(await getOvertimeRateSettings()).toEqual({
      belowThresholdRateRm: null,
      belowThresholdMultiplier: null,
      aboveThresholdRateRm: null,
      aboveThresholdMultiplier: null,
    });
  });

  it("reads stored rates and multipliers back as numbers, ignoring a blank/invalid stored value", async () => {
    db.systemSetting.findMany.mockResolvedValue([
      { key: "overtime_below_threshold_rate_rm", value: "12.50" },
      { key: "overtime_above_threshold_rate_rm", value: "" },
      { key: "overtime_above_threshold_multiplier", value: "2" },
    ]);
    expect(await getOvertimeRateSettings()).toEqual({
      belowThresholdRateRm: 12.5,
      belowThresholdMultiplier: null,
      aboveThresholdRateRm: null,
      aboveThresholdMultiplier: 2,
    });
  });

  it("writes all four fields, and clears one set back to null", async () => {
    db.systemSetting.upsert.mockResolvedValue({});
    await setOvertimeRateSettings(
      {
        belowThresholdRateRm: 11,
        belowThresholdMultiplier: null,
        aboveThresholdRateRm: null,
        aboveThresholdMultiplier: 2,
      },
      "admin-1",
    );

    expect(db.systemSetting.upsert).toHaveBeenCalledTimes(4);
    const calls = db.systemSetting.upsert.mock.calls.map((c) => c[0]);
    const below = calls.find((c) => c.where.key === "overtime_below_threshold_rate_rm");
    const belowMultiplier = calls.find((c) => c.where.key === "overtime_below_threshold_multiplier");
    const above = calls.find((c) => c.where.key === "overtime_above_threshold_rate_rm");
    const aboveMultiplier = calls.find((c) => c.where.key === "overtime_above_threshold_multiplier");
    expect(below.create.value).toBe("11");
    expect(belowMultiplier.create.value).toBe("");
    expect(above.create.value).toBe("");
    expect(aboveMultiplier.create.value).toBe("2");
  });
});
