import Link from "next/link";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getInvoicesForStudent, getStudentId } from "@/services/queries/student";
import { getLateFeePerDay } from "@/services/queries/settings";
import { computeLateFee } from "@/services/billing/lateFee";
import { Calendar, FileText } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { TabCount, tabClasses } from "@/components/ui/tab-parts";
import { PageTabBar } from "@/components/ui/PageTabBar";
import {
  formatDate,
  formatMoney,
  humanise,
  invoiceTone,
  monthLabel,
} from "@/lib/format";
import { InvoiceBreakdown } from "@/components/feature/InvoiceBreakdown";
import { PaymentHistoryTable } from "./PaymentHistoryTable";

export default async function StudentFeesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);
  const [invoices, lateFeePerDay] = await Promise.all([
    getInvoicesForStudent(studentId),
    getLateFeePerDay(),
  ]);

  const { tab: rawTab } = await searchParams;
  const tab = rawTab === "history" ? "history" : "current";

  const current = invoices.find((invoice) => invoice.status !== "PAID");
  const history = invoices.filter((invoice) => invoice.id !== current?.id);
  const lateFee = current
    ? computeLateFee(current.dueDate, current.status, lateFeePerDay)
    : { days: 0, amount: 0 };

  const TABS = [
    { value: "current", label: "Current Invoice" },
    { value: "history", label: "Payment History", count: history.length },
  ] as const;

  return (
    <>
      <PageHeader title="Fees" description="Your invoices and payment history." />

      <PageTabBar aria-label="Filter fees">
        {TABS.map((entry) => {
          const active = entry.value === tab;
          return (
            <Link
              key={entry.value}
              href={`/student/fees?tab=${entry.value}`}
              role="tab"
              aria-selected={active}
              className={tabClasses(active)}
              scroll={false}
            >
              {entry.label}
              {"count" in entry && (
                <TabCount value={entry.count} active={active} />
              )}
            </Link>
          );
        })}
      </PageTabBar>

      {tab === "current" ? (
        <Card>
          <CardHeader title="Current Invoice" />
          <CardBody>
            {!current ? (
              <EmptyState
                title="Nothing Outstanding"
                description="All invoices issued so far have been settled."
              />
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-sm text-secondary">
                      {monthLabel(current.period)}
                    </p>
                    <p className="mt-1 text-3xl font-semibold text-primary">
                      {formatMoney(Number(current.total) + lateFee.amount)}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-sm text-secondary">
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      Due {formatDate(current.dueDate)}
                    </p>
                  </div>
                  <Badge tone={invoiceTone[current.status]}>
                    {humanise(current.status)}
                  </Badge>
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

                {current.note && (
                  <p className="rounded-md bg-surface p-3 text-sm text-secondary">
                    {current.note}
                  </p>
                )}

                <a href={`/api/student/invoices/${current.id}/pdf?type=invoice`} download>
                  <Button type="button" variant="secondary" icon={FileText} className="w-full sm:w-auto">
                    Download Invoice
                  </Button>
                </a>

                <div className="rounded-lg border border-border bg-surface p-4">
                  <p className="text-sm font-medium text-primary">How to Pay</p>
                  <p className="mt-1 text-sm text-secondary">
                    Online payment is not available yet. Pay at the center counter
                    or by bank transfer — an admin marks the invoice paid once the
                    payment clears, and the status here updates.
                  </p>
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader title="Payment History" />
          <CardBody>
            <PaymentHistoryTable
              invoices={history.map((invoice) => ({
                id: invoice.id,
                period: invoice.period,
                total: Number(invoice.total),
                dueDate: invoice.dueDate.toISOString(),
                status: invoice.status,
                paidAt: invoice.paidAt ? invoice.paidAt.toISOString() : null,
                note: invoice.note,
                discountAmount: Number(invoice.discountAmount),
                taxRate: Number(invoice.taxRate),
                taxAmount: Number(invoice.taxAmount),
                lines: invoice.lines.map((line) => ({
                  id: line.id,
                  description: line.description,
                  lineTotal: Number(line.lineTotal),
                })),
              }))}
            />
          </CardBody>
        </Card>
      )}

      <div className="h-16 sm:hidden" aria-hidden />
    </>
  );
}
