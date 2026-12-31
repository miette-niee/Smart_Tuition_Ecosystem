import { describe, expect, it } from "vitest";
import { addMonths, fromDateKey, monthCells } from "@/lib/monthGrid";
import { toDateKey } from "@/lib/dateTime";

const day = (key: string) => fromDateKey(key)!;

describe("addMonths", () => {
  it("keeps the day of month when the target month has it", () => {
    expect(toDateKey(addMonths(day("2026-10-15"), 1))).toBe("2026-11-15");
  });

  it("clamps to the last day of a shorter month", () => {
    expect(toDateKey(addMonths(day("2026-01-31"), 1))).toBe("2026-02-28");
  });

  it("crosses year boundaries in both directions", () => {
    expect(toDateKey(addMonths(day("2026-12-10"), 1))).toBe("2027-01-10");
    expect(toDateKey(addMonths(day("2026-01-10"), -12))).toBe("2025-01-10");
  });
});

describe("fromDateKey", () => {
  it("reads a YYYY-MM-DD key as midnight UTC", () => {
    expect(fromDateKey("2026-11-30")?.toISOString()).toBe("2026-11-30T00:00:00.000Z");
  });

  it("rejects anything that is not a full date key", () => {
    expect(fromDateKey("")).toBeNull();
    expect(fromDateKey("2026-11")).toBeNull();
    expect(fromDateKey("2026-13-40")).toBeNull();
  });
});

describe("monthCells", () => {
  it("starts on the Sunday on or before the 1st and fills whole weeks", () => {
    const cells = monthCells(day("2026-11-01"));
    expect(toDateKey(cells[0])).toBe("2026-11-01");
    expect(cells.length % 7).toBe(0);
    expect(toDateKey(cells.at(-1)!)).toBe("2026-12-05");
  });
});
