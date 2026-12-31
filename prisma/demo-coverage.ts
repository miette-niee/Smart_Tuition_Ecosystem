import { pageIdForKey, toneIdForCode } from "../src/services/content/resolve";
import { ApprovalKind, PrismaClient, RequestStatus, Role } from "@prisma/client";
import { chargesForStudents } from "../src/services/billing/charges";
import { findOrCreateMonthPeriod } from "../src/services/periods";

const DEMO = {
  student: "aiman.abdullah@student.test",
  tutor: "tutor.mei@tuition.test",
  parent: "parent@family.test",
  driver: "driver.kamal@tuition.test",
} as const;

const addDays = (date: Date, days: number) =>
  new Date(date.getTime() + days * 24 * 60 * 60 * 1000);

export async function ensureDemoCoverage(prisma: PrismaClient): Promise<string[]> {
  const done: string[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const admin = await prisma.user.findFirst({ where: { role: Role.ADMIN } });
  const categories = await prisma.mCCategory.findMany();
  const categoryFor = (code: string) =>
    categories.find((row) => row.code === code)?.id ?? categories[0]?.id;
  if (!admin || categories.length === 0) return done;

  async function ensureMC(
    email: string,
    role: Role,
    options: {
      category: string;
      reason: string;
      status: RequestStatus;
      dayOffset: number;
      spanDays?: number;
      onBehalfOfStudentId?: string;
    },
  ) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return;
    if (
      await prisma.leaveRequestDetail.count({
        where: { approvalRequest: { requesterId: user.id } },
      })
    ) {
      return;
    }

    const from = addDays(today, options.dayOffset);
    const decided = options.status !== RequestStatus.PENDING;
    const request = await prisma.approvalRequest.create({
      data: {
        requestKind: ApprovalKind.LEAVE,
        requesterId: user.id,
        requesterRole: role,
        reason: options.reason,
        status: options.status,
        reviewedById: decided ? admin!.id : null,
        reviewedAt: decided ? addDays(from, -1) : null,
        reviewNote:
          options.status === RequestStatus.REJECTED
            ? "No supporting document attached."
            : null,
        createdAt: addDays(from, -2),
      },
    });
    await prisma.leaveRequestDetail.create({
      data: {
        approvalRequestId: request.id,
        categoryId: categoryFor(options.category)!,
        onBehalfOfStudentId: options.onBehalfOfStudentId ?? null,
        dateFrom: from,
        dateTo: addDays(from, options.spanDays ?? 0),
      },
    });
    done.push(`MC application for ${email} (${options.status})`);
  }

  await ensureMC(DEMO.student, Role.STUDENT, {
    category: "ILLNESS",
    reason: "Fever and sore throat, clinic advised two days' rest.",
    status: RequestStatus.APPROVED,
    dayOffset: -9,
    spanDays: 1,
  });

  await ensureMC(DEMO.tutor, Role.TUTOR, {
    category: "MEDICAL_APPT",
    reason: "Specialist appointment — will request a replacement class.",
    status: RequestStatus.PENDING,
    dayOffset: 5,
  });

  await ensureMC(DEMO.driver, Role.DRIVER, {
    category: "FAMILY",
    reason: "Family matter out of state — cover needed for both runs.",
    status: RequestStatus.APPROVED,
    dayOffset: -4,
    spanDays: 1,
  });

  const parent = await prisma.user.findUnique({
    where: { email: DEMO.parent },
    include: {
      parentProfile: {
        include: {
          children: {
            take: 1,
            orderBy: { student: { user: { name: "asc" } } },
          },
        },
      },
    },
  });
  const child = parent?.parentProfile?.children[0];
  if (child) {
    await ensureMC(DEMO.parent, Role.PARENT, {
      category: "MEDICAL_APPT",
      reason: "Dental surgery, back the following day.",
      status: RequestStatus.PENDING,
      dayOffset: 3,
      onBehalfOfStudentId: child.studentId,
    });
  }

  const demoStudent = await prisma.studentProfile.findFirst({
    where: { user: { email: DEMO.student } },
    include: { enrolments: { where: { status: "ACTIVE" } } },
  });
  if (demoStudent) {
    const enrolledOfferingIds = new Set(demoStudent.enrolments.map((e) => e.courseOfferingId));
    const enrolledSubjectIds = new Set(
      (
        await prisma.courseOffering.findMany({
          where: { id: { in: [...enrolledOfferingIds] } },
          select: { subjectId: true },
        })
      ).map((o) => o.subjectId),
    );

    const target = 5;
    if (enrolledOfferingIds.size < target) {
      const candidates = await prisma.courseOffering.findMany({
        where: {
          subject: { gradeLevelId: demoStudent.gradeLevelId },
          subjectId: { notIn: [...enrolledSubjectIds] },
        },
        include: { _count: { select: { enrolments: { where: { status: "ACTIVE" } } } } },
      });

      let added = 0;
      const usedSubjects = new Set<string>();
      for (const offering of candidates) {
        if (enrolledOfferingIds.size + added >= target) break;
        if (usedSubjects.has(offering.subjectId)) continue;
        if (offering._count.enrolments >= offering.capacity) continue;

        await prisma.enrolment.create({
          data: { studentId: demoStudent.id, courseOfferingId: offering.id, status: "ACTIVE" },
        });
        usedSubjects.add(offering.subjectId);
        added++;
      }
      if (added > 0) done.push(`${added} extra class enrolment(s) for ${DEMO.student}`);
    }
  }

  const demoStudentUser = await prisma.user.findUnique({
    where: { email: DEMO.student },
    include: { studentProfile: true },
  });
  if (demoStudentUser?.studentProfile) {
    const already = await prisma.testResult.count({
      where: { studentId: demoStudentUser.studentProfile.id, source: "SCHOOL" },
    });
    if (already === 0) {
      const taught = await prisma.enrolment.findFirst({
        where: { studentId: demoStudentUser.studentProfile.id, status: "ACTIVE" },
        include: { courseOffering: true },
      });
      if (taught) {
        const reviewRequest = await prisma.approvalRequest.create({
          data: {
            requestKind: ApprovalKind.TEST_RESULT_REVIEW,
            requesterId: demoStudentUser.id,
            requesterRole: Role.STUDENT,
            reason: "School exam result: Mid-Year Examination",
          },
        });
        await prisma.testResult.create({
          data: {
            studentId: demoStudentUser.studentProfile.id,
            subjectId: taught.courseOffering.subjectId,
            testName: "Mid-Year Examination",
            score: 78,
            maxScore: 100,
            date: addDays(today, -3),
            source: "SCHOOL",
            approvalRequestId: reviewRequest.id,
          },
        });
        done.push(`pending school result for ${DEMO.student}`);
      }
    }
  }

  const tutor = await prisma.user.findUnique({
    where: { email: DEMO.tutor },
    include: { tutorProfile: true },
  });
  if (tutor?.tutorProfile) {
    const existing = await prisma.replacementClassDetail.count({
      where: { approvalRequest: { requesterId: tutor.id } },
    });
    if (existing === 0) {
      const session = await prisma.classSession.findFirst({
        where: {
          date: { gt: today },
          status: "SCHEDULED",
          courseOffering: { tutorId: tutor.tutorProfile.id },
          replacementClassDetailOriginalSessions: { none: {} },
        },
        include: { courseOffering: true },
        orderBy: { date: "asc" },
      });
      if (session) {
        const request = await prisma.approvalRequest.create({
          data: {
            requestKind: ApprovalKind.REPLACEMENT_CLASS,
            requesterId: tutor.id,
            requesterRole: Role.TUTOR,
            reason: "Specialist appointment clashes with this session.",
            status: RequestStatus.PENDING,
          },
        });
        await prisma.replacementClassDetail.create({
          data: {
            approvalRequestId: request.id,
            originalSessionId: session.id,
            proposedDate: addDays(session.date, 2),
            proposedStartTime: session.courseOffering.startTime,
            proposedEndTime: session.courseOffering.endTime,
          },
        });
        done.push(`replacement request from ${DEMO.tutor}`);
      }
    }
  }

  if (child) {
    const period = `${today.getFullYear()}-${String(today.getMonth() + 2).padStart(2, "0")}`;
    const periodId = await findOrCreateMonthPeriod(period);
    const already = await prisma.invoice.findFirst({
      where: { studentId: child.studentId, periodId },
    });
    if (!already) {
      const charges = (await chargesForStudents([child.studentId])).get(child.studentId);
      const previous = await prisma.invoice.findFirst({
        where: { studentId: child.studentId },
        orderBy: { period: { code: "desc" } },
      });
      const fallbackAmount = previous ? Number(previous.subtotal) : 400;
      const lines =
        charges && charges.lines.length > 0
          ? charges.lines
          : [
              {
                description: "Term fee",
                courseOfferingId: null,
                quantity: 1,
                unitAmount: fallbackAmount,
                lineTotal: fallbackAmount,
              },
            ];
      const amount = lines.reduce((sum, line) => sum + line.lineTotal, 0);
      const count = await prisma.invoice.count({ where: { periodId } });

      await prisma.invoice.create({
        data: {
          invoiceNumber: `INV-${period.replace("-", "")}-${String(count + 1).padStart(4, "0")}`,
          studentId: child.studentId,
          periodId,
          currency: "MYR",
          subtotal: amount,
          total: amount,
          dueDate: new Date(Date.UTC(today.getFullYear(), today.getMonth() + 1, 15)),
          status: "UNPAID",
          createdById: admin.id,
          note: "Term fees for the coming month.",
          lines: { create: lines },
        },
      });
      done.push(`unpaid invoice for ${DEMO.parent}'s child`);
    }
  }

  const decidedCount = await prisma.approvalRequest.count({
    where: { requestKind: ApprovalKind.REPLACEMENT_CLASS, status: { not: RequestStatus.PENDING } },
  });
  if (decidedCount === 0) {
    const pending = await prisma.approvalRequest.findFirst({
      where: { requestKind: ApprovalKind.REPLACEMENT_CLASS, status: RequestStatus.PENDING },
      orderBy: { createdAt: "asc" },
    });
    if (pending) {
      await prisma.approvalRequest.update({
        where: { id: pending.id },
        data: {
          status: RequestStatus.REJECTED,
          reviewedById: admin.id,
          reviewedAt: addDays(today, -1),
        },
      });
      done.push("one replacement request marked decided");
    }
  }

  if ((await prisma.pageBlock.count()) === 0) {
    const [enrolmentPage, subjectsPage] = await Promise.all([
      pageIdForKey("student.enrolment"),
      pageIdForKey("student.enrolment.subjects"),
    ]);
    const [warning, info] = await Promise.all([
      toneIdForCode("WARNING"),
      toneIdForCode("INFO"),
    ]);
    await prisma.pageBlock.createMany({
      data: [
        {
          pageId: enrolmentPage,
          heading: "Term 2 enrolment closes on 15 August",
          body: "Places are given in the order they are booked. If a class you want is full, tell the front desk and we will add you to the waiting list.",
          toneId: warning,
          sortOrder: 1,
          createdById: admin.id,
          updatedAt: new Date(),
        },
        {
          pageId: subjectsPage,
          heading: "Not sure which subjects to take?",
          body: "Speak to your form teacher first, then the center. Taking four subjects and keeping up beats taking six and falling behind.",
          toneId: info,
          sortOrder: 1,
          createdById: admin.id,
          updatedAt: new Date(),
        },
      ],
    });
    done.push("2 example content blocks");
  }

  if ((await prisma.page.count()) === 0) {
    await prisma.page.create({
      data: {
        key: "student.subject",
        updatedAt: new Date(),
        title: "Pick a class time",
        subtitle:
          "Every class below follows the same syllabus, so choose on the day, time and tutor that suit you.",
        updatedById: admin.id,
      },
    });
    done.push("1 example reworded heading");
  }

  return done;
}
