import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/storage", () => ({ getObject: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { getObject } = await import("@/lib/storage");
const { GET } = await import("@/app/api/files/[kind]/[filename]/route");

const db = asMock(prisma);

function request(kind: string, filename: string) {
  return GET(new Request("http://localhost/api/files"), {
    params: Promise.resolve({ kind, filename }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("SYSTEM_ADMIN") } as never);
  vi.mocked(getObject).mockResolvedValue(null);
});

describe("GET /api/files/[kind]/[filename]", () => {
  it("refuses an unauthenticated request", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    const response = await request("homework", "01a07ea6-0000-7000-8000-000000000000.pdf");

    expect(response.status).toBe(401);
  });

  it("returns 404 for a filename whose id cannot be an attachment id", async () => {
    const response = await request("homework", "nonexistent.pdf");

    expect(response.status).toBe(404);
    expect(db.attachment.findUnique).not.toHaveBeenCalled();
  });

  it("returns 404 for a filename with no extension", async () => {
    const response = await request("homework", "01a07ea6-0000-7000-8000-000000000000");

    expect(response.status).toBe(404);
    expect(db.attachment.findUnique).not.toHaveBeenCalled();
  });

  it("returns 404 for a traversal attempt on a template, without reaching storage", async () => {
    const response = await request("invoice-templates", "../../etc/passwd");

    expect(response.status).toBe(404);
    expect(getObject).not.toHaveBeenCalled();
  });

  it("still looks up a well-formed attachment id", async () => {
    db.attachment.findUnique.mockResolvedValue(null);

    const response = await request("homework", "01a07ea6-0000-7000-8000-000000000000.pdf");

    expect(response.status).toBe(404);
    expect(db.attachment.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "01a07ea6-0000-7000-8000-000000000000" } }),
    );
  });

  it("tells the browser not to keep a copy of a served file", async () => {
    vi.mocked(getObject).mockResolvedValue(Buffer.from("template"));

    const response = await request("invoice-templates", "template.docx");

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("refuses a template to a non-admin before touching storage", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const response = await request("invoice-templates", "template.docx");

    expect(response.status).toBe(403);
    expect(getObject).not.toHaveBeenCalled();
  });

  it("refuses a message attachment to someone who has left the conversation", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.attachment.findUnique.mockResolvedValue({ ownerType: "MESSAGE", ownerId: "m1", storageKey: "k", contentType: "image/png", deletedAt: null });
    db.message.findUnique.mockResolvedValue({ conversationId: "c1", deletedAt: null });
    vi.mocked(getObject).mockResolvedValue(Buffer.from("image"));

    db.conversationParticipant.findUnique.mockResolvedValue({ leftAt: new Date() });
    expect((await request("messages", "01a07ea6-0000-7000-8000-000000000000.png")).status).toBe(403);

    db.conversationParticipant.findUnique.mockResolvedValue({ leftAt: null });
    expect((await request("messages", "01a07ea6-0000-7000-8000-000000000000.png")).status).toBe(200);
  });
});
