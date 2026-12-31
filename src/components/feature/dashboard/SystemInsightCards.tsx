import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ViewLink } from "@/components/ui/ViewLink";
import { BarChart, RankedBars } from "@/components/ui/Chart";
import { LineChart } from "@/components/ui/TrendCharts";
import { ROLE_LABEL } from "@/components/layout/nav";
import type { SystemInsights } from "@/services/queries/dashboard";
import { ratePercent } from "@/lib/insights";
import { formatDateShort, monthNameLabel, relativeTime } from "@/lib/format";

export function UsersByRoleCard({ insights }: { insights: SystemInsights }) {
  return (
    <Card>
      <CardHeader
        title="Users by Role"
        description="Active accounts only. Pending and suspended accounts are counted separately."
        action={
          <>
            <ViewLink href="/admin/users">Manage Users</ViewLink>
            <Link href="/admin/users" className="hidden sm:block">
              <Button variant="secondary" size="sm">
                Manage Users
              </Button>
            </Link>
          </>
        }
      />
      <CardBody>
        <RankedBars
          data={insights.usersByRole.map((row) => ({
            label: ROLE_LABEL[row.role],
            value: row.count,
            detail: `${ratePercent(row.count, insights.activeUsers)}%`,
          }))}
        />
      </CardBody>
    </Card>
  );
}

export function ErrorsCard({ insights }: { insights: SystemInsights }) {
  return (
    <Card>
      <CardHeader
        title="Errors This Week"
        description="Server and client errors captured by the app, per day, with the latest few."
        action={
          <>
            <ViewLink href="/admin/errors">View Errors</ViewLink>
            <Link href="/admin/errors" className="hidden sm:block">
              <Button variant="secondary" size="sm">
                View Errors
              </Button>
            </Link>
          </>
        }
      />
      <CardBody className="flex flex-col gap-4">
        <BarChart
          data={insights.errorDays.map((day) => ({
            label: formatDateShort(day.day),
            value: day.count,
            tone: day.count > 0 ? "error" : "neutral",
          }))}
        />
        {insights.latestErrors.length === 0 ? (
          <EmptyState title="No Errors Logged" description="Errors the app records show up here." />
        ) : (
          <ul className="flex flex-col gap-2">
            {insights.latestErrors.map((error) => (
              <li key={error.id}>
                <Link
                  href="/admin/errors"
                  className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-primary">{error.message}</p>
                    <p className="truncate text-xs text-secondary">
                      {error.source}
                      {error.path && ` · ${error.path}`} · {relativeTime(error.createdAt)}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

export function SignupsCard({ insights }: { insights: SystemInsights }) {
  const total = insights.signupsByMonth.reduce((sum, month) => sum + month.count, 0);

  return (
    <Card>
      <CardHeader
        title="New Accounts"
        description="Accounts created each month over the last six months, every role included."
      />
      <CardBody className="flex flex-col gap-4">
        <p className="text-sm text-secondary">
          <span className="text-2xl font-bold text-primary">{total}</span> new account{total === 1 ? "" : "s"} in six
          months
        </p>
        <LineChart
          points={insights.signupsByMonth.map((month) => ({
            label: monthNameLabel(month.code),
            value: month.count,
          }))}
        />
      </CardBody>
    </Card>
  );
}
