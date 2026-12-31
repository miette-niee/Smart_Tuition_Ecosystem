import { describe, expect, it, vi } from "vitest";

vi.mock("@/models/db/prisma", () => ({ prisma: {} }));

const { startOfToday, startOfWeek, addDays, CENTER_TIME_ZONE } = await import(
  "@/services/queries/common"
);

const iso = (date: Date) => date.toISOString().slice(0, 10);

describe("startOfToday", () => {
  it("uses the center's calendar day, not UTC's", () => {
    const sundayMorningInKL = new Date("2026-08-01T21:38:00Z");

    expect(iso(startOfToday(sundayMorningInKL))).toBe("2026-08-02");
    expect(startOfToday(sundayMorningInKL).getUTCDay()).toBe(0);
  });

  it("agrees with UTC once the two zones are on the same date", () => {
    const middayInKL = new Date("2026-08-02T04:00:00Z");
    expect(iso(startOfToday(middayInKL))).toBe("2026-08-02");
  });

  it("does not roll over early — 23:59 UTC is already tomorrow at the center", () => {
    const lateEveningUtc = new Date("2026-08-02T23:59:00Z");
    expect(iso(startOfToday(lateEveningUtc))).toBe("2026-08-03");
  });

  it("returns UTC midnight so it compares against a @db.Date column", () => {
    const value = startOfToday(new Date("2026-08-02T04:00:00Z"));
    expect(value.getUTCHours()).toBe(0);
    expect(value.getUTCMinutes()).toBe(0);
    expect(value.getUTCSeconds()).toBe(0);
    expect(value.getUTCMilliseconds()).toBe(0);
  });

  it("names the center timezone explicitly rather than trusting the server's", () => {
    expect(CENTER_TIME_ZONE).toBe("Asia/Kuala_Lumpur");
  });
});

describe("addDays and startOfWeek", () => {
  it("addDays crosses a month boundary", () => {
    expect(iso(addDays(new Date("2026-07-31T00:00:00Z"), 1))).toBe("2026-08-01");
    expect(iso(addDays(new Date("2026-08-01T00:00:00Z"), -1))).toBe("2026-07-31");
  });

  it("startOfWeek lands on a Sunday", () => {
    expect(startOfWeek().getUTCDay()).toBe(0);
  });

  it("startOfWeek offsets by whole weeks", () => {
    const thisWeek = startOfWeek();
    const nextWeek = startOfWeek(1);
    expect((nextWeek.getTime() - thisWeek.getTime()) / 86_400_000).toBe(7);
  });
});
