import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const {
  requireStudentProfile,
  requireTutorProfile,
  assertCanAccessStudent,
  AuthorizationError,
} = await import("@/middleware/auth/guards");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("profiles the year-end rollover has retired", () => {
  it("refuses a student profile that has been soft-deleted", async () => {
    db.studentProfile.findUnique.mockResolvedValue({
      id: "s1",
      userId: "u1",
      deletedAt: new Date("2026-12-31"),
    });

    await expect(requireStudentProfile("u1")).rejects.toThrow(AuthorizationError);
  });

  it("still accepts a live student profile", async () => {
    db.studentProfile.findUnique.mockResolvedValue({
      id: "s1",
      userId: "u1",
      deletedAt: null,
    });

    await expect(requireStudentProfile("u1")).resolves.toMatchObject({ id: "s1" });
  });

  it("refuses a soft-deleted tutor profile", async () => {
    db.tutorProfile.findUnique.mockResolvedValue({
      id: "t1",
      userId: "u2",
      deletedAt: new Date("2026-12-31"),
    });

    await expect(requireTutorProfile("u2")).rejects.toThrow(AuthorizationError);
  });

  it("will not let a retired student reach their own old record", async () => {
    db.studentProfile.findUnique.mockResolvedValue({
      id: "s1",
      deletedAt: new Date("2026-12-31"),
    });

    await expect(
      assertCanAccessStudent(sessionUser("STUDENT"), "s1"),
    ).rejects.toThrow(AuthorizationError);
  });
});
