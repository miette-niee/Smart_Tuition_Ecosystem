import { AttachmentOwner, PrismaClient, Role } from "@prisma/client";
import { buildSubjects, MATERIALS, type Stream } from "../prisma/seed-data";

const prisma = new PrismaClient();

const streamByName = new Map<string, Stream>(
  buildSubjects().map((subject) => [subject.name, subject.stream]),
);

async function main() {
  const uploader = await prisma.user.findFirst({
    where: { role: { in: [Role.ADMIN, Role.SYSTEM_ADMIN] }, deletedAt: null },
    select: { id: true },
  });
  if (!uploader) {
    console.error("No admin account exists to attribute the backfilled materials to.");
    process.exitCode = 1;
    return;
  }

  const offerings = await prisma.courseOffering.findMany({
    include: { subject: true },
  });
  const attachmentCounts = await prisma.attachment.groupBy({
    by: ["ownerId"],
    where: {
      ownerType: AttachmentOwner.COURSE_OFFERING,
      ownerId: { in: offerings.map((offering) => offering.id) },
      deletedAt: null,
    },
    _count: { _all: true },
  });
  const materialCountByOffering = new Map(
    attachmentCounts.map((row) => [row.ownerId, row._count._all]),
  );

  const rows: {
    ownerType: typeof AttachmentOwner.COURSE_OFFERING;
    ownerId: string;
    title: string;
    description: string;
    url: string;
    storageKey: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    uploadedById: string;
    uploadedAt: Date;
  }[] = [];

  const today = new Date();
  const daysAgo = (n: number) =>
    new Date(today.getTime() - n * 24 * 60 * 60 * 1000);

  let filled = 0;
  for (const offering of offerings) {
    if ((materialCountByOffering.get(offering.id) ?? 0) > 0) continue;

    const stream = streamByName.get(offering.subject.name);
    if (!stream) {
      console.log(`  skipped ${offering.subject.name} — no stream mapping`);
      continue;
    }

    const count = (filled % 3) + 1;
    for (const material of MATERIALS[stream].slice(0, count)) {
      const fileUrl = `https://files.brightpath.test/${offering.id}/${material.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")}.pdf`;
      rows.push({
        ownerType: AttachmentOwner.COURSE_OFFERING,
        ownerId: offering.id,
        title: material.title,
        description: material.description,
        url: fileUrl,
        storageKey: `link/${crypto.randomUUID()}`,
        fileName: material.title,
        contentType: "text/uri-list",
        sizeBytes: 0,
        uploadedById: uploader.id,
        uploadedAt: daysAgo(7 + ((filled * 5) % 60)),
      });
    }
    filled++;
  }

  if (rows.length === 0) {
    console.log("Nothing to backfill — every class already has materials.");
    return;
  }

  await prisma.attachment.createMany({ data: rows });
  console.log(
    `Added ${rows.length} materials across ${filled} classes ` +
      `(${offerings.length - filled} already had some).`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
