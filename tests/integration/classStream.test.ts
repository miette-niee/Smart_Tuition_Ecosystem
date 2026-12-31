import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const {
  postClassAnnouncement,
  commentOnClassAnnouncement,
  reactToClassAnnouncementComment,
} = await import("@/services/actions/classStream");

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("postClassAnnouncement", () => {
  it("refuses a student trying to post to the stream", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);

    const result = await postClassAnnouncement(
      null,
      form({ courseOfferingId: "off-1", body: "Hello class" }),
    );

    expect(result.ok).toBe(false);
    expect(db.classPost.create).not.toHaveBeenCalled();
  });

  it("refuses a tutor posting to a class they do not teach", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    db.courseOffering.findMany.mockResolvedValue([]);

    const result = await postClassAnnouncement(
      null,
      form({ courseOfferingId: "off-1", body: "Hello class" }),
    );

    expect(result.ok).toBe(false);
    expect(db.classPost.create).not.toHaveBeenCalled();
  });

  it("refuses an empty post", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const result = await postClassAnnouncement(
      null,
      form({ courseOfferingId: "off-1", body: "   " }),
    );

    expect(result.ok).toBe(false);
    expect(db.classPost.create).not.toHaveBeenCalled();
  });

  it("posts once the tutor's ownership is confirmed", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    db.courseOffering.findMany.mockResolvedValue([
      { id: "off-1", subjectId: "subj-1", subject: { gradeLevelId: "grade-1" } },
    ]);
    db.classPost.create.mockResolvedValue({});

    const result = await postClassAnnouncement(
      null,
      form({ courseOfferingId: "off-1", body: "Hello class" }),
    );

    expect(result.ok).toBe(true);
    expect(db.classPost.create).toHaveBeenCalledOnce();
  });
});

describe("commentOnClassAnnouncement", () => {
  const TUTOR = sessionUser("TUTOR");

  it("refuses a student not enrolled in the class the post belongs to", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.classPost.findUnique.mockResolvedValue({ courseOfferingId: "off-1" });
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.enrolment.findFirst.mockResolvedValue(null);

    const result = await commentOnClassAnnouncement(
      null,
      form({ announcementId: "post-1", body: "Question" }),
    );

    expect(result.ok).toBe(false);
    expect(db.comment.create).not.toHaveBeenCalled();
  });

  it("refuses a tutor who does not own the offering", async () => {
    vi.mocked(auth).mockResolvedValue({ user: TUTOR } as never);
    db.classPost.findUnique.mockResolvedValue({ courseOfferingId: "off-1" });
    db.courseOffering.findFirst.mockResolvedValue(null);

    const result = await commentOnClassAnnouncement(
      null,
      form({ announcementId: "post-1", body: "Question" }),
    );

    expect(result.ok).toBe(false);
    expect(db.comment.create).not.toHaveBeenCalled();
  });

  it("lets an enrolled student comment", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.classPost.findUnique.mockResolvedValue({ courseOfferingId: "off-1" });
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.enrolment.findFirst.mockResolvedValue({ id: "enr-1" });
    db.comment.create.mockResolvedValue({});

    const result = await commentOnClassAnnouncement(
      null,
      form({ announcementId: "post-1", body: "Question" }),
    );

    expect(result.ok).toBe(true);
  });
});

describe("reactToClassAnnouncementComment", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    db.comment.findUnique.mockResolvedValue({ ownerId: "post-1" });
    db.classPost.findUnique.mockResolvedValue({ courseOfferingId: "off-1" });
    db.courseOffering.findFirst.mockResolvedValue({ id: "off-1" });
  });

  it("rejects an emoji that is not in the fixed set", async () => {
    const result = await reactToClassAnnouncementComment(
      null,
      form({ commentId: "comment-1", emoji: "🍕" }),
    );

    expect(result.ok).toBe(false);
    expect(db.reaction.create).not.toHaveBeenCalled();
  });

  it("adds a reaction that was not there before", async () => {
    db.reaction.findFirst.mockResolvedValue(null);
    db.reaction.create.mockResolvedValue({});

    const result = await reactToClassAnnouncementComment(
      null,
      form({ commentId: "comment-1", emoji: "👍" }),
    );

    expect(result.ok).toBe(true);
    expect(db.reaction.create).toHaveBeenCalledOnce();
    expect(db.reaction.create.mock.calls[0][0].data).toMatchObject({
      ownerType: "COMMENT",
      ownerId: "comment-1",
      emoji: "👍",
    });
    expect(db.reaction.delete).not.toHaveBeenCalled();
  });

  it("removes the reaction when the same emoji is clicked again", async () => {
    db.reaction.findFirst.mockResolvedValue({ id: "rx-1", emoji: "👍" });
    db.reaction.delete.mockResolvedValue({});

    const result = await reactToClassAnnouncementComment(
      null,
      form({ commentId: "comment-1", emoji: "👍" }),
    );

    expect(result.ok).toBe(true);
    expect(db.reaction.delete).toHaveBeenCalledWith({
      where: { id: "rx-1" },
    });
    expect(db.reaction.create).not.toHaveBeenCalled();
  });

  it("switches to the new emoji when a different one is picked", async () => {
    db.reaction.findFirst.mockResolvedValue({ id: "rx-1", emoji: "👍" });
    db.reaction.delete.mockResolvedValue({});
    db.reaction.create.mockResolvedValue({});

    const result = await reactToClassAnnouncementComment(
      null,
      form({ commentId: "comment-1", emoji: "❤️" }),
    );

    expect(result.ok).toBe(true);
    expect(db.reaction.delete).toHaveBeenCalledWith({ where: { id: "rx-1" } });
    expect(db.reaction.create.mock.calls[0][0].data).toMatchObject({
      ownerType: "COMMENT",
      ownerId: "comment-1",
      emoji: "❤️",
    });
  });
});
