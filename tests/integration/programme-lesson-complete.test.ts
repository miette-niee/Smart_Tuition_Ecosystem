import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { markLessonComplete } = await import("@/services/actions/programmes");

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

const FIELDS = { programmeId: "programme-1", lessonId: "lesson-1" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
  db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
  db.programmeEnrolment.findUnique.mockResolvedValue({ status: "ACTIVE" });
  db.programmeProgress.findFirst.mockResolvedValue(null);
});

describe("markLessonComplete", () => {
  it("records completion for a published lesson in the enrolled programme", async () => {
    db.programmeLesson.findFirst.mockResolvedValue({ id: "lesson-1" });

    const result = await markLessonComplete(null, form(FIELDS));

    expect(result.ok).toBe(true);
    expect(db.programmeLesson.findFirst.mock.calls[0][0].where).toEqual({
      id: "lesson-1",
      status: "PUBLISHED",
      module: { level: { programmeId: "programme-1" } },
    });
    expect(db.programmeProgress.create).toHaveBeenCalledOnce();
  });

  it("refuses a lesson from another programme or one that is not published", async () => {
    db.programmeLesson.findFirst.mockResolvedValue(null);

    const result = await markLessonComplete(null, form(FIELDS));

    expect(result.ok).toBe(false);
    expect(db.programmeProgress.create).not.toHaveBeenCalled();
    expect(db.programmeProgress.update).not.toHaveBeenCalled();
  });

  it("refuses a student who is not actively enrolled", async () => {
    db.programmeEnrolment.findUnique.mockResolvedValue({ status: "WITHDRAWN" });

    const result = await markLessonComplete(null, form(FIELDS));

    expect(result.ok).toBe(false);
    expect(db.programmeProgress.create).not.toHaveBeenCalled();
  });
});
