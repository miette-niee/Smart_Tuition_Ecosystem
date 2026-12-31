import {
  ApprovalKind,
  AttachmentOwner,
  RequestStatus,
  type EnrolmentStatus,
  type InvoiceStatus,
  type Prisma,
  type Role,
  type UserStatus,
} from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { formatAddress } from "@/lib/format";
import { attachmentsByOwner } from "@/services/files/attachments";
import { addDays, startOfToday } from "./common";
import { toSkipTake, type TableParams } from "./table";
import { monthlyAttendanceRates } from "@/lib/insights";

export const STUDENT_ATTENDANCE_TREND_MONTHS = 6;

export async function getAdminOverview() {
  const today = startOfToday();

  const [
    pendingUsers,
    activeStudents,
    pendingMC,
    pendingReplacements,
    overdueInvoices,
    unpaidTotal,
    paidTotal,
    sessionsToday,
  ] = await Promise.all([
    prisma.user.count({ where: { status: "PENDING" } }),
    prisma.user.count({ where: { role: "STUDENT", status: "ACTIVE" } }),
    prisma.approvalRequest.count({ where: { requestKind: ApprovalKind.LEAVE, status: "PENDING" } }),
    prisma.approvalRequest.count({
      where: { requestKind: ApprovalKind.REPLACEMENT_CLASS, status: "PENDING" },
    }),
    prisma.invoice.count({ where: { status: "OVERDUE" } }),
    prisma.invoice.aggregate({
      where: { status: { in: ["UNPAID", "OVERDUE"] } },
      _sum: { total: true },
    }),
    prisma.invoice.aggregate({
      where: { status: "PAID" },
      _sum: { total: true },
    }),
    prisma.classSession.count({
      where: { date: today, status: { not: "CANCELLED" } },
    }),
  ]);

  return {
    pendingUsers,
    activeStudents,
    pendingMC,
    pendingReplacements,
    overdueInvoices,
    outstanding: Number(unpaidTotal._sum.total ?? 0),
    collected: Number(paidTotal._sum.total ?? 0),
    sessionsToday,
  };
}

export async function listStudentOptions() {
  const students = await prisma.studentProfile.findMany({
    where: { deletedAt: null },
    include: { user: { select: { name: true } }, gradeLevel: { select: { label: true } } },
    orderBy: { user: { name: "asc" } },
  });
  return students.map((student) => ({
    value: student.id,
    label: `${student.user.name} (${student.gradeLevel.label})`,
  }));
}

export async function listUsersPaged(params: TableParams) {
  const { q, filters } = params;

  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    ...(filters.role ? { role: filters.role as Role } : {}),
    ...(filters.status ? { status: filters.status as UserStatus } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
            { phone: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const total = await prisma.user.count({ where });
  const clamped = {
    ...params,
    page: Math.min(
      Math.max(1, params.page),
      Math.max(1, Math.ceil(total / params.pageSize)),
    ),
  };

  const orderBy: Prisma.UserOrderByWithRelationInput[] =
    params.sort === "name"
      ? [{ name: params.dir }]
      : params.sort === "createdAt"
        ? [{ createdAt: params.dir }]
        : params.sort === "role"
          ? [{ role: params.dir }, { name: "asc" }]
          : [{ status: "asc" }, { createdAt: "desc" }];

  const rows = await prisma.user.findMany({
    where,
    orderBy,
    ...toSkipTake(clamped),
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      status: true,
      createdAt: true,
      lastLoginAt: true,
      aiAccessBlock: { select: { userId: true } },
    },
  });

  return { rows, total };
}

export type UserRow = Awaited<ReturnType<typeof listUsersPaged>>["rows"][number];

const AI_CAPABLE_ROLES: Role[] = ["STUDENT", "TUTOR", "ADMIN", "SYSTEM_ADMIN"];

export async function listAiAccessUsersPaged(params: TableParams) {
  const { q, filters } = params;

  const role =
    filters.role && AI_CAPABLE_ROLES.includes(filters.role as Role)
      ? (filters.role as Role)
      : { in: AI_CAPABLE_ROLES };

  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    role,
    status:
      filters.status === "ACTIVE" || filters.status === "SUSPENDED"
        ? (filters.status as UserStatus)
        : { not: "PENDING" },
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const total = await prisma.user.count({ where });
  const clamped = {
    ...params,
    page: Math.min(
      Math.max(1, params.page),
      Math.max(1, Math.ceil(total / params.pageSize)),
    ),
  };

  const orderBy: Prisma.UserOrderByWithRelationInput[] =
    params.sort === "role"
      ? [{ role: params.dir }, { name: "asc" }]
      : [{ name: params.dir }];

  const rows = await prisma.user.findMany({
    where,
    orderBy,
    ...toSkipTake(clamped),
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      aiAccessBlock: { select: { userId: true } },
    },
  });

  return { rows, total };
}

export type AiAccessUserRow = Awaited<ReturnType<typeof listAiAccessUsersPaged>>["rows"][number];

export async function listStudentsWithEnrolments() {
  return prisma.studentProfile.findMany({
    where: { deletedAt: null },
    include: {
      user: true,
      gradeLevel: true,
      enrolments: {
        include: { courseOffering: { include: { subject: { include: { gradeLevel: true } } } } },
      },
    },
    orderBy: { user: { name: "asc" } },
  });
}

export async function listEnrolmentsPaged(params: TableParams) {
  const { q, filters } = params;

  const where: Prisma.EnrolmentWhereInput = {
    ...(filters.status
      ? { status: filters.status as EnrolmentStatus }
      : { status: "ACTIVE" }),
    ...(filters.offering ? { courseOfferingId: filters.offering } : {}),
    ...(filters.subject || filters.tutor
      ? {
          courseOffering: {
            ...(filters.subject ? { subjectId: filters.subject } : {}),
            ...(filters.tutor ? { tutorId: filters.tutor } : {}),
          },
        }
      : {}),
    ...(filters.grade
      ? { student: { gradeLevel: { code: filters.grade } } }
      : {}),
    ...(q
      ? {
          OR: [
            {
              student: {
                user: { name: { contains: q, mode: "insensitive" as const } },
              },
            },
            {
              courseOffering: {
                subject: { name: { contains: q, mode: "insensitive" as const } },
              },
            },
          ],
        }
      : {}),
  };

  const total = await prisma.enrolment.count({ where });
  const clamped = {
    ...params,
    page: Math.min(
      Math.max(1, params.page),
      Math.max(1, Math.ceil(total / params.pageSize)),
    ),
  };

  const rows = await prisma.enrolment.findMany({
    where,
    select: {
      id: true,
      studentId: true,
      courseOfferingId: true,
      status: true,
      enrolledAt: true,
      student: {
        select: {
          school: true,
          user: { select: { name: true } },
          gradeLevel: { select: { label: true } },
        },
      },
      courseOffering: {
        select: {
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          room: { select: { name: true } },
          subject: { select: { name: true } },
          tutor: { select: { user: { select: { name: true } } } },
        },
      },
    },
    orderBy:
      params.sort === "subject"
        ? [{ courseOffering: { subject: { name: params.dir } } }]
        : params.sort === "enrolledAt"
          ? [{ enrolledAt: params.dir }]
          : [{ student: { user: { name: params.dir } } }],
    ...toSkipTake(clamped),
  });

  return { rows, total };
}

export type EnrolmentRow = Awaited<
  ReturnType<typeof listEnrolmentsPaged>
>["rows"][number];

export async function listInvoicesPaged(params: TableParams) {
  const { q, filters } = params;

  const where: Prisma.InvoiceWhereInput = {
    deletedAt: null,
    ...(filters.status ? { status: filters.status as InvoiceStatus } : {}),
    ...(filters.period ? { period: { code: filters.period } } : {}),
    ...(filters.grade ? { student: { gradeLevel: { code: filters.grade } } } : {}),
    ...(q
      ? {
          OR: [
            { invoiceNumber: { contains: q, mode: "insensitive" as const } },
            {
              student: {
                user: { name: { contains: q, mode: "insensitive" as const } },
              },
            },
          ],
        }
      : {}),
  };

  const total = await prisma.invoice.count({ where });
  const clamped = {
    ...params,
    page: Math.min(
      Math.max(1, params.page),
      Math.max(1, Math.ceil(total / params.pageSize)),
    ),
  };

  const orderBy: Prisma.InvoiceOrderByWithRelationInput[] =
    params.sort === "student"
      ? [{ student: { user: { name: params.dir } } }]
      : params.sort === "total"
        ? [{ total: params.dir }]
        : params.sort === "dueDate"
          ? [{ dueDate: params.dir }]
          : [{ status: "asc" }, { dueDate: "asc" }];

  const [rows, totals, overall, lateCounts] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy,
      ...toSkipTake(clamped),
      select: {
        id: true,
        invoiceNumber: true,
        period: { select: { code: true } },
        subtotal: true,
        discountAmount: true,
        total: true,
        status: true,
        dueDate: true,
        paidAt: true,
        note: true,
        studentId: true,
        autoBilled: true,
        student: { select: { user: { select: { name: true } } } },
      },
    }),
    prisma.invoice.groupBy({
      by: ["status"],
      where,
      _sum: { total: true },
      _count: { _all: true },
    }),
    prisma.invoice.groupBy({
      by: ["status"],
      where: { deletedAt: null },
      _sum: { total: true },
      _count: { _all: true },
    }),
    getLatePaymentCounts(),
  ]);

  return {
    rows: rows.map((row) => ({
      ...row,
      period: row.period.code,
      subtotal: Number(row.subtotal),
      discountAmount: Number(row.discountAmount),
      total: Number(row.total),
      lateCount: lateCounts.get(row.studentId) ?? 0,
    })),
    total,
    totals,
    overall,
  };
}

async function getLatePaymentCounts(): Promise<Map<string, number>> {
  const invoices = await prisma.invoice.findMany({
    where: { deletedAt: null },
    select: { studentId: true, status: true, dueDate: true, paidAt: true },
  });

  const counts = new Map<string, number>();
  for (const invoice of invoices) {
    const late =
      invoice.status === "OVERDUE" ||
      (invoice.paidAt !== null && invoice.paidAt > invoice.dueDate);
    if (late) counts.set(invoice.studentId, (counts.get(invoice.studentId) ?? 0) + 1);
  }
  return counts;
}

export type InvoiceRow = Awaited<
  ReturnType<typeof listInvoicesPaged>
>["rows"][number];

export async function getFamiliesWithOutstanding() {
  const parents = await prisma.parentProfile.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      user: { select: { name: true, email: true } },
      children: {
        select: {
          student: {
            select: {
              id: true,
              user: { select: { name: true } },
              invoices: {
                where: { deletedAt: null, status: { in: ["UNPAID", "PARTIAL", "OVERDUE"] } },
                orderBy: { period: { code: "asc" } },
                select: {
                  id: true,
                  invoiceNumber: true,
                  period: { select: { code: true } },
                  total: true,
                  dueDate: true,
                  status: true,
                },
              },
            },
          },
        },
        orderBy: { student: { user: { name: "asc" } } },
      },
    },
    orderBy: { user: { name: "asc" } },
  });

  return parents
    .filter((parent) => parent.children.length > 1)
    .map((parent) => ({
      parentId: parent.id,
      parentName: parent.user.name,
      parentEmail: parent.user.email,
      children: parent.children.map((link) => ({
        studentId: link.student.id,
        name: link.student.user.name,
        invoices: link.student.invoices.map((invoice) => ({
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          period: invoice.period.code,
          total: Number(invoice.total),
          dueDate: invoice.dueDate,
          status: invoice.status,
        })),
      })),
    }))
    .filter((family) => family.children.some((child) => child.invoices.length > 0));
}

export async function getInvoiceDetail(invoiceId: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      id: true,
      invoiceNumber: true,
      period: { select: { code: true } },
      issuedOn: true,
      dueDate: true,
      subtotal: true,
      discountAmount: true,
      taxRate: true,
      taxAmount: true,
      total: true,
      status: true,
      paidAt: true,
      note: true,
      autoBilled: true,
      lastRemindedAt: true,
      reminderCount: true,
      chargesSnapshot: true,
      reminderLogs: {
        select: { id: true, remindedAt: true },
        orderBy: { remindedAt: "asc" },
      },
      student: {
        select: {
          id: true,
          school: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              icNumber: true,
              addressLine1: true,
              addressLine2: true,
              city: true,
              state: true,
              postcode: true,
            },
          },
          gradeLevel: { select: { label: true } },
          guardians: {
            select: {
              isEmergencyContact: true,
              relationshipType: { select: { label: true } },
              parent: {
                select: {
                  user: {
                    select: {
                      id: true,
                      name: true,
                      email: true,
                      phone: true,
                      icNumber: true,
                      addressLine1: true,
                      addressLine2: true,
                      city: true,
                      state: true,
                      postcode: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
      lines: {
        select: { id: true, description: true, quantity: true, lineTotal: true },
      },
      payments: {
        select: {
          id: true,
          amount: true,
          receivedOn: true,
          reference: true,
          note: true,
          paymentMethod: { select: { label: true } },
        },
        orderBy: { receivedOn: "asc" },
      },
    },
  });
  if (!invoice) return null;

  const [year, month] = invoice.period.code.split("-").map(Number);
  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const monthEnd = new Date(Date.UTC(year, month, 1));

  const [enrolments, reservation, pickups] = await Promise.all([
    prisma.enrolment.findMany({
      where: { studentId: invoice.student.id, status: "ACTIVE" },
      select: {
        id: true,
        courseOffering: {
          select: {
            feePerTerm: true,
            dayOfWeek: true,
            startTime: true,
            endTime: true,
            subject: { select: { name: true } },
            tutor: { select: { user: { select: { name: true } } } },
          },
        },
      },
    }),
    prisma.transportReservation.findFirst({
      where: { studentId: invoice.student.id, status: "ACTIVE" },
      select: {
        id: true,
        route: {
          select: { name: true, areasServed: true, monthlyFee: true },
        },
      },
    }),
    prisma.pickupDropLog.count({
      where: {
        type: "PICKUP",
        timestamp: { gte: monthStart, lt: monthEnd },
        reservation: { studentId: invoice.student.id },
      },
    }),
  ]);

  const paid = invoice.payments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0,
  );

  return {
    ...invoice,
    period: invoice.period.code,
    subtotal: Number(invoice.subtotal),
    discountAmount: Number(invoice.discountAmount),
    taxRate: Number(invoice.taxRate),
    taxAmount: Number(invoice.taxAmount),
    total: Number(invoice.total),
    lines: invoice.lines.map((line) => ({
      ...line,
      lineTotal: Number(line.lineTotal),
    })),
    payments: invoice.payments.map((payment) => ({
      ...payment,
      amount: Number(payment.amount),
    })),
    paid,
    outstanding: Math.max(0, Number(invoice.total) - paid),
    classes: enrolments.map((row) => ({
      id: row.id,
      subject: row.courseOffering.subject.name,
      tutor: row.courseOffering.tutor.user.name,
      dayOfWeek: row.courseOffering.dayOfWeek,
      startTime: row.courseOffering.startTime,
      endTime: row.courseOffering.endTime,
      feePerTerm: Number(row.courseOffering.feePerTerm),
    })),
    transport: reservation
      ? {
          routeName: reservation.route.name,
          areasServed: reservation.route.areasServed,
          monthlyFee: Number(reservation.route.monthlyFee),
          pickupsThisMonth: pickups,
        }
      : null,
  };
}

export async function getStudentDetail(studentId: string, tutorId?: string) {
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      school: true,
      enrolledOn: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          icNumber: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          state: true,
          postcode: true,
        },
      },
      gradeLevel: { select: { label: true } },
      guardians: {
        select: {
          isEmergencyContact: true,
          relationshipType: { select: { label: true } },
          parent: {
            select: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  phone: true,
                  icNumber: true,
                  addressLine1: true,
                  addressLine2: true,
                  city: true,
                  state: true,
                  postcode: true,
                },
              },
            },
          },
        },
      },
    },
  });
  if (!student) return null;

  const enrolments = await prisma.enrolment.findMany({
    where: { studentId, status: "ACTIVE", ...(tutorId && { courseOffering: { tutorId } }) },
    select: {
      id: true,
      courseOfferingId: true,
      courseOffering: {
        select: {
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          subject: { select: { id: true, name: true } },
          tutor: { select: { user: { select: { name: true } } } },
        },
      },
    },
  });

  const scopedSubjectIds = tutorId
    ? new Set(enrolments.map((row) => row.courseOffering.subject.id))
    : null;

  const [attendance, testResults, invoices, homework, tutorNotes] = await Promise.all([
    prisma.attendance.findMany({
      where: {
        studentId,
        ...(tutorId && { classSession: { courseOffering: { tutorId } } }),
      },
      select: {
        id: true,
        status: true,
        minutesLate: true,
        classSession: {
          select: {
            date: true,
            courseOfferingId: true,
            courseOffering: { select: { subject: { select: { name: true } } } },
          },
        },
      },
      orderBy: { classSession: { date: "desc" } },
    }),
    prisma.testResult.findMany({
      where: {
        studentId,
        ...(scopedSubjectIds && { subjectId: { in: [...scopedSubjectIds] } }),
      },
      select: {
        id: true,
        testName: true,
        score: true,
        maxScore: true,
        date: true,
        source: true,
        subject: { select: { name: true } },
      },
      orderBy: { date: "desc" },
    }),
    prisma.invoice.findMany({
      where: { studentId, deletedAt: null },
      select: {
        id: true,
        invoiceNumber: true,
        period: { select: { code: true } },
        total: true,
        status: true,
        dueDate: true,
        paidAt: true,
      },
      orderBy: { dueDate: "desc" },
    }),
    prisma.homework.findMany({
      where: {
        courseOffering: {
          enrolments: { some: { studentId, status: "ACTIVE" } },
          ...(tutorId && { tutorId }),
        },
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        courseOffering: { select: { subject: { select: { name: true } } } },
        submissions: {
          where: { studentId },
          select: { status: true, submittedAt: true, score: true },
        },
      },
      orderBy: { dueDate: "desc" },
    }),
    prisma.tutorStudentNote.findMany({
      where: { studentId, ...(tutorId && { tutorId }) },
      select: {
        tutorId: true,
        noteForStudent: true,
        noteForParent: true,
        tutor: { select: { user: { select: { name: true } } } },
      },
    }),
  ]);

  const tallyByOffering = new Map<
    string,
    { present: number; total: number }
  >();
  for (const row of attendance) {
    const entry = tallyByOffering.get(row.classSession.courseOfferingId) ?? {
      present: 0,
      total: 0,
    };
    entry.total++;
    if (row.status === "PRESENT" || row.status === "LATE") entry.present++;
    tallyByOffering.set(row.classSession.courseOfferingId, entry);
  }

  let billed = 0;
  let paid = 0;
  let outstanding = 0;
  let onTimeCount = 0;
  let lateCount = 0;
  for (const invoice of invoices) {
    const total = Number(invoice.total);
    billed += total;
    if (invoice.status === "PAID") {
      paid += total;
      if (invoice.paidAt && invoice.paidAt > invoice.dueDate) lateCount++;
      else onTimeCount++;
    } else if (invoice.status === "CANCELLED") {
    } else {
      outstanding += total;
      if (invoice.status === "OVERDUE") lateCount++;
    }
  }
  const settledCount = onTimeCount + lateCount;

  return {
    id: student.id,
    userId: student.user.id,
    name: student.user.name,
    email: student.user.email,
    phone: student.user.phone,
    icNumber: student.user.icNumber,
    addressLine1: student.user.addressLine1,
    addressLine2: student.user.addressLine2,
    city: student.user.city,
    state: student.user.state,
    postcode: student.user.postcode,
    school: student.school,
    enrolledOn: student.enrolledOn,
    gradeLevel: student.gradeLevel.label,
    guardians: student.guardians,
    tutorNotes: tutorNotes.map((note) => ({
      tutorId: note.tutorId,
      tutorName: note.tutor.user.name,
      noteForStudent: note.noteForStudent,
      noteForParent: note.noteForParent,
    })),
    payments: {
      billed,
      paid,
      outstanding,
      onTimeRate: settledCount === 0 ? null : Math.round((onTimeCount / settledCount) * 100),
      lateCount,
      invoices: invoices.map((invoice) => ({
        ...invoice,
        period: invoice.period.code,
        total: Number(invoice.total),
      })),
    },
    classes: enrolments.map((row) => {
      const tally = tallyByOffering.get(row.courseOfferingId);
      const attendanceRate =
        !tally || tally.total === 0
          ? null
          : Math.round((tally.present / tally.total) * 100);
      return {
        id: row.id,
        subject: row.courseOffering.subject.name,
        tutor: row.courseOffering.tutor.user.name,
        dayOfWeek: row.courseOffering.dayOfWeek,
        startTime: row.courseOffering.startTime,
        endTime: row.courseOffering.endTime,
        sessionsMarked: tally?.total ?? 0,
        attendanceRate,
      };
    }),
    attendanceByMonth: monthlyAttendanceRates(
      attendance.map((row) => ({ status: row.status, date: row.classSession.date })),
      startOfToday(),
      STUDENT_ATTENDANCE_TREND_MONTHS,
    ),
    attendance: attendance.slice(0, 20).map((row) => ({
      id: row.id,
      date: row.classSession.date,
      subject: row.classSession.courseOffering.subject.name,
      status: row.status,
      minutesLate: row.minutesLate,
    })),
    testResults: testResults.map((row) => ({
      id: row.id,
      testName: row.testName,
      subject: row.subject.name,
      score: row.score,
      maxScore: row.maxScore,
      date: row.date,
      source: row.source,
    })),
    homework: homework.map((row) => ({
      id: row.id,
      title: row.title,
      subject: row.courseOffering.subject.name,
      dueDate: row.dueDate,
      submitted: row.submissions[0]?.status === "SUBMITTED",
      submittedAt: row.submissions[0]?.submittedAt ?? null,
      score: row.submissions[0]?.score ?? null,
    })),
    subjects: [...new Set(enrolments.map((row) => row.courseOffering.subject.name))],
  };
}

export type StudentDetail = NonNullable<
  Awaited<ReturnType<typeof getStudentDetail>>
>;

const MC_PERSON = { select: { name: true } } as const;
const MC_APPLICANT = { select: { id: true, name: true } } as const;

export async function listPendingMCApplications() {
  const details = await prisma.leaveRequestDetail.findMany({
    where: { approvalRequest: { status: "PENDING" } },
    select: {
      approvalRequestId: true,
      onBehalfOfStudentId: true,
      dateFrom: true,
      dateTo: true,
      dayPart: true,
      category: { select: { label: true } },
      leaveType: { select: { label: true } },
      approvalRequest: {
        select: { requesterRole: true, reason: true, submittedAt: true, requester: MC_APPLICANT },
      },
    },
    orderBy: { approvalRequest: { submittedAt: "asc" } },
  });

  const attachments = await attachmentsByOwner(
    AttachmentOwner.APPROVAL_REQUEST,
    details.map((detail) => detail.approvalRequestId),
  );

  const applications = details.map((detail) => ({
    id: detail.approvalRequestId,
    applicantRole: detail.approvalRequest.requesterRole,
    onBehalfOfStudentId: detail.onBehalfOfStudentId,
    dateFrom: detail.dateFrom,
    dateTo: detail.dateTo,
    dayPart: detail.dayPart,
    reason: detail.approvalRequest.reason,
    attachmentUrl: attachments.get(detail.approvalRequestId)?.[0]?.url ?? null,
    createdAt: detail.approvalRequest.submittedAt,
    applicant: detail.approvalRequest.requester,
    category: detail.category,
    leaveType: detail.leaveType,
  }));
  return withOnBehalfNames(applications);
}

export async function listDecidedMCApplications(params: TableParams) {
  const { q, filters } = params;

  const where: Prisma.LeaveRequestDetailWhereInput = {
    approvalRequest: {
      status: { not: "PENDING" },
      ...(filters.status ? { status: filters.status as RequestStatus } : {}),
      ...(filters.role ? { requesterRole: filters.role as Role } : {}),
      ...(q
        ? {
            OR: [
              { requester: { name: { contains: q, mode: "insensitive" as const } } },
              { reason: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
  };

  const total = await prisma.leaveRequestDetail.count({ where });
  const clamped = {
    ...params,
    page: Math.min(
      Math.max(1, params.page),
      Math.max(1, Math.ceil(total / params.pageSize)),
    ),
  };

  const details = await prisma.leaveRequestDetail.findMany({
    where,
    select: {
      approvalRequestId: true,
      dateFrom: true,
      dateTo: true,
      dayPart: true,
      onBehalfOfStudentId: true,
      daysDeducted: true,
      category: true,
      leaveType: { select: { label: true } },
      approvalRequest: {
        select: {
          requesterRole: true,
          reason: true,
          status: true,
          reviewNote: true,
          reviewedAt: true,
          autoResolved: true,
          requester: MC_APPLICANT,
          reviewedBy: MC_PERSON,
        },
      },
    },
    orderBy:
      params.sort === "applicant"
        ? [{ approvalRequest: { requester: { name: params.dir } } }]
        : params.sort === "dateFrom"
          ? [{ dateFrom: params.dir }]
          : [{ approvalRequest: { reviewedAt: "desc" } }],
    ...toSkipTake(clamped),
  });

  const rows = details.map((detail) => ({
    id: detail.approvalRequestId,
    dateFrom: detail.dateFrom,
    dateTo: detail.dateTo,
    dayPart: detail.dayPart,
    onBehalfOfStudentId: detail.onBehalfOfStudentId,
    category: detail.category,
    leaveType: detail.leaveType,
    applicantRole: detail.approvalRequest.requesterRole,
    reason: detail.approvalRequest.reason,
    status: detail.approvalRequest.status,
    reviewNote: detail.approvalRequest.reviewNote,
    reviewedAt: detail.approvalRequest.reviewedAt,
    autoRejected: detail.approvalRequest.autoResolved,
    applicant: detail.approvalRequest.requester,
    reviewedBy: detail.approvalRequest.reviewedBy,
  }));

  const named = await withOnBehalfNames(rows);
  return {
    rows: named.map((row, i) => ({
      ...row,
      daysDeducted: details[i].daysDeducted === null ? null : Number(details[i].daysDeducted),
    })),
    total,
  };
}

export type MCRowFull = Awaited<
  ReturnType<typeof listDecidedMCApplications>
>["rows"][number];

async function withOnBehalfNames<
  T extends { onBehalfOfStudentId: string | null },
>(applications: T[]) {
  const studentIds = applications
    .map((application) => application.onBehalfOfStudentId)
    .filter((id): id is string => Boolean(id));

  const students = studentIds.length
    ? await prisma.studentProfile.findMany({
        where: { id: { in: studentIds } },
        include: { user: true },
      })
    : [];
  const nameById = new Map(students.map((row) => [row.id, row.user.name]));

  return applications.map((application) => ({
    ...application,
    onBehalfOfName: application.onBehalfOfStudentId
      ? (nameById.get(application.onBehalfOfStudentId) ?? null)
      : null,
  }));
}

export async function listReplacementRequests() {
  const details = await prisma.replacementClassDetail.findMany({
    where: { approvalRequest: { requestKind: ApprovalKind.REPLACEMENT_CLASS } },
    select: {
      approvalRequestId: true,
      proposedDate: true,
      proposedStartTime: true,
      proposedEndTime: true,
      approvalRequest: {
        select: {
          reason: true,
          status: true,
          submittedAt: true,
          reviewedAt: true,
          requester: { select: { id: true, name: true, role: true } },
          reviewedBy: { select: { name: true } },
        },
      },
      originalSession: {
        select: {
          date: true,
          startTime: true,
          endTime: true,
          courseOffering: {
            select: {
              id: true,
              room: true,
              subject: {
                select: { name: true, gradeLevel: { select: { label: true } } },
              },
              tutor: { select: { user: { select: { id: true, name: true } } } },
            },
          },
        },
      },
    },
    orderBy: [{ approvalRequest: { status: "asc" } }, { approvalRequest: { submittedAt: "desc" } }],
  });

  return details.map((detail) => ({
    id: detail.approvalRequestId,
    status: detail.approvalRequest.status,
    reason: detail.approvalRequest.reason,
    proposedDate: detail.proposedDate,
    proposedStartTime: detail.proposedStartTime,
    proposedEndTime: detail.proposedEndTime,
    createdAt: detail.approvalRequest.submittedAt,
    reviewedAt: detail.approvalRequest.reviewedAt,
    requestedBy: detail.approvalRequest.requester,
    reviewedBy: detail.approvalRequest.reviewedBy,
    originalSession: detail.originalSession,
  }));
}

export type ReplacementRow = Awaited<
  ReturnType<typeof listReplacementRequests>
>[number];

export async function listClassChangeRequests() {
  const details = await prisma.classChangeDetail.findMany({
    where: { approvalRequest: { requestKind: ApprovalKind.CLASS_CHANGE } },
    select: {
      approvalRequestId: true,
      student: { select: { id: true, user: { select: { name: true } } } },
      fromCourseOffering: {
        select: {
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          subject: { select: { name: true, gradeLevel: { select: { label: true } } } },
          tutor: { select: { user: { select: { id: true, name: true } } } },
        },
      },
      toCourseOffering: {
        select: {
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          tutor: { select: { user: { select: { id: true, name: true } } } },
        },
      },
      approvalRequest: {
        select: {
          reason: true,
          status: true,
          submittedAt: true,
          reviewedAt: true,
          reviewedBy: { select: { name: true } },
        },
      },
    },
    orderBy: [{ approvalRequest: { status: "asc" } }, { approvalRequest: { submittedAt: "desc" } }],
  });

  return details.map((detail) => ({
    id: detail.approvalRequestId,
    reason: detail.approvalRequest.reason,
    status: detail.approvalRequest.status,
    createdAt: detail.approvalRequest.submittedAt,
    reviewedAt: detail.approvalRequest.reviewedAt,
    student: detail.student,
    reviewedBy: detail.approvalRequest.reviewedBy,
    fromCourseOffering: detail.fromCourseOffering,
    toCourseOffering: detail.toCourseOffering,
  }));
}

export type ClassChangeRow = Awaited<
  ReturnType<typeof listClassChangeRequests>
>[number];

export async function listSessionReplacementRequests() {
  const details = await prisma.sessionReplacementDetail.findMany({
    where: { approvalRequest: { requestKind: ApprovalKind.SESSION_REPLACEMENT } },
    select: {
      approvalRequestId: true,
      approvalRequest: {
        select: {
          reason: true,
          status: true,
          submittedAt: true,
          reviewedAt: true,
          reviewedBy: { select: { name: true } },
        },
      },
      student: { select: { id: true, user: { select: { name: true } } } },
      originalSession: {
        select: {
          date: true,
          startTime: true,
          endTime: true,
          courseOffering: {
            select: {
              subject: { select: { name: true, gradeLevel: { select: { label: true } } } },
              tutor: { select: { user: { select: { id: true, name: true } } } },
            },
          },
        },
      },
      substituteSession: {
        select: {
          date: true,
          startTime: true,
          endTime: true,
          courseOffering: { select: { room: { select: { name: true } } } },
        },
      },
    },
    orderBy: [{ approvalRequest: { status: "asc" } }, { approvalRequest: { submittedAt: "desc" } }],
  });

  return details.map((detail) => ({
    id: detail.approvalRequestId,
    reason: detail.approvalRequest.reason,
    status: detail.approvalRequest.status,
    createdAt: detail.approvalRequest.submittedAt,
    reviewedAt: detail.approvalRequest.reviewedAt,
    reviewedBy: detail.approvalRequest.reviewedBy,
    student: detail.student,
    originalSession: detail.originalSession,
    substituteSession: detail.substituteSession,
  }));
}

export type SessionReplacementRow = Awaited<
  ReturnType<typeof listSessionReplacementRequests>
>[number];

export async function getTransportOverview() {
  const [routes, drivers, reservations] = await Promise.all([
    prisma.transportRoute.findMany({
      include: {
        driver: { include: { user: true } },
        _count: { select: { reservations: { where: { status: "ACTIVE" } } } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.driverProfile.findMany({ include: { user: true } }),
    prisma.transportReservation.findMany({
      where: { status: "ACTIVE" },
      include: {
        student: {
          include: { user: true, gradeLevel: { select: { code: true, label: true } } },
        },
        route: true,
      },
      orderBy: { pickupTime: "asc" },
    }),
  ]);

  return { routes, drivers, reservations };
}

export async function getReservationTimeline(reservationId: string) {
  const reservation = await prisma.transportReservation.findUnique({
    where: { id: reservationId },
    select: {
      id: true,
      pickupAddress: true,
      pickupTime: true,
      dropoffAddress: true,
      notes: true,
      status: true,
      createdAt: true,
      student: {
        select: {
          id: true,
          user: { select: { name: true } },
          gradeLevel: { select: { label: true } },
        },
      },
      route: {
        select: { name: true, areasServed: true, monthlyFee: true },
      },
    },
  });
  if (!reservation) return null;

  const logs = await prisma.pickupDropLog.findMany({
    where: { reservationId },
    select: {
      id: true,
      type: true,
      timestamp: true,
      note: true,
      markedBy: { select: { name: true } },
    },
    orderBy: { timestamp: "desc" },
  });

  return {
    id: reservation.id,
    status: reservation.status,
    pickupAddress: reservation.pickupAddress,
    pickupTime: reservation.pickupTime,
    dropoffAddress: reservation.dropoffAddress,
    notes: reservation.notes,
    createdAt: reservation.createdAt,
    studentId: reservation.student.id,
    studentName: reservation.student.user.name,
    gradeLevel: reservation.student.gradeLevel.label,
    routeName: reservation.route.name,
    areasServed: reservation.route.areasServed,
    monthlyFee: Number(reservation.route.monthlyFee),
    logs: logs.map((log) => ({
      id: log.id,
      type: log.type,
      timestamp: log.timestamp,
      note: log.note,
      markedBy: log.markedBy.name,
    })),
  };
}

export async function listGradeLevelOptions() {
  return prisma.gradeLevel.findMany({
    where: { isActive: true },
    select: { code: true, label: true },
    orderBy: { sortOrder: "asc" },
  });
}

export const AT_RISK_SHOWN = 15;

export async function getReports(gradeLevelCode?: string) {
  const today = startOfToday();
  const from = addDays(today, -28);
  const gradeFilter = gradeLevelCode
    ? { gradeLevel: { code: gradeLevelCode } }
    : {};

  const [attendanceRows, invoicesByStatus, students] = await Promise.all([
    prisma.attendance.findMany({
      where: {
        classSession: { date: { gte: from } },
        student: gradeFilter,
      },
      select: {
        status: true,
        classSession: { select: { date: true } },
      },
    }),
    prisma.invoice.groupBy({
      by: ["status"],
      _sum: { total: true },
      _count: true,
      where: { student: gradeFilter },
    }),
    prisma.studentProfile.findMany({
      where: { deletedAt: null, ...gradeFilter },
      select: {
        id: true,
        user: { select: { name: true } },
        gradeLevel: { select: { label: true } },
      },
    }),
  ]);

  const weeks = new Map<string, { present: number; total: number }>();
  for (const row of attendanceRows) {
    const weekIndex = Math.floor(
      (row.classSession.date.getTime() - from.getTime()) / (7 * 86400000),
    );
    const key = `Week ${weekIndex + 1}`;
    const entry = weeks.get(key) ?? { present: 0, total: 0 };
    entry.total++;
    if (row.status === "PRESENT" || row.status === "LATE") entry.present++;
    weeks.set(key, entry);
  }

  const studentIds = students.map((student) => student.id);
  const [attendanceByStudent, allTests] = await Promise.all([
    prisma.attendance.groupBy({
      by: ["studentId", "status"],
      _count: { _all: true },
      where: { studentId: { in: studentIds } },
    }),
    prisma.testResult.findMany({
      where: { studentId: { in: studentIds } },
      select: { studentId: true, score: true, maxScore: true },
    }),
  ]);

  const attendanceTally = new Map<string, { present: number; total: number }>();
  for (const row of attendanceByStudent) {
    const entry = attendanceTally.get(row.studentId) ?? { present: 0, total: 0 };
    entry.total += row._count._all;
    if (row.status === "PRESENT" || row.status === "LATE") {
      entry.present += row._count._all;
    }
    attendanceTally.set(row.studentId, entry);
  }

  const testTally = new Map<string, { ratio: number; count: number }>();
  for (const test of allTests) {
    const entry = testTally.get(test.studentId) ?? { ratio: 0, count: 0 };
    entry.ratio += test.score / test.maxScore;
    entry.count++;
    testTally.set(test.studentId, entry);
  }

  const atRisk = [];
  for (const student of students) {
    const attendance = attendanceTally.get(student.id);
    const rate =
      !attendance || attendance.total === 0
        ? null
        : Math.round((attendance.present / attendance.total) * 100);

    const tests = testTally.get(student.id);
    const average =
      !tests || tests.count === 0
        ? null
        : Math.round((tests.ratio / tests.count) * 100);

    const reasons: string[] = [];
    if (rate !== null && rate < 75) reasons.push(`${rate}% attendance`);
    if (average !== null && average < 50) reasons.push(`${average}% test average`);

    if (reasons.length > 0) {
      atRisk.push({
        id: student.id,
        name: student.user.name,
        gradeLevel: student.gradeLevel.label,
        rate,
        average,
        reasons,
      });
    }
  }

  return {
    weeks: [...weeks.entries()].map(([label, value]) => ({
      label,
      percent:
        value.total === 0 ? 0 : Math.round((value.present / value.total) * 100),
      total: value.total,
    })),
    atRiskTotal: atRisk.length,
    atRiskLowAttendance: atRisk.filter((row) => row.rate !== null && row.rate < 75).length,
    revenue: invoicesByStatus.map((row) => ({
      status: row.status,
      amount: Number(row._sum?.total ?? 0),
      count: row._count,
    })),
    atRisk: atRisk
      .sort((a, b) => (a.rate ?? 100) - (b.rate ?? 100))
      .slice(0, AT_RISK_SHOWN),
  };
}

export async function getSettings() {
  const [settings, subjectRows] = await Promise.all([
    prisma.systemSetting.findMany({ orderBy: { key: "asc" } }),
    prisma.subject.findMany({
      where: { deletedAt: null },
      include: {
        gradeLevel: true,
        _count: { select: { offerings: true } },
        syllabusTopics: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          select: { title: true },
        },
      },
      orderBy: [{ gradeLevel: { sortOrder: "asc" } }, { name: "asc" }],
    }),
  ]);
  const subjects = subjectRows.map(({ syllabusTopics, ...subject }) => ({
    ...subject,
    syllabus: syllabusTopics.map((topic) => topic.title),
  }));
  return { settings, subjects };
}

export async function getLookupTables() {
  const [genders, gradeLevels, relationshipTypes, paymentMethods, mcCategories] =
    await Promise.all([
      prisma.gender.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.gradeLevel.findMany({
        include: { _count: { select: { students: true, subjects: true } } },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.relationshipType.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.paymentMethod.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.mCCategory.findMany({ orderBy: { sortOrder: "asc" } }),
    ]);

  return { genders, gradeLevels, relationshipTypes, paymentMethods, mcCategories };
}

export async function listHolidays() {
  const holidays = await prisma.holiday.findMany({
    orderBy: { date: "asc" },
    include: { holidayType: { select: { code: true } } },
  });
  return holidays.map(({ holidayType, ...holiday }) => ({
    ...holiday,
    type: holidayType.code as "PUBLIC_HOLIDAY" | "CENTER_CLOSURE",
  }));
}

export async function getTutorDetail(userId: string) {
  const tutor = await prisma.tutorProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      bio: true,
      specialty: true,
      qualification: true,
      user: {
        select: {
          name: true,
          email: true,
          phone: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          state: true,
          postcode: true,
          emergencyContacts: {
            select: { id: true, name: true, phone: true, email: true },
            orderBy: { createdAt: "asc" },
          },
          employmentProfile: { select: { hourlyRate: true, joinedOn: true } },
          personMedicalProfile: {
            select: { medicalNotes: true, allergies: true, insuranceCompanyName: true, hospitalPhone: true },
          },
        },
      },
      offerings: {
        where: { deletedAt: null },
        select: {
          id: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          room: { select: { name: true } },
          subject: {
            select: {
              id: true,
              name: true,
              gradeLevel: { select: { label: true, sortOrder: true } },
            },
          },
          _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
        },
        orderBy: [{ subject: { gradeLevel: { sortOrder: "asc" } } }, { subject: { name: "asc" } }],
      },
      subjects: {
        include: { subject: { include: { gradeLevel: true } } },
        orderBy: [{ subject: { gradeLevel: { sortOrder: "asc" } } }, { subject: { name: "asc" } }],
      },
      subjectTeachingDetailTutors: {
        include: {
          subject: { include: { gradeLevel: true } },
          approvalRequest: { select: { status: true, reason: true, reviewNote: true, createdAt: true } },
        },
        orderBy: { approvalRequest: { createdAt: "desc" } },
      },
    },
  });
  if (!tutor) return null;

  return {
    id: tutor.id,
    name: tutor.user.name,
    email: tutor.user.email,
    phone: tutor.user.phone,
    address: formatAddress(tutor.user),
    bio: tutor.bio,
    specialty: tutor.specialty,
    qualification: tutor.qualification,
    hourlyRate: tutor.user.employmentProfile?.hourlyRate ? Number(tutor.user.employmentProfile.hourlyRate) : null,
    joinedOn: tutor.user.employmentProfile?.joinedOn ?? null,
    emergencyContacts: tutor.user.emergencyContacts,
    medicalNotes: tutor.user.personMedicalProfile?.medicalNotes ?? null,
    allergies: tutor.user.personMedicalProfile?.allergies ?? null,
    insuranceCompanyName: tutor.user.personMedicalProfile?.insuranceCompanyName ?? null,
    hospitalPhone: tutor.user.personMedicalProfile?.hospitalPhone ?? null,
    classes: tutor.offerings.map((offering) => ({
      id: offering.id,
      subjectId: offering.subject.id,
      subject: offering.subject.name,
      gradeLevel: offering.subject.gradeLevel.label,
      gradeLevelSortOrder: offering.subject.gradeLevel.sortOrder,
      dayOfWeek: offering.dayOfWeek,
      startTime: offering.startTime,
      endTime: offering.endTime,
      room: offering.room?.name ?? null,
      enrolledCount: offering._count.enrolments,
    })),
    subjectsTaught: tutor.subjects.map((row) => ({
      id: row.id,
      subjectId: row.subjectId,
      subject: row.subject.name,
      gradeLevel: row.subject.gradeLevel.label,
      gradeLevelSortOrder: row.subject.gradeLevel.sortOrder,
    })),
    teachingRequests: tutor.subjectTeachingDetailTutors.map((request) => ({
      id: request.approvalRequestId,
      subject: request.subject.name,
      gradeLevel: request.subject.gradeLevel.label,
      reason: request.approvalRequest.reason,
      status: request.approvalRequest.status,
      reviewNote: request.approvalRequest.reviewNote,
      createdAt: request.approvalRequest.createdAt,
    })),
  };
}

export type TutorDetail = NonNullable<Awaited<ReturnType<typeof getTutorDetail>>>;

export async function getParentDetail(userId: string) {
  const parent = await prisma.parentProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      occupation: true,
      employer: true,
      user: { select: { name: true, email: true, phone: true } },
      children: {
        select: {
          isEmergencyContact: true,
          relationshipType: { select: { label: true } },
          student: {
            select: {
              id: true,
              user: { select: { name: true } },
              gradeLevel: { select: { label: true } },
            },
          },
        },
      },
    },
  });
  if (!parent) return null;

  return {
    id: parent.id,
    name: parent.user.name,
    email: parent.user.email,
    phone: parent.user.phone,
    occupation: parent.occupation,
    employer: parent.employer,
    children: parent.children.map((link) => ({
      studentId: link.student.id,
      name: link.student.user.name,
      gradeLevel: link.student.gradeLevel.label,
      relationship: link.relationshipType.label,
      isEmergencyContact: link.isEmergencyContact,
    })),
  };
}

export type ParentDetail = NonNullable<Awaited<ReturnType<typeof getParentDetail>>>;

export async function getDriverDetail(userId: string) {
  const driver = await prisma.driverProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      licenseNumber: true,
      licenseExpiry: true,
      onDuty: true,
      user: {
        select: {
          name: true,
          email: true,
          phone: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          state: true,
          postcode: true,
          emergencyContacts: {
            select: { id: true, name: true, phone: true, email: true },
            orderBy: { createdAt: "asc" },
          },
          personMedicalProfile: {
            select: { medicalNotes: true, allergies: true, insuranceCompanyName: true, hospitalPhone: true },
          },
        },
      },
      driverVehicleAssignmentDrivers: {
        where: { assignedTo: null },
        select: { vehicle: { select: { plate: true, model: true, seats: true } } },
        take: 1,
      },
      routes: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          areasServed: true,
          _count: { select: { reservations: { where: { status: "ACTIVE" } } } },
        },
      },
    },
  });
  if (!driver) return null;

  return {
    id: driver.id,
    name: driver.user.name,
    email: driver.user.email,
    phone: driver.user.phone,
    address: formatAddress(driver.user),
    emergencyContacts: driver.user.emergencyContacts,
    medicalNotes: driver.user.personMedicalProfile?.medicalNotes ?? null,
    allergies: driver.user.personMedicalProfile?.allergies ?? null,
    insuranceCompanyName: driver.user.personMedicalProfile?.insuranceCompanyName ?? null,
    hospitalPhone: driver.user.personMedicalProfile?.hospitalPhone ?? null,
    licenseNumber: driver.licenseNumber,
    licenseExpiry: driver.licenseExpiry,
    vehiclePlate: driver.driverVehicleAssignmentDrivers[0]?.vehicle.plate ?? null,
    vehicleModel: driver.driverVehicleAssignmentDrivers[0]?.vehicle.model ?? null,
    vehicleSeats: driver.driverVehicleAssignmentDrivers[0]?.vehicle.seats ?? null,
    onDuty: driver.onDuty,
    routes: driver.routes.map((route) => ({
      id: route.id,
      name: route.name,
      areasServed: route.areasServed,
      reservedCount: route._count.reservations,
    })),
  };
}

export type DriverDetail = NonNullable<Awaited<ReturnType<typeof getDriverDetail>>>;

export async function getStaffDetail(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      addressLine1: true,
      addressLine2: true,
      city: true,
      state: true,
      postcode: true,
      createdAt: true,
      employmentProfile: {
        select: { jobTitle: true, department: true, joinedOn: true },
      },
      personMedicalProfile: {
        select: {
          medicalNotes: true,
          allergies: true,
          insuranceCompanyName: true,
          hospitalPhone: true,
        },
      },
      emergencyContacts: {
        select: { id: true, name: true, phone: true, email: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    address: formatAddress(user),
    title: user.employmentProfile?.jobTitle ?? null,
    department: user.employmentProfile?.department ?? null,
    joinedOn: user.employmentProfile?.joinedOn ?? user.createdAt,
    emergencyContacts: user.emergencyContacts,
    medicalNotes: user.personMedicalProfile?.medicalNotes ?? null,
    allergies: user.personMedicalProfile?.allergies ?? null,
    insuranceCompanyName: user.personMedicalProfile?.insuranceCompanyName ?? null,
    hospitalPhone: user.personMedicalProfile?.hospitalPhone ?? null,
  };
}

export type StaffDetail = NonNullable<Awaited<ReturnType<typeof getStaffDetail>>>;
