import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/models/db/prisma", () => ({
  prisma: { employmentType: { upsert: vi.fn(async () => ({ id: "type-1" })) } },
}));

const { prisma } = await import("@/models/db/prisma");
const { employmentTypeIdForCode } = await import("@/services/people/profile");

describe("employmentTypeIdForCode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.employmentType.upsert).mockResolvedValue({ id: "type-1" } as never);
  });

  it("resolves a known code", async () => {
    expect(await employmentTypeIdForCode("FULL_TIME")).toBe("type-1");
  });

  it("refuses to create a lookup row for an unknown code", async () => {
    expect(await employmentTypeIdForCode("DIRECTOR")).toBeNull();
    expect(await employmentTypeIdForCode("")).toBeNull();
    expect(vi.mocked(prisma.employmentType.upsert)).not.toHaveBeenCalled();
  });
});
