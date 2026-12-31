import { PrismaClient } from "@prisma/client";
import { buildSubjects, syllabusFor, type Stream } from "../prisma/seed-data";

const prisma = new PrismaClient();

const streamByName = new Map<string, Stream>(
  buildSubjects().map((subject) => [subject.name, subject.stream]),
);

const FORCE = process.argv.includes("--force");

async function main() {
  const subjects = await prisma.subject.findMany({
    select: {
      id: true,
      name: true,
      syllabusTopics: { where: { isActive: true }, select: { id: true } },
    },
  });

  let updated = 0;
  for (const subject of subjects) {
    if (subject.syllabusTopics.length > 0 && !FORCE) continue;

    const stream = streamByName.get(subject.name);
    if (!stream) {
      console.log(`  skipped ${subject.name} — no stream mapping`);
      continue;
    }

    const content = syllabusFor(subject.name, stream);
    await prisma.$transaction([
      prisma.subject.update({
        where: { id: subject.id },
        data: { description: content.description },
      }),
      prisma.syllabusTopic.deleteMany({ where: { subjectId: subject.id } }),
      prisma.syllabusTopic.createMany({
        data: content.topics.map((title, index) => ({
          subjectId: subject.id,
          title,
          sortOrder: index,
        })),
      }),
    ]);
    updated++;
  }

  console.log(
    updated === 0
      ? "Nothing to backfill — every subject already has a syllabus."
      : `${FORCE ? "Rewrote" : "Added"} the syllabus for ${updated} of ${subjects.length} subjects.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
