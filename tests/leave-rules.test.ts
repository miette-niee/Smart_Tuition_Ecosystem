import { describe, expect, it } from "vitest";
import {
  coversSession,
  daysWaiting,
  hasEnoughLeave,
  isStale,
  isWorkingDay,
  needsAttention,
  workingDaysBetween,
} from "@/services/leave/rules";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe("working days", () => {
  it("treats Sunday as the only non-working day", () => {
    expect(isWorkingDay(day("2026-08-02"))).toBe(false);
    expect(isWorkingDay(day("2026-08-01"))).toBe(true);
    expect(isWorkingDay(day("2026-08-03"))).toBe(true);
  });

  it("counts a single working day as one", () => {
    expect(workingDaysBetween(day("2026-08-03"), day("2026-08-03"))).toBe(1);
  });

  it("skips the Sunday inside a range", () => {
    expect(workingDaysBetween(day("2026-07-31"), day("2026-08-03"))).toBe(3);
  });

  it("counts a half day as 0.5", () => {
    expect(workingDaysBetween(day("2026-08-03"), day("2026-08-03"), "AM")).toBe(
      0.5,
    );
  });

  it("ignores the half-day flag across a multi-day range", () => {
    expect(workingDaysBetween(day("2026-08-03"), day("2026-08-05"), "PM")).toBe(
      3,
    );
  });

  it("treats a listed holiday as a non-working day", () => {
    const closed = new Set(["2026-08-04"]);
    expect(isWorkingDay(day("2026-08-04"), closed)).toBe(false);
    expect(isWorkingDay(day("2026-08-05"), closed)).toBe(true);
  });

  it("does not charge leave for a holiday inside the range", () => {
    const closed = new Set(["2026-08-04"]);
    expect(workingDaysBetween(day("2026-08-03"), day("2026-08-05"))).toBe(3);
    expect(
      workingDaysBetween(day("2026-08-03"), day("2026-08-05"), "FULL", closed),
    ).toBe(2);
  });

  it("counts a lone working day beside a holiday as a half day", () => {
    const closed = new Set(["2026-08-04"]);
    expect(
      workingDaysBetween(day("2026-08-03"), day("2026-08-04"), "AM", closed),
    ).toBe(0.5);
  });
});

describe("coversSession", () => {
  it("a full day covers everything", () => {
    expect(coversSession("FULL", 9 * 60)).toBe(true);
    expect(coversSession("FULL", 20 * 60)).toBe(true);
  });

  it("AM covers only before noon", () => {
    expect(coversSession("AM", 9 * 60)).toBe(true);
    expect(coversSession("AM", 16 * 60)).toBe(false);
  });

  it("PM covers noon onwards", () => {
    expect(coversSession("PM", 16 * 60)).toBe(true);
    expect(coversSession("PM", 11 * 60)).toBe(false);
    expect(coversSession("PM", 12 * 60)).toBe(true);
  });
});

describe("hasEnoughLeave", () => {
  const annual = { isPaid: true, defaultDays: 14, label: "Annual leave" };

  it("allows a request inside the balance", () => {
    expect(hasEnoughLeave({ entitled: 14, used: 4 }, annual, 3).ok).toBe(true);
  });

  it("refuses a request beyond the balance and says what is left", () => {
    const result = hasEnoughLeave({ entitled: 14, used: 13 }, annual, 3);
    expect(result.ok).toBe(false);
    expect(result.reason).toContain("1 day");
  });

  it("allows exactly the remaining balance", () => {
    expect(hasEnoughLeave({ entitled: 14, used: 11 }, annual, 3).ok).toBe(true);
  });

  it("never blocks unpaid leave — the cost is pay, not refusal", () => {
    const unpaid = { isPaid: false, defaultDays: 0, label: "Unpaid leave" };
    expect(hasEnoughLeave({ entitled: 0, used: 0 }, unpaid, 10).ok).toBe(true);
  });

  it("refuses when no balance row exists for a counted type", () => {
    const result = hasEnoughLeave(null, annual, 1);
    expect(result.ok).toBe(false);
    expect(result.reason).toContain("balance");
  });

  it("does not apply to students, who have no leave type", () => {
    expect(hasEnoughLeave(null, null, 5).ok).toBe(true);
  });
});

describe("waiting and staleness", () => {
  const now = new Date("2026-08-10T09:00:00Z");

  it("counts whole days waiting", () => {
    expect(daysWaiting(new Date("2026-08-07T09:00:00Z"), now)).toBe(3);
  });

  it("never reports a negative wait", () => {
    expect(daysWaiting(new Date("2026-08-14T09:00:00Z"), now)).toBe(0);
  });

  it("flags a request left for three days", () => {
    expect(needsAttention(new Date("2026-08-07T09:00:00Z"), now)).toBe(true);
    expect(needsAttention(new Date("2026-08-09T09:00:00Z"), now)).toBe(false);
  });

  it("treats a request whose start date has passed as stale", () => {
    const today = day("2026-08-10");
    expect(isStale(day("2026-08-09"), today)).toBe(true);
    expect(isStale(day("2026-08-10"), today)).toBe(false);
    expect(isStale(day("2026-08-11"), today)).toBe(false);
  });
});
