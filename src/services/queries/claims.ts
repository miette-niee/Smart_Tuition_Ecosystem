import { ApprovalKind, AttachmentOwner } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { attachmentsByOwner } from "@/services/files/attachments";

function safeNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

const detailSelect = {
  approvalRequestId: true,
  amount: true,
  approvedAmount: true,
  description: true,
  claimCategoryLinkApprovalRequests: { select: { claimCategory: { select: { code: true } } } },
  approvalRequest: {
    select: {
      requesterId: true,
      requesterRole: true,
      status: true,
      reviewNote: true,
      reviewedAt: true,
      submittedAt: true,
      requester: { select: { id: true, name: true } },
    },
  },
} as const;

async function withAttachments<T extends { approvalRequestId: string }>(
  rows: T[],
): Promise<(T & { attachments: { id: string; url: string; fileName: string }[] })[]> {
  const attachmentsByRequest = await attachmentsByOwner(
    AttachmentOwner.APPROVAL_REQUEST,
    rows.map((row) => row.approvalRequestId),
  );
  return rows.map((row) => ({
    ...row,
    attachments: attachmentsByRequest.get(row.approvalRequestId) ?? [],
  }));
}

function categoriesOf(detail: {
  claimCategoryLinkApprovalRequests: { claimCategory: { code: string } }[];
}): string[] {
  return detail.claimCategoryLinkApprovalRequests.map((link) => link.claimCategory.code);
}

export async function getClaimsForUser(userId: string) {
  const details = await prisma.expenseClaimDetail.findMany({
    where: { approvalRequest: { requesterId: userId, requestKind: ApprovalKind.EXPENSE_CLAIM } },
    select: detailSelect,
    orderBy: { approvalRequest: { submittedAt: "desc" } },
  });
  const withFiles = await withAttachments(details);
  return withFiles.map((detail) => ({
    id: detail.approvalRequestId,
    categories: categoriesOf(detail),
    amount: safeNumber(detail.amount),
    approvedAmount: detail.approvedAmount == null ? null : safeNumber(detail.approvedAmount),
    description: detail.description,
    attachments: detail.attachments,
    status: detail.approvalRequest.status,
    reviewNote: detail.approvalRequest.reviewNote,
    reviewedAt: detail.approvalRequest.reviewedAt,
    createdAt: detail.approvalRequest.submittedAt,
  }));
}

export async function listPendingClaims() {
  const details = await prisma.expenseClaimDetail.findMany({
    where: { approvalRequest: { status: "PENDING", requestKind: ApprovalKind.EXPENSE_CLAIM } },
    select: detailSelect,
    orderBy: { approvalRequest: { submittedAt: "asc" } },
  });
  const withFiles = await withAttachments(details);
  return withFiles.map((detail) => ({
    id: detail.approvalRequestId,
    applicantId: detail.approvalRequest.requester.id,
    applicantName: detail.approvalRequest.requester.name,
    applicantRole: detail.approvalRequest.requesterRole,
    categories: categoriesOf(detail),
    amount: safeNumber(detail.amount),
    description: detail.description,
    attachments: detail.attachments,
    createdAt: detail.approvalRequest.submittedAt,
  }));
}

export async function listDecidedClaims() {
  const details = await prisma.expenseClaimDetail.findMany({
    where: {
      approvalRequest: { status: { in: ["APPROVED", "REJECTED"] }, requestKind: ApprovalKind.EXPENSE_CLAIM },
    },
    select: detailSelect,
    orderBy: { approvalRequest: { reviewedAt: "desc" } },
  });
  const withFiles = await withAttachments(details);
  return withFiles.map((detail) => ({
    id: detail.approvalRequestId,
    applicantId: detail.approvalRequest.requester.id,
    applicantName: detail.approvalRequest.requester.name,
    applicantRole: detail.approvalRequest.requesterRole,
    categories: categoriesOf(detail),
    amount: safeNumber(detail.amount),
    approvedAmount: detail.approvedAmount == null ? null : safeNumber(detail.approvedAmount),
    description: detail.description,
    attachments: detail.attachments,
    status: detail.approvalRequest.status,
    reviewNote: detail.approvalRequest.reviewNote,
    reviewedAt: detail.approvalRequest.reviewedAt,
    createdAt: detail.approvalRequest.submittedAt,
  }));
}
