import { ApprovalKind } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import type { MCApplicationLike } from "@/services/mc";

export async function listMyMCApplications(userId: string): Promise<(MCApplicationLike & { onBehalfOfStudentId: string | null })[]> {
  const details = await prisma.leaveRequestDetail.findMany({
    where: { approvalRequest: { requesterId: userId, requestKind: ApprovalKind.LEAVE } },
    select: {
      approvalRequestId: true,
      dateFrom: true,
      dateTo: true,
      daysDeducted: true,
      onBehalfOfStudentId: true,
      category: { select: { label: true } },
      leaveType: { select: { id: true, label: true } },
      approvalRequest: {
        select: {
          reason: true,
          status: true,
          reviewNote: true,
          reviewedAt: true,
          submittedAt: true,
          reviewedBy: { select: { name: true } },
        },
      },
    },
    orderBy: { approvalRequest: { submittedAt: "desc" } },
  });

  return details.map((detail) => ({
    id: detail.approvalRequestId,
    dateFrom: detail.dateFrom,
    dateTo: detail.dateTo,
    daysDeducted: detail.daysDeducted,
    onBehalfOfStudentId: detail.onBehalfOfStudentId,
    category: detail.category,
    leaveType: detail.leaveType,
    reason: detail.approvalRequest.reason,
    status: detail.approvalRequest.status,
    reviewNote: detail.approvalRequest.reviewNote,
    reviewedAt: detail.approvalRequest.reviewedAt,
    createdAt: detail.approvalRequest.submittedAt,
    reviewedBy: detail.approvalRequest.reviewedBy,
  }));
}
