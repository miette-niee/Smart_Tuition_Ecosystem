import { describe, expect, it, vi, beforeEach } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/middleware/auth/guards", () => ({
  requireRoleForAction: vi.fn(async () => ({
    id: "00000000-0000-7000-8000-0000000000t1",
    name: "Mei Ling",
    role: "TUTOR",
  })),
}));

import { prisma } from "@/models/db/prisma";
import { setGroupPostingLocked, setStudentSilenced } from "@/services/actions/groupModeration";

const db = asMock(prisma);

const TUTOR = "00000000-0000-7000-8000-0000000000t1";
const ALI = "00000000-0000-7000-8000-00000000ali1";
const CONVERSATION = "00000000-0000-7000-8000-0000000000g1";

function form(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.append(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("setStudentSilenced", () => {
  it("refuses when the caller does not run the group", async () => {
    db.conversation.findFirst.mockResolvedValue(null);

    const result = await setStudentSilenced(null, form({
      conversationId: CONVERSATION,
      memberId: ALI,
      silenced: "true",
    }));

    expect(result.ok).toBe(false);
    expect(db.conversationParticipant.update).not.toHaveBeenCalled();
  });

  it("refuses to let the group owner mute themselves", async () => {
    db.conversation.findFirst.mockResolvedValue({ id: CONVERSATION, postingLockedAt: null });

    const result = await setStudentSilenced(null, form({
      conversationId: CONVERSATION,
      memberId: TUTOR,
      silenced: "true",
    }));

    expect(result.ok).toBe(false);
    expect(db.conversationParticipant.update).not.toHaveBeenCalled();
  });

  it("stamps silencedAt and posts a system line when muting", async () => {
    db.conversation.findFirst.mockResolvedValue({ id: CONVERSATION, postingLockedAt: null });
    db.conversationParticipant.findUnique.mockResolvedValue({
      id: "p-ali",
      leftAt: null,
      user: { name: "Ali" },
    });

    const result = await setStudentSilenced(null, form({
      conversationId: CONVERSATION,
      memberId: ALI,
      silenced: "true",
    }));

    expect(result.ok).toBe(true);
    expect(db.conversationParticipant.update.mock.calls[0][0].data.silencedAt).toBeInstanceOf(Date);
    expect(db.message.create.mock.calls[0][0].data.body).toBe("Ali was muted");
  });

  it("clears silencedAt when unmuting", async () => {
    db.conversation.findFirst.mockResolvedValue({ id: CONVERSATION, postingLockedAt: null });
    db.conversationParticipant.findUnique.mockResolvedValue({
      id: "p-ali",
      leftAt: null,
      user: { name: "Ali" },
    });

    await setStudentSilenced(null, form({
      conversationId: CONVERSATION,
      memberId: ALI,
      silenced: "false",
    }));

    expect(db.conversationParticipant.update.mock.calls[0][0].data.silencedAt).toBeNull();
  });

  it("will not mute someone who already left the group", async () => {
    db.conversation.findFirst.mockResolvedValue({ id: CONVERSATION, postingLockedAt: null });
    db.conversationParticipant.findUnique.mockResolvedValue({
      id: "p-ali",
      leftAt: new Date("2026-01-01"),
      user: { name: "Ali" },
    });

    const result = await setStudentSilenced(null, form({
      conversationId: CONVERSATION,
      memberId: ALI,
      silenced: "true",
    }));

    expect(result.ok).toBe(false);
    expect(db.conversationParticipant.update).not.toHaveBeenCalled();
  });
});

describe("setGroupPostingLocked", () => {
  it("refuses when the caller does not run the group", async () => {
    db.conversation.findFirst.mockResolvedValue(null);

    const result = await setGroupPostingLocked(null, form({
      conversationId: CONVERSATION,
      locked: "true",
    }));

    expect(result.ok).toBe(false);
    expect(db.conversation.update).not.toHaveBeenCalled();
  });

  it("locks and unlocks posting for everyone else", async () => {
    db.conversation.findFirst.mockResolvedValue({ id: CONVERSATION, postingLockedAt: null });

    await setGroupPostingLocked(null, form({ conversationId: CONVERSATION, locked: "true" }));
    expect(db.conversation.update.mock.calls[0][0].data.postingLockedAt).toBeInstanceOf(Date);

    await setGroupPostingLocked(null, form({ conversationId: CONVERSATION, locked: "false" }));
    expect(db.conversation.update.mock.calls[1][0].data.postingLockedAt).toBeNull();
  });
});
