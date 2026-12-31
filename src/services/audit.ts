import { prisma } from "@/models/db/prisma";

export async function logAudit(entry: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  capability?: string;
  modelVersion?: string;
  skillVersion?: string;
  approvalRequestId?: string;
  finalHumanDecision?: string;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      before: entry.before === undefined ? undefined : (entry.before as never),
      after: entry.after === undefined ? undefined : (entry.after as never),
      capability: entry.capability,
      modelVersion: entry.modelVersion,
      skillVersion: entry.skillVersion,
      approvalRequestId: entry.approvalRequestId,
      finalHumanDecision: entry.finalHumanDecision,
    },
  });
}
