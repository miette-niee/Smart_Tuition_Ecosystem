import type { RequestStatus } from "@prisma/client";

export interface MCRow {
  id: string;
  dateFrom: Date;
  dateTo: Date;
  reason: string;
  status: RequestStatus;
  reviewNote: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  categoryLabel?: string | null;
  onBehalfOfName?: string | null;
  leaveTypeId?: string | null;
  leaveTypeLabel?: string | null;
  daysDeducted?: number | null;
  reviewedByName?: string | null;
}

export interface MCApplicationLike {
  id: string;
  dateFrom: Date;
  dateTo: Date;
  reason: string;
  status: RequestStatus;
  reviewNote: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  daysDeducted: number | { toString(): string } | null;
  category?: { label: string } | null;
  onBehalfOfName?: string | null;
  leaveType?: { id: string; label: string } | null;
  reviewedBy?: { name: string } | null;
}

export function toMCRow(application: MCApplicationLike): MCRow {
  return {
    id: application.id,
    dateFrom: application.dateFrom,
    dateTo: application.dateTo,
    reason: application.reason,
    status: application.status,
    reviewNote: application.reviewNote,
    reviewedAt: application.reviewedAt,
    createdAt: application.createdAt,
    categoryLabel: application.category?.label ?? null,
    onBehalfOfName: application.onBehalfOfName ?? null,
    leaveTypeId: application.leaveType?.id ?? null,
    leaveTypeLabel: application.leaveType?.label ?? null,
    daysDeducted: application.daysDeducted ? Number(application.daysDeducted) : null,
    reviewedByName: application.reviewedBy?.name ?? null,
  };
}
