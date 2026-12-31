import { beforeEach, describe, expect, it, vi } from "vitest";
import { AttachmentOwner } from "@prisma/client";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));

const { prisma } = await import("@/models/db/prisma");
const { detachFile } = await import("@/services/files/attachments");

const db = asMock(prisma);

beforeEach(() => {
  vi.clearAllMocks();
  db.attachment.updateMany.mockResolvedValue({ count: 0 });
});

describe("detachFile", () => {
  it("scopes the delete to the owner it was given", async () => {
    await detachFile("att-1", {
      ownerType: AttachmentOwner.MESSAGE,
      ownerId: "msg-1",
    });

    expect(db.attachment.updateMany.mock.calls[0][0].where).toEqual({
      id: "att-1",
      ownerType: AttachmentOwner.MESSAGE,
      ownerId: "msg-1",
      deletedAt: null,
    });
  });

  it("cannot be called without an owner", () => {
    expect(detachFile).toHaveLength(2);
  });
});
