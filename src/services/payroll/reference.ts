import { Prisma } from "@prisma/client";
import { prisma } from "@/models/db/prisma";

const SEQUENCE_WIDTH = 4;
const MAX_ATTEMPTS = 10;

export type PayslipReferenceIssuer = () => string;

function prefixFor(period: string): string {
  return `PS-${period}`;
}

function sequenceOf(reference: string, prefix: string): number {
  const parsed = Number(reference.slice(prefix.length + 1));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
}

export async function payslipReferenceIssuer(
  period: string,
): Promise<PayslipReferenceIssuer> {
  const prefix = prefixFor(period);
  const issued = await prisma.payslip.findMany({
    where: { reference: { startsWith: `${prefix}-` } },
    select: { reference: true },
  });

  let sequence = issued.reduce(
    (highest, row) => Math.max(highest, sequenceOf(row.reference ?? "", prefix)),
    0,
  );

  return () => {
    sequence += 1;
    return `${prefix}-${String(sequence).padStart(SEQUENCE_WIDTH, "0")}`;
  };
}

function isReferenceConflict(error: unknown): boolean {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== "P2002"
  ) {
    return false;
  }
  const target = error.meta?.target;
  const columns = Array.isArray(target) ? target : [target];
  return columns.some((column) => column === "reference");
}

export async function withPayslipReference<T>(
  issue: PayslipReferenceIssuer,
  update: (reference: string) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await update(issue());
    } catch (error) {
      if (attempt >= MAX_ATTEMPTS || !isReferenceConflict(error)) throw error;
    }
  }
}
