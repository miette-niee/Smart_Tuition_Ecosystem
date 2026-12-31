import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole, assertCanAccessStudent } from "@/middleware/auth/guards";
import { renderInvoiceDocument } from "@/lib/invoice-document";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ invoiceId: string }> },
): Promise<NextResponse> {
  const user = await requireRole(Role.PARENT);
  const { invoiceId } = await params;
  const requestedType = new URL(request.url).searchParams.get("type");

  return renderInvoiceDocument({
    invoiceId,
    requestedType,
    parentName: user.name,
    assertAccess: (studentId) => assertCanAccessStudent(user, studentId),
  });
}
