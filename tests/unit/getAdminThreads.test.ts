import { describe, expect, it, vi, beforeEach } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/guards", () => ({
  getSessionUser: vi.fn(async () => ({ id: "admin-viewer", name: "Viewer", email: "v@test.com", role: "ADMIN" })),
}));
vi.mock("@/services/conversations", () => ({ loadConversationMessages: vi.fn(async () => []) }));

const { prisma } = await import("@/models/db/prisma");
const { getAdminThreads } = await import("@/services/queries/adminMessages");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
  db.conversationParticipant.findFirst.mockResolvedValue(null);
});

describe("getAdminThreads", () => {
  it("resolves the tutor/parent/student as the other party even after an admin has also joined as a participant", async () => {
    db.conversation.findMany.mockResolvedValue([
      {
        id: "conv-1",
        createdAt: new Date("2026-01-01"),
        conversationParticipants: [
          {
            participantRole: "ADMIN",
            user: { id: "other-admin", name: "Wei Jian Lim", role: "SYSTEM_ADMIN" },
          },
          {
            participantRole: "TUTOR",
            user: { id: "tutor-1", name: "Mei Ling Tan", role: "TUTOR" },
          },
        ],
      },
    ]);

    const [thread] = await getAdminThreads();
    expect(thread.otherUser.name).toBe("Mei Ling Tan");
    expect(thread.otherUser.id).toBe("tutor-1");
  });

  it("still resolves correctly when the non-admin participant happens to be listed first", async () => {
    db.conversation.findMany.mockResolvedValue([
      {
        id: "conv-2",
        createdAt: new Date("2026-01-01"),
        conversationParticipants: [
          {
            participantRole: "PARENT",
            user: { id: "parent-1", name: "Syafiq Ismail", role: "PARENT" },
          },
          {
            participantRole: "ADMIN",
            user: { id: "admin-viewer", name: "Viewer", role: "ADMIN" },
          },
        ],
      },
    ]);

    const [thread] = await getAdminThreads();
    expect(thread.otherUser.name).toBe("Syafiq Ismail");
  });

  it("does not mistake a null-role admin row for the other party", async () => {
    db.conversation.findMany.mockResolvedValue([
      {
        id: "conv-3",
        createdAt: new Date("2026-01-01"),
        conversationParticipants: [
          {
            participantRole: null,
            user: { id: "other-admin", name: "Wei Jian Lim", role: "SYSTEM_ADMIN" },
          },
          {
            participantRole: "TUTOR",
            user: { id: "tutor-1", name: "Mei Ling Tan", role: "TUTOR" },
          },
        ],
      },
    ]);

    const [thread] = await getAdminThreads();
    expect(thread.otherUser.name).toBe("Mei Ling Tan");
  });

  it("falls back to Unknown rather than a null-role row when no clearly-non-admin participant exists", async () => {
    db.conversation.findMany.mockResolvedValue([
      {
        id: "conv-4",
        createdAt: new Date("2026-01-01"),
        conversationParticipants: [
          { participantRole: null, user: { id: "mystery", name: "Mystery Admin", role: "ADMIN" } },
        ],
      },
    ]);

    const [thread] = await getAdminThreads();
    expect(thread.otherUser.name).toBe("Unknown");
  });
});
