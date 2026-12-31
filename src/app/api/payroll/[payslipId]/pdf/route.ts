import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { renderPayslipDocument } from "@/lib/payslip-document";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ payslipId: string }> },
): Promise<NextResponse> {
  const user = await requireRole(Role.TUTOR, Role.DRIVER, Role.ADMIN, Role.SYSTEM_ADMIN);
  const { payslipId } = await params;

  const payslip = await prisma.payslip.findUnique({
    where: { id: payslipId },
    select: { userId: true },
  });
  if (!payslip) {
    return NextResponse.json({ error: "Payslip not found." }, { status: 404 });
  }

  const isOwner = payslip.userId === user.id;
  const isAdmin = user.role === Role.ADMIN || user.role === Role.SYSTEM_ADMIN;
  if (!isOwner && !isAdmin) {
    return NextResponse.json({ error: "That payslip belongs to someone else." }, { status: 403 });
  }

  return renderPayslipDocument(payslipId, new URL(request.url).origin);
}
