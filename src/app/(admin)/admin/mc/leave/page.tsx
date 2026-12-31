import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getLeaveLedger, getUnpaidLeaveByMonth, WORKING_DAYS_PER_MONTH } from "@/services/queries/payroll";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LeaveLedgerTable } from "./LeaveLedgerTable";
import { periodChanges } from "@/components/ui/Trend";
import { formatMoney, formatNumber } from "@/lib/format";
import { plural, shareOf } from "@/lib/statInsights";
import { compactMoney } from "@/lib/insights";

export default async function LeaveLedgerPage() {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const [ledger, unpaidByMonth] = await Promise.all([getLeaveLedger(), getUnpaidLeaveByMonth()]);
  const monthMomentum = (pick: (month: (typeof unpaidByMonth)[number]) => number) => ({
    current: pick(unpaidByMonth.at(-1) ?? { days: 0, deduction: 0 }),
    previous: pick(unpaidByMonth.at(-2) ?? { days: 0, deduction: 0 }),
  });

  const deducted = ledger.reduce((sum, row) => sum + row.deduction, 0);
  const unpaidDays = ledger.reduce((sum, row) => sum + row.unpaidDays, 0);
  const noAllowance = ledger.filter((row) => row.lines.length === 0).length;
  const affected = ledger.filter((row) => row.unpaidDays > 0);
  const biggestDeduction = affected.reduce<(typeof affected)[number] | null>(
    (biggest, row) => (biggest === null || row.deduction > biggest.deduction ? row : biggest),
    null,
  );

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/admin/mc"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            MC Approvals
          </Link>
        }
        title="Leave Entitlement and Payroll"
        description={`What each tutor and driver is allowed this year, and what unpaid leave costs them. A day is priced at a ${WORKING_DAYS_PER_MONTH}th of basic monthly pay.`}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Unpaid Days Taken"
          value={unpaidDays}
          detail="Approved, across all staff"
          insight={`${plural(affected.length, "person", "people")} of ${formatNumber(ledger.length)} staff`}
          tone={unpaidDays > 0 ? "warning" : "success"}
          trend={unpaidByMonth.map((month) => month.days)}
          changes={periodChanges(monthMomentum((month) => month.days), "month", { goodWhen: "down" })}
        />
        <StatCard
          label="Salary Deducted"
          value={formatMoney(deducted)}
          detail="This year to date"
          insight={
            biggestDeduction
              ? `Most: ${biggestDeduction.name}, ${formatMoney(biggestDeduction.deduction)}`
              : "Nobody has lost pay this year"
          }
          tone={deducted > 0 ? "error" : "success"}
          trend={unpaidByMonth.map((month) => month.deduction)}
          changes={periodChanges(monthMomentum((month) => month.deduction), "month", {
            goodWhen: "down",
            format: compactMoney,
          })}
        />
        <StatCard
          label="No Allowance Set"
          value={noAllowance}
          insight={shareOf(noAllowance, ledger.length, "staff")}
          detail={
            noAllowance === 0
              ? "Everybody has an entitlement"
              : "Cannot take paid leave yet"
          }
          tone={noAllowance > 0 ? "warning" : "success"}
        />
      </div>

      <Card>
        <CardHeader
          title="Staff Leave"
          description="Open a row to set that person's allowance for each leave type."
        />
        <CardBody>
          {ledger.length === 0 ? (
            <EmptyState
              title="No Tutors or Drivers Yet"
              description="Leave entitlement appears here once staff accounts exist."
            />
          ) : (
            <LeaveLedgerTable rows={ledger} />
          )}
        </CardBody>
      </Card>

    </>
  );
}
