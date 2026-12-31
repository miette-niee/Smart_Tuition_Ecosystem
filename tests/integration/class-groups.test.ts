import { describe, expect, it, vi, beforeEach } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/services/notifications/alerts", () => ({ addedToGroup: vi.fn() }));

import { prisma } from "@/models/db/prisma";
import { syncClassGroupMembership } from "@/services/messaging/classGroups";

const db = asMock(prisma);

const TUTOR_USER = "00000000-0000-7000-8000-0000000000t1";
const ALI = "00000000-0000-7000-8000-00000000ali1";
const MEI = "00000000-0000-7000-8000-00000000mei1";
const OFFERING = "00000000-0000-7000-8000-0000000000c1";
const CONVERSATION = "00000000-0000-7000-8000-0000000000g1";

function offeringWith(studentUserIds: { userId: string; name: string }[]) {
  return {
    id: OFFERING,
    dayOfWeek: 2,
    startTime: 1200,
    endTime: 1320,
    subject: { name: "Add Maths" },
    tutor: { userId: TUTOR_USER },
    enrolments: studentUserIds.map((student) => ({
      student: { userId: student.userId, user: { name: student.name } },
    })),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  db.conversation.findFirst.mockResolvedValue({ id: CONVERSATION, subject: "Add Maths group" });
  db.user.findMany.mockResolvedValue([
    { id: ALI, name: "Ali" },
    { id: MEI, name: "Mei" },
  ]);
});

describe("syncClassGroupMembership", () => {
  it("removes a student once their drop has taken effect, and says so in the group", async () => {
    db.courseOffering.findUnique.mockResolvedValue(offeringWith([]));
    db.conversationParticipant.findMany.mockResolvedValue([
      { id: "p-tutor", userId: TUTOR_USER, leftAt: null },
      { id: "p-ali", userId: ALI, leftAt: null },
    ]);

    const result = await syncClassGroupMembership(OFFERING);

    expect(result.left).toEqual([ALI]);
    expect(db.conversationParticipant.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ["p-ali"] } },
        data: { leftAt: expect.any(Date) },
      }),
    );
    const posted = db.message.createMany.mock.calls[0][0].data;
    expect(posted).toContainEqual(expect.objectContaining({ body: "Ali left the group" }));
  });

  it("keeps a student whose drop is only scheduled, not yet effective", async () => {
    db.courseOffering.findUnique.mockResolvedValue(
      offeringWith([{ userId: ALI, name: "Ali" }]),
    );
    db.conversationParticipant.findMany.mockResolvedValue([
      { id: "p-tutor", userId: TUTOR_USER, leftAt: null },
      { id: "p-ali", userId: ALI, leftAt: null },
    ]);

    const result = await syncClassGroupMembership(OFFERING);

    expect(result.left).toEqual([]);
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.message.createMany).not.toHaveBeenCalled();
  });

  it("adds a newly enrolled student and announces the join", async () => {
    db.courseOffering.findUnique.mockResolvedValue(
      offeringWith([{ userId: MEI, name: "Mei" }]),
    );
    db.conversationParticipant.findMany.mockResolvedValue([
      { id: "p-tutor", userId: TUTOR_USER, leftAt: null },
    ]);

    const result = await syncClassGroupMembership(OFFERING);

    expect(result.joined).toEqual([MEI]);
    expect(db.conversationParticipant.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [expect.objectContaining({ conversationId: CONVERSATION, userId: MEI })],
      }),
    );
    const posted = db.message.createMany.mock.calls[0][0].data;
    expect(posted).toContainEqual(expect.objectContaining({ body: "Mei joined the group" }));
  });

  it("re-joins a returning student with a fresh join date so old history stays hidden", async () => {
    db.courseOffering.findUnique.mockResolvedValue(
      offeringWith([{ userId: ALI, name: "Ali" }]),
    );
    db.conversationParticipant.findMany.mockResolvedValue([
      { id: "p-tutor", userId: TUTOR_USER, leftAt: null },
      { id: "p-ali", userId: ALI, leftAt: new Date("2026-01-01") },
    ]);

    const result = await syncClassGroupMembership(OFFERING);

    expect(result.joined).toEqual([ALI]);
    expect(db.conversationParticipant.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ["p-ali"] } },
        data: { leftAt: null, joinedAt: expect.any(Date) },
      }),
    );
  });

  it("does nothing when the class has no group yet", async () => {
    db.conversation.findFirst.mockResolvedValue(null);

    const result = await syncClassGroupMembership(OFFERING);

    expect(result).toEqual({ joined: [], left: [] });
    expect(db.conversationParticipant.findMany).not.toHaveBeenCalled();
  });
});
