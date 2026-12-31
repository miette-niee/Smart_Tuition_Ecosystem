import { NotificationTone, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";

export interface NotificationInput {
  kind: string;
  title: string;
  detail: string;
  tone?: NotificationTone;
  href?: string;
  dedupeKey?: string;
}

const WRITE_BATCH_SIZE = 1000;

function safeHref(href: string | undefined): string | null {
  if (!href) return null;
  return /^\/(?!\/)/.test(href) ? href : null;
}

async function write(userIds: string[], input: NotificationInput): Promise<void> {
  const recipients = [...new Set(userIds.filter(Boolean))];
  if (recipients.length === 0) return;

  const row = {
    kind: input.kind,
    title: input.title,
    detail: input.detail,
    tone: input.tone ?? NotificationTone.NEUTRAL,
    href: safeHref(input.href),
    dedupeKey: input.dedupeKey ?? null,
  };

  for (let start = 0; start < recipients.length; start += WRITE_BATCH_SIZE) {
    await prisma.notification.createMany({
      data: recipients
        .slice(start, start + WRITE_BATCH_SIZE)
        .map((userId) => ({ userId, ...row })),
      skipDuplicates: true,
    });
  }
}

export async function bestEffort(work: () => Promise<void>): Promise<void> {
  try {
    await work();
  } catch (error) {
    console.error("Could not send a notification:", error);
  }
}

export async function notify(
  userIds: string | string[],
  input: NotificationInput,
): Promise<void> {
  try {
    await write(Array.isArray(userIds) ? userIds : [userIds], input);
  } catch (error) {
    console.error(`Could not write notification ${input.kind}:`, error);
  }
}

export async function notifyGuardiansOf(
  studentProfileId: string,
  input: NotificationInput,
): Promise<void> {
  try {
    const links = await prisma.parentStudentLink.findMany({
      where: { studentId: studentProfileId },
      select: { parent: { select: { userId: true } } },
    });
    await write(
      links.map((link) => link.parent.userId),
      input,
    );
  } catch (error) {
    console.error(`Could not notify guardians for ${input.kind}:`, error);
  }
}

export async function notifyStudentAndGuardians(
  studentProfileId: string,
  input: NotificationInput,
): Promise<void> {
  try {
    const student = await prisma.studentProfile.findUnique({
      where: { id: studentProfileId },
      select: {
        userId: true,
        guardians: { select: { parent: { select: { userId: true } } } },
      },
    });
    if (!student) return;
    await write(
      [student.userId, ...student.guardians.map((link) => link.parent.userId)],
      input,
    );
  } catch (error) {
    console.error(`Could not notify student and guardians for ${input.kind}:`, error);
  }
}

async function userIdsWithRole(roles: Role[]): Promise<string[]> {
  const users = await prisma.user.findMany({
    where: { role: { in: roles }, status: "ACTIVE" },
    select: { id: true },
  });
  return users.map((user) => user.id);
}

export async function notifyAdmins(input: NotificationInput): Promise<void> {
  try {
    await write(await userIdsWithRole([Role.ADMIN, Role.SYSTEM_ADMIN]), input);
  } catch (error) {
    console.error(`Could not notify admins for ${input.kind}:`, error);
  }
}

export async function notifySystemAdmins(input: NotificationInput): Promise<void> {
  try {
    await write(await userIdsWithRole([Role.SYSTEM_ADMIN]), input);
  } catch (error) {
    console.error(`Could not notify system admins for ${input.kind}:`, error);
  }
}

export async function notifyClassStudents(
  courseOfferingId: string,
  input: NotificationInput,
): Promise<void> {
  try {
    const enrolments = await prisma.enrolment.findMany({
      where: { courseOfferingId, status: "ACTIVE" },
      select: { student: { select: { userId: true } } },
    });
    await write(
      enrolments.map((enrolment) => enrolment.student.userId),
      input,
    );
  } catch (error) {
    console.error(`Could not notify class students for ${input.kind}:`, error);
  }
}

export async function notifyClassStudentsAndGuardians(
  courseOfferingId: string,
  input: NotificationInput,
): Promise<void> {
  try {
    const enrolments = await prisma.enrolment.findMany({
      where: { courseOfferingId, status: "ACTIVE" },
      select: {
        student: {
          select: {
            userId: true,
            guardians: { select: { parent: { select: { userId: true } } } },
          },
        },
      },
    });
    await write(
      enrolments.flatMap((enrolment) => [
        enrolment.student.userId,
        ...enrolment.student.guardians.map((link) => link.parent.userId),
      ]),
      input,
    );
  } catch (error) {
    console.error(`Could not notify class for ${input.kind}:`, error);
  }
}
