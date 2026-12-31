import { AlertTriangle, Calendar, Clock } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { resolveSelectedChild } from "@/services/queries/parent";
import { getBankAccount, getLateFeePerDay } from "@/services/queries/settings";
import { computeLateFee } from "@/services/billing/lateFee";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ChildSwitcher } from "@/components/feature/ChildSwitcher";
import { formatDate, formatMoney, humanise, invoiceTone, monthLabel } from "@/lib/format";
import { InvoiceBreakdown } from "@/components/feature/InvoiceBreakdown";
import { AllInvoicesTable } from "./AllInvoicesTable";
import { PayNowButton } from "./PayNowButton";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DUE_SOON_DAYS = 3;

export default async function ParentPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string }>;
}) {
  const user = await requireRole(Role.PARENT);
  const { child } = await searchParams;
  const { children, selected } = await resolveSelectedChild(user.id, child);

  if (!selected) {
    return (
      <>
        <PageHeader title="Payments" />
        <EmptyState
          title="No Children Linked to Your Account"
          description="Ask the center to link your child's account to yours."
        />
      </>
    );
  }

  const [invoices, lateFeePerDay, bankAccount] = await Promise.all([
    prisma.invoice.findMany({
      where: { studentId: selected.studentId },
      orderBy: { period: { code: "desc" } },
      include: {
        lines: { select: { id: true, description: true, lineTotal: true } },
        period: { select: { code: true } },
      },
    }),
    getLateFeePerDay(),
    getBankAccount(),
  ]);

  const current = invoices.find((invoice) => invoice.status !== "PAID");
  const lateFee = current
    ? computeLateFee(current.dueDate, current.status, lateFeePerDay)
    : { days: 0, amount: 0 };

  const daysUntilDue = current
    ? Math.ceil((current.dueDate.getTime() - new Date().getTime()) / MS_PER_DAY)
    : null;
  const isDueSoon =
    current !== undefined &&
    current.status !== "OVERDUE" &&
    daysUntilDue !== null &&
    daysUntilDue <= DUE_SOON_DAYS;

  const invoiceRows = invoices.map((invoice) => ({
    id: invoice.id,
    period: invoice.period.code,
    total: Number(invoice.total),
    dueDate: invoice.dueDate.toISOString(),
    status: invoice.status,
    paidAt: invoice.paidAt ? invoice.paidAt.toISOString() : null,
    discountAmount: Number(invoice.discountAmount),
    taxRate: Number(invoice.taxRate),
    taxAmount: Number(invoice.taxAmount),
    lines: invoice.lines.map((line) => ({
      id: line.id,
      description: line.description,
      lineTotal: Number(line.lineTotal),
    })),
  }));

  return (
    <>
      <PageHeader
        title="Payments"
        description={`Invoices for ${selected.name}.`}
      />

      <ChildSwitcher options={children} selectedId={selected.studentId} />

      <Card>
        <CardHeader title="Current Invoice" />
        <CardBody>
          {!current ? (
            <EmptyState
              title="Nothing Outstanding"
              description={`All invoices for ${selected.name} have been settled.`}
            />
          ) : (
            <div className="flex flex-col gap-4">
              {current.status === "OVERDUE" && (
                <div className="flex items-start gap-2 rounded-lg border border-error/30 bg-error-surface p-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden />
                  <p className="text-sm text-error">
                    This invoice is overdue.
                    {lateFee.amount > 0
                      ? ` A late fee of ${formatMoney(lateFeePerDay)}/day has added ${formatMoney(lateFee.amount)} so far.`
                      : " Please settle it as soon as possible."}
                  </p>
                </div>
              )}
              {isDueSoon && (
                <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-surface p-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                  <p className="text-sm text-warning">
                    {daysUntilDue === 0
                      ? "This invoice is due today."
                      : daysUntilDue === 1
                        ? "This invoice is due tomorrow."
                        : `This invoice is due in ${daysUntilDue} days.`}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-secondary">{monthLabel(current.period.code)}</p>
                  <p className="mt-1 text-3xl font-semibold text-primary">
                    {formatMoney(Number(current.total) + lateFee.amount)}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-sm text-secondary">
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    Due {formatDate(current.dueDate)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Badge tone={invoiceTone[current.status]}>
                    {humanise(current.status)}
                  </Badge>
                  <PayNowButton
                    studentName={selected.name}
                    period={monthLabel(current.period.code)}
                    invoiceNumber={current.invoiceNumber}
                    bankAccount={bankAccount}
                  />
                </div>
              </div>

              <InvoiceBreakdown
                lines={current.lines.map((line) => ({
                  id: line.id,
                  description: line.description,
                  lineTotal: Number(line.lineTotal),
                }))}
                discountAmount={Number(current.discountAmount)}
                taxRate={Number(current.taxRate)}
                taxAmount={Number(current.taxAmount)}
                total={Number(current.total)}
                lateFee={lateFee}
              />

              <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
                <div>
                  <p className="text-sm font-medium text-primary">How to Pay</p>
                  <p className="mt-1 text-sm text-secondary">
                    Online payment is not available yet. Pay at the center counter
                    or by bank transfer using the details below — copy them
                    straight into your banking app. An admin marks the invoice
                    paid once it clears, and the status here updates.
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="All Invoices" />
        <CardBody>
          <AllInvoicesTable invoices={invoiceRows} studentName={selected.name} />
        </CardBody>
      </Card>
    </>
  );
}
