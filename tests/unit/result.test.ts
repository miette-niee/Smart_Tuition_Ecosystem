import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPrismaMock, asMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { guarded, fail } = await import("@/services/actions/result");
const { AuthorizationError } = await import("@/middleware/auth/guards");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue(null as never);
});

describe("guarded", () => {
  it("logs an unexpected error to the database and returns a generic failure", async () => {
    db.errorLog.create.mockResolvedValue({});

    const result = await guarded(async () => {
      throw new Error("Unexpected blow-up");
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/could not save/i);
    expect(db.errorLog.create).toHaveBeenCalledOnce();
    expect(db.errorLog.create.mock.calls[0][0].data.message).toBe("Unexpected blow-up");
  });

  it("does not log an AuthorizationError — that is an expected, handled outcome", async () => {
    const result = await guarded(async () => {
      throw new AuthorizationError("Not allowed.");
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("Not allowed.");
    expect(db.errorLog.create).not.toHaveBeenCalled();
  });

  it("passes through a plain fail() result without logging", async () => {
    const result = await guarded(async () => fail("Nope."));

    expect(result.ok).toBe(false);
    expect(db.errorLog.create).not.toHaveBeenCalled();
  });
});
