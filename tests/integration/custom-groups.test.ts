import { describe, expect, it, vi, beforeEach } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/services/notifications/alerts", () => ({ addedToGroup: vi.fn() }));

import { prisma } from "@/models/db/prisma";
import {
  addCustomGroupMembers,
  candidateClassesForTutor,
  classMemberIds,
  createCustomGroup,
  pruneCustomGroupsForOffering,
  removeCustomGroupMember,
} from "@/services/messaging/customGroups";

const db = asMock(prisma);

const TUTOR_USER = "00000000-0000-7000-8000-0000000000t1";
const ALI = "00000000-0000-7000-8000-00000000ali1";
const MEI = "00000000-0000-7000-8000-00000000mei1";
const CONVERSATION = "00000000-0000-7000-8000-0000000000g2";
const OFFERING = "00000000-0000-7000-8000-0000000000c2";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("candidateClassesForTutor", () => {
  it("keeps each class separate so a group can only be drawn from one of them", async () => {
    db.courseOffering.findMany.mockResolvedValue([
      {
        id: OFFERING,
        dayOfWeek: 2,
        startTime: 1200,
        endTime: 1320,
        subject: { name: "Add Maths" },
        enrolments: [
          { student: { userId: MEI, user: { name: "Mei" }, gradeLevel: { label: "Standard 5" } } },
          { student: { userId: ALI, user: { name: "Ali" }, gradeLevel: { label: "Standard 4" } } },
        ],
      },
      {
        id: "other-class",
        dayOfWeek: 4,
        startTime: 900,
        endTime: 1020,
        subject: { name: "Physics" },
        enrolments: [],
      },
    ]);

    const classes = await candidateClassesForTutor("tutor-1");

    expect(classes).toHaveLength(1);
    expect(classes[0].courseOfferingId).toBe(OFFERING);
    expect(classes[0].students.map((student) => student.name)).toEqual(["Ali", "Mei"]);
  });

  it("only draws from classes that show classmates to students", async () => {
    db.courseOffering.findMany.mockResolvedValue([]);

    await candidateClassesForTutor("tutor-1");

    expect(db.courseOffering.findMany.mock.calls[0][0].where).toMatchObject({
      showClassmatesToStudents: true,
    });
  });
});

describe("classMemberIds", () => {
  it("returns nothing when the class is not the tutor's", async () => {
    db.courseOffering.findFirst.mockResolvedValue(null);

    expect(await classMemberIds("tutor-1", OFFERING)).toBeNull();
  });

  it("returns only the actively enrolled students of that one class", async () => {
    db.courseOffering.findFirst.mockResolvedValue({
      enrolments: [{ student: { userId: ALI } }],
    });

    const allowed = await classMemberIds("tutor-1", OFFERING);

    expect(allowed).toEqual(new Set([ALI]));
    expect(allowed?.has(MEI)).toBe(false);
  });
});

describe("createCustomGroup", () => {
  it("puts the creator and every picked student in the group", async () => {
    db.conversation.create.mockResolvedValue({ id: CONVERSATION });

    await createCustomGroup(TUTOR_USER, OFFERING, "Exam Prep", [ALI, MEI]);

    const created = db.conversation.create.mock.calls[0][0].data;
    expect(created.subject).toBe("Exam Prep");
    expect(created.courseOfferingId).toBe(OFFERING);
    expect(created.conversationParticipants.create.map((row: { userId: string }) => row.userId)).toEqual([
      TUTOR_USER,
      ALI,
      MEI,
    ]);
  });

  it("never adds the creator twice when they are also in the picked list", async () => {
    db.conversation.create.mockResolvedValue({ id: CONVERSATION });

    await createCustomGroup(TUTOR_USER, OFFERING, "Exam Prep", [TUTOR_USER, ALI, ALI]);

    const created = db.conversation.create.mock.calls[0][0].data;
    expect(created.conversationParticipants.create.map((row: { userId: string }) => row.userId)).toEqual([
      TUTOR_USER,
      ALI,
    ]);
  });
});

describe("addCustomGroupMembers", () => {
  it("skips students who are already in and re-opens the ones who left", async () => {
    db.conversationParticipant.findMany.mockResolvedValue([
      { id: "p-ali", userId: ALI, leftAt: null },
      { id: "p-mei", userId: MEI, leftAt: new Date("2026-01-01") },
    ]);
    db.user.findMany.mockResolvedValue([{ id: MEI, name: "Mei" }]);

    const joined = await addCustomGroupMembers(CONVERSATION, "Exam Prep", [ALI, MEI]);

    expect(joined).toEqual([MEI]);
    expect(db.conversationParticipant.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["p-mei"] } } }),
    );
    expect(db.conversationParticipant.createMany).toHaveBeenCalledWith({ data: [] });
    expect(db.message.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ body: "Mei joined the group" })],
    });
  });
});

describe("removeCustomGroupMember", () => {
  it("marks the member as left and posts a leave line", async () => {
    db.conversationParticipant.findUnique.mockResolvedValue({
      id: "p-ali",
      leftAt: null,
      user: { name: "Ali" },
    });

    const removed = await removeCustomGroupMember(CONVERSATION, ALI);

    expect(removed).toBe(true);
    expect(db.message.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ body: "Ali left the group" })],
    });
  });

  it("does nothing for someone who already left", async () => {
    db.conversationParticipant.findUnique.mockResolvedValue({
      id: "p-ali",
      leftAt: new Date("2026-01-01"),
      user: { name: "Ali" },
    });

    expect(await removeCustomGroupMember(CONVERSATION, ALI)).toBe(false);
    expect(db.conversationParticipant.update).not.toHaveBeenCalled();
  });
});

describe("pruneCustomGroupsForOffering", () => {
  it("drops a member who is no longer enrolled in that class, keeping the rest", async () => {
    db.conversation.findMany.mockResolvedValue([
      {
        id: CONVERSATION,
        createdById: TUTOR_USER,
        conversationParticipants: [{ userId: TUTOR_USER }, { userId: ALI }, { userId: MEI }],
      },
    ]);
    db.enrolment.findMany.mockResolvedValue([{ student: { userId: MEI } }]);
    db.conversationParticipant.findUnique.mockResolvedValue({
      id: "p-ali",
      leftAt: null,
      user: { name: "Ali" },
    });

    await pruneCustomGroupsForOffering(OFFERING);

    expect(db.conversationParticipant.findUnique).toHaveBeenCalledTimes(1);
    expect(db.conversationParticipant.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { conversationId_userId: { conversationId: CONVERSATION, userId: ALI } },
      }),
    );
  });

  it("never removes the tutor who created the group", async () => {
    db.conversation.findMany.mockResolvedValue([
      {
        id: CONVERSATION,
        createdById: TUTOR_USER,
        conversationParticipants: [{ userId: TUTOR_USER }],
      },
    ]);
    db.enrolment.findMany.mockResolvedValue([]);

    await pruneCustomGroupsForOffering(OFFERING);

    expect(db.conversationParticipant.findUnique).not.toHaveBeenCalled();
  });
});
