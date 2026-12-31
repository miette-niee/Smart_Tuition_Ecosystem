import { prisma } from "@/models/db/prisma";

export interface ChargeLine {
  description: string;
  courseOfferingId: string | null;
  quantity: number;
  unitAmount: number;
  lineTotal: number;
}

export interface StudentCharges {
  studentId: string;
  name: string;
  levelCode: string;
  levelLabel: string;
  lines: ChargeLine[];
  subtotal: number;
  billedPeriods: string[];
  siblingCount: number;
}

function sen(value: number): number {
  return Math.round(value * 100) / 100;
}

async function getSiblingCounts(): Promise<Map<string, number>> {
  const links = await prisma.parentStudentLink.findMany({
    where: { student: { deletedAt: null } },
    select: { parentId: true, studentId: true },
  });

  const studentsByParent = new Map<string, Set<string>>();
  for (const link of links) {
    if (!studentsByParent.has(link.parentId)) studentsByParent.set(link.parentId, new Set());
    studentsByParent.get(link.parentId)!.add(link.studentId);
  }

  const siblingsByStudent = new Map<string, Set<string>>();
  for (const link of links) {
    const siblings = studentsByParent.get(link.parentId) ?? new Set();
    if (!siblingsByStudent.has(link.studentId)) siblingsByStudent.set(link.studentId, new Set());
    const set = siblingsByStudent.get(link.studentId)!;
    for (const siblingId of siblings) if (siblingId !== link.studentId) set.add(siblingId);
  }

  return new Map([...siblingsByStudent].map(([studentId, set]) => [studentId, set.size]));
}

export async function getStudentCharges(): Promise<StudentCharges[]> {
  const siblingCounts = await getSiblingCounts();
  const students = await prisma.studentProfile.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      user: { select: { name: true } },
      gradeLevel: { select: { code: true, label: true } },
      invoices: { where: { deletedAt: null }, select: { period: { select: { code: true } } } },
      enrolments: {
        where: { status: "ACTIVE" },
        select: {
          courseOffering: {
            select: {
              id: true,
              feePerTerm: true,
              subject: { select: { name: true } },
            },
          },
        },
      },
      reservations: {
        where: { status: "ACTIVE" },
        select: {
          route: { select: { name: true, monthlyFee: true } },
        },
      },
    },
    orderBy: { user: { name: "asc" } },
  });

  return students.map((student) => {
    const lines: ChargeLine[] = student.enrolments.map((enrolment) => {
      const fee = Number(enrolment.courseOffering.feePerTerm);
      return {
        description: enrolment.courseOffering.subject.name,
        courseOfferingId: enrolment.courseOffering.id,
        quantity: 1,
        unitAmount: sen(fee),
        lineTotal: sen(fee),
      };
    });

    for (const reservation of student.reservations) {
      const fee = Number(reservation.route.monthlyFee);
      if (fee <= 0) continue;
      lines.push({
        description: `Transport · ${reservation.route.name}`,
        courseOfferingId: null,
        quantity: 1,
        unitAmount: sen(fee),
        lineTotal: sen(fee),
      });
    }

    return {
      studentId: student.id,
      name: student.user.name,
      levelCode: student.gradeLevel.code,
      levelLabel: student.gradeLevel.label,
      lines,
      subtotal: sen(lines.reduce((sum, line) => sum + line.lineTotal, 0)),
      billedPeriods: student.invoices.map((invoice) => invoice.period.code),
      siblingCount: siblingCounts.get(student.id) ?? 0,
    };
  });
}

export async function chargesForStudents(
  studentIds: string[],
): Promise<Map<string, StudentCharges>> {
  const all = await getStudentCharges();
  const wanted = new Set(studentIds);
  return new Map(
    all.filter((row) => wanted.has(row.studentId)).map((row) => [row.studentId, row]),
  );
}
