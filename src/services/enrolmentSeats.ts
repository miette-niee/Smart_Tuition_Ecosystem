import type { BranchTransactionClient } from "@/models/db/branchClientFactory";

export function countActiveSeats(tx: BranchTransactionClient, courseOfferingId: string): Promise<number> {
  return tx.enrolment.count({ where: { courseOfferingId, status: "ACTIVE" } });
}

export async function lockFreeSeats(tx: BranchTransactionClient, courseOfferingId: string): Promise<number> {
  const [offering] = await tx.$queryRaw<{ capacity: number }[]>`
    SELECT capacity FROM course_offering WHERE id = ${courseOfferingId}::uuid FOR UPDATE
  `;
  if (!offering) return 0;
  return offering.capacity - (await countActiveSeats(tx, courseOfferingId));
}
