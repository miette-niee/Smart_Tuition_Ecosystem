import Link from "next/link";
import { Role } from "@prisma/client";
import { Download } from "lucide-react";
import { requireRole } from "@/middleware/auth/guards";
import { getPayrollForPeriod, getPayslipsForUser } from "@/services/queries/payroll";
import { getPaidPayrollTrend } from "@/services/queries/trends";
import { percentChange } from "@/lib/insights";
import { billingMonthOptions } from "@/services/billing/periods";
import { setPayslipStatus, markAllPaidForPeriod, generatePayrollForPeriod } from "@/services/actions/payroll";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table, type Column } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { ActionButton } from "@/components/feature/ActionForm";
import { ROLE_LABEL } from "@/components/layout/nav";
import { plural } from "@/lib/statInsights";
import { formatMoney, monthLabel } from "@/lib/format";
import { PayrollPeriodFilter } from "./PayrollPeriodFilter";
import { FilterBar } from "@/components/ui/FilterBar";

export default async function AdminPayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const user = await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const raw = await searchParams;

  const periods = billingMonthOptions();
  const period = periods.some((option) => option.value === raw.period)
    ? raw.period!
    : periods.find((option) => option.value === new Date().toISOString().slice(0, 7))?.value ??
      periods[0].value;

  const [rows, myPayslips, paidByMonth] = await Promise.all([
    getPayrollForPeriod(period),
    getPayslipsForUser(user.id),
    getPaidPayrollTrend(period),
  ]);
  const previousPaid = paidByMonth.at(-2) ?? 0;

  const paidCount = rows.filter((row) => row.status === "PAID").length;
  const ungeneratedPaidCount = rows.filter((row) => row.status === "PAID" && !row.generatedAt).length;
  const totalNetPay = rows
    .filter((row) => row.status === "PAID")
    .reduce((sum, row) => sum + row.netPay, 0);
  const stillToPay = rows
    .filter((row) => row.status !== "PAID")
    .reduce((sum, row) => sum + row.netPay, 0);
  const staffByRole = [...Map.groupBy(rows, (row) => row.role)]
    .map(([role, staff]) => plural(staff.length, ROLE_LABEL[role].toLowerCase()))
    .join(" · ");

  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: "name",
      header: "Staff",
      render: (row) => (
        <div className="min-w-0">
          <Link
            href={`/admin/users/${row.id}`}
            className="truncate font-medium text-primary hover:underline"
          >
            {row.name}
          </Link>
          <p className="text-xs text-secondary">{ROLE_LABEL[row.role]}</p>
        </div>
      ),
    },
    {
      key: "baseSalary",
      header: "Base Salary",
      render: (row) => formatMoney(row.baseSalary),
    },
    {
      key: "allowance",
      header: "Allowance",
      render: (row) =>
        row.allowance > 0 ? formatMoney(row.allowance) : <span className="text-secondary">—</span>,
    },
    {
      key: "overtime",
      header: "Overtime",
      render: (row) =>
        row.overtimeAmount > 0 ? (
          <span title={row.overtimeNote ?? undefined}>{formatMoney(row.overtimeAmount)}</span>
        ) : (
          <span className="text-secondary">—</span>
        ),
    },
    {
      key: "claims",
      header: "Claims",
      render: (row) =>
        row.claimsTotal > 0 ? formatMoney(row.claimsTotal) : <span className="text-secondary">—</span>,
    },
    {
      key: "netPay",
      header: "Net Pay",
      render: (row) => <span className="font-medium text-primary">{formatMoney(row.netPay)}</span>,
    },
    {
      key: "bank",
      header: "Bank",
      render: (row) => row.bankName ?? <span className="text-secondary">Not on file</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <div className="flex flex-col items-start gap-1">
          <Badge tone={row.status === "PAID" ? "success" : "neutral"}>
            {row.status === "PAID" ? "Paid" : "Unpaid"}
          </Badge>
          {row.generatedAt && (
            <span className="text-xs text-secondary">{row.reference}</span>
          )}
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      hideLabelOnMobile: true,
      render: (row) =>
        row.generatedAt && row.payslipId ? (
          <a href={`/api/payroll/${row.payslipId}/pdf`} target="_blank" rel="noreferrer">
            <Button type="button" variant="secondary" size="sm" icon={Download}>
              Download
            </Button>
          </a>
        ) : (
          <ActionButton
            action={setPayslipStatus}
            fields={{ userId: row.id, period, status: row.status === "PAID" ? "UNPAID" : "PAID" }}
            label={row.status === "PAID" ? "Mark Unpaid" : "Mark Paid"}
            icon={row.status === "PAID" ? "undo" : "check"}
            variant={row.status === "PAID" ? "secondary" : "success"}
            size="sm"
          />
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Payroll"
        description="Tutor, Driver and Centre Staff pay, one billing month at a time. Mark who's been paid, then Generate to hand out numbered payslips."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Staff on Payroll" value={rows.length} insight={staffByRole || "Nobody on payroll yet"} />
        <StatCard
          label="Marked Paid"
          value={`${paidCount}/${rows.length}`}
          insight={stillToPay > 0 ? `${formatMoney(stillToPay)} still to pay` : "Everyone is paid"}
          tone={paidCount === rows.length && rows.length > 0 ? "success" : "warning"}
        />
        <StatCard
          label="Net Pay This Period"
          value={formatMoney(totalNetPay)}
          trend={paidByMonth}
          insight={paidCount > 0 ? `Average ${formatMoney(totalNetPay / paidCount)} each` : "Nobody paid yet"}
          changes={[
            {
              change: percentChange(totalNetPay, previousPaid),
              unit: "%",
              suffix: "vs the month before",
              goodWhen: "neither",
            },
          ]}
        />
        <StatCard
          label="Awaiting Generate"
          value={ungeneratedPaidCount}
          insight={ungeneratedPaidCount > 0 ? "Marked paid, no payslip yet" : "All caught up"}
          tone={ungeneratedPaidCount > 0 ? "warning" : "success"}
        />
      </div>

      <Card>
        <CardHeader
          title={`Payroll — ${monthLabel(period)}`}
          description="Mark each person paid once their transfer has gone out, or use All Paid for a full run."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton
                action={markAllPaidForPeriod}
                fields={{ period }}
                label="All Paid"
                icon="check"
                variant="secondary"
                size="md"
                confirm={`Mark everyone not already paid or generated for ${monthLabel(period)} as Paid?`}
              />
              <ActionButton
                action={generatePayrollForPeriod}
                fields={{ period }}
                label="Generate"
                icon="send"
                variant="success"
                size="md"
                disabled={ungeneratedPaidCount === 0}
                confirm={`Generate ${ungeneratedPaidCount} numbered payslip${ungeneratedPaidCount === 1 ? "" : "s"} for ${monthLabel(period)}? Figures lock in and become visible to staff immediately.`}
              />
            </div>
          }
        />
        <FilterBar>
          <PayrollPeriodFilter period={period} options={periods} />
        </FilterBar>
        <CardBody className="pt-0">
          <Table
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            caption={`Payroll for ${monthLabel(period)}`}
            empty={
              <EmptyState
                title="Nobody on Payroll"
                description="Tutors, Drivers and Centre Staff need a monthly salary set on their profile before they appear here."
              />
            }
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="My Payslips"
          description="Your own pay, generated the same way as everyone else's."
        />
        <CardBody>
          {myPayslips.length === 0 ? (
            <EmptyState
              title="Nothing Generated Yet"
              description="Once a Generate run includes you, your payslips appear here."
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {myPayslips.map((slip) => (
                <li
                  key={slip.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                >
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-primary">{monthLabel(slip.period)}</p>
                    <Badge tone={slip.status === "PAID" ? "success" : "neutral"}>
                      {slip.status === "PAID" ? "Paid" : "Unpaid"}
                    </Badge>
                  </div>
                  <a href={`/api/payroll/${slip.id}/pdf`} target="_blank" rel="noreferrer">
                    <Button type="button" variant="secondary" size="sm" icon={Download}>
                      Download
                    </Button>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </>
  );
}
