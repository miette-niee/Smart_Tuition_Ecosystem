import { describe, expect, it } from "vitest";
import {
  averageOf,
  compactMoney,
  daysUntil,
  enrolmentMoves,
  expiryLabel,
  expiryTone,
  homeworkOutcome,
  momentumOf,
  monthCode,
  monthlyAttendanceRates,
  outstandingMoves,
  overdueMoves,
  percentChange,
  pointChange,
  ratePercent,
  recentChange,
  recentMonthCodes,
  requestMomentum,
  runStatus,
  scoreBandCounts,
  scorePercent,
  startOfMonth,
  tallyBy,
  tallyRate,
  topTotals,
  weekIndexOf,
  weekdayRates,
  weeklyMomentum,
} from "@/lib/insights";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("rates and averages", () => {
  it("returns null instead of dividing by zero", () => {
    expect(ratePercent(0, 0)).toBeNull();
    expect(tallyRate(undefined)).toBeNull();
    expect(averageOf([])).toBeNull();
    expect(percentChange(5, 0)).toBeNull();
  });

  it("rounds to whole percentages", () => {
    expect(ratePercent(2, 3)).toBe(67);
    expect(scorePercent(17, 20)).toBe(85);
    expect(scorePercent(5, 0)).toBe(0);
    expect(averageOf([70, 81])).toBe(76);
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
  });

  it("tallies hits per key", () => {
    const tallies = tallyBy(
      [
        { subject: "Maths", present: true },
        { subject: "Maths", present: false },
        { subject: "Science", present: true },
      ],
      (row) => row.subject,
      (row) => row.present,
    );
    expect(tallies.get("Maths")).toEqual({ hits: 1, total: 2 });
    expect(tallyRate(tallies.get("Science"))).toBe(100);
  });
});

describe("recentChange", () => {
  it("compares the newest half with the half before it, capped at three each", () => {
    expect(recentChange([90, 80, 70, 60, 50, 40, 10])).toBe(80 - 50);
    expect(recentChange([80, 60])).toBe(20);
    expect(recentChange([60, 70, 80])).toBe(-10);
  });

  it("has nothing to compare with a single score", () => {
    expect(recentChange([75])).toBeNull();
    expect(recentChange([])).toBeNull();
  });
});

describe("calendar buckets", () => {
  it("lists the last N month codes ending with the current month, across a year boundary", () => {
    expect(recentMonthCodes(day("2026-02-14"), 4)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
    expect(monthCode(startOfMonth(day("2026-01-31"), -1))).toBe("2025-12");
  });

  it("places dates in the right week", () => {
    const first = day("2026-08-02");
    expect(weekIndexOf(day("2026-08-02"), first)).toBe(0);
    expect(weekIndexOf(day("2026-08-08"), first)).toBe(0);
    expect(weekIndexOf(day("2026-08-09"), first)).toBe(1);
  });
});

describe("expiry", () => {
  it("counts days and flags anything expired or within 30 days", () => {
    const today = day("2026-09-26");
    expect(daysUntil(day("2026-10-06"), today)).toBe(10);
    expect(expiryTone(-1)).toBe("error");
    expect(expiryTone(0)).toBe("warning");
    expect(expiryTone(30)).toBe("warning");
    expect(expiryTone(31)).toBe("success");
    expect(expiryTone(null)).toBe("warning");
  });

  it("describes the remaining time in words", () => {
    expect(expiryLabel(null)).toBe("Not on record");
    expect(expiryLabel(-1)).toBe("Expired 1 day ago");
    expect(expiryLabel(-3)).toBe("Expired 3 days ago");
    expect(expiryLabel(0)).toBe("Expires today");
    expect(expiryLabel(1)).toBe("1 day left");
  });
});

describe("homeworkOutcome", () => {
  const due = day("2026-09-10");

  it("counts anything handed in by the end of the due day as on time", () => {
    expect(homeworkOutcome(due, new Date("2026-09-10T23:59:00.000Z"))).toBe("onTime");
    expect(homeworkOutcome(due, new Date("2026-09-11T00:00:00.000Z"))).toBe("late");
    expect(homeworkOutcome(due, null)).toBe("missed");
  });
});

describe("runStatus", () => {
  it("is waiting until something is logged, then follows the latest log", () => {
    expect(runStatus([])).toBe("PENDING");
    expect(
      runStatus([
        { type: "DROP", timestamp: new Date("2026-09-26T09:00:00Z") },
        { type: "PICKUP", timestamp: new Date("2026-09-26T07:00:00Z") },
      ]),
    ).toBe("DROP");
    expect(runStatus([{ type: "NO_SHOW", timestamp: new Date("2026-09-26T07:00:00Z") }])).toBe("NO_SHOW");
  });
});

describe("compactMoney", () => {
  it("shortens thousands and millions for chart labels", () => {
    expect(compactMoney(0)).toBe("RM 0");
    expect(compactMoney(950.4)).toBe("RM 950");
    expect(compactMoney(1000)).toBe("RM 1k");
    expect(compactMoney(12_345)).toBe("RM 12.3k");
    expect(compactMoney(2_500_000)).toBe("RM 2.5m");
    expect(compactMoney(-1500)).toBe("-RM 1.5k");
  });
});

describe("topTotals", () => {
  it("sums per label, drops zeros, ranks largest first and caps the list", () => {
    const rows = [
      { subject: "Maths", students: 5 },
      { subject: "Science", students: 3 },
      { subject: "Maths", students: 4 },
      { subject: "Art", students: 0 },
      { subject: "Bahasa", students: 3 },
    ];
    expect(topTotals(rows, (row) => row.subject, (row) => row.students, 2)).toEqual([
      { label: "Maths", value: 9 },
      { label: "Bahasa", value: 3 },
    ]);
  });
});

describe("weekdayRates", () => {
  it("reports Monday first and skips days with no marks", () => {
    const rows = [
      { date: day("2026-09-21"), present: true },
      { date: day("2026-09-21"), present: false },
      { date: day("2026-09-27"), present: true },
    ];
    expect(weekdayRates(rows, (row) => row.date, (row) => row.present)).toEqual([
      { label: "Mon", rate: 50, marked: 2 },
      { label: "Sun", rate: 100, marked: 1 },
    ]);
  });
});

describe("scoreBandCounts", () => {
  it("puts each score in exactly one band, including the edges", () => {
    const counts = scoreBandCounts([0, 49, 50, 64, 65, 75, 84, 85, 100]);
    expect(counts.map((band) => [band.label, band.count])).toEqual([
      ["<50", 2],
      ["50–64", 2],
      ["65–74", 1],
      ["75–84", 2],
      ["85+", 2],
    ]);
  });
});

describe("weeklyMomentum", () => {
  const weekStart = day("2026-10-11");

  it("adds each move to this week or last week and ignores anything older", () => {
    const moves = [
      { at: new Date("2026-10-12T03:00:00.000Z"), by: 2 },
      { at: new Date("2026-10-05T03:00:00.000Z"), by: -1 },
      { at: new Date("2026-09-30T03:00:00.000Z"), by: 9 },
      { at: null, by: 5 },
    ];
    expect(weeklyMomentum(moves, weekStart)).toEqual({ current: 2, previous: -1 });
  });

  it("buckets by the center's calendar day, not by UTC", () => {
    const sundayMorningInKualaLumpur = new Date("2026-10-10T17:00:00.000Z");
    expect(weeklyMomentum([{ at: sundayMorningInKualaLumpur, by: 1 }], weekStart)).toEqual({
      current: 1,
      previous: 0,
    });
  });

  it("supports any pair of windows", () => {
    const moves = [{ at: new Date("2026-09-15T03:00:00.000Z"), by: 3 }];
    expect(momentumOf(moves, day("2026-10-01"), day("2026-09-01"))).toEqual({ current: 0, previous: 3 });
  });
});

describe("requestMomentum", () => {
  const weekStart = day("2026-10-11");
  const thisWeek = new Date("2026-10-12T03:00:00.000Z");
  const lastWeek = new Date("2026-10-06T03:00:00.000Z");
  const longAgo = new Date("2026-08-01T03:00:00.000Z");

  it("nets new requests against decisions for the pending queue", () => {
    const momentum = requestMomentum(
      [
        { status: "PENDING", createdAt: thisWeek, reviewedAt: null },
        { status: "PENDING", createdAt: thisWeek, reviewedAt: null },
        { status: "APPROVED", createdAt: longAgo, reviewedAt: thisWeek },
        { status: "REJECTED", createdAt: lastWeek, reviewedAt: lastWeek },
      ],
      weekStart,
    );
    expect(momentum.PENDING).toEqual({ current: 1, previous: 0 });
    expect(momentum.APPROVED).toEqual({ current: 1, previous: 0 });
    expect(momentum.REJECTED).toEqual({ current: 0, previous: 1 });
  });
});

describe("enrolmentMoves", () => {
  it("counts a join as +1 and a drop as -1", () => {
    const joined = day("2026-10-01");
    const dropped = day("2026-10-05");
    expect(enrolmentMoves([{ enrolledAt: joined, droppedAt: dropped }, { enrolledAt: joined, droppedAt: null }])).toEqual([
      { at: joined, by: 1 },
      { at: dropped, by: -1 },
      { at: joined, by: 1 },
    ]);
  });
});

describe("pointChange", () => {
  it("is null when either side has no data", () => {
    expect(pointChange(80, null)).toBeNull();
    expect(pointChange(null, 80)).toBeNull();
    expect(pointChange(85, 80)).toBe(5);
  });
});

describe("monthlyAttendanceRates", () => {
  it("gives a rate per recent month and null for months with nothing marked", () => {
    const rows = [
      { status: "PRESENT" as const, date: day("2026-10-02") },
      { status: "ABSENT" as const, date: day("2026-10-03") },
      { status: "LATE" as const, date: day("2026-08-20") },
    ];
    expect(monthlyAttendanceRates(rows, day("2026-10-11"), 3)).toEqual([
      { code: "2026-08", rate: 100, marked: 1 },
      { code: "2026-09", rate: null, marked: 0 },
      { code: "2026-10", rate: 50, marked: 2 },
    ]);
  });
});

describe("invoice moves", () => {
  const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
  const today = day("2026-10-11");
  const weekStart = day("2026-10-11");
  const invoices = [
    { total: 100, issuedOn: day("2026-10-01"), dueDate: day("2026-10-06"), paidAt: day("2026-10-12") },
    { total: 50, issuedOn: day("2026-10-11"), dueDate: day("2026-10-20"), paidAt: null },
    { total: 80, issuedOn: day("2026-10-02"), dueDate: day("2026-10-08"), paidAt: day("2026-10-07") },
  ];

  it("adds billed totals and subtracts them once paid", () => {
    expect(weeklyMomentum(outstandingMoves(invoices), weekStart)).toEqual({ current: -50, previous: -80 });
  });

  it("counts invoices falling overdue and those paid late", () => {
    expect(weeklyMomentum(overdueMoves(invoices, today), weekStart)).toEqual({ current: -1, previous: 1 });
  });
});
