import { describe, expect, it } from "vitest";
import { hoursLabel, oldestDate, plural, requestInsight, shareOf, waitingSince } from "@/lib/statInsights";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe("plural", () => {
  it("picks the singular for one and the plural otherwise", () => {
    expect(plural(1, "day")).toBe("1 day");
    expect(plural(0, "day")).toBe("0 days");
    expect(plural(2, "person", "people")).toBe("2 people");
  });

  it("groups thousands", () => {
    expect(plural(1200, "seat")).toBe("1,200 seats");
  });
});

describe("shareOf", () => {
  it("rounds the share as a percentage", () => {
    expect(shareOf(1, 3, "decisions")).toBe("33% of decisions");
  });

  it("says there is nothing yet when the whole is zero", () => {
    expect(shareOf(0, 0, "decisions")).toBe("No decisions yet");
  });
});

describe("waitingSince", () => {
  const today = day("2026-10-11");

  it("counts whole days since the oldest item", () => {
    expect(waitingSince(day("2026-10-08"), today)).toBe("Oldest waiting 3 days");
  });

  it("reads today when the oldest arrived today", () => {
    expect(waitingSince(day("2026-10-11"), today)).toBe("Oldest arrived today");
  });

  it("reads nothing waiting with no items", () => {
    expect(waitingSince(null, today)).toBe("Nothing waiting");
  });
});

describe("oldestDate", () => {
  it("returns the earliest date or null", () => {
    expect(oldestDate([day("2026-10-09"), day("2026-10-02")])).toEqual(day("2026-10-02"));
    expect(oldestDate([])).toBeNull();
  });
});

describe("requestInsight", () => {
  const counts = { PENDING: 2, APPROVED: 3, REJECTED: 1 };

  it("shows each decided status as a share of all decisions", () => {
    expect(requestInsight("APPROVED", counts, null)).toBe("75% of decisions");
    expect(requestInsight("REJECTED", counts, null)).toBe("25% of decisions");
  });

  it("shows how long the oldest pending request has waited", () => {
    expect(requestInsight("PENDING", counts, null)).toBe("Nothing waiting");
  });
});

describe("hoursLabel", () => {
  it("rounds minutes to a tenth of an hour", () => {
    expect(hoursLabel(90)).toBe("1.5 hours");
    expect(hoursLabel(60)).toBe("1 hour");
  });
});
