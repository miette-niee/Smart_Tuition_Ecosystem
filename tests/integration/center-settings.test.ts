import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { updateCenterSettings } = await import("@/services/actions/admin");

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

describe("updateCenterSettings", () => {
  it("splits Center Coordinates back into two settings rows", async () => {
    const result = await updateCenterSettings(
      null,
      form({ center_coordinates: "3.1390, 101.6869", term_start: "2026-01-01" }),
    );

    expect(result.ok).toBe(true);
    const keys = db.systemSetting.upsert.mock.calls.map(
      (call: unknown[]) => (call[0] as { where: { key: string } }).where.key,
    );
    expect(keys).toContain("center_lat");
    expect(keys).toContain("center_lng");
  });

  it("rejects malformed coordinates", async () => {
    const result = await updateCenterSettings(
      null,
      form({ center_coordinates: "not-a-coordinate" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.center_coordinates).toBeTruthy();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("saves every known field present in the submission", async () => {
    await updateCenterSettings(
      null,
      form({
        term_start: "2026-01-01",
        term_end: "2026-11-30",
        checkin_radius_m: "150",
      }),
    );

    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(db.systemSetting.upsert).toHaveBeenCalledTimes(3);
  });

  it("refuses anyone who is not a system admin", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const result = await updateCenterSettings(
      null,
      form({ term_start: "2026-01-01" }),
    );

    expect(result.ok).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("a plain front-desk Admin can update center config too", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);

    const result = await updateCenterSettings(
      null,
      form({ term_start: "2026-01-01" }),
    );

    expect(result.ok).toBe(true);
    expect(db.$transaction).toHaveBeenCalledOnce();
  });
});
