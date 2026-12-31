import { ApprovalKind, RequestStatus, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import type { SessionUser } from "@/middleware/auth/guards";
import { DAY_NAMES, formatDate, formatTimeRange } from "@/lib/format";
import { PING_TYPE_LABEL, type PingableKind } from "@/services/pings";

export interface PingableRequest {
  type: PingableKind;
  id: string;
  typeLabel: string;
  label: string;
  createdAt: Date;
}

export async function getMyPendingRequests(user: SessionUser): Promise<PingableRequest[]> {
  const results: PingableRequest[] = [];

  const [leaveRequests, replacements] = await Promise.all([
    prisma.leaveRequestDetail.findMany({
      where: { approvalRequest: { requesterId: user.id, status: RequestStatus.PENDING } },
      select: {
        approvalRequestId: true,
        dateFrom: true,
        dateTo: true,
        approvalRequest: { select: { submittedAt: true } },
      },
      orderBy: { approvalRequest: { submittedAt: "desc" } },
    }),
    prisma.replacementClassDetail.findMany({
      where: { approvalRequest: { requesterId: user.id, status: RequestStatus.PENDING } },
      select: {
        approvalRequestId: true,
        proposedDate: true,
        proposedStartTime: true,
        proposedEndTime: true,
        approvalRequest: { select: { submittedAt: true } },
        originalSession: { select: { courseOffering: { select: { subject: { select: { name: true } } } } } },
      },
      orderBy: { approvalRequest: { submittedAt: "desc" } },
    }),
  ]);
  for (const request of leaveRequests) {
    results.push({
      type: ApprovalKind.LEAVE,
      id: request.approvalRequestId,
      typeLabel: PING_TYPE_LABEL.LEAVE,
      label: `${formatDate(request.dateFrom)} – ${formatDate(request.dateTo)}`,
      createdAt: request.approvalRequest.submittedAt,
    });
  }

  for (const request of replacements) {
    results.push({
      type: ApprovalKind.REPLACEMENT_CLASS,
      id: request.approvalRequestId,
      typeLabel: PING_TYPE_LABEL.REPLACEMENT_CLASS,
      label: `${request.originalSession.courseOffering.subject.name} → ${formatDate(request.proposedDate)} ${formatTimeRange(request.proposedStartTime, request.proposedEndTime)}`,
      createdAt: request.approvalRequest.submittedAt,
    });
  }

  let studentId: string | null = null;
  if (user.role === Role.STUDENT) {
    studentId = (await prisma.studentProfile.findUnique({ where: { userId: user.id }, select: { id: true } }))?.id ?? null;
  }
  const childStudentIds =
    user.role === Role.PARENT
      ? (
          await prisma.parentStudentLink.findMany({
            where: { parent: { userId: user.id } },
            select: { studentId: true },
          })
        ).map((link) => link.studentId)
      : [];
  const classChangeStudentIds = studentId ? [studentId] : childStudentIds;

  if (classChangeStudentIds.length > 0) {
    const classChanges = await prisma.classChangeDetail.findMany({
      where: {
        studentId: { in: classChangeStudentIds },
        approvalRequest: { status: RequestStatus.PENDING },
      },
      select: {
        approvalRequestId: true,
        approvalRequest: { select: { submittedAt: true } },
        fromCourseOffering: { select: { subject: { select: { name: true } } } },
        toCourseOffering: {
          select: { dayOfWeek: true, startTime: true, endTime: true, subject: { select: { name: true } } },
        },
      },
      orderBy: { approvalRequest: { submittedAt: "desc" } },
    });
    for (const request of classChanges) {
      results.push({
        type: ApprovalKind.CLASS_CHANGE,
        id: request.approvalRequestId,
        typeLabel: PING_TYPE_LABEL.CLASS_CHANGE,
        label: `${request.fromCourseOffering.subject.name} → ${request.toCourseOffering.subject.name} ${DAY_NAMES[request.toCourseOffering.dayOfWeek]} ${formatTimeRange(request.toCourseOffering.startTime, request.toCourseOffering.endTime)}`,
        createdAt: request.approvalRequest.submittedAt,
      });
    }
  }

  if (studentId) {
    const sessionReplacements = await prisma.sessionReplacementDetail.findMany({
      where: { studentId, approvalRequest: { status: RequestStatus.PENDING } },
      select: {
        approvalRequestId: true,
        approvalRequest: { select: { submittedAt: true } },
        originalSession: {
          select: { date: true, courseOffering: { select: { subject: { select: { name: true } } } } },
        },
        substituteSession: { select: { date: true, startTime: true, endTime: true } },
      },
      orderBy: { approvalRequest: { submittedAt: "desc" } },
    });
    for (const request of sessionReplacements) {
      results.push({
        type: ApprovalKind.SESSION_REPLACEMENT,
        id: request.approvalRequestId,
        typeLabel: PING_TYPE_LABEL.SESSION_REPLACEMENT,
        label: `${request.originalSession.courseOffering.subject.name} → ${formatDate(request.substituteSession.date)} ${formatTimeRange(request.substituteSession.startTime, request.substituteSession.endTime)}`,
        createdAt: request.approvalRequest.submittedAt,
      });
    }
  }

  return results.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function ownsPendingPingableRequest(
  user: SessionUser,
  type: PingableKind,
  id: string,
): Promise<boolean> {
  const mine = await getMyPendingRequests(user);
  return mine.some((request) => request.type === type && request.id === id);
}

export async function resolvePingsFor(
  messages: { pings: { pingType: PingableKind; pingId: string }[] }[],
): Promise<Map<string, ResolvedPing>> {
  const unique = new Map<string, { type: PingableKind; id: string }>();
  for (const message of messages) {
    for (const { pingType, pingId } of message.pings) {
      unique.set(`${pingType}:${pingId}`, { type: pingType, id: pingId });
    }
  }
  const resolved = await Promise.all(
    [...unique.entries()].map(async ([key, { type, id }]) => [key, await resolvePing(type, id)] as const),
  );
  return new Map(resolved.filter((entry): entry is [string, ResolvedPing] => entry[1] !== null));
}

export function pingsForMessage(
  message: { pings: { pingType: PingableKind; pingId: string }[] },
  resolved: Map<string, ResolvedPing>,
): ResolvedPing[] {
  return message.pings
    .map(({ pingType, pingId }) => resolved.get(`${pingType}:${pingId}`))
    .filter((ping): ping is ResolvedPing => ping !== undefined);
}

export interface ResolvedPing {
  type: PingableKind;
  id: string;
  typeLabel: string;
  label: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
}

export async function resolvePing(type: PingableKind, id: string): Promise<ResolvedPing | null> {
  switch (type) {
    case ApprovalKind.LEAVE: {
      const detail = await prisma.leaveRequestDetail.findUnique({
        where: { approvalRequestId: id },
        select: { dateFrom: true, dateTo: true, approvalRequest: { select: { status: true } } },
      });
      if (!detail) return null;
      return {
        type,
        id,
        typeLabel: PING_TYPE_LABEL.LEAVE,
        label: `${formatDate(detail.dateFrom)} – ${formatDate(detail.dateTo)}`,
        status: detail.approvalRequest.status,
      };
    }
    case ApprovalKind.REPLACEMENT_CLASS: {
      const detail = await prisma.replacementClassDetail.findUnique({
        where: { approvalRequestId: id },
        select: {
          proposedDate: true,
          proposedStartTime: true,
          proposedEndTime: true,
          approvalRequest: { select: { status: true } },
          originalSession: { select: { courseOffering: { select: { subject: { select: { name: true } } } } } },
        },
      });
      if (!detail) return null;
      return {
        type,
        id,
        typeLabel: PING_TYPE_LABEL.REPLACEMENT_CLASS,
        label: `${detail.originalSession.courseOffering.subject.name} → ${formatDate(detail.proposedDate)} ${formatTimeRange(detail.proposedStartTime, detail.proposedEndTime)}`,
        status: detail.approvalRequest.status,
      };
    }
    case ApprovalKind.CLASS_CHANGE: {
      const detail = await prisma.classChangeDetail.findUnique({
        where: { approvalRequestId: id },
        select: {
          approvalRequest: { select: { status: true } },
          fromCourseOffering: { select: { subject: { select: { name: true } } } },
          toCourseOffering: {
            select: { dayOfWeek: true, startTime: true, endTime: true, subject: { select: { name: true } } },
          },
        },
      });
      if (!detail) return null;
      return {
        type,
        id,
        typeLabel: PING_TYPE_LABEL.CLASS_CHANGE,
        label: `${detail.fromCourseOffering.subject.name} → ${detail.toCourseOffering.subject.name} ${DAY_NAMES[detail.toCourseOffering.dayOfWeek]} ${formatTimeRange(detail.toCourseOffering.startTime, detail.toCourseOffering.endTime)}`,
        status: detail.approvalRequest.status,
      };
    }
    case ApprovalKind.SESSION_REPLACEMENT: {
      const detail = await prisma.sessionReplacementDetail.findUnique({
        where: { approvalRequestId: id },
        select: {
          approvalRequest: { select: { status: true } },
          originalSession: {
            select: { date: true, courseOffering: { select: { subject: { select: { name: true } } } } },
          },
          substituteSession: { select: { date: true, startTime: true, endTime: true } },
        },
      });
      if (!detail) return null;
      return {
        type,
        id,
        typeLabel: PING_TYPE_LABEL.SESSION_REPLACEMENT,
        label: `${detail.originalSession.courseOffering.subject.name} → ${formatDate(detail.substituteSession.date)} ${formatTimeRange(detail.substituteSession.startTime, detail.substituteSession.endTime)}`,
        status: detail.approvalRequest.status,
      };
    }
    default:
      return null;
  }
}
