import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const { recordLastLogin } = await import("@/middleware/auth/lastLogin");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("recordLastLogin", () => {
  it("stamps the user's last sign-in time", async () => {
    await recordLastLogin("user-1");

    const [{ where, data }] = db.user.update.mock.calls[0];
    expect(where).toEqual({ id: "user-1" });
    expect(data.lastLoginAt).toBeInstanceOf(Date);
  });

  it("never lets a failed write block the sign-in", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    db.user.update.mockRejectedValueOnce(new Error("database unavailable"));

    await expect(recordLastLogin("user-1")).resolves.toBeUndefined();
    quiet.mockRestore();
  });
});
