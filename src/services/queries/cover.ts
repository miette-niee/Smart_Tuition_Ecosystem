import { ApprovalKind, RequestStatus, type Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { startOfToday } from "./common";

const LEAVE_REQUEST_SELECT = {
  reason: true,
  requester: { select: { name: true } },
  leaveRequestDetails: { select: { dateFrom: true, dateTo: true, leaveType: { select: { label: true } } } },
} as const;

function leaveRequestDetail(leaveRequest: {
  reason: string;
  requester: { name: string };
  leaveRequestDetails: { dateFrom: Date; dateTo: Date; leaveType: { label: string } | null }[];
}) {
  const detail = leaveRequest.leaveRequestDetails[0];
  return {
    applicantName: leaveRequest.requester.name,
    reason: leaveRequest.reason,
    dateFrom: detail?.dateFrom ?? null,
    dateTo: detail?.dateTo ?? null,
    leaveLabel: detail?.leaveType?.label ?? "Leave",
  };
}

export async function getCoverGaps() {
  const today = startOfToday();

  const gaps = await prisma.mCCover.findMany({
    where: { classSession: { date: { gte: today } } },
    select: {
      id: true,
      coverTutorId: true,
      assignedAt: true,
      coverTutor: { select: { user: { select: { name: true } } } },
      leaveRequest: { select: LEAVE_REQUEST_SELECT },
      classSession: {
        select: {
          id: true,
          date: true,
          startTime: true,
          endTime: true,
          courseOffering: {
            select: {
              id: true,
              room: { select: { name: true } },
              tutorId: true,
              subject: { select: { id: true, name: true } },
              _count: {
                select: { enrolments: { where: { status: "ACTIVE" } } },
              },
            },
          },
        },
      },
    },
    orderBy: [{ classSession: { date: "asc" } }],
  });

  if (gaps.length === 0) return [];

  const tutors = await prisma.tutorProfile.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      user: { select: { name: true } },
      offerings: {
        where: { deletedAt: null },
        select: {
          subjectId: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
        },
      },
    },
  });

  return gaps.map((gap) => {
    const session = gap.classSession;
    const dayOfWeek = session.date.getUTCDay();
    const leave = leaveRequestDetail(gap.leaveRequest);

    const candidates = tutors
      .filter((tutor) => tutor.id !== session.courseOffering.tutorId)
      .map((tutor) => {
        const busy = tutor.offerings.some(
          (offering) =>
            offering.dayOfWeek === dayOfWeek &&
            offering.startTime < session.endTime &&
            offering.endTime > session.startTime,
        );
        const teachesSubject = tutor.offerings.some(
          (offering) => offering.subjectId === session.courseOffering.subject.id,
        );
        return {
          id: tutor.id,
          name: tutor.user.name,
          free: !busy,
          teachesSubject,
        };
      })
      .sort((a, b) => {
        if (a.free !== b.free) return a.free ? -1 : 1;
        if (a.teachesSubject !== b.teachesSubject) {
          return a.teachesSubject ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });

    return {
      id: gap.id,
      assigned: gap.coverTutorId !== null,
      coverTutorId: gap.coverTutorId,
      coverTutorName: gap.coverTutor?.user.name ?? null,
      assignedAt: gap.assignedAt,
      absentTutor: leave.applicantName,
      leaveLabel: leave.leaveLabel,
      reason: leave.reason,
      subject: session.courseOffering.subject.name,
      room: session.courseOffering.room?.name ?? null,
      students: session.courseOffering._count.enrolments,
      date: session.date,
      startTime: session.startTime,
      endTime: session.endTime,
      candidates,
    };
  });
}

export type CoverGap = Awaited<ReturnType<typeof getCoverGaps>>[number];

export async function getLeaveFrequency(
  roleFilter?: string,
  options?: { daysThreshold?: number; order?: "most" | "least" },
) {
  const daysThreshold = options?.daysThreshold ?? 15;
  const order = options?.order ?? "most";
  const grouped = await prisma.approvalRequest.groupBy({
    by: ["requesterId", "status"],
    _count: { _all: true },
    where: {
      requestKind: ApprovalKind.LEAVE,
      ...(roleFilter ? { requesterRole: roleFilter as Role } : {}),
    },
  });

  const ids = [...new Set(grouped.map((row) => row.requesterId))];
  if (ids.length === 0) return [];

  const [people, latest] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, role: true },
    }),
    prisma.leaveRequestDetail.findMany({
      where: { approvalRequest: { requesterId: { in: ids } } },
      select: {
        dateFrom: true,
        daysDeducted: true,
        approvalRequest: { select: { requesterId: true } },
      },
      orderBy: { dateFrom: "desc" },
    }),
  ]);

  const nameById = new Map(people.map((row) => [row.id, row]));

  return ids
    .map((id) => {
      const rows = grouped.filter((row) => row.requesterId === id);
      const person = nameById.get(id);
      const mine = latest.filter((row) => row.approvalRequest.requesterId === id);
      const countFor = (status: RequestStatus) =>
        rows.find((row) => row.status === status)?._count._all ?? 0;

      return {
        id,
        name: person?.name ?? "Unknown",
        role: person?.role ?? "STUDENT",
        total: rows.reduce((sum, row) => sum + row._count._all, 0),
        approved: countFor(RequestStatus.APPROVED),
        rejected: countFor(RequestStatus.REJECTED),
        pending: countFor(RequestStatus.PENDING),
        lastRequested: mine[0]?.dateFrom ?? null,
        daysTaken: mine.reduce(
          (sum, row) => sum + Number(row.daysDeducted ?? 0),
          0,
        ),
        flagged:
          rows.reduce((sum, row) => sum + row._count._all, 0) >= 4 ||
          mine.reduce((sum, row) => sum + Number(row.daysDeducted ?? 0), 0) >
            daysThreshold,
      };
    })
    .sort((a, b) =>
      order === "least"
        ? a.total - b.total || a.name.localeCompare(b.name)
        : b.total - a.total || a.name.localeCompare(b.name),
    );
}

export type LeaveFrequencyRow = Awaited<
  ReturnType<typeof getLeaveFrequency>
>[number];

export async function getTutorCoverContext(tutorProfileId: string) {
  const [away, covering] = await Promise.all([
    prisma.mCCover.findMany({
      where: {
        leaveRequest: {
          requester: { tutorProfile: { id: tutorProfileId } },
          status: RequestStatus.APPROVED,
        },
      },
      select: {
        classSessionId: true,
        coverTutor: { select: { user: { select: { name: true } } } },
        leaveRequest: {
          select: { leaveRequestDetails: { select: { leaveType: { select: { label: true } } } } },
        },
      },
    }),
    prisma.mCCover.findMany({
      where: { coverTutorId: tutorProfileId },
      select: {
        classSessionId: true,
        leaveRequest: { select: { requester: { select: { name: true } } } },
        classSession: {
          select: {
            id: true,
            date: true,
            startTime: true,
            endTime: true,
            courseOffering: {
              select: {
                room: { select: { name: true } },
                subject: {
                  select: {
                    name: true,
                    gradeLevel: { select: { label: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { classSession: { date: "asc" } },
    }),
  ]);

  return {
    awayBySession: new Map(
      away.map((row) => [
        row.classSessionId,
        {
          coverName: row.coverTutor?.user.name ?? null,
          leaveLabel: row.leaveRequest.leaveRequestDetails[0]?.leaveType?.label ?? "Approved leave",
        },
      ]),
    ),
    covering: covering.map((row) => ({
      id: row.classSessionId,
      date: row.classSession.date,
      startTime: row.classSession.startTime,
      endTime: row.classSession.endTime,
      room: row.classSession.courseOffering.room?.name ?? null,
      subject: row.classSession.courseOffering.subject.name,
      gradeLevel: row.classSession.courseOffering.subject.gradeLevel.label,
      forTutor: row.leaveRequest.requester.name,
    })),
  };
}

export async function getDriverLeaveGaps() {
  const today = startOfToday();

  const leave = await prisma.leaveRequestDetail.findMany({
    where: {
      dateTo: { gte: today },
      approvalRequest: { requesterRole: "DRIVER", status: RequestStatus.APPROVED },
    },
    select: {
      approvalRequestId: true,
      dateFrom: true,
      dateTo: true,
      dayPart: true,
      leaveType: { select: { label: true } },
      approvalRequest: {
        select: {
          requester: {
            select: {
              name: true,
              driverProfile: {
                select: {
                  routes: {
                    where: { isActive: true },
                    select: {
                      id: true,
                      name: true,
                      _count: { select: { reservations: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    orderBy: { dateFrom: "asc" },
  });

  return leave
    .map((row) => ({
      id: row.approvalRequestId,
      driver: row.approvalRequest.requester.name,
      dateFrom: row.dateFrom,
      dateTo: row.dateTo,
      dayPart: row.dayPart,
      leaveLabel: row.leaveType?.label ?? "Approved leave",
      routes: (row.approvalRequest.requester.driverProfile?.routes ?? []).map((route) => ({
        id: route.id,
        name: route.name,
        students: route._count.reservations,
      })),
    }))
    .filter((row) => row.routes.length > 0);
}

export async function getOpenCoverForTutor(tutorProfileId: string) {
  const today = startOfToday();

  const [gaps, mine, offerings] = await Promise.all([
    prisma.mCCover.findMany({
      where: {
        coverTutorId: null,
        classSession: { date: { gte: today }, status: { not: "CANCELLED" } },
      },
      select: {
        id: true,
        leaveRequest: {
          select: {
            requesterId: true,
            requester: { select: { name: true } },
            leaveRequestDetails: { select: { leaveType: { select: { label: true } } } },
          },
        },
        classSession: {
          select: {
            date: true,
            startTime: true,
            endTime: true,
            courseOffering: {
              select: {
                room: { select: { name: true } },
                tutorId: true,
                subject: {
                  select: {
                    id: true,
                    name: true,
                    gradeLevel: { select: { label: true } },
                  },
                },
                _count: {
                  select: { enrolments: { where: { status: "ACTIVE" } } },
                },
              },
            },
          },
        },
        mcCoverBidDetailCovers: {
          select: {
            approvalRequestId: true,
            tutorId: true,
            tutor: { select: { user: { select: { name: true } } } },
            approvalRequest: { select: { status: true } },
          },
        },
      },
      orderBy: [{ classSession: { date: "asc" } }],
    }),
    prisma.tutorProfile.findUnique({
      where: { id: tutorProfileId },
      select: { userId: true },
    }),
    prisma.courseOffering.findMany({
      where: { tutorId: tutorProfileId, deletedAt: null },
      select: { subjectId: true, dayOfWeek: true, startTime: true, endTime: true },
    }),
  ]);

  return gaps
    .filter((gap) => gap.leaveRequest.requesterId !== mine?.userId)
    .map((gap) => {
      const session = gap.classSession;
      const dayOfWeek = session.date.getUTCDay();

      const clash = offerings.find(
        (offering) =>
          offering.dayOfWeek === dayOfWeek &&
          offering.startTime < session.endTime &&
          offering.endTime > session.startTime,
      );

      const own = gap.mcCoverBidDetailCovers.find(
        (request) => request.tutorId === tutorProfileId,
      );

      return {
        id: gap.id,
        date: session.date,
        startTime: session.startTime,
        endTime: session.endTime,
        room: session.courseOffering.room?.name ?? null,
        subject: session.courseOffering.subject.name,
        gradeLevel: session.courseOffering.subject.gradeLevel.label,
        students: session.courseOffering._count.enrolments,
        absentTutor: gap.leaveRequest.requester.name,
        leaveLabel: gap.leaveRequest.leaveRequestDetails[0]?.leaveType?.label ?? "Approved leave",
        clashes: Boolean(clash),
        teachesSubject: offerings.some(
          (offering) =>
            offering.subjectId === session.courseOffering.subject.id,
        ),
        myRequest: own ? { id: own.approvalRequestId, status: own.approvalRequest.status } : null,
        otherApplicants: gap.mcCoverBidDetailCovers.filter(
          (request) =>
            request.tutorId !== tutorProfileId && request.approvalRequest.status === RequestStatus.PENDING,
        ).length,
      };
    });
}

export type OpenCoverSlot = Awaited<
  ReturnType<typeof getOpenCoverForTutor>
>[number];

export async function listCoverRequests() {
  const bids = await prisma.mcCoverBidDetail.findMany({
    where: { approvalRequest: { status: RequestStatus.PENDING } },
    select: {
      approvalRequestId: true,
      note: true,
      coverId: true,
      approvalRequest: { select: { submittedAt: true } },
      tutor: {
        select: {
          id: true,
          user: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { approvalRequest: { submittedAt: "asc" } },
  });

  return bids.map((bid) => ({
    id: bid.approvalRequestId,
    note: bid.note,
    createdAt: bid.approvalRequest.submittedAt,
    coverId: bid.coverId,
    tutor: bid.tutor,
  }));
}

export type CoverRequestRow = Awaited<
  ReturnType<typeof listCoverRequests>
>[number];
