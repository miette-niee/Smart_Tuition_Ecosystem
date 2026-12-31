import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bus, Calendar, Clock, FileText, GraduationCap, Pencil, User } from "lucide-react";
import { Role } from "@prisma/client";
import { cn } from "@/lib/cn";
import { requireRole } from "@/middleware/auth/guards";
import { getLateFeePerDay } from "@/services/queries/settings";
import { getInvoiceDetail } from "@/services/queries/admin";
import { computeLateFee } from "@/services/billing/lateFee";
import { isSameUtcDay } from "@/services/billing/periods";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { plural, shareOf } from "@/lib/statInsights";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ReminderButton } from "./ReminderButton";
import { InvoiceBreakdown } from "@/components/feature/InvoiceBreakdown";
import { ContactLines } from "@/components/feature/ContactLines";
import {
  DAY_NAMES,
  formatAddress,
  formatDateNumeric,
  formatMoney,
  formatTime12h,
  formatTimeRange,
  humanise,
  invoiceDueTone,
  invoiceTone,
  monthLabel,
} from "@/lib/format";

const DUE_TONE_TEXT: Record<"error" | "warning" | "neutral", string> = {
  error: "text-error",
  warning: "text-warning",
  neutral: "text-secondary",
};

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const { invoiceId } = await params;

  const [invoice, lateFeePerDay] = await Promise.all([
    getInvoiceDetail(invoiceId),
    getLateFeePerDay(),
  ]);
  if (!invoice) notFound();

  const settled = invoice.status === "PAID" || invoice.status === "CANCELLED";
  const classTotal = invoice.classes.reduce(
    (sum, row) => sum + row.feePerTerm,
    0,
  );
  const guardians = invoice.student.guardians;
  const lateFee = computeLateFee(invoice.dueDate, invoice.status, lateFeePerDay);
  const outstandingWithLateFee = invoice.outstanding + lateFee.amount;
  const dueTone = invoiceDueTone(invoice.dueDate, invoice.status, new Date());
  const dueTextClass = DUE_TONE_TEXT[dueTone];

  return (
    <>
      <Link
        href="/admin/fees"
        className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Fee Management
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="inline-flex flex-wrap items-center gap-2">
            <h1 className="text-xl text-primary sm:text-2xl">{invoice.student.user.name}</h1>
            <Badge tone={invoiceTone[invoice.status]}>{humanise(invoice.status)}</Badge>
          </span>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {invoice.invoiceNumber}
            </span>
            <span className={cn("inline-flex items-center gap-1.5", dueTextClass)}>
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Due {formatDateNumeric(invoice.dueDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {invoice.student.gradeLevel.label}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {invoice.autoBilled && (
            <span title="Raised automatically, nobody clicked New Invoice">
              <Badge tone="neutral">Auto-billed</Badge>
            </span>
          )}
          <Link href={`/admin/fees/${invoice.id}/edit`}>
            <Button type="button" variant="primary" icon={Pencil}>
              Edit Invoice
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Invoiced"
          value={formatMoney(invoice.total)}
          insight={
            <span className={cn("inline-flex items-center gap-1", dueTextClass)}>
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Due {formatDateNumeric(invoice.dueDate)}
            </span>
          }
        />
        <StatCard
          label="Paid"
          value={formatMoney(invoice.paid)}
          insight={`${plural(invoice.payments.length, "payment")} · ${shareOf(invoice.paid, invoice.total, "the total")}`}
          tone={invoice.paid > 0 ? "success" : "neutral"}
        />
        <StatCard
          label="Still Owing"
          value={formatMoney(outstandingWithLateFee)}
          insight={
            invoice.outstanding === 0
              ? "Nothing outstanding"
              : lateFee.amount > 0
                ? `Includes ${formatMoney(lateFee.amount)} late fee`
                : invoice.status === "OVERDUE"
                  ? "Past the due date"
                  : "Not yet due"
          }
          tone={
            invoice.outstanding === 0
              ? "success"
              : invoice.status === "OVERDUE"
                ? "error"
                : "warning"
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader
              title="What Was Billed"
              description="Frozen at the moment this invoice was raised — enrolments below reflect the student's classes today, which may have changed since."
            />
            <CardBody>
              <InvoiceBreakdown
                lines={invoice.lines}
                discountAmount={invoice.discountAmount}
                taxRate={invoice.taxRate}
                taxAmount={invoice.taxAmount}
                total={invoice.total}
                lateFee={lateFee}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Classes Enrolled"
              description={`${invoice.classes.length} active enrolment${invoice.classes.length === 1 ? "" : "s"} · ${formatMoney(classTotal)} per term.`}
            />
            <CardBody>
              {invoice.classes.length === 0 ? (
                <EmptyState
                  title="No Active Enrolments"
                  description="This invoice may cover classes since dropped."
                />
              ) : (
                <ul className="flex flex-col gap-2">
                  {invoice.classes.map((row) => (
                    <li
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-primary">
                          {row.subject}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-secondary">
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {DAY_NAMES[row.dayOfWeek]}{" "}
                          {formatTimeRange(row.startTime, row.endTime)}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-secondary">
                          <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {row.tutor}
                        </p>
                      </div>
                      <span className="text-sm text-primary">
                        {formatMoney(row.feePerTerm)}
                        <span className="text-secondary">/term</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Transport This Month"
              description="Charged monthly per route, regardless of how many pickups are used."
            />
            <CardBody>
              {!invoice.transport ? (
                <EmptyState
                  title="No Transport Booked"
                  description="This student makes their own way to the center."
                />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                      <Bus className="h-4 w-4 text-secondary" aria-hidden />
                      {invoice.transport.routeName}
                    </p>
                    <p className="mt-0.5 text-xs text-secondary">
                      {invoice.transport.areasServed}
                    </p>
                    <p className="mt-1 text-sm text-secondary">
                      Collected {invoice.transport.pickupsThisMonth} time
                      {invoice.transport.pickupsThisMonth === 1 ? "" : "s"} in{" "}
                      {monthLabel(invoice.period)}
                    </p>
                  </div>
                  <span className="text-sm text-primary">
                    {formatMoney(invoice.transport.monthlyFee)}
                    <span className="text-secondary">/month</span>
                  </span>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Payments Received"
              description="Recorded by hand — there is no payment gateway in v1."
            />
            <CardBody>
              {invoice.payments.length === 0 ? (
                <EmptyState
                  title="Nothing Received Yet"
                  description="Record a payment once it clears the bank."
                />
              ) : (
                <ul className="flex flex-col gap-2">
                  {invoice.payments.map((payment) => (
                    <li
                      key={payment.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-primary">
                          {formatMoney(payment.amount)}
                          <span className="ml-2 text-xs font-normal text-secondary">
                            {payment.paymentMethod.label}
                          </span>
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-secondary">
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {formatDateNumeric(payment.receivedOn)}
                          {payment.reference ? ` · ${payment.reference}` : ""}
                          {payment.note ? ` · ${payment.note}` : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Who to Contact" />
            <CardBody className="flex flex-col gap-5">
              <div>
                <Link
                  href={`/admin/students/${invoice.student.id}?from=fees`}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  {invoice.student.user.name}
                </Link>
                <p className="text-xs text-secondary">Student</p>
                <ContactLines
                  phone={invoice.student.user.phone}
                  email={invoice.student.user.email}
                  icNumber={invoice.student.user.icNumber}
                  address={formatAddress(invoice.student.user)}
                />
              </div>

              {guardians.length === 0 ? (
                <p className="text-sm text-secondary">
                  No guardian linked to this student.
                </p>
              ) : (
                guardians.map((link) => (
                  <div
                    key={link.parent.user.email}
                    className="border-t border-border pt-4"
                  >
                    <Link
                      href={`/admin/users/${link.parent.user.id}`}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      {link.parent.user.name}
                    </Link>
                    <p className="text-xs text-secondary">
                      {link.relationshipType.label}
                    </p>
                    <ContactLines
                      phone={link.parent.user.phone}
                      email={link.parent.user.email}
                      icNumber={link.parent.user.icNumber}
                      address={formatAddress(link.parent.user)}
                    />
                  </div>
                ))
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Log History"
              description="Every time a payment reminder was logged for this invoice."
            />
            <CardBody className="flex flex-col gap-5">
              {invoice.reminderLogs.length === 0 ? (
                <p className="text-sm text-secondary">No reminders logged yet.</p>
              ) : (
                <ol className="flex flex-col gap-3">
                  {invoice.reminderLogs.map((log, index) => (
                    <li key={log.id} className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border text-xs font-medium text-primary">
                        {index + 1}
                      </span>
                      <span className="text-sm text-secondary">
                        {formatDateNumeric(log.remindedAt)} {formatTime12h(log.remindedAt)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}

              {!settled && (
                <div
                  className={
                    invoice.reminderLogs.length > 0 ? "border-t border-border pt-4" : undefined
                  }
                >
                  <ReminderButton
                    invoiceId={invoice.id}
                    reminderCount={invoice.reminderCount}
                    canLogToday={
                      !invoice.lastRemindedAt || !isSameUtcDay(invoice.lastRemindedAt, new Date())
                    }
                  />
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
