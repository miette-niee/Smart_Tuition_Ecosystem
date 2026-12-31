import { prisma } from "@/models/db/prisma";
import { academicYearEnded, reEnrolmentOpen } from "@/services/notifications/alerts";

const LAST_ROLLOVER_KEY = "last_rollover_year";

function latestDueYear(now: Date): number {
  const dec31 = new Date(Date.UTC(now.getUTCFullYear(), 11, 31));
  return now >= dec31 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

async function getLastRolloverYear(): Promise<number | null> {
  const row = await prisma.systemSetting.findUnique({
    where: { key: LAST_ROLLOVER_KEY },
  });
  return row ? Number(row.value) : null;
}

export interface RolloverStatus {
  due: boolean;
  year: number;
  lastRolledOver: number | null;
  canRunToday: boolean;
}

export async function getRolloverStatus(now = new Date()): Promise<RolloverStatus> {
  const year = latestDueYear(now);
  const lastRolledOver = await getLastRolloverYear();
  const canRunToday = now.getUTCMonth() === 11 && now.getUTCDate() === 31;
  return { due: lastRolledOver === null || lastRolledOver < year, year, lastRolledOver, canRunToday };
}

export interface RolloverResult {
  ran: boolean;
  year: number;
  studentsBumped: number;
  studentsGraduated: number;
  enrolmentsEnded: number;
  mcApplicationsRejected: number;
}

export async function runYearEndRollover(now = new Date()): Promise<RolloverResult> {
  const status = await getRolloverStatus(now);
  if (!status.due) {
    return {
      ran: false,
      year: status.year,
      studentsBumped: 0,
      studentsGraduated: 0,
      enrolmentsEnded: 0,
      mcApplicationsRejected: 0,
    };
  }
  const { year } = status;

  const gradeLevels = await prisma.gradeLevel.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true },
  });
  const nextLevelId = new Map<string, string | null>();
  gradeLevels.forEach((level, index) => {
    nextLevelId.set(level.id, gradeLevels[index + 1]?.id ?? null);
  });

  const students = await prisma.studentProfile.findMany({
    where: { deletedAt: null },
    select: { id: true, gradeLevelId: true },
  });

  const { count: enrolmentsEnded } = await prisma.enrolment.updateMany({
    where: {
      studentId: { in: students.map((student) => student.id) },
      status: "ACTIVE",
    },
    data: {
      status: "DROPPED",
      droppedAt: now,
      dropReason: `${year} academic year ended — re-enrol for the new year.`,
    },
  });

  for (const student of students) {
    await academicYearEnded(student.id, { year });
  }

  const parents = await prisma.parentProfile.findMany({ select: { userId: true } });
  await reEnrolmentOpen(
    parents.map((parent) => parent.userId),
    { year: year + 1 },
  );

  const bumpingTo = new Map<string, string[]>();
  const graduating: string[] = [];
  for (const student of students) {
    const next = nextLevelId.get(student.gradeLevelId);
    if (!next) {
      graduating.push(student.id);
      continue;
    }
    const cohort = bumpingTo.get(next) ?? [];
    cohort.push(student.id);
    bumpingTo.set(next, cohort);
  }

  await prisma.$transaction(async (tx) => {
    for (const [gradeLevelId, ids] of bumpingTo) {
      await tx.studentProfile.updateMany({
        where: { id: { in: ids } },
        data: { gradeLevelId },
      });
    }
    await tx.studentProfile.updateMany({
      where: { id: { in: graduating } },
      data: { deletedAt: now },
    });
  });

  const studentsGraduated = graduating.length;
  const studentsBumped = students.length - studentsGraduated;

  const staleLeaveRequests = await prisma.leaveRequestDetail.findMany({
    where: {
      dateFrom: {
        gte: new Date(Date.UTC(year, 0, 1)),
        lt: new Date(Date.UTC(year + 1, 0, 1)),
      },
      approvalRequest: { status: "PENDING" },
    },
    select: { approvalRequestId: true },
  });
  const { count: mcApplicationsRejected } = await prisma.approvalRequest.updateMany({
    where: { id: { in: staleLeaveRequests.map((row) => row.approvalRequestId) } },
    data: {
      status: "REJECTED",
      autoResolved: true,
      reviewedAt: now,
      reviewNote: `Automatically rejected: the ${year} academic year ended before this was reviewed.`,
    },
  });

  await prisma.systemSetting.upsert({
    where: { key: LAST_ROLLOVER_KEY },
    update: { value: String(year) },
    create: {
      key: LAST_ROLLOVER_KEY,
      value: String(year),
      label: "Last academic year rolled over",
      valueType: "INT",
    },
  });

  return {
    ran: true,
    year,
    studentsBumped,
    studentsGraduated,
    enrolmentsEnded,
    mcApplicationsRejected,
  };
}
