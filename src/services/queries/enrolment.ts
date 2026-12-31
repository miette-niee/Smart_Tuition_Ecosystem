import { prisma } from "@/models/db/prisma";

export async function listLevelsWithSubjects() {
  const levels = await prisma.gradeLevel.findMany({
    where: { isActive: true, subjects: { some: { deletedAt: null } } },
    select: {
      id: true,
      code: true,
      label: true,
      sortOrder: true,
      _count: { select: { subjects: { where: { deletedAt: null } } } },
    },
    orderBy: { sortOrder: "asc" },
  });

  return levels.map((level) => ({
    id: level.id,
    code: level.code,
    label: level.label,
    subjects: level._count.subjects,
  }));
}

export async function listSubjectsForLevel(levelCode: string) {
  const subjects = await prisma.subject.findMany({
    where: { deletedAt: null, gradeLevel: { code: levelCode } },
    select: {
      id: true,
      code: true,
      name: true,
      offerings: {
        where: { deletedAt: null },
        select: {
          capacity: true,
          _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return subjects.map((subject) => {
    const seats = subject.offerings.reduce((sum, o) => sum + o.capacity, 0);
    const taken = subject.offerings.reduce(
      (sum, o) => sum + o._count.enrolments,
      0,
    );
    return {
      id: subject.id,
      code: subject.code,
      name: subject.name,
      classes: subject.offerings.length,
      seats,
      taken,
      fill: seats === 0 ? null : Math.round((taken / seats) * 100),
    };
  });
}

export type SubjectCard = Awaited<
  ReturnType<typeof listSubjectsForLevel>
>[number];

export async function listOfferingsForSubject(subjectId: string) {
  const offerings = await prisma.courseOffering.findMany({
    where: { deletedAt: null, subjectId },
    select: {
      id: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      room: { select: { name: true } },
      capacity: true,
      tutorId: true,
      tutor: { select: { user: { select: { name: true } } } },
      _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
    },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });

  return offerings.map((offering) => ({
    id: offering.id,
    dayOfWeek: offering.dayOfWeek,
    startTime: offering.startTime,
    endTime: offering.endTime,
    room: offering.room?.name ?? null,
    capacity: offering.capacity,
    taken: offering._count.enrolments,
    seatsLeft: Math.max(0, offering.capacity - offering._count.enrolments),
    tutorId: offering.tutorId,
    tutorName: offering.tutor.user.name,
  }));
}

export type OfferingSlot = Awaited<
  ReturnType<typeof listOfferingsForSubject>
>[number];

export async function getSubjectHeading(subjectId: string) {
  return prisma.subject.findFirst({
    where: { id: subjectId, deletedAt: null },
    select: {
      id: true,
      name: true,
      code: true,
      gradeLevel: { select: { code: true, label: true } },
    },
  });
}

export async function listStudentsForLevel(
  levelCode: string,
  courseOfferingId?: string,
) {
  const students = await prisma.studentProfile.findMany({
    where: { deletedAt: null, gradeLevel: { code: levelCode } },
    select: {
      id: true,
      user: { select: { name: true, status: true } },
      enrolments: courseOfferingId
        ? {
            where: { courseOfferingId },
            select: { status: true },
          }
        : false,
    },
    orderBy: { user: { name: "asc" } },
  });

  return students.map((student) => {
    const existing = courseOfferingId ? student.enrolments[0] : undefined;
    return {
      id: student.id,
      name: student.user.name,
      pending: student.user.status === "PENDING",
      enrolled: existing?.status === "ACTIVE",
      previouslyDropped: existing?.status === "DROPPED",
    };
  });
}

export type LevelStudent = Awaited<
  ReturnType<typeof listStudentsForLevel>
>[number];
