import { CheckCircle2, XCircle } from "lucide-react";
import { prisma } from "@/models/db/prisma";
import { FullPageStatus } from "@/components/ui/FullPageStatus";
import { monthLabel } from "@/lib/format";

export default async function VerifyPayslipPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;

  const [payslip, centerNameSetting] = await Promise.all([
    prisma.payslip.findUnique({
      where: { reference },
      select: { period: { select: { code: true } }, status: true, generatedAt: true },
    }),
    prisma.systemSetting.findUnique({ where: { key: "center_name" } }),
  ]);
  const centerName = centerNameSetting?.value || "Bright Path Tuition";

  if (!payslip || !payslip.generatedAt) {
    return (
      <FullPageStatus
        icon={XCircle}
        tone="error"
        title="Not a Recognized Payslip"
        description={`No payslip with reference "${reference}" was found. If this came from a printed document, check the QR code again, or contact ${centerName} directly to confirm it.`}
      />
    );
  }

  return (
    <FullPageStatus
      icon={CheckCircle2}
      tone="neutral"
      title="Genuine Payslip"
      description={
        <>
          Issued by <strong className="text-primary">{centerName}</strong> for{" "}
          {monthLabel(payslip.period.code)}.
          <br />
          Reference <strong className="text-primary">{reference}</strong> — marked{" "}
          {payslip.status === "PAID" ? "paid" : "unpaid"}.
          <br />
          <span className="mt-2 block text-xs text-secondary">
            Pay details aren&apos;t shown here — this only confirms the document itself is genuine.
          </span>
        </>
      }
    />
  );
}
