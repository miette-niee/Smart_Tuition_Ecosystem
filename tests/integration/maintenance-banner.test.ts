import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { updateMaintenanceBanner } = await import("@/services/actions/admin");
const { getMaintenanceBanner } = await import("@/services/queries/settings");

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

describe("updateMaintenanceBanner", () => {
  it("saves the active flag and message as two settings rows", async () => {
    const result = await updateMaintenanceBanner(
      null,
      form({ maintenance_banner_active: "true", maintenance_banner_message: "Down for upgrades." }),
    );

    expect(result.ok).toBe(true);
    expect(db.$transaction).toHaveBeenCalledOnce();
    const keys = db.systemSetting.upsert.mock.calls.map((call: unknown[]) => (call[0] as { where: { key: string } }).where.key);
    expect(keys).toContain("maintenance_banner_active");
    expect(keys).toContain("maintenance_banner_message");
  });

  it("treats a missing active field as off", async () => {
    await updateMaintenanceBanner(null, form({ maintenance_banner_message: "" }));

    const activeCall = db.systemSetting.upsert.mock.calls.find(
      (call: unknown[]) => (call[0] as { where: { key: string } }).where.key === "maintenance_banner_active",
    );
    expect((activeCall![0] as { update: { value: string } }).update.value).toBe("false");
  });

  it("refuses anyone who is not a system admin", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);

    const result = await updateMaintenanceBanner(
      null,
      form({ maintenance_banner_active: "true" }),
    );

    expect(result.ok).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("getMaintenanceBanner", () => {
  it("returns null when the banner is off", async () => {
    db.systemSetting.findMany.mockResolvedValue([
      { key: "maintenance_banner_active", value: "false" },
    ] as never);

    expect(await getMaintenanceBanner()).toBeNull();
  });

  it("returns the saved message when on", async () => {
    db.systemSetting.findMany.mockResolvedValue([
      { key: "maintenance_banner_active", value: "true" },
      { key: "maintenance_banner_message", value: "Down for upgrades." },
    ] as never);

    expect(await getMaintenanceBanner()).toEqual({ message: "Down for upgrades." });
  });

  it("falls back to a default message when on but blank", async () => {
    db.systemSetting.findMany.mockResolvedValue([
      { key: "maintenance_banner_active", value: "true" },
    ] as never);

    const result = await getMaintenanceBanner();
    expect(result?.message).toMatch(/maintenance/i);
  });
});
