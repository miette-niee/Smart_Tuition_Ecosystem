import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getPayslipDocumentData } from "@/lib/payslip-document";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ payslipId: string }> },
): Promise<NextResponse> {
  const user = await requireRole(Role.TUTOR, Role.DRIVER, Role.ADMIN, Role.SYSTEM_ADMIN);
  const { payslipId } = await params;

  const data = await getPayslipDocumentData(payslipId, new URL(request.url).origin);
  if (!data) {
    return NextResponse.json({ error: "Payslip not found." }, { status: 404 });
  }

  const isOwner = data.userId === user.id;
  const isAdmin = user.role === Role.ADMIN || user.role === Role.SYSTEM_ADMIN;
  if (!isOwner && !isAdmin) {
    return NextResponse.json({ error: "That payslip belongs to someone else." }, { status: 403 });
  }

  return NextResponse.json(data.commonData, { headers: { "Cache-Control": "private, no-store" } });
}
