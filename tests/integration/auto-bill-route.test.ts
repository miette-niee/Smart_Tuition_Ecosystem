import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/billing/create", () => ({
  billAllUnbilledStudents: vi.fn(),
  billScheduledStudents: vi.fn(),
}));
vi.mock("@/services/queries/settings", () => ({
  getServiceTaxRate: vi.fn().mockResolvedValue(0),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/monitoring/cronAlert", () => ({
  notifyCronFailure: vi.fn(),
  pingCronHeartbeat: vi.fn(),
}));

const { billAllUnbilledStudents, billScheduledStudents } = await import("@/services/billing/create");
const { notifyCronFailure, pingCronHeartbeat } = await import("@/lib/monitoring/cronAlert");
const { GET, POST } = await import("@/app/api/cron/auto-bill/route");

const ORIGINAL_SECRET = process.env.CRON_SECRET;
const NO_SCHEDULED = { billedCount: 0, billedNames: [] };

function request(headers: Record<string, string> = {}, method = "POST") {
  return new Request("http://localhost/api/cron/auto-bill", {
    method,
    headers,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(billScheduledStudents).mockResolvedValue(NO_SCHEDULED);
});

afterEach(() => {
  process.env.CRON_SECRET = ORIGINAL_SECRET;
});

describe("POST /api/cron/auto-bill", () => {
  it("refuses every request when no secret is configured", async () => {
    delete process.env.CRON_SECRET;

    const response = await POST(request({ authorization: "Bearer anything" }));

    expect(response.status).toBe(503);
    expect(billAllUnbilledStudents).not.toHaveBeenCalled();
  });

  it("refuses a request with the wrong token", async () => {
    process.env.CRON_SECRET = "correct-token";

    const response = await POST(
      request({ authorization: "Bearer wrong-token" }),
    );

    expect(response.status).toBe(401);
    expect(billAllUnbilledStudents).not.toHaveBeenCalled();
  });

  it("refuses a request with no authorization header at all", async () => {
    process.env.CRON_SECRET = "correct-token";

    const response = await POST(request());

    expect(response.status).toBe(401);
  });

  it("bills when the token matches", async () => {
    process.env.CRON_SECRET = "correct-token";
    vi.mocked(billAllUnbilledStudents).mockResolvedValue({
      billedCount: 3,
      billedNames: ["Ahmad", "Siti", "Kumar"],
    });

    const response = await POST(
      request({ authorization: "Bearer correct-token" }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.branches[0].result.billedCount).toBe(3);
    expect(billAllUnbilledStudents).toHaveBeenCalledOnce();
  });

  it("adds recurring-schedule invoices into the reported total", async () => {
    process.env.CRON_SECRET = "correct-token";
    vi.mocked(billScheduledStudents).mockResolvedValue({
      billedCount: 2,
      billedNames: ["Recurring One", "Recurring Two"],
    });
    vi.mocked(billAllUnbilledStudents).mockResolvedValue({
      billedCount: 3,
      billedNames: ["Ahmad", "Siti", "Kumar"],
    });

    const response = await POST(request({ authorization: "Bearer correct-token" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.branches[0].result.billedCount).toBe(5);
    expect(body.branches[0].result.scheduledBilledCount).toBe(2);
  });

  it("pings the heartbeat on a successful run", async () => {
    process.env.CRON_SECRET = "correct-token";
    vi.mocked(billAllUnbilledStudents).mockResolvedValue({ billedCount: 0, billedNames: [] });

    await POST(request({ authorization: "Bearer correct-token" }));

    expect(pingCronHeartbeat).toHaveBeenCalledOnce();
    expect(notifyCronFailure).not.toHaveBeenCalled();
  });

  it("returns 500 and notifies the alert channel when billing throws", async () => {
    process.env.CRON_SECRET = "correct-token";
    vi.mocked(billAllUnbilledStudents).mockRejectedValue(new Error("boom"));

    const response = await POST(request({ authorization: "Bearer correct-token" }));

    expect(response.status).toBe(500);
    expect(notifyCronFailure).toHaveBeenCalledWith("auto-bill (test-branch)", "boom");
    expect(pingCronHeartbeat).toHaveBeenCalledOnce();
  });
});

describe("GET /api/cron/auto-bill", () => {
  it("bills when called with GET and the token matches, same as POST", async () => {
    process.env.CRON_SECRET = "correct-token";
    vi.mocked(billAllUnbilledStudents).mockResolvedValue({
      billedCount: 1,
      billedNames: ["Ahmad"],
    });

    const response = await GET(
      request({ authorization: "Bearer correct-token" }, "GET"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.branches[0].result.billedCount).toBe(1);
  });

  it("refuses a GET request with the wrong token", async () => {
    process.env.CRON_SECRET = "correct-token";

    const response = await GET(
      request({ authorization: "Bearer wrong-token" }, "GET"),
    );

    expect(response.status).toBe(401);
    expect(billAllUnbilledStudents).not.toHaveBeenCalled();
  });
});
