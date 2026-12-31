import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { postAnnouncement, markAnnouncementRead, setAnnouncementPin } =
  await import("@/services/actions/announcements");
const { listAnnouncementsFor } = await import("@/services/queries/announcements");

const db = asMock(prisma);

function form(fields: Record<string, string>, audiences: string[] = []) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  for (const audience of audiences) data.append("audiences", audience);
  return data;
}

const GOOD = {
  title: "No van on Thursday",
  body: "Kamal is on emergency leave. Please arrange your own transport.",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
});

describe("postAnnouncement", () => {
  it("refuses anyone who is not an admin", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const result = await postAnnouncement(null, form(GOOD, ["ALL"]));

    expect(result.ok).toBe(false);
    expect(db.announcement.create).not.toHaveBeenCalled();
  });

  it("will not post without an audience", async () => {
    const result = await postAnnouncement(null, form(GOOD, []));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.audiences).toBeTruthy();
    expect(db.announcement.create).not.toHaveBeenCalled();
  });

  it("collapses ALL plus a role down to ALL", async () => {
    db.announcement.create.mockResolvedValue({});
    db.tone.upsert.mockResolvedValue({ id: "tone-info" });
    db.audience.upsert.mockImplementation(
      async ({ where }: { where: { code: string } }) => ({ id: `aud-${where.code}` }),
    );

    await postAnnouncement(null, form(GOOD, ["ALL", "DRIVER"]));

    expect(db.announcement.create.mock.calls[0][0].data.audiences.create).toEqual([
      { audienceId: "aud-ALL" },
    ]);
  });

  it("keeps a specific set of roles as given", async () => {
    db.announcement.create.mockResolvedValue({});
    db.tone.upsert.mockResolvedValue({ id: "tone-info" });
    db.audience.upsert.mockImplementation(
      async ({ where }: { where: { code: string } }) => ({ id: `aud-${where.code}` }),
    );

    await postAnnouncement(null, form(GOOD, ["STUDENT", "PARENT"]));

    expect(db.announcement.create.mock.calls[0][0].data.audiences.create).toEqual([
      { audienceId: "aud-STUDENT" },
      { audienceId: "aud-PARENT" },
    ]);
  });

  it("ignores an audience that is not a real role", async () => {
    const result = await postAnnouncement(null, form(GOOD, ["EVERYBODY"]));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.audiences).toBeTruthy();
  });

  it("falls back to the mildest tone when the value is unrecognised", async () => {
    db.announcement.create.mockResolvedValue({});
    db.tone.upsert.mockImplementation(
      async ({ where }: { where: { code: string } }) => ({ id: `tone-${where.code}` }),
    );
    db.audience.upsert.mockResolvedValue({ id: "aud-ALL" });

    await postAnnouncement(
      null,
      form({ ...GOOD, tone: "SCREAMING" }, ["ALL"]),
    );

    expect(db.tone.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { code: "INFO" } }),
    );
    expect(db.announcement.create.mock.calls[0][0].data.toneId).toBe("tone-INFO");
  });
});

describe("listAnnouncementsFor", () => {
  beforeEach(() => {
    db.pin.findMany.mockResolvedValue([]);
  });

  it("asks only for notices aimed at this role or at everybody", async () => {
    db.announcement.findMany.mockResolvedValue([]);

    await listAnnouncementsFor("DRIVER", "user-1");

    const where = db.announcement.findMany.mock.calls[0][0].where;
    expect(where.audiences.some.audience.code).toEqual({ in: ["ALL", "DRIVER"] });
    expect(where.OR).toEqual([
      { expiresAt: null },
      { expiresAt: { gt: expect.any(Date) } },
    ]);
    expect(where.deletedAt).toBeNull();
  });

  it("reads the seen state for this person only", async () => {
    db.announcement.findMany.mockResolvedValue([]);

    await listAnnouncementsFor("TUTOR", "user-9");

    const select = db.announcement.findMany.mock.calls[0][0].select;
    expect(select.reads.where).toEqual({ userId: "user-9" });
  });

  it("marks a notice unread when this reader has no read row", async () => {
    db.announcement.findMany.mockResolvedValue([
      {
        id: "a1",
        title: "T",
        body: "B",
        tone: { code: "INFO" },
        isPinned: false,
        createdAt: new Date(),
        expiresAt: null,
        postedBy: { name: "Admin" },
        reads: [],
      },
      {
        id: "a2",
        title: "T",
        body: "B",
        tone: { code: "INFO" },
        isPinned: false,
        createdAt: new Date(),
        expiresAt: null,
        postedBy: { name: "Admin" },
        reads: [{ readAt: new Date() }],
      },
    ]);

    const rows = await listAnnouncementsFor("TUTOR", "user-9");

    expect(rows[0].unread).toBe(true);
    expect(rows[1].unread).toBe(false);
  });

  it("stays unread but shows as pinned when this reader pinned it without opening it", async () => {
    db.announcement.findMany.mockResolvedValue([
      {
        id: "a1",
        title: "T",
        body: "B",
        tone: { code: "INFO" },
        isPinned: false,
        createdAt: new Date(),
        expiresAt: null,
        postedBy: { name: "Admin" },
        reads: [{ readAt: null }],
      },
    ]);
    db.pin.findMany.mockResolvedValue([{ ownerId: "a1" }]);

    const rows = await listAnnouncementsFor("TUTOR", "user-9");

    expect(rows[0].unread).toBe(true);
    expect(rows[0].pinnedByMe).toBe(true);
  });

  it("pulls this reader's own pins to the front, ahead of admin-pinned and newer posts", async () => {
    const older = new Date("2026-01-01");
    const newer = new Date("2026-02-01");
    db.announcement.findMany.mockResolvedValue([
      {
        id: "admin-pinned",
        title: "T",
        body: "B",
        tone: { code: "INFO" },
        isPinned: true,
        createdAt: newer,
        expiresAt: null,
        postedBy: { name: "Admin" },
        reads: [],
      },
      {
        id: "newest",
        title: "T",
        body: "B",
        tone: { code: "INFO" },
        isPinned: false,
        createdAt: newer,
        expiresAt: null,
        postedBy: { name: "Admin" },
        reads: [],
      },
      {
        id: "my-pin",
        title: "T",
        body: "B",
        tone: { code: "INFO" },
        isPinned: false,
        createdAt: older,
        expiresAt: null,
        postedBy: { name: "Admin" },
        reads: [{ readAt: older }],
      },
    ]);
    db.pin.findMany.mockResolvedValue([{ ownerId: "my-pin" }]);

    const rows = await listAnnouncementsFor("TUTOR", "user-9");

    expect(rows[0].id).toBe("my-pin");
  });
});

describe("markAnnouncementRead", () => {
  it("records the read against the session user, never the form", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.announcementRead.upsert.mockResolvedValue({});

    const data = form({ id: "a1" });
    data.append("userId", "somebody-else");

    await markAnnouncementRead(null, data);

    const call = db.announcementRead.upsert.mock.calls[0][0];
    expect(call.create.userId).toBe(sessionUser("STUDENT").id);
    expect(call.create.userId).not.toBe("somebody-else");
  });

  it("does not complain when the same notice is marked twice", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.announcementRead.upsert.mockResolvedValue({});

    const result = await markAnnouncementRead(null, form({ id: "a1" }));

    expect(result.ok).toBe(true);
    expect(db.announcementRead.upsert).toHaveBeenCalledOnce();
  });
});

describe("setAnnouncementPin", () => {
  it("pins for the session user, never a forged one", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.pin.upsert.mockResolvedValue({});

    const data = form({ id: "a1", pinned: "true" });
    data.append("userId", "somebody-else");

    await setAnnouncementPin(null, data);

    const call = db.pin.upsert.mock.calls[0][0];
    expect(call.where).toEqual({
      ownerType_ownerId_userId: {
        ownerType: "ANNOUNCEMENT",
        ownerId: "a1",
        userId: sessionUser("STUDENT").id,
      },
    });
    expect(call.create.userId).toBe(sessionUser("STUDENT").id);
    expect(call.create.userId).not.toBe("somebody-else");
  });

  it("unpins by deleting the pin row, not the read row", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.pin.deleteMany.mockResolvedValue({ count: 1 });

    await setAnnouncementPin(null, form({ id: "a1", pinned: "false" }));

    expect(db.pin.deleteMany.mock.calls[0][0].where).toEqual({
      ownerType: "ANNOUNCEMENT",
      ownerId: "a1",
      userId: sessionUser("STUDENT").id,
    });
    expect(db.pin.upsert).not.toHaveBeenCalled();
    expect(db.announcementRead.upsert).not.toHaveBeenCalled();
  });

  it("refuses when nobody is signed in", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    const result = await setAnnouncementPin(null, form({ id: "a1", pinned: "true" }));

    expect(result.ok).toBe(false);
    expect(db.pin.upsert).not.toHaveBeenCalled();
  });
});

describe("urgent announcement recipients", () => {
  async function urgentTo(audiences: string[]) {
    db.announcement.create.mockResolvedValue({ id: "ann-1" });
    db.user.findMany.mockResolvedValue([{ id: "u1" }]);
    await postAnnouncement(null, form({ ...GOOD, tone: "URGENT" }, audiences));
    return db.user.findMany.mock.calls[0][0].where;
  }

  it("notifies system admins when the notice is addressed to them", async () => {
    const where = await urgentTo(["SYSTEM_ADMIN"]);

    expect(where.role).toEqual({ in: ["SYSTEM_ADMIN"] });
  });

  it("never resolves an addressed notice to an empty recipient list", async () => {
    for (const audience of ["STUDENT", "PARENT", "TUTOR", "DRIVER", "ADMIN", "SYSTEM_ADMIN"]) {
      vi.clearAllMocks();
      const where = await urgentTo([audience]);
      expect(where.role.in).toEqual([audience]);
    }
  });

  it("drops the role filter entirely for an all-staff notice", async () => {
    const where = await urgentTo(["ALL"]);

    expect(where.role).toBeUndefined();
  });
});
