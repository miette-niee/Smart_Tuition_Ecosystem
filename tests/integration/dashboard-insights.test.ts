import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const { getStudentInsights, getTutorInsights } = await import("@/services/queries/dashboard");

const db = asMock(prisma);
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-26T04:00:00.000Z"));
});

afterAll(() => {
  vi.useRealTimers();
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getStudentInsights", () => {
  it("ignores homework due before the student joined the class", async () => {
    db.enrolment.findMany.mockResolvedValue([{ courseOfferingId: "class-1", enrolledAt: day("2026-09-01") }]);
    db.homework.findMany.mockResolvedValue([
      { dueDate: day("2026-08-20"), courseOfferingId: "class-1", submissions: [] },
      { dueDate: day("2026-09-05"), courseOfferingId: "class-1", submissions: [{ submittedAt: new Date("2026-09-05T10:00:00Z") }] },
      { dueDate: day("2026-09-06"), courseOfferingId: "class-1", submissions: [] },
      { dueDate: day("2026-09-07"), courseOfferingId: "class-1", submissions: [{ submittedAt: new Date("2026-09-09T10:00:00Z") }] },
    ]);

    const insights = await getStudentInsights("student-1");

    expect(insights.homework).toMatchObject({ onTime: 1, late: 1, missed: 1, due: 3, onTimeRate: 33 });
  });

  it("totals what is still owed after part-payments and finds the next due date", async () => {
    db.invoice.findMany.mockResolvedValue([
      { total: 300, dueDate: day("2026-09-01"), status: "OVERDUE", payments: [{ amount: 100 }] },
      { total: 200, dueDate: day("2026-10-01"), status: "UNPAID", payments: [] },
    ]);

    const insights = await getStudentInsights("student-1");

    expect(insights.fees).toEqual({
      outstanding: 400,
      overdueCount: 1,
      openCount: 2,
      nextDue: day("2026-10-01"),
    });
  });

  it("counts present and late as attended, per subject", async () => {
    const mark = (status: string, date: string, subject: string) => ({
      status,
      classSession: { date: day(date), courseOffering: { subject: { name: subject } } },
    });
    db.attendance.findMany.mockResolvedValue([
      mark("PRESENT", "2026-09-20", "Maths"),
      mark("LATE", "2026-09-13", "Maths"),
      mark("ABSENT", "2026-09-06", "Science"),
      mark("EXCUSED", "2026-08-01", "Science"),
    ]);

    const insights = await getStudentInsights("student-1");

    expect(insights.attendanceBySubject).toEqual([
      { subject: "Maths", rate: 100, marked: 2 },
      { subject: "Science", rate: 0, marked: 2 },
    ]);
    expect(insights.attendanceRecent).toBe(67);
    expect(insights.attendancePrior).toBe(0);
  });
});

describe("getTutorInsights", () => {
  it("flags low attendance only once enough sessions are marked, and low quiz averages", async () => {
    const mark = (studentId: string, status: string) => ({
      studentId,
      status,
      classSession: { courseOfferingId: "class-1", date: day("2026-09-20") },
    });
    db.attendance.findMany.mockResolvedValue([
      mark("steady", "PRESENT"),
      mark("steady", "PRESENT"),
      mark("steady", "PRESENT"),
      mark("slipping", "PRESENT"),
      mark("slipping", "ABSENT"),
      mark("slipping", "ABSENT"),
      mark("slipping", "PRESENT"),
      mark("new", "ABSENT"),
      mark("new", "ABSENT"),
    ]);
    db.quizSubmission.findMany.mockResolvedValue([
      { studentId: "new", score: 4, maxScoreSnapshot: 10, quiz: { courseOfferingId: "class-1" } },
      { studentId: "steady", score: 9, maxScoreSnapshot: 10, quiz: { courseOfferingId: "class-1" } },
    ]);
    db.homework.findMany.mockResolvedValue([]);
    db.studentProfile.findMany.mockResolvedValue([
      { id: "slipping", user: { name: "Slipping Student" } },
      { id: "new", user: { name: "New Student" } },
    ]);

    const insights = await getTutorInsights("tutor-1");

    expect(insights.watchList).toEqual([
      { studentId: "slipping", name: "Slipping Student", rate: 50, average: null, reasons: ["50% attendance"] },
      { studentId: "new", name: "New Student", rate: null, average: 40, reasons: ["40% quiz average"] },
    ]);
    expect(insights.watchTotal).toBe(2);
  });
});
