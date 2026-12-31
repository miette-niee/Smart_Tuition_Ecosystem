"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Calendar, Plus, Search, X } from "lucide-react";
import type { MCRow } from "@/services/mc";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select, type SelectOption } from "@/components/ui/Select";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "./ActionForm";
import { withdrawMCApplication } from "@/services/actions/mc";
import { cn } from "@/lib/cn";
import { formatDate, humanise, requestTone } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterBar } from "@/components/ui/FilterBar";

type LeaveBalance = {
  id: string;
  label: string;
  tracked: boolean;
  entitled: number;
  used: number;
  remaining: number | null;
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function remainingTone(balance: LeaveBalance) {
  if (!balance.tracked || balance.entitled <= 0) return "text-primary";
  const ratio = (balance.remaining ?? 0) / balance.entitled;
  if (ratio < 0.5) return "text-error";
  if (ratio === 0.5) return "text-warning";
  return "text-success";
}

export function MCPanel({
  applications,
  newHref,
  detailHrefBase,
  balances,
  description,
  breadcrumb,
}: {
  applications: MCRow[];
  newHref: string;
  detailHrefBase?: string;
  balances?: LeaveBalance[];
  description: string;
  breadcrumb?: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const historyRef = useRef<HTMLDivElement>(null);

  const newButton = (
    <Link href={newHref}>
      <Button icon={Plus}>New Application</Button>
    </Link>
  );

  const yearOptions: SelectOption[] = useMemo(
    () => [
      ...new Set(applications.map((application) => application.dateFrom.getUTCFullYear())),
    ]
      .sort((a, b) => b - a)
      .map((y) => ({ value: String(y), label: String(y) })),
    [applications],
  );
  const monthOptions: SelectOption[] = useMemo(
    () => [
      ...new Set(applications.map((application) => application.dateFrom.getUTCMonth())),
    ]
      .sort((a, b) => a - b)
      .map((m) => ({ value: String(m), label: MONTH_NAMES[m] })),
    [applications],
  );
  const leaveTypeOptions: SelectOption[] = useMemo(
    () => [
      ...new Map(
        applications
          .filter((application) => application.leaveTypeId)
          .map((application) => [
            application.leaveTypeId as string,
            { value: application.leaveTypeId as string, label: application.leaveTypeLabel ?? "" },
          ]),
      ).values(),
    ],
    [applications],
  );

  const filtered = applications.filter((application) => {
    if (year && String(application.dateFrom.getUTCFullYear()) !== year) return false;
    if (month && String(application.dateFrom.getUTCMonth()) !== month) return false;
    if (leaveTypeId && application.leaveTypeId !== leaveTypeId) return false;
    if (query) {
      const haystack = `${application.reason} ${application.categoryLabel ?? ""} ${application.leaveTypeLabel ?? ""}`.toLowerCase();
      if (!haystack.includes(query.trim().toLowerCase())) return false;
    }
    return true;
  });

  function showUsage(balance: LeaveBalance) {
    if (!balance.tracked) return;
    setLeaveTypeId(balance.id);
    historyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <>
      <PageHeader
        back={breadcrumb}
        title="MC Application"
        description={description}
        action={newButton}
      />

      {balances && balances.length > 0 && (
        <Card>
          <CardHeader
            title="Your Leave This Year"
            description="Approved days are deducted when the admin decides, not when you apply."
          />
          <CardBody>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {balances.map((balance) => (
                <button
                  key={balance.id}
                  type="button"
                  onClick={() => showUsage(balance)}
                  disabled={!balance.tracked}
                  className={cn(
                    "rounded-lg border border-border p-3 text-left transition",
                    balance.tracked && "cursor-pointer hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                  )}
                >
                  <dt className="text-xs text-secondary">{balance.label}</dt>
                  <dd className={cn("mt-1 text-lg font-semibold", remainingTone(balance))}>
                    {balance.tracked ? (
                      <>
                        {balance.remaining}
                        <span className="text-sm font-normal text-secondary">
                          {" "}
                          of {balance.entitled} days left
                        </span>
                      </>
                    ) : (
                      <span className="text-sm font-normal text-secondary">
                        Unpaid — no allowance
                      </span>
                    )}
                  </dd>
                </button>
              ))}
            </dl>
          </CardBody>
        </Card>
      )}

      <div ref={historyRef} className="scroll-mt-4">
      <Card>
        <CardHeader
          title="Application History"
          description="Submitted applications and where each one stands."
        />
        <FilterBar>
          <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-80">
            <span className="invisible text-sm font-medium">Search</span>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary"
                aria-hidden
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                aria-label="Search"
                className="h-11 w-full rounded-lg border border-border bg-field pr-9 pl-9 text-sm text-primary placeholder:text-secondary"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-secondary hover:text-error"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
          </div>
          {yearOptions.length > 0 && (
            <div className="w-40">
              <Select
                label="Year"
                value={year}
                onChange={(event) => setYear(event.target.value)}
                placeholder="All Years"
                options={yearOptions}
              />
            </div>
          )}
          {monthOptions.length > 0 && (
            <div className="w-40">
              <Select
                label="Month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                placeholder="All Months"
                options={monthOptions}
              />
            </div>
          )}
          {leaveTypeOptions.length > 0 && (
            <div className="w-40">
              <Select
                label="Type of Leave"
                value={leaveTypeId}
                onChange={(event) => setLeaveTypeId(event.target.value)}
                placeholder="All Leave Types"
                options={leaveTypeOptions}
              />
            </div>
          )}
        </FilterBar>
        <CardBody className="pt-0">
          {applications.length === 0 ? (
            <EmptyState
              title="No MC Applications Yet"
              description="Submit one when you need to be excused from class."
              action={newButton}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No Applications Match Those Filters"
              description="Clear a filter to see more of your history."
            />
          ) : (
            <ol className="flex flex-col gap-3">
              {filtered.map((application) => {
                const row = (
                  <div
                    className={cn(
                      "rounded-lg border border-border p-4",
                      detailHrefBase && "transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 text-sm font-medium text-primary">
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {formatDate(application.dateFrom)} –{" "}
                          {formatDate(application.dateTo)}
                        </p>
                        {application.onBehalfOfName && (
                          <p className="mt-0.5 text-xs text-secondary">
                            For {application.onBehalfOfName}
                          </p>
                        )}
                        <p className="mt-1 text-sm text-secondary">
                          {application.reason}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <Badge tone={requestTone[application.status]}>
                          {humanise(application.status)}
                        </Badge>
                        {application.status === "PENDING" && !detailHrefBase && (
                          <ActionButton
                            action={withdrawMCApplication}
                            fields={{ id: application.id }}
                            label="Withdraw"
                            icon="undo"
                            variant="danger"
                            confirm="Withdraw this MC application?"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );

                return (
                  <li key={application.id}>
                    {detailHrefBase ? (
                      <Link href={`${detailHrefBase}/${application.id}`}>{row}</Link>
                    ) : (
                      row
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </CardBody>
      </Card>
      </div>
    </>
  );
}
