import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listInvoicesPaged, listGradeLevelOptions } from "@/services/queries/admin";
import { billingMonthOptions, creatableBillingPeriods } from "@/services/billing/periods";
import { getChronicLateThreshold } from "@/services/queries/settings";
import { getStudentCharges } from "@/services/billing/charges";
import { startOfToday } from "@/services/queries/common";
import { getFeeMomentum, getPaidInvoiceTrend } from "@/services/queries/trends";
import { plural, shareOf } from "@/lib/statInsights";
import { periodChanges } from "@/components/ui/Trend";
import { compactMoney } from "@/lib/insights";
import {
  pageMeta,
  parseTableParams,
  type RawSearchParams,
} from "@/services/queries/table";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { StackedBar, type SegmentTone } from "@/components/ui/Chart";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, type Column } from "@/components/ui/Table";
import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { InvoicesTable } from "./InvoicesTable";
import { RefreshOverdueButton } from "./RefreshOverdueButton";
import { UnbilledPeriodFilter } from "./UnbilledPeriodFilter";
import { RecurringBillingCard } from "./RecurringBillingCard";
import { formatMoney, humanise, monthLabel } from "@/lib/format";
import { prisma } from "@/models/db/prisma";
import { FilterBar } from "@/components/ui/FilterBar";

const REVENUE_TONE: Record<string, SegmentTone> = {
  PAID: "success",
  PARTIAL: "warning",
  UNPAID: "caution",
  OVERDUE: "error",
  CANCELLED: "neutral",
};

export default async function AdminFeesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const raw = await searchParams;
  const params = parseTableParams(raw, { filterKeys: ["status", "period", "grade"] });

  const today = startOfToday();
  const creatablePeriods = creatableBillingPeriods(today);
  const rawUnbilledPeriod = Array.isArray(raw.unbilledPeriod)
    ? raw.unbilledPeriod[0]
    : raw.unbilledPeriod;
  const unbilledPeriod = creatablePeriods.some(
    (option) => option.value === rawUnbilledPeriod,
  )
    ? rawUnbilledPeriod!
    : today.toISOString().slice(0, 7);
  const rawStandard = Array.isArray(raw.standard) ? raw.standard[0] : raw.standard;

  const [{ rows, total, totals, overall }, chronicLateThreshold, charges, gradeLevels, schedules, paidTrend, feeMomentum] =
    await Promise.all([
      listInvoicesPaged(params),
      getChronicLateThreshold(),
      getStudentCharges(),
      listGradeLevelOptions(),
      prisma.invoiceSchedule.findMany({
        where: { active: true },
        include: {
          student: { select: { user: { select: { name: true } } } },
          lastBilledPeriod: { select: { code: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      getPaidInvoiceTrend(),
      getFeeMomentum(),
    ]);

  const periods = billingMonthOptions();
  const standard = gradeLevels.some((level) => level.code === rawStandard)
    ? rawStandard!
    : "";

  const unbilled = charges.filter(
    (row) =>
      !row.billedPeriods.includes(unbilledPeriod) &&
      row.subtotal > 0 &&
      (standard === "" || row.levelCode === standard),
  );

  const sumFor = (statuses: string[]) =>
    overall
      .filter((row) => statuses.includes(row.status))
      .reduce((sum, row) => sum + Number(row._sum.total ?? 0), 0);

  const outstanding = sumFor(["UNPAID", "PARTIAL", "OVERDUE"]);
  const collected = sumFor(["PAID"]);
  const countFor = (statuses: string[]) =>
    overall
      .filter((row) => statuses.includes(row.status))
      .reduce((sum, row) => sum + row._count._all, 0);
  const overdueCount = countFor(["OVERDUE"]);
  const filtered = params.filters.status || params.filters.period || params.q;

  const unbilledColumns: Column<(typeof unbilled)[number]>[] = [
    {
      key: "name",
      header: "Student",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-primary">{row.name}</p>
          <p className="text-xs text-secondary">{humanise(row.levelCode)}</p>
        </div>
      ),
    },
    {
      key: "lines",
      header: "Subjects",
      render: (row) =>
        `${row.lines.length} subject${row.lines.length === 1 ? "" : "s"}`,
    },
    {
      key: "amount",
      header: "Amount",
      render: (row) => formatMoney(row.subtotal),
    },
  ];

  return (
    <>
      <PageHeader
        title="Fee Management"
        description="No payment gateway in v1 — mark invoices paid once payment clears."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/fees/family-payment">
              <Button variant="secondary" icon={Users}>
                Record Family Payment
              </Button>
            </Link>
            <Link href="/admin/fees/new">
              <Button icon={Plus}>New Invoice</Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Outstanding"
          value={formatMoney(outstanding)}
          detail="Unpaid, partly paid and overdue — tap to list them"
          insight={`${plural(countFor(["UNPAID", "PARTIAL", "OVERDUE"]), "invoice")} open`}
          changes={periodChanges(feeMomentum.outstanding, "week", { goodWhen: "down", format: compactMoney })}
          tone="warning"
          href="/admin/fees?status=UNPAID"
        />
        <StatCard
          label="Collected"
          value={formatMoney(collected)}
          detail="Settled in full — tap to list them"
          insight={shareOf(collected, collected + outstanding, "billed fees")}
          tone="success"
          trend={paidTrend.byMonth}
          changes={periodChanges(paidTrend.momentum, "week", { format: compactMoney })}
          href="/admin/fees?status=PAID"
        />
        <StatCard
          label="Overdue"
          value={overdueCount}
          detail="Past the due date — tap to chase"
          insight={`${formatMoney(sumFor(["OVERDUE"]))} owed`}
          changes={periodChanges(feeMomentum.overdue, "week", { goodWhen: "down" })}
          tone="error"
          href="/admin/fees?status=OVERDUE"
        />
        <StatCard
          label="Not Yet Billed"
          value={unbilled.length}
          detail="Students with charges and no invoice yet — see the list below"
          insight={`${formatMoney(unbilled.reduce((sum, row) => sum + row.subtotal, 0))} to bill for ${monthLabel(unbilledPeriod)}`}
          tone={unbilled.length > 0 ? "warning" : "success"}
        />
      </div>

      <Card>
        <CardHeader
          title="Not Yet Billed"
          description="Everyone with something to bill and no invoice yet for the month chosen below."
        />
        <FilterBar>
          <UnbilledPeriodFilter
            period={unbilledPeriod}
            options={creatablePeriods}
            standard={standard}
            standardOptions={gradeLevels.map((level) => ({
              value: level.code,
              label: level.label,
            }))}
          />
          {unbilled.length > 0 && (
            <Link href="/admin/fees/new" className="ml-auto">
              <Button icon={Plus}>Bill Them Now</Button>
            </Link>
          )}
        </FilterBar>
        <CardBody className="pt-0">
          {unbilled.length === 0 ? (
            <EmptyState
              title="Everyone Is Billed"
              description={`Every student with something to bill has an invoice for ${monthLabel(unbilledPeriod)}.`}
            />
          ) : (
            <Table
              columns={unbilledColumns}
              rows={unbilled}
              rowKey={(row) => row.studentId}
              caption={`Students not yet billed for ${monthLabel(unbilledPeriod)}`}
            />
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Recurring Billing"
          description="Students set up on New Invoice → Whole Year. Billed automatically every month until cancelled."
        />
        <CardBody>
          <RecurringBillingCard
            schedules={schedules.map((schedule) => ({
              id: schedule.id,
              studentName: schedule.student.user.name,
              monthsRemaining: schedule.monthsRemaining,
              lastBilledPeriod: schedule.lastBilledPeriod?.code ?? null,
            }))}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Where the Money Sits"
          description={
            filtered
              ? "Share of the invoices matching your current filter."
              : "Share of everything invoiced this term, by status."
          }
        />
        <CardBody>
          <StackedBar
            format={formatMoney}
            data={totals.map((row) => ({
              label: humanise(row.status),
              value: Number(row._sum.total ?? 0),
              tone: REVENUE_TONE[row.status] ?? "neutral",
            }))}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Invoices"
          description="Search by student or invoice number, filter by status or period."
          action={<RefreshOverdueButton />}
        />
        <CardBody>
          <InvoicesTable
            rows={rows}
            meta={pageMeta(params, total)}
            periods={periods}
            gradeLevels={gradeLevels.map((level) => ({ value: level.code, label: level.label }))}
            chronicLateThreshold={chronicLateThreshold}
          />
        </CardBody>
      </Card>
    </>
  );
}
