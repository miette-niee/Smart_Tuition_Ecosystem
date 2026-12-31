import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/services/queries/common", () => ({
  startOfToday: vi.fn().mockReturnValue(new Date("2026-08-19T00:00:00.000Z")),
  minutesNowAtCenter: vi.fn().mockReturnValue(600),
}));
vi.mock("@/lib/monitoring/cronAlert", () => ({
  notifyCronFailure: vi.fn(),
  pingCronHeartbeat: vi.fn(),
}));

const { prisma } = await import("@/models/db/prisma");
const { notifyCronFailure, pingCronHeartbeat } = await import("@/lib/monitoring/cronAlert");
const { GET, POST } = await import("@/app/api/cron/mark-absent/route");

const db = asMock(prisma);
const ORIGINAL_SECRET = process.env.CRON_SECRET;

function request(headers: Record<string, string> = {}, method = "POST") {
  return new Request("http://localhost/api/cron/mark-absent", { method, headers });
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  process.env.CRON_SECRET = ORIGINAL_SECRET;
});

describe("POST /api/cron/mark-absent", () => {
  it("refuses every request when no secret is configured", async () => {
    delete process.env.CRON_SECRET;

    const response = await POST(request({ authorization: "Bearer anything" }));

    expect(response.status).toBe(503);
    expect(db.classSession.findMany).not.toHaveBeenCalled();
  });

  it("refuses a request with the wrong token", async () => {
    process.env.CRON_SECRET = "correct-token";

    const response = await POST(request({ authorization: "Bearer wrong-token" }));

    expect(response.status).toBe(401);
  });

  it("marks every enrolled student with no attendance row absent, and closes the session", async () => {
    process.env.CRON_SECRET = "correct-token";
    db.classSession.findMany.mockResolvedValue([
      {
        id: "sess-1",
        courseOffering: {
          enrolments: [{ studentId: "stu-1" }, { studentId: "stu-2" }],
        },
        attendance: [{ studentId: "stu-1" }],
      },
    ]);
    db.attendance.createMany.mockResolvedValue({ count: 1 });
    db.classSession.update.mockResolvedValue({});

    const response = await POST(request({ authorization: "Bearer correct-token" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.branches[0].result.sessionsClosed).toBe(1);
    expect(body.branches[0].result.markedAbsent).toBe(1);
    expect(db.attendance.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ studentId: "stu-2", status: "ABSENT" })],
    });
    expect(db.classSession.update).toHaveBeenCalledWith({
      where: { id: "sess-1" },
      data: { status: "COMPLETED" },
    });
    expect(pingCronHeartbeat).toHaveBeenCalledOnce();
  });

  it("closes a session without creating any Attendance rows when everyone was already marked", async () => {
    process.env.CRON_SECRET = "correct-token";
    db.classSession.findMany.mockResolvedValue([
      {
        id: "sess-2",
        courseOffering: { enrolments: [{ studentId: "stu-1" }] },
        attendance: [{ studentId: "stu-1" }],
      },
    ]);
    db.classSession.update.mockResolvedValue({});

    const response = await POST(request({ authorization: "Bearer correct-token" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.branches[0].result.markedAbsent).toBe(0);
    expect(db.attendance.createMany).not.toHaveBeenCalled();
  });

  it("returns 500 and notifies the alert channel when the lookup throws", async () => {
    process.env.CRON_SECRET = "correct-token";
    db.classSession.findMany.mockRejectedValue(new Error("boom"));

    const response = await POST(request({ authorization: "Bearer correct-token" }));

    expect(response.status).toBe(500);
    expect(notifyCronFailure).toHaveBeenCalledWith("mark-absent (test-branch)", "boom");
  });
});

describe("GET /api/cron/mark-absent", () => {
  it("behaves the same as POST — EventBridge Scheduler is configured to issue GET", async () => {
    process.env.CRON_SECRET = "correct-token";
    db.classSession.findMany.mockResolvedValue([]);

    const response = await GET(request({ authorization: "Bearer correct-token" }, "GET"));

    expect(response.status).toBe(200);
  });
});
