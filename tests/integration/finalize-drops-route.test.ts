import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/monitoring/cronAlert", () => ({
  notifyCronFailure: vi.fn(),
  pingCronHeartbeat: vi.fn(),
}));

const { prisma } = await import("@/models/db/prisma");
const { notifyCronFailure, pingCronHeartbeat } = await import("@/lib/monitoring/cronAlert");
const { GET, POST } = await import("@/app/api/cron/finalize-drops/route");

const db = asMock(prisma);
const ORIGINAL_SECRET = process.env.CRON_SECRET;

function request(headers: Record<string, string> = {}, method = "POST") {
  return new Request("http://localhost/api/cron/finalize-drops", { method, headers });
}

beforeEach(() => {
  vi.clearAllMocks();
  db.invoice.updateMany.mockResolvedValue({ count: 0 });
});

afterEach(() => {
  process.env.CRON_SECRET = ORIGINAL_SECRET;
});

describe("POST /api/cron/finalize-drops", () => {
  it("refuses every request when no secret is configured", async () => {
    delete process.env.CRON_SECRET;

    const response = await POST(request({ authorization: "Bearer anything" }));

    expect(response.status).toBe(503);
    expect(db.enrolment.findMany).not.toHaveBeenCalled();
  });

  it("refuses a request with the wrong token", async () => {
    process.env.CRON_SECRET = "correct-token";

    const response = await POST(request({ authorization: "Bearer wrong-token" }));

    expect(response.status).toBe(401);
    expect(db.enrolment.findMany).not.toHaveBeenCalled();
  });

  it("drops every enrolment whose pending-drop date has arrived", async () => {
    process.env.CRON_SECRET = "correct-token";
    db.enrolment.findMany.mockResolvedValue([{ id: "enr-1" }, { id: "enr-2" }]);
    db.enrolment.updateMany.mockResolvedValue({ count: 2 });

    const response = await POST(request({ authorization: "Bearer correct-token" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.branches[0].result.dropped).toBe(2);
    expect(db.enrolment.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["enr-1", "enr-2"] } },
      data: expect.objectContaining({ status: "DROPPED" }),
    });
    expect(pingCronHeartbeat).toHaveBeenCalledOnce();
  });

  it("skips the update entirely when nothing is due", async () => {
    process.env.CRON_SECRET = "correct-token";
    db.enrolment.findMany.mockResolvedValue([]);

    const response = await POST(request({ authorization: "Bearer correct-token" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.branches[0].result.dropped).toBe(0);
    expect(db.enrolment.updateMany).not.toHaveBeenCalled();
  });

  it("returns 500 and notifies the alert channel when the update throws", async () => {
    process.env.CRON_SECRET = "correct-token";
    db.enrolment.findMany.mockRejectedValue(new Error("boom"));

    const response = await POST(request({ authorization: "Bearer correct-token" }));

    expect(response.status).toBe(500);
    expect(notifyCronFailure).toHaveBeenCalledWith("finalize-drops (test-branch)", "boom");
    expect(pingCronHeartbeat).toHaveBeenCalledOnce();
  });
});

describe("GET /api/cron/finalize-drops", () => {
  it("behaves the same as POST — EventBridge Scheduler is configured to issue GET", async () => {
    process.env.CRON_SECRET = "correct-token";
    db.enrolment.findMany.mockResolvedValue([]);

    const response = await GET(request({ authorization: "Bearer correct-token" }, "GET"));

    expect(response.status).toBe(200);
  });
});

describe("overdue sweep", () => {
  it("marks unpaid invoices overdue once their due date has passed", async () => {
    process.env.CRON_SECRET = "correct-token";
    db.enrolment.findMany.mockResolvedValue([]);
    db.invoice.updateMany.mockResolvedValue({ count: 3 });

    const response = await POST(request({ authorization: "Bearer correct-token" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.branches[0].result.markedOverdue).toBe(3);

    const args = db.invoice.updateMany.mock.calls[0][0];
    expect(args.where.status).toBe("UNPAID");
    expect(args.where.dueDate.lt).toBeInstanceOf(Date);
    expect(args.data.status).toBe("OVERDUE");
  });

  it("leaves invoices that are not yet due alone", async () => {
    process.env.CRON_SECRET = "correct-token";
    db.enrolment.findMany.mockResolvedValue([]);

    const response = await POST(request({ authorization: "Bearer correct-token" }));
    const body = await response.json();

    expect(body.branches[0].result.markedOverdue).toBe(0);
    expect(body.branches[0].result.dropped).toBe(0);
  });
});
