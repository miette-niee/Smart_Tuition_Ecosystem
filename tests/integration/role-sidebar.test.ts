import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { getHiddenNavHrefs } = await import("@/services/queries/roleNav");
const { updateRoleSidebar } = await import("@/services/actions/admin");
const { isLockedNavHref, NAV_BY_ROLE } = await import("@/components/layout/nav");
const { sectionsForRole } = await import("@/components/layout/sections");
const { Role } = await import("@prisma/client");

const db = asMock(prisma);

function form(entries: [string, string][]) {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("SYSTEM_ADMIN") } as never);
});

describe("getHiddenNavHrefs", () => {
  it("returns nothing when the setting is missing", async () => {
    db.systemSetting.findUnique.mockResolvedValue(null);
    expect(await getHiddenNavHrefs("STUDENT")).toEqual([]);
  });

  it("drops hrefs that no longer exist in the role's nav", async () => {
    db.systemSetting.findUnique.mockResolvedValue({
      value: JSON.stringify(["/student/transport", "/student/gone"]),
    });
    expect(await getHiddenNavHrefs("STUDENT")).toEqual(["/student/transport"]);
  });

  it("survives a value that is not JSON", async () => {
    db.systemSetting.findUnique.mockResolvedValue({ value: "not json" });
    expect(await getHiddenNavHrefs("STUDENT")).toEqual([]);
  });
});

describe("updateRoleSidebar saving sections", () => {
  it("hides every registered section the form did not mark visible", async () => {
    db.systemSetting.upsert.mockResolvedValue({});
    const visible = "student.attendance.bySubject";

    const result = await updateRoleSidebar(
      null,
      form([
        ["role", "STUDENT"],
        ["visibleSections", visible],
      ]),
    );

    expect(result.ok).toBe(true);
    const sectionCall = db.systemSetting.upsert.mock.calls.find(
      (call) => call[0]?.where?.key === "sections_hidden_STUDENT",
    );
    expect(sectionCall).toBeDefined();
    const stored = JSON.parse(sectionCall![0].create.value);
    const expected = sectionsForRole(Role.STUDENT)
      .map((section) => section.key)
      .filter((key) => key !== visible);
    expect(stored).toEqual(expected);
    expect(stored).not.toContain(visible);
  });
});

describe("updateRoleSidebar", () => {
  it("stores everything the form did not mark visible", async () => {
    db.systemSetting.upsert.mockResolvedValue({});

    const visible = NAV_BY_ROLE.STUDENT.filter(
      (item) => item.href !== "/student/transport",
    ).map((item) => ["visibleHrefs", item.href] as [string, string]);

    const result = await updateRoleSidebar(null, form([["role", "STUDENT"], ...visible]));

    expect(result.ok).toBe(true);
    const args = db.systemSetting.upsert.mock.calls[0][0];
    expect(args.where.key).toBe("sidebar_hidden_STUDENT");
    expect(JSON.parse(args.create.value)).toEqual(["/student/transport"]);
  });

  it("never hides the dashboard or settings", async () => {
    db.systemSetting.upsert.mockResolvedValue({});

    const result = await updateRoleSidebar(null, form([["role", "STUDENT"]]));

    expect(result.ok).toBe(true);
    const hidden: string[] = JSON.parse(
      db.systemSetting.upsert.mock.calls[0][0].create.value,
    );
    expect(hidden).not.toContain("/student");
    expect(hidden).not.toContain("/student/settings");
    expect(hidden.every((href) => !isLockedNavHref("STUDENT", href))).toBe(true);
  });

  it("refuses an unknown role", async () => {
    const result = await updateRoleSidebar(null, form([["role", "WIZARD"]]));
    expect(result.ok).toBe(false);
    expect(db.systemSetting.upsert).not.toHaveBeenCalled();
  });

  it("is closed to a plain admin", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
    const result = await updateRoleSidebar(null, form([["role", "STUDENT"]]));
    expect(result.ok).toBe(false);
    expect(db.systemSetting.upsert).not.toHaveBeenCalled();
  });
});

