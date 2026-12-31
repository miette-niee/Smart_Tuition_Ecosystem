import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { addDays, toDateKey } from "@/services/queries/common";
import { formatMoney, humanise } from "@/lib/format";

export type CalendarEventKind =
  | "CLASS"
  | "HOLIDAY"
  | "CLOSURE"
  | "HOMEWORK"
  | "QUIZ"
  | "INVOICE"
  | "LEAVE";

export type EventDetailKind =
  | "class"
  | "subject"
  | "level"
  | "tutor"
  | "room"
  | "students"
  | "status"
  | "student"
  | "amount"
  | "type";

export interface EventDetail {
  kind: EventDetailKind;
  label: string;
  value: string;
}

export interface CalendarEvent {
  id: string;
  kind: CalendarEventKind;
  title: string;
  subtitle?: string;
  date: string;
  startMinute?: number;
  endMinute?: number;
  href?: string;
  cancelled?: boolean;
  details?: EventDetail[];
}

function details(entries: [EventDetailKind, string, string | null | undefined][]): EventDetail[] {
  return entries.flatMap(([kind, label, value]) => (value ? [{ kind, label, value }] : []));
}

export interface CalendarRange {
  from: Date;
  to: Date;
}

export function monthGridRange(year: number, monthIndex: number): CalendarRange {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const from = addDays(firstOfMonth, -firstOfMonth.getUTCDay());
  return { from, to: addDays(from, 42) };
}

export function weekRange(anchor: Date): CalendarRange {
  const from = addDays(anchor, -anchor.getUTCDay());
  return { from, to: addDays(from, 7) };
}

async function centreEvents({ from, to }: CalendarRange): Promise<CalendarEvent[]> {
  const holidays = await prisma.holiday.findMany({
    where: { date: { gte: from, lt: to } },
    include: { holidayType: { select: { code: true, label: true } } },
    orderBy: { date: "asc" },
  });
  return holidays.map((holiday) => ({
    id: `holiday:${holiday.id}`,
    kind: holiday.holidayType.code === "CENTER_CLOSURE" ? "CLOSURE" : "HOLIDAY",
    title: holiday.label,
    subtitle: holiday.holidayType.label,
    date: toDateKey(holiday.date),
    details: details([["type", "Type", holiday.holidayType.label]]),
  }));
}

const SESSION_INCLUDE = {
  room: { select: { name: true } },
  courseOffering: {
    select: {
      id: true,
      name: true,
      capacity: true,
      showClassmatesToStudents: true,
      subject: {
        select: { name: true, gradeLevel: { select: { label: true } } },
      },
      tutor: { select: { user: { select: { name: true } } } },
      room: { select: { name: true } },
      _count: { select: { enrolments: { where: { status: "ACTIVE" } } } },
    },
  },
} satisfies Prisma.ClassSessionInclude;

type CalendarSession = Prisma.ClassSessionGetPayload<{
  include: typeof SESSION_INCLUDE;
}>;

function sessionDetails(session: CalendarSession, showsHeadcount: boolean): EventDetail[] {
  const offering = session.courseOffering;
  return details([
    ["class", "Class", offering.name],
    ["subject", "Subject", offering.subject.name],
    ["level", "Level", offering.subject.gradeLevel.label],
    ["tutor", "Tutor", offering.tutor?.user.name],
    ["room", "Room", session.room?.name ?? offering.room?.name],
    [
      "students",
      "Students",
      showsHeadcount ? `${offering._count.enrolments} of ${offering.capacity} enrolled` : null,
    ],
    [
      "status",
      "Status",
      session.status === "CANCELLED"
        ? ["Cancelled", session.cancellationReason].filter(Boolean).join(": ")
        : null,
    ],
  ]);
}

function sessionEvents(
  sessions: CalendarSession[],
  hrefFor: (session: CalendarSession) => string | undefined,
  showsHeadcount: (session: CalendarSession) => boolean = () => true,
): CalendarEvent[] {
  return sessions.map((session) => ({
    id: `session:${session.id}`,
    kind: "CLASS",
    title: session.courseOffering.subject.name,
    subtitle:
      session.room?.name ??
      session.courseOffering.room?.name ??
      session.courseOffering.tutor?.user.name ??
      undefined,
    date: toDateKey(session.date),
    startMinute: session.startTime,
    endMinute: session.endTime,
    href: hrefFor(session),
    cancelled: session.status === "CANCELLED",
    details: sessionDetails(session, showsHeadcount(session)),
  }));
}

const WORK_OFFERING_SELECT = {
  select: { id: true, name: true, subject: { select: { name: true } } },
} as const;

function workDetails(offering: { name: string | null; subject: { name: string } }): EventDetail[] {
  return details([
    ["subject", "Subject", offering.subject.name],
    ["class", "Class", offering.name],
  ]);
}

async function studentEvents(userId: string, range: CalendarRange): Promise<CalendarEvent[]> {
  const student = await prisma.studentProfile.findFirst({
    where: { userId },
    select: { id: true },
  });
  if (!student) return [];
  const { from, to } = range;

  const [sessions, homework, quizzes, invoices] = await Promise.all([
    prisma.classSession.findMany({
      where: {
        date: { gte: from, lt: to },
        courseOffering: {
          enrolments: { some: { studentId: student.id, status: "ACTIVE" } },
        },
      },
      include: SESSION_INCLUDE,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
    prisma.homework.findMany({
      where: {
        dueDate: { gte: from, lt: to },
        courseOffering: {
          enrolments: { some: { studentId: student.id, status: "ACTIVE" } },
        },
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        courseOffering: WORK_OFFERING_SELECT,
      },
    }),
    prisma.quiz.findMany({
      where: {
        dueDate: { gte: from, lt: to },
        courseOffering: {
          enrolments: { some: { studentId: student.id, status: "ACTIVE" } },
        },
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        courseOffering: WORK_OFFERING_SELECT,
      },
    }),
    prisma.invoice.findMany({
      where: { studentId: student.id, dueDate: { gte: from, lt: to } },
      select: {
        id: true,
        invoiceNumber: true,
        dueDate: true,
        status: true,
        total: true,
      },
    }),
  ]);

  return [
    ...sessionEvents(
      sessions,
      (session) => `/student/classes/${session.courseOffering.id}`,
      (session) => session.courseOffering.showClassmatesToStudents,
    ),
    ...homework.map((item) => ({
      id: `homework:${item.id}`,
      kind: "HOMEWORK" as const,
      title: item.title,
      subtitle: item.courseOffering.subject.name,
      date: toDateKey(item.dueDate),
      details: workDetails(item.courseOffering),
      href: `/student/classes/${item.courseOffering.id}/classwork/${item.id}`,
    })),
    ...quizzes.map((item) => ({
      id: `quiz:${item.id}`,
      kind: "QUIZ" as const,
      title: item.title,
      subtitle: item.courseOffering.subject.name,
      date: toDateKey(item.dueDate as Date),
      details: workDetails(item.courseOffering),
      href: `/student/classes/${item.courseOffering.id}/quiz/${item.id}`,
    })),
    ...invoices.map((invoice) => ({
      id: `invoice:${invoice.id}`,
      kind: "INVOICE" as const,
      title: `Invoice ${invoice.invoiceNumber}`,
      subtitle: invoice.status === "PAID" ? "Paid" : "Payment due",
      date: toDateKey(invoice.dueDate),
      details: details([
        ["amount", "Amount", formatMoney(invoice.total)],
        ["status", "Status", humanise(invoice.status)],
      ]),
      href: "/student/fees",
    })),
  ];
}

async function tutorEvents(userId: string, range: CalendarRange): Promise<CalendarEvent[]> {
  const tutor = await prisma.tutorProfile.findFirst({
    where: { userId },
    select: { id: true },
  });
  if (!tutor) return [];
  const { from, to } = range;

  const [sessions, homework, quizzes] = await Promise.all([
    prisma.classSession.findMany({
      where: {
        date: { gte: from, lt: to },
        courseOffering: { tutorId: tutor.id },
      },
      include: SESSION_INCLUDE,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
    prisma.homework.findMany({
      where: {
        dueDate: { gte: from, lt: to },
        courseOffering: { tutorId: tutor.id },
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        courseOffering: WORK_OFFERING_SELECT,
      },
    }),
    prisma.quiz.findMany({
      where: {
        dueDate: { gte: from, lt: to },
        courseOffering: { tutorId: tutor.id },
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        courseOffering: WORK_OFFERING_SELECT,
      },
    }),
  ]);

  return [
    ...sessionEvents(sessions, (session) => `/tutor/classes/${session.courseOffering.id}`),
    ...homework.map((item) => ({
      id: `homework:${item.id}`,
      kind: "HOMEWORK" as const,
      title: item.title,
      subtitle: item.courseOffering.subject.name,
      date: toDateKey(item.dueDate),
      details: workDetails(item.courseOffering),
      href: `/tutor/homework/${item.id}`,
    })),
    ...quizzes.map((item) => ({
      id: `quiz:${item.id}`,
      kind: "QUIZ" as const,
      title: item.title,
      subtitle: item.courseOffering.subject.name,
      date: toDateKey(item.dueDate as Date),
      details: workDetails(item.courseOffering),
      href: `/tutor/quizzes/${item.id}`,
    })),
  ];
}

async function adminEvents(range: CalendarRange): Promise<CalendarEvent[]> {
  const { from, to } = range;
  const [sessions, invoices] = await Promise.all([
    prisma.classSession.findMany({
      where: { date: { gte: from, lt: to } },
      include: SESSION_INCLUDE,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
    prisma.invoice.findMany({
      where: { dueDate: { gte: from, lt: to }, status: { not: "PAID" } },
      select: {
        id: true,
        invoiceNumber: true,
        dueDate: true,
        status: true,
        total: true,
        student: { select: { user: { select: { name: true } } } },
      },
    }),
  ]);

  return [
    ...sessionEvents(sessions, (session) => `/admin/classes/${session.courseOffering.id}`),
    ...invoices.map((invoice) => ({
      id: `invoice:${invoice.id}`,
      kind: "INVOICE" as const,
      title: `Invoice ${invoice.invoiceNumber}`,
      subtitle: "Unpaid",
      date: toDateKey(invoice.dueDate),
      details: details([
        ["student", "Student", invoice.student.user.name],
        ["amount", "Amount", formatMoney(invoice.total)],
        ["status", "Status", humanise(invoice.status)],
      ]),
      href: `/admin/fees/${invoice.id}`,
    })),
  ];
}

async function leaveEvents(userId: string, range: CalendarRange): Promise<CalendarEvent[]> {
  const { from, to } = range;
  const leaves = await prisma.leaveRequestDetail.findMany({
    where: {
      dateFrom: { lt: to },
      dateTo: { gte: from },
      approvalRequest: { requesterId: userId, status: "APPROVED" },
    },
    select: {
      approvalRequestId: true,
      dateFrom: true,
      dateTo: true,
      leaveType: { select: { label: true } },
    },
  });

  const events: CalendarEvent[] = [];
  for (const leave of leaves) {
    for (
      let day = new Date(Math.max(leave.dateFrom.getTime(), from.getTime()));
      day < to && day <= leave.dateTo;
      day = addDays(day, 1)
    ) {
      events.push({
        id: `leave:${leave.approvalRequestId}:${toDateKey(day)}`,
        kind: "LEAVE",
        title: leave.leaveType?.label ?? "Approved leave",
        subtitle: "You are on leave",
        date: toDateKey(day),
        details: details([["type", "Leave type", leave.leaveType?.label ?? "Approved leave"]]),
      });
    }
  }
  return events;
}

async function roleEvents(
  role: Role,
  userId: string,
  range: CalendarRange,
): Promise<CalendarEvent[]> {
  if (role === Role.STUDENT) return studentEvents(userId, range);
  if (role === Role.TUTOR) return tutorEvents(userId, range);
  if (role === Role.ADMIN || role === Role.SYSTEM_ADMIN) return adminEvents(range);
  return [];
}

export async function getCalendarEvents(
  role: Role,
  userId: string,
  range: CalendarRange,
): Promise<CalendarEvent[]> {
  const [centre, leave, forRole] = await Promise.all([
    centreEvents(range),
    leaveEvents(userId, range),
    roleEvents(role, userId, range),
  ]);
  return [...centre, ...leave, ...forRole];
}
