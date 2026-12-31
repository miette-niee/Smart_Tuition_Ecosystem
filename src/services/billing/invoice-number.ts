import { Prisma } from "@prisma/client";
import { prisma } from "@/models/db/prisma";

const SEQUENCE_WIDTH = 4;
const MAX_ATTEMPTS = 10;

export type InvoiceNumberIssuer = () => string;

function prefixFor(period: string): string {
  return `INV-${period.replace("-", "")}`;
}

function sequenceOf(invoiceNumber: string, prefix: string): number {
  const parsed = Number(invoiceNumber.slice(prefix.length + 1));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
}

export async function invoiceNumberIssuer(
  period: string,
): Promise<InvoiceNumberIssuer> {
  const prefix = prefixFor(period);
  const issued = await prisma.invoice.findMany({
    where: { invoiceNumber: { startsWith: `${prefix}-` } },
    select: { invoiceNumber: true },
  });

  let sequence = issued.reduce(
    (highest, row) => Math.max(highest, sequenceOf(row.invoiceNumber, prefix)),
    0,
  );

  return () => {
    sequence += 1;
    return `${prefix}-${String(sequence).padStart(SEQUENCE_WIDTH, "0")}`;
  };
}

function isInvoiceNumberConflict(error: unknown): boolean {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== "P2002"
  ) {
    return false;
  }
  const target = error.meta?.target;
  const columns = Array.isArray(target) ? target : [target];
  return columns.some(
    (column) => column === "invoice_number" || column === "invoiceNumber",
  );
}

export async function withInvoiceNumber<T>(
  issue: InvoiceNumberIssuer,
  create: (invoiceNumber: string) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await create(issue());
    } catch (error) {
      if (attempt >= MAX_ATTEMPTS || !isInvoiceNumberConflict(error)) throw error;
    }
  }
}
