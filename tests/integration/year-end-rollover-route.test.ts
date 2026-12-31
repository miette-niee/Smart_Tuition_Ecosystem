import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/rollover", () => ({ runYearEndRollover: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/monitoring/cronAlert", () => ({
  notifyCronFailure: vi.fn(),
  pingCronHeartbeat: vi.fn(),
}));

const { runYearEndRollover } = await import("@/services/rollover");
const { notifyCronFailure, pingCronHeartbeat } = await import("@/lib/monitoring/cronAlert");
const { GET, POST } = await import("@/app/api/cron/year-end-rollover/route");

const ORIGINAL_SECRET = process.env.CRON_SECRET;
const NOT_DUE = {
  ran: false,
  year: 2026,
  studentsBumped: 0,
  studentsGraduated: 0,
  enrolmentsEnded: 0,
  mcApplicationsRejected: 0,
};

function request(headers: Record<string, string> = {}, method = "POST") {
  return new Request("http://localhost/api/cron/year-end-rollover", { method, headers });
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  process.env.CRON_SECRET = ORIGINAL_SECRET;
});

describe("POST /api/cron/year-end-rollover", () => {
  it("refuses every request when no secret is configured", async () => {
    delete process.env.CRON_SECRET;

    const response = await POST(request({ authorization: "Bearer anything" }));

    expect(response.status).toBe(503);
    expect(runYearEndRollover).not.toHaveBeenCalled();
  });

  it("refuses a request with the wrong token", async () => {
    process.env.CRON_SECRET = "correct-token";

    const response = await POST(request({ authorization: "Bearer wrong-token" }));

    expect(response.status).toBe(401);
  });

  it("reports not-due without side effects when the rollover isn't scheduled yet", async () => {
    process.env.CRON_SECRET = "correct-token";
    vi.mocked(runYearEndRollover).mockResolvedValue(NOT_DUE);

    const response = await POST(request({ authorization: "Bearer correct-token" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.branches[0].result.ran).toBe(false);
    expect(pingCronHeartbeat).toHaveBeenCalledOnce();
  });

  it("runs the rollover and reports what it did when due", async () => {
    process.env.CRON_SECRET = "correct-token";
    vi.mocked(runYearEndRollover).mockResolvedValue({
      ran: true,
      year: 2026,
      studentsBumped: 40,
      studentsGraduated: 5,
      enrolmentsEnded: 12,
      mcApplicationsRejected: 2,
    });

    const response = await POST(request({ authorization: "Bearer correct-token" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.branches[0].result).toMatchObject({
      ran: true,
      studentsBumped: 40,
      studentsGraduated: 5,
    });
  });

  it("returns 500 and notifies the alert channel when the rollover throws", async () => {
    process.env.CRON_SECRET = "correct-token";
    vi.mocked(runYearEndRollover).mockRejectedValue(new Error("boom"));

    const response = await POST(request({ authorization: "Bearer correct-token" }));

    expect(response.status).toBe(500);
    expect(notifyCronFailure).toHaveBeenCalledWith("year-end-rollover (test-branch)", "boom");
    expect(pingCronHeartbeat).toHaveBeenCalledOnce();
  });
});

describe("GET /api/cron/year-end-rollover", () => {
  it("behaves the same as POST — EventBridge Scheduler is configured to issue GET", async () => {
    process.env.CRON_SECRET = "correct-token";
    vi.mocked(runYearEndRollover).mockResolvedValue(NOT_DUE);

    const response = await GET(request({ authorization: "Bearer correct-token" }, "GET"));

    expect(response.status).toBe(200);
  });
});
