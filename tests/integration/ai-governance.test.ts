import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { updateAiDefaultModel, setAiAccess } = await import("@/services/actions/admin");
const { getDefaultAiModel, isAiBlocked, assertAiNotBlocked } = await import("@/services/ai/access");

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("SYSTEM_ADMIN") } as never);
});

describe("updateAiDefaultModel", () => {
  it("saves a valid model id as a system setting", async () => {
    db.systemSetting.upsert.mockResolvedValue({});

    const result = await updateAiDefaultModel(null, form({ model: "claude-sonnet-5" }));

    expect(result.ok).toBe(true);
    const call = db.systemSetting.upsert.mock.calls[0][0];
    expect(call.where.key).toBe("ai_default_model");
    expect(call.create.value).toBe("claude-sonnet-5");
  });

  it("refuses a model id that isn't in the allowlist", async () => {
    const result = await updateAiDefaultModel(null, form({ model: "gpt-4" }));

    expect(result.ok).toBe(false);
    expect(db.systemSetting.upsert).not.toHaveBeenCalled();
  });

  it("refuses anyone who is not a system admin", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);

    const result = await updateAiDefaultModel(null, form({ model: "claude-sonnet-5" }));

    expect(result.ok).toBe(false);
    expect(db.systemSetting.upsert).not.toHaveBeenCalled();
  });
});

describe("getDefaultAiModel", () => {
  it("returns the saved model when it's a real, currently-offered one", async () => {
    db.systemSetting.findUnique.mockResolvedValue({ value: "claude-haiku-4-5" });
    expect(await getDefaultAiModel()).toBe("claude-haiku-4-5");
  });

  it("falls back to the built-in default when nothing is saved", async () => {
    db.systemSetting.findUnique.mockResolvedValue(null);
    expect(await getDefaultAiModel()).toBe("claude-opus-5");
  });

  it("falls back when the saved value no longer names a real model", async () => {
    db.systemSetting.findUnique.mockResolvedValue({ value: "gpt-4" });
    expect(await getDefaultAiModel()).toBe("claude-opus-5");
  });
});

describe("setAiAccess", () => {
  it("creates a block row naming the system admin who set it", async () => {
    db.aiAccessBlock.upsert.mockResolvedValue({});

    const result = await setAiAccess(null, form({ userId: "user-1", blocked: "true" }));

    expect(result.ok).toBe(true);
    const call = db.aiAccessBlock.upsert.mock.calls[0][0];
    expect(call.where.userId).toBe("user-1");
    expect(call.create.blockedById).toBe(sessionUser("SYSTEM_ADMIN").id);
  });

  it("removes the block row on unblock", async () => {
    db.aiAccessBlock.deleteMany.mockResolvedValue({ count: 1 });

    const result = await setAiAccess(null, form({ userId: "user-1", blocked: "false" }));

    expect(result.ok).toBe(true);
    expect(db.aiAccessBlock.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(db.aiAccessBlock.upsert).not.toHaveBeenCalled();
  });

  it("refuses anyone who is not a system admin — a plain admin cannot block AI access", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);

    const result = await setAiAccess(null, form({ userId: "user-1", blocked: "true" }));

    expect(result.ok).toBe(false);
    expect(db.aiAccessBlock.upsert).not.toHaveBeenCalled();
  });
});

describe("isAiBlocked / assertAiNotBlocked", () => {
  it("is false and does not throw when no block row exists", async () => {
    db.aiAccessBlock.findUnique.mockResolvedValue(null);
    expect(await isAiBlocked("user-1")).toBe(false);
    await expect(assertAiNotBlocked("user-1")).resolves.toBeUndefined();
  });

  it("is true and throws once a block row exists", async () => {
    db.aiAccessBlock.findUnique.mockResolvedValue({ userId: "user-1" });
    expect(await isAiBlocked("user-1")).toBe(true);
    await expect(assertAiNotBlocked("user-1")).rejects.toThrow(/AI access/i);
  });
});
