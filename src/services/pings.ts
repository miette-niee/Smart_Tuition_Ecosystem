import type { ApprovalKind } from "@prisma/client";

export type PingableKind = Extract<
  ApprovalKind,
  "LEAVE" | "CLASS_CHANGE" | "REPLACEMENT_CLASS" | "SESSION_REPLACEMENT"
>;

export const PING_ADMIN_PATH: Record<PingableKind, string> = {
  LEAVE: "/admin/mc",
  CLASS_CHANGE: "/admin/class-changes",
  REPLACEMENT_CLASS: "/admin/replacements",
  SESSION_REPLACEMENT: "/admin/session-replacements",
};

export const PING_TYPE_LABEL: Record<PingableKind, string> = {
  LEAVE: "MC / Leave Application",
  CLASS_CHANGE: "Class Change Request",
  REPLACEMENT_CLASS: "Replacement Class Request",
  SESSION_REPLACEMENT: "Reschedule Request",
};

export const PING_TYPE_SHORT_LABEL: Record<PingableKind, string> = {
  LEAVE: "Leave",
  CLASS_CHANGE: "Class Change",
  REPLACEMENT_CLASS: "Replacement",
  SESSION_REPLACEMENT: "Reschedule",
};

export function pingAdminHref(type: PingableKind, id: string): string {
  const params = new URLSearchParams({ tab: "PENDING", highlight: id });
  return `${PING_ADMIN_PATH[type]}?${params.toString()}`;
}
