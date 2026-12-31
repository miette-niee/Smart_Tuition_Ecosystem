import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { logError } = await import("@/services/errorLog");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("logError", () => {
  it("records the message, stack, source and signed-in user", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("SYSTEM_ADMIN") } as never);
    db.errorLog.create.mockResolvedValue({});

    await logError(new Error("Something broke"), { source: "action" });

    expect(db.errorLog.create).toHaveBeenCalledOnce();
    const data = db.errorLog.create.mock.calls[0][0].data;
    expect(data.message).toBe("Something broke");
    expect(data.stack).toContain("Something broke");
    expect(data.source).toBe("action");
    expect(data.userEmail).toBe("test@example.com");
    expect(data.userRole).toBe("SYSTEM_ADMIN");
  });

  it("logs anonymously when there is no session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    db.errorLog.create.mockResolvedValue({});

    await logError(new Error("Anonymous failure"), { source: "request", path: "/broken" });

    const data = db.errorLog.create.mock.calls[0][0].data;
    expect(data.userId).toBeUndefined();
    expect(data.path).toBe("/broken");
  });

  it("handles a non-Error thrown value", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    db.errorLog.create.mockResolvedValue({});

    await logError("just a string", { source: "action" });

    const data = db.errorLog.create.mock.calls[0][0].data;
    expect(data.message).toBe("just a string");
    expect(data.stack).toBeUndefined();
  });

  it("truncates an oversized message and stack", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    db.errorLog.create.mockResolvedValue({});

    const error = new Error("x".repeat(3000));
    error.stack = "y".repeat(10000);
    await logError(error, { source: "action" });

    const data = db.errorLog.create.mock.calls[0][0].data;
    expect(data.message.length).toBe(2000);
    expect(data.stack.length).toBe(8000);
  });

  it("never throws even when the database write fails", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    db.errorLog.create.mockRejectedValue(new Error("DB is down"));

    await expect(logError(new Error("whatever"), { source: "action" })).resolves.toBeUndefined();
  });
});
