import { describe, expect, it, vi, beforeEach } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const { loadConversationMessages, getUnreadMessageCount, markConversationRead, conversationRoleFor } =
  await import("@/services/conversations");

const db = asMock(prisma);

const VIEWER = "viewer-1";
const OTHER = "other-1";

function message(overrides: Partial<{ id: string; senderId: string; createdAt: Date }> = {}) {
  return {
    id: "msg-1",
    conversationId: "conv-1",
    senderId: OTHER,
    body: "hi",
    editedAt: null,
    deletedAt: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  db.attachment.findMany.mockResolvedValue([]);
  db.pin.findMany.mockResolvedValue([]);
  db.messageReference.findMany.mockResolvedValue([]);
});

describe("loadConversationMessages — unreadByViewer", () => {
  it("is true for another party's message when the viewer has never read this conversation", async () => {
    db.message.findMany.mockResolvedValue([message({ senderId: OTHER })]);
    db.conversationParticipant.findMany.mockResolvedValue([
      { userId: VIEWER, lastReadAt: null },
      { userId: OTHER, lastReadAt: null },
    ]);

    const [loaded] = await loadConversationMessages("conv-1", VIEWER);
    expect(loaded.unreadByViewer).toBe(true);
  });

  it("is false once the viewer's lastReadAt is at or after the message", async () => {
    db.message.findMany.mockResolvedValue([
      message({ senderId: OTHER, createdAt: new Date("2026-01-01T10:00:00Z") }),
    ]);
    db.conversationParticipant.findMany.mockResolvedValue([
      { userId: VIEWER, lastReadAt: new Date("2026-01-01T11:00:00Z") },
      { userId: OTHER, lastReadAt: null },
    ]);

    const [loaded] = await loadConversationMessages("conv-1", VIEWER);
    expect(loaded.unreadByViewer).toBe(false);
  });

  it("is true for a message sent after the viewer's lastReadAt", async () => {
    db.message.findMany.mockResolvedValue([
      message({ senderId: OTHER, createdAt: new Date("2026-01-01T12:00:00Z") }),
    ]);
    db.conversationParticipant.findMany.mockResolvedValue([
      { userId: VIEWER, lastReadAt: new Date("2026-01-01T11:00:00Z") },
      { userId: OTHER, lastReadAt: null },
    ]);

    const [loaded] = await loadConversationMessages("conv-1", VIEWER);
    expect(loaded.unreadByViewer).toBe(true);
  });

  it("is always false for the viewer's own sent messages", async () => {
    db.message.findMany.mockResolvedValue([message({ senderId: VIEWER })]);
    db.conversationParticipant.findMany.mockResolvedValue([
      { userId: VIEWER, lastReadAt: null },
      { userId: OTHER, lastReadAt: null },
    ]);

    const [loaded] = await loadConversationMessages("conv-1", VIEWER);
    expect(loaded.unreadByViewer).toBe(false);
  });
});

describe("getUnreadMessageCount", () => {
  it("sums messages from others created after each conversation's lastReadAt, for a non-admin viewer", async () => {
    db.conversationParticipant.findMany.mockResolvedValue([
      { conversationId: "conv-a", lastReadAt: new Date("2026-01-01T00:00:00Z") },
      { conversationId: "conv-b", lastReadAt: null },
    ]);
    db.message.count.mockResolvedValueOnce(2).mockResolvedValueOnce(5);

    const total = await getUnreadMessageCount(VIEWER, false);
    expect(total).toBe(7);
    expect(db.message.count).toHaveBeenNthCalledWith(1, {
      where: {
        conversationId: "conv-a",
        senderId: { not: VIEWER },
        createdAt: { gt: new Date("2026-01-01T00:00:00Z") },
      },
    });
    expect(db.message.count).toHaveBeenNthCalledWith(2, {
      where: { conversationId: "conv-b", senderId: { not: VIEWER } },
    });
  });

  it("counts every ADMIN_SUPPORT thread for an admin viewer, including ones with no participant row yet", async () => {
    db.conversation.findMany.mockResolvedValue([
      { id: "thread-untouched", conversationParticipants: [] },
      { id: "thread-read", conversationParticipants: [{ lastReadAt: new Date("2026-01-01T00:00:00Z") }] },
    ]);
    db.message.count.mockResolvedValueOnce(3).mockResolvedValueOnce(0);

    const total = await getUnreadMessageCount("admin-1", true);
    expect(total).toBe(3);
    expect(db.message.count).toHaveBeenNthCalledWith(1, {
      where: { conversationId: "thread-untouched", senderId: { not: "admin-1" } },
    });
  });
});

describe("conversationRoleFor", () => {
  it("maps TUTOR/PARENT/STUDENT to their own conversation role, everything else to ADMIN", () => {
    expect(conversationRoleFor("TUTOR")).toBe("TUTOR");
    expect(conversationRoleFor("PARENT")).toBe("PARENT");
    expect(conversationRoleFor("STUDENT")).toBe("STUDENT");
    expect(conversationRoleFor("ADMIN")).toBe("ADMIN");
    expect(conversationRoleFor("SYSTEM_ADMIN")).toBe("ADMIN");
  });
});

describe("markConversationRead", () => {
  it("sets participantRole on a newly-created row, so it never lands null", async () => {
    db.message.findFirst.mockResolvedValue({ id: "msg-1" });
    db.conversationParticipant.upsert.mockResolvedValue({});

    await markConversationRead("conv-1", "admin-1", "ADMIN");

    expect(db.conversationParticipant.upsert).toHaveBeenCalledWith({
      where: { conversationId_userId: { conversationId: "conv-1", userId: "admin-1" } },
      create: {
        conversationId: "conv-1",
        userId: "admin-1",
        participantRole: "ADMIN",
        lastReadMessageId: "msg-1",
        lastReadAt: expect.any(Date),
      },
      update: { lastReadMessageId: "msg-1", lastReadAt: expect.any(Date) },
    });
  });

  it("does not touch an existing row's role on update", async () => {
    db.message.findFirst.mockResolvedValue({ id: "msg-2" });
    db.conversationParticipant.upsert.mockResolvedValue({});

    await markConversationRead("conv-1", "tutor-1", "TUTOR");

    const call = db.conversationParticipant.upsert.mock.calls[0][0];
    expect(call.update).toEqual({ lastReadMessageId: "msg-2", lastReadAt: expect.any(Date) });
    expect(call.update.participantRole).toBeUndefined();
  });
});
