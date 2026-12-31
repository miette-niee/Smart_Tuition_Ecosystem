import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { searchUsersToMessage, startAdminConversation } = await import("@/services/actions/adminMessages");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
});

describe("searchUsersToMessage", () => {
  it("skips the query entirely for under 2 characters", async () => {
    const results = await searchUsersToMessage("a");
    expect(results).toEqual([]);
    expect(db.user.findMany).not.toHaveBeenCalled();
  });

  it("maps matches to name/role label, with threadId null when no thread exists yet", async () => {
    db.user.findMany.mockResolvedValue([
      { id: "tutor-1", name: "Mei Ling Tan", role: "TUTOR", conversationParticipants: [] },
    ]);

    const results = await searchUsersToMessage("Mei");

    expect(results).toEqual([
      { id: "tutor-1", name: "Mei Ling Tan", roleLabel: "Tutor", threadId: null },
    ]);
    expect(db.user.findMany.mock.calls[0][0].where.role.in).toEqual(
      expect.arrayContaining(["TUTOR", "PARENT", "STUDENT", "DRIVER"]),
    );
    expect(db.user.findMany.mock.calls[0][0].where.status).toEqual({ not: "PENDING" });
  });

  it("surfaces the existing thread id when this person already has one", async () => {
    db.user.findMany.mockResolvedValue([
      {
        id: "tutor-1",
        name: "Mei Ling Tan",
        role: "TUTOR",
        conversationParticipants: [{ conversationId: "thread-1" }],
      },
    ]);

    const [result] = await searchUsersToMessage("Mei");
    expect(result.threadId).toBe("thread-1");
  });

  it("refuses a non-admin caller", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    await expect(searchUsersToMessage("Mei")).rejects.toThrow();
  });
});

describe("startAdminConversation", () => {
  it("finds-or-creates the ADMIN_SUPPORT thread for a messageable target", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "tutor-1",
      role: "TUTOR",
      deletedAt: null,
      status: "ACTIVE",
    });
    db.conversation.findFirst.mockResolvedValue(null);
    db.conversation.create.mockResolvedValue({ id: "thread-new" });

    const result = await startAdminConversation("tutor-1");

    expect(result).toEqual({ ok: true, threadId: "thread-new" });
    const createArgs = db.conversation.create.mock.calls[0][0];
    expect(createArgs.data.kind).toBe("ADMIN_SUPPORT");
    expect(createArgs.data.conversationParticipants.create).toEqual([
      { userId: "tutor-1", participantRole: "TUTOR" },
    ]);
  });

  it("reopens an existing thread instead of creating a duplicate", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "tutor-1",
      role: "TUTOR",
      deletedAt: null,
      status: "ACTIVE",
    });
    db.conversation.findFirst.mockResolvedValue({ id: "thread-existing" });

    const result = await startAdminConversation("tutor-1");

    expect(result).toEqual({ ok: true, threadId: "thread-existing" });
    expect(db.conversation.create).not.toHaveBeenCalled();
  });

  it("refuses a target that does not exist", async () => {
    db.user.findUnique.mockResolvedValue(null);
    const result = await startAdminConversation("nobody");
    expect(result.ok).toBe(false);
    expect(db.conversation.create).not.toHaveBeenCalled();
  });

  it("refuses a still-pending account", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "tutor-1",
      role: "TUTOR",
      deletedAt: null,
      status: "PENDING",
    });
    const result = await startAdminConversation("tutor-1");
    expect(result.ok).toBe(false);
    expect(db.conversation.create).not.toHaveBeenCalled();
  });

  it("refuses another admin — the support channel isn't for admin-to-admin messaging", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "admin-2",
      role: "ADMIN",
      deletedAt: null,
      status: "ACTIVE",
    });
    const result = await startAdminConversation("admin-2");
    expect(result.ok).toBe(false);
    expect(db.conversation.create).not.toHaveBeenCalled();
  });

  it("refuses a non-admin caller", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
    const result = await startAdminConversation("tutor-1");
    expect(result.ok).toBe(false);
  });
});
