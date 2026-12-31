"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronUp, Eye, User } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination, usePagedRows } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { ActionForm } from "@/components/feature/ActionForm";
import { setLeaveEntitlements } from "@/services/actions/mc";
import { EntitlementRow } from "./EntitlementRow";
import { formatMoney, formatNumber, humanise } from "@/lib/format";
import type { LeaveLedgerRow } from "@/services/queries/payroll";

const ROLE_FILTER_OPTIONS = [
  { value: "ALL", label: "All Roles" },
  { value: "TUTOR", label: "Tutor" },
  { value: "DRIVER", label: "Driver" },
];

export function LeaveLedgerTable({ rows: allRows }: { rows: LeaveLedgerRow[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [role, setRole] = useState("ALL");
  const filtered = useMemo(
    () => (role === "ALL" ? allRows : allRows.filter((row) => row.role === role)),
    [allRows, role],
  );
  const { pageRows: rows, page, setPage, totalPages, from, to, total } =
    usePagedRows(filtered);

  return (
    <>
      <div className="mb-4 max-w-xs">
        <Select
          label="Role"
          value={role}
          onChange={(event) => setRole(event.target.value)}
          options={ROLE_FILTER_OPTIONS}
        />
      </div>

      {total === 0 ? (
        <EmptyState
          title="Nothing Matches Those Filters"
          description="Try a different search term, or clear the filters."
          action={
            <Button variant="secondary" onClick={() => setRole("ALL")}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">
                Leave entitlement and payroll deductions
              </caption>
              <thead>
                <tr className="border-b border-border bg-surface">
                  {["Person", "Salary", "Taken", "Left", "Unpaid", "Deduction", ""].map(
                    (header) => (
                      <th
                        key={header}
                        scope="col"
                        className="px-4 py-2.5 text-left text-xs font-medium text-secondary"
                      >
                        {header}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((person) => {
                  const open = openId === person.id;
                  return (
                    <Fragment key={person.id}>
                      <tr className="border-b border-border">
                        <td className="px-4 py-3">
                          <Link
                            href={`/admin/users/${person.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {person.name}
                          </Link>
                          <p className="flex items-center gap-1 text-xs text-secondary">
                            <User className="h-3 w-3 shrink-0" aria-hidden />
                            {humanise(person.role)}
                          </p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                          {person.salary > 0 ? (
                            formatMoney(person.salary)
                          ) : (
                            <span className="text-secondary">Not recorded</span>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatNumber(person.totalUsed)}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <span
                            className={
                              person.lines.length === 0
                                ? "text-secondary"
                                : person.totalRemaining <= 3
                                  ? "font-medium text-error"
                                  : person.totalRemaining <= 7
                                    ? "font-medium text-warning"
                                    : "text-primary"
                            }
                          >
                            {person.lines.length === 0
                              ? "No allowance"
                              : formatNumber(person.totalRemaining)}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {person.unpaidDays > 0 ? (
                            <span className="text-warning">
                              {formatNumber(person.unpaidDays)}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                          {person.deduction > 0 ? (
                            <Badge tone="error">
                              −{formatMoney(person.deduction)}
                            </Badge>
                          ) : (
                            <Badge tone="success">Nothing</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            icon={open ? ChevronUp : Eye}
                            onClick={() => setOpenId(open ? null : person.id)}
                            aria-expanded={open}
                          >
                            {open ? "Close" : "View"}
                          </Button>
                        </td>
                      </tr>

                      {open && (
                        <tr className="border-b border-border">
                          <td colSpan={7} className="bg-bg px-4 py-4">
                            <PersonDetail person={person} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="flex flex-col gap-3 md:hidden">
            {rows.map((person) => (
              <li key={person.id} className="rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-primary">{person.name}</p>
                    <p className="flex items-center gap-1 text-xs text-secondary">
                      <User className="h-3 w-3 shrink-0" aria-hidden />
                      {humanise(person.role)} ·{" "}
                      {person.salary > 0
                        ? `${formatMoney(person.salary)} a month`
                        : "No salary recorded"}
                    </p>
                  </div>
                  {person.deduction > 0 ? (
                    <Badge tone="error">−{formatMoney(person.deduction)}</Badge>
                  ) : (
                    <Badge tone="success">Nothing deducted</Badge>
                  )}
                </div>
                <div className="mt-3 border-t border-border pt-3">
                  <PersonDetail person={person} />
                </div>
              </li>
            ))}
          </ul>

          <Pagination
            page={page}
            totalPages={totalPages}
            from={from}
            to={to}
            total={total}
            onChange={setPage}
          />
        </>
      )}
    </>
  );
}

function PersonDetail({ person }: { person: LeaveLedgerRow }) {
  if (person.lines.length === 0) {
    return (
      <p className="text-sm text-secondary">
        No entitlement set for this year. Until one is, every paid leave request
        they make is refused.
      </p>
    );
  }

  return (
    <>
      <p className="mb-3 text-sm text-secondary">
        {formatNumber(person.totalUsed)} day
        {person.totalUsed === 1 ? "" : "s"} taken,{" "}
        <span
          className={
            person.totalRemaining <= 5
              ? "font-medium text-error"
              : "font-medium text-success"
          }
        >
          {formatNumber(person.totalRemaining)} left.
        </span>
        {person.unpaidDays > 0 &&
          ` ${formatNumber(person.unpaidDays)} of those were unpaid.`}
      </p>
      <ActionForm
        action={setLeaveEntitlements}
        submitLabel="Save"
        submitIcon={Check}
        submitVariant="success"
        errorTitle={`Could not update ${person.name}'s entitlement`}
        requireDirty
      >
        <input type="hidden" name="userId" value={person.id} />
        <ul className="grid gap-3 sm:grid-cols-2">
          {person.lines.map((line) => (
            <li key={line.typeId} className="rounded-lg border border-border p-3">
              <EntitlementRow
                leaveTypeId={line.typeId}
                label={line.label}
                entitled={line.entitled}
                used={line.used}
              />
            </li>
          ))}
        </ul>
      </ActionForm>
    </>
  );
}
