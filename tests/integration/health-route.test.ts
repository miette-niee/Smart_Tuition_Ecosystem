import { beforeEach, describe, expect, it, vi } from "vitest";

const queryRaw = vi.fn();
vi.mock("@/models/db/controlPlanePrisma", () => ({ controlPlanePrisma: { $queryRaw: queryRaw } }));

const { GET } = await import("@/app/api/health/route");

beforeEach(() => {
  queryRaw.mockReset();
});

describe("GET /api/health", () => {
  it("reports ok without needing a branch hostname", async () => {
    queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("reports degraded without leaking the database error", async () => {
    queryRaw.mockRejectedValue(new Error("password authentication failed"));
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "degraded" });
  });
});
