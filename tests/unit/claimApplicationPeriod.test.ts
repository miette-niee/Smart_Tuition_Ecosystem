import { describe, expect, it, vi, beforeEach } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const { nextPeriodCode, monthCodeRange, resolveClaimApplicationPeriod } = await import("@/services/periods");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("nextPeriodCode", () => {
  it("advances to the next month within a year", () => {
    expect(nextPeriodCode("2026-08")).toBe("2026-09");
  });

  it("rolls over into January of the next year", () => {
    expect(nextPeriodCode("2026-12")).toBe("2027-01");
  });

  it("lines up with monthCodeRange's own exclusive end boundary", () => {
    const { end } = monthCodeRange("2026-08");
    expect(nextPeriodCode("2026-08")).toBe(
      `${end.getUTCFullYear()}-${String(end.getUTCMonth() + 1).padStart(2, "0")}`,
    );
  });
});

describe("resolveClaimApplicationPeriod", () => {
  const USER_ID = "user-1";

  function periodRow(code: string, id: string) {
    return { id, code };
  }

  it("lands on the current month when that payslip hasn't been generated yet", async () => {
    db.period.findUnique.mockResolvedValue(periodRow("current", "period-current"));
    db.payslip.findUnique.mockResolvedValue(null);

    const periodId = await resolveClaimApplicationPeriod(USER_ID);
    expect(periodId).toBe("period-current");
    expect(db.payslip.findUnique).toHaveBeenCalledTimes(1);
  });

  it("rolls forward to next month when the current month's payslip is already generated", async () => {
    db.period.findUnique
      .mockResolvedValueOnce(periodRow("current", "period-current"))
      .mockResolvedValueOnce(periodRow("next", "period-next"));
    db.payslip.findUnique
      .mockResolvedValueOnce({ generatedAt: new Date("2026-08-01") })
      .mockResolvedValueOnce(null);

    const periodId = await resolveClaimApplicationPeriod(USER_ID);
    expect(periodId).toBe("period-next");
    expect(db.payslip.findUnique).toHaveBeenCalledTimes(2);
  });

  it("keeps rolling forward past more than one already-generated month", async () => {
    db.period.findUnique
      .mockResolvedValueOnce(periodRow("m0", "period-0"))
      .mockResolvedValueOnce(periodRow("m1", "period-1"))
      .mockResolvedValueOnce(periodRow("m2", "period-2"));
    db.payslip.findUnique
      .mockResolvedValueOnce({ generatedAt: new Date("2026-08-01") })
      .mockResolvedValueOnce({ generatedAt: new Date("2026-09-01") })
      .mockResolvedValueOnce(null);

    const periodId = await resolveClaimApplicationPeriod(USER_ID);
    expect(periodId).toBe("period-2");
    expect(db.payslip.findUnique).toHaveBeenCalledTimes(3);
  });

  it("treats a payslip row that exists but isn't generated yet as available", async () => {
    db.period.findUnique.mockResolvedValue(periodRow("current", "period-current"));
    db.payslip.findUnique.mockResolvedValue({ generatedAt: null });

    const periodId = await resolveClaimApplicationPeriod(USER_ID);
    expect(periodId).toBe("period-current");
  });
});
