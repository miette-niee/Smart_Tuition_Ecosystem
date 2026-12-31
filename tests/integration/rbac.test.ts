import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const {
  assertCanAccessStudent,
  assertOwnsOffering,
  AuthorizationError,
  getSessionUser,
} = await import("@/middleware/auth/guards");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getSessionUser", () => {
  it("returns null with no session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect(await getSessionUser()).toBeNull();
  });

  it("rejects a session id that is not a UUID", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "cmsagx5gi000ew4dwhka6juvg", role: "ADMIN" },
    } as never);

    expect(await getSessionUser()).toBeNull();
  });

  it("accepts a well-formed UUID session", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { ...sessionUser("ADMIN") },
    } as never);

    const user = await getSessionUser();
    expect(user?.role).toBe("ADMIN");
  });
});

describe("assertCanAccessStudent — 6.2.7 ownership", () => {
  it("lets an admin reach any student without a lookup", async () => {
    await expect(
      assertCanAccessStudent(sessionUser("ADMIN"), "student-x"),
    ).resolves.toBeUndefined();
    expect(db.parentStudentLink.findFirst).not.toHaveBeenCalled();
  });

  it("lets a student reach only their own record", async () => {
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });

    await expect(
      assertCanAccessStudent(sessionUser("STUDENT"), "student-1"),
    ).resolves.toBeUndefined();

    await expect(
      assertCanAccessStudent(sessionUser("STUDENT"), "student-2"),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("lets a parent reach a linked child", async () => {
    db.parentStudentLink.findFirst.mockResolvedValue({ id: "link-1" });

    await expect(
      assertCanAccessStudent(sessionUser("PARENT"), "student-1"),
    ).resolves.toBeUndefined();

    const where = db.parentStudentLink.findFirst.mock.calls[0][0].where;
    expect(where.studentId).toBe("student-1");
    expect(where.parent.userId).toBe(sessionUser("PARENT").id);
  });

  it("blocks a parent from another guardian's child", async () => {
    db.parentStudentLink.findFirst.mockResolvedValue(null);

    await expect(
      assertCanAccessStudent(sessionUser("PARENT"), "someone-elses-child"),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("lets a tutor reach only students enrolled in their own classes", async () => {
    db.enrolment.findFirst.mockResolvedValue({ id: "enrol-1" });
    await expect(
      assertCanAccessStudent(sessionUser("TUTOR"), "student-1"),
    ).resolves.toBeUndefined();

    const where = db.enrolment.findFirst.mock.calls[0][0].where;
    expect(where.status).toBe("ACTIVE");
    expect(where.courseOffering.tutor.userId).toBe(sessionUser("TUTOR").id);

    db.enrolment.findFirst.mockResolvedValue(null);
    await expect(
      assertCanAccessStudent(sessionUser("TUTOR"), "not-my-student"),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("blocks a driver outright — transport never exposes academic records", async () => {
    await expect(
      assertCanAccessStudent(sessionUser("DRIVER"), "student-1"),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe("assertOwnsOffering", () => {
  it("scopes a tutor to their own classes", async () => {
    db.courseOffering.findFirst.mockResolvedValue(null);

    await expect(
      assertOwnsOffering(sessionUser("TUTOR"), "someone-elses-class"),
    ).rejects.toBeInstanceOf(AuthorizationError);

    const where = db.courseOffering.findFirst.mock.calls[0][0].where;
    expect(where.tutor.userId).toBe(sessionUser("TUTOR").id);
  });

  it("does not restrict an admin", async () => {
    await expect(
      assertOwnsOffering(sessionUser("ADMIN"), "any-class"),
    ).resolves.toBeUndefined();
    expect(db.courseOffering.findFirst).not.toHaveBeenCalled();
  });
});
