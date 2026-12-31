import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const {
  savePageContent,
  saveContentBlock,
  deleteContentBlock,
  moveContentBlock,
} = await import("@/services/actions/content");
const { getPageContent } = await import("@/services/queries/content");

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

describe("savePageContent", () => {
  it("saves wording for a declared slot", async () => {
    db.page.upsert.mockResolvedValue({});

    const result = await savePageContent(
      null,
      form({
        key: "student.enrolment.subjects",
        title: "Courses for {gradeLevel}",
        subtitle: "Pick one.",
      }),
    );

    expect(result.ok).toBe(true);
    expect(db.page.upsert.mock.calls[0][0].update.title).toBe(
      "Courses for {gradeLevel}",
    );
  });

  it("refuses a key that is not an editable slot", async () => {
    const result = await savePageContent(
      null,
      form({ key: "student.secrets", title: "Anything" }),
    );

    expect(result.ok).toBe(false);
    expect(db.page.upsert).not.toHaveBeenCalled();
  });

  it("is system-admin-only", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const result = await savePageContent(
      null,
      form({ key: "student.enrolment", title: "Hi" }),
    );

    expect(result.ok).toBe(false);
    expect(db.page.upsert).not.toHaveBeenCalled();
  });

  it("a plain front-desk Admin can edit page content too", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
    db.page.upsert.mockResolvedValue({});

    const result = await savePageContent(
      null,
      form({ key: "student.enrolment", title: "Hi" }),
    );

    expect(result.ok).toBe(true);
    expect(db.page.upsert).toHaveBeenCalledOnce();
  });

  it("rejects an over-long heading", async () => {
    const result = await savePageContent(
      null,
      form({ key: "student.enrolment", title: "x".repeat(121) }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.title).toBeTruthy();
  });
});

describe("getPageContent", () => {
  it("falls back to the built-in wording when nothing is saved", async () => {
    db.page.findMany.mockResolvedValue([]);

    const copy = await getPageContent(["student.enrolment.subjects"], {
      gradeLevel: "Form 4",
    });

    expect(copy.get("student.enrolment.subjects")!.title).toBe(
      "Subjects for Form 4",
    );
    expect(copy.get("student.enrolment.subjects")!.edited).toBe(false);
  });

  it("prefers the admin's wording and fills placeholders in it", async () => {
    db.page.findMany.mockResolvedValue([
      {
        key: "student.enrolment.subjects",
        title: "Courses for {gradeLevel}",
        subtitle: null,
      },
    ]);

    const copy = await getPageContent(["student.enrolment.subjects"], {
      gradeLevel: "Form 4",
    });
    const resolved = copy.get("student.enrolment.subjects")!;

    expect(resolved.title).toBe("Courses for Form 4");
    expect(resolved.edited).toBe(true);
    expect(resolved.subtitle).toContain("Open a subject");
  });

  it("treats a cleared field as 'use the built-in wording'", async () => {
    db.page.findMany.mockResolvedValue([
      { key: "student.enrolment", title: "   ", subtitle: "" },
    ]);

    const copy = await getPageContent(["student.enrolment"], {
      gradeLevel: "Form 1",
    });

    expect(copy.get("student.enrolment")!.title).toBe("Enrolment");
  });
});

describe("content blocks", () => {
  beforeEach(() => {
    db.page.upsert.mockResolvedValue({ id: "page-1" });
    db.tone.upsert.mockImplementation(
      async ({ where }: { where: { code: string } }) => ({ id: `tone-${where.code}` }),
    );
  });

  it("refuses to add a box to a slot that does not accept them", async () => {
    const result = await saveContentBlock(
      null,
      form({ pageKey: "student.enrolment.mine", heading: "Hi" }),
    );

    expect(result.ok).toBe(false);
    expect(db.pageBlock.create).not.toHaveBeenCalled();
  });

  it("requires a heading or some text", async () => {
    const result = await saveContentBlock(
      null,
      form({ pageKey: "student.enrolment", heading: "", body: "" }),
    );

    expect(result.ok).toBe(false);
    expect(db.pageBlock.create).not.toHaveBeenCalled();
  });

  it("adds a new box after the existing ones", async () => {
    db.pageBlock.findFirst.mockResolvedValue({ sortOrder: 4 });
    db.pageBlock.create.mockResolvedValue({});

    const result = await saveContentBlock(
      null,
      form({ pageKey: "student.enrolment", heading: "Notice", body: "Text" }),
    );

    expect(result.ok).toBe(true);
    expect(db.pageBlock.create.mock.calls[0][0].data.sortOrder).toBe(5);
  });

  it("falls back to a safe tone when given an unknown one", async () => {
    db.pageBlock.findFirst.mockResolvedValue(null);
    db.pageBlock.create.mockResolvedValue({});

    await saveContentBlock(
      null,
      form({ pageKey: "student.enrolment", heading: "Notice", tone: "NEON" }),
    );

    expect(db.tone.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { code: "INFO" } }),
    );
    expect(db.pageBlock.create.mock.calls[0][0].data.toneId).toBe("tone-INFO");
  });

  it("swaps positions in one transaction when reordering", async () => {
    db.pageBlock.findUnique.mockResolvedValue({
      id: "b2",
      pageKey: "student.enrolment",
      sortOrder: 2,
    });
    db.pageBlock.findFirst.mockResolvedValue({ id: "b1", sortOrder: 1 });

    const result = await moveContentBlock(
      null,
      form({ id: "b2", direction: "up" }),
    );

    expect(result.ok).toBe(true);
    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(db.pageBlock.update).toHaveBeenCalledTimes(2);
  });

  it("deleting is admin-only", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);

    const result = await deleteContentBlock(null, form({ id: "b1" }));

    expect(result.ok).toBe(false);
    expect(db.pageBlock.delete).not.toHaveBeenCalled();
  });
});
