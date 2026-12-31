import { describe, expect, it } from "vitest";
import {
  DAY_NAMES,
  attendanceTone,
  formatDate,
  formatMoney,
  formatNumber,
  formatTimeRange,
  humanise,
  invoiceTone,
  minutesToTime,
  relativeTime,
  timeToMinutes,
} from "@/lib/format";

describe("time helpers", () => {
  it("round-trips minutes-from-midnight", () => {
    for (const time of ["00:00", "09:05", "16:30", "23:59"]) {
      expect(minutesToTime(timeToMinutes(time))).toBe(time);
    }
  });

  it("pads single-digit hours and minutes", () => {
    expect(minutesToTime(9 * 60 + 5)).toBe("09:05");
  });

  it("formats a class slot", () => {
    expect(formatTimeRange(16 * 60, 17 * 60 + 30)).toBe("4:00PM–5:30PM");
  });

  it("names weekdays with Sunday at index 0, matching Date.getUTCDay", () => {
    expect(DAY_NAMES[0]).toBe("Sunday");
    expect(DAY_NAMES[6]).toBe("Saturday");
  });
});

describe("formatMoney", () => {
  it("always shows two decimals in ringgit", () => {
    expect(formatMoney(220)).toBe("RM 220.00");
  });

  it("groups thousands so a four-figure sum is readable", () => {
    expect(formatMoney("1760.5")).toBe("RM 1,760.50");
    expect(formatMoney(1234567.891)).toBe("RM 1,234,567.89");
  });

  it("handles Prisma Decimal-like values via Number coercion", () => {
    expect(formatMoney({ toString: () => "99.9" })).toBe("RM 99.90");
  });

  it("does not print NaN when the amount is missing", () => {
    expect(formatMoney(null)).toBe("RM 0.00");
    expect(formatMoney(undefined)).toBe("RM 0.00");
  });
});

describe("formatNumber", () => {
  it("groups thousands", () => {
    expect(formatNumber(1234)).toBe("1,234");
    expect(formatNumber(45678)).toBe("45,678");
  });

  it("leaves small numbers alone", () => {
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(999)).toBe("999");
  });

  it("shows a dash rather than NaN for a non-number", () => {
    expect(formatNumber(undefined)).toBe("—");
    expect(formatNumber("abc")).toBe("—");
  });
});

describe("formatDate", () => {
  it("is dd/mm/yyyy with no leading zeros", () => {
    expect(formatDate(new Date("2026-05-02T00:00:00Z"))).toBe("2/5/2026");
    expect(formatDate(new Date("2026-07-18T00:00:00Z"))).toBe("18/7/2026");
  });

  it("reads the calendar day in UTC", () => {
    expect(formatDate(new Date("2026-08-01T20:30:00Z"))).toBe("1/8/2026");
  });
});

describe("humanise", () => {
  it("turns enum values into sentence case", () => {
    expect(humanise("PRESENT")).toBe("Present");
    expect(humanise("BANK_TRANSFER")).toBe("Bank transfer");
  });
});

describe("relativeTime", () => {
  it("describes recent timestamps in minutes", () => {
    expect(relativeTime(new Date(Date.now() - 4 * 60_000))).toBe("4m ago");
  });

  it("collapses anything under a minute to 'just now'", () => {
    expect(relativeTime(new Date(Date.now() - 10_000))).toBe("just now");
  });

  it("switches to hours then days", () => {
    expect(relativeTime(new Date(Date.now() - 3 * 3_600_000))).toBe("3h ago");
    expect(relativeTime(new Date(Date.now() - 50 * 3_600_000))).toBe("2d ago");
  });
});

describe("status tones", () => {
  it("maps every attendance status, so a new one cannot render untoned", () => {
    expect(Object.keys(attendanceTone).sort()).toEqual([
      "ABSENT",
      "EXCUSED",
      "LATE",
      "PRESENT",
    ]);
  });

  it("keeps paid green and overdue red", () => {
    expect(invoiceTone.PAID).toBe("success");
    expect(invoiceTone.OVERDUE).toBe("error");
  });

  it("covers every invoice status including PARTIAL and CANCELLED", () => {
    expect(Object.keys(invoiceTone).sort()).toEqual([
      "CANCELLED",
      "OVERDUE",
      "PAID",
      "PARTIAL",
      "UNPAID",
    ]);
  });
});
