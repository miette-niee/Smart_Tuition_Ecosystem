"use client";

import { useActionState, useState } from "react";
import { Play } from "lucide-react";
import type { SqlTerminalQuery } from "@prisma/client";
import { runSqlQuery } from "@/services/actions/sqlTerminal";
import { Textarea } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { ErrorState, EmptyState } from "@/components/ui/EmptyState";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table, type Column } from "@/components/ui/Table";
import { formatDateTime } from "@/lib/format";
import { QueryResultsTable } from "./QueryResultsTable";

const RECENT_COLUMNS: Column<SqlTerminalQuery>[] = [
  {
    key: "when",
    header: "When",
    render: (row) => <span className="whitespace-nowrap">{formatDateTime(row.createdAt)}</span>,
  },
  {
    key: "user",
    header: "User",
    render: (row) => <span className="truncate">{row.userEmail}</span>,
  },
  {
    key: "query",
    header: "Query",
    render: (row) => (
      <code className="block max-w-xs truncate text-xs" title={row.query}>
        {row.query}
      </code>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (row) => (
      <Badge tone={row.success ? "success" : "error"}>
        {row.success ? `${row.rowCount ?? 0} row${row.rowCount === 1 ? "" : "s"}` : "Failed"}
      </Badge>
    ),
  },
  {
    key: "duration",
    header: "Duration",
    render: (row) => <span className="whitespace-nowrap">{row.durationMs}ms</span>,
  },
];

/**
 * The query box, its results, and the Recent Queries history — one client
 * island so a run (manual or "@aihelp") can both render its own results and
 * immediately prepend itself to the history table below, without a refetch.
 */
export function SqlTerminalWorkspace({ initialRecent }: { initialRecent: SqlTerminalQuery[] }) {
  const [state, formAction, pending] = useActionState(runSqlQuery, null);
  const [recent, setRecent] = useState(initialRecent);
  const [appliedState, setAppliedState] = useState(state);

  if (state !== appliedState) {
    setAppliedState(state);
    if (state?.historyEntry) {
      const { historyEntry } = state;
      setRecent((prev) => [historyEntry, ...prev]);
    }
  }

  return (
    <>
      <Card>
        <CardHeader title="Run a Query" />
        <CardBody>
          <div className="flex flex-col gap-4">
            <form action={formAction} className="flex flex-col gap-3">
              <Textarea
                label="SQL Query"
                name="query"
                rows={5}
                placeholder="SELECT * FROM student_profile LIMIT 20"
                className="font-mono"
                hint='SELECT and WITH only, one statement at a time — nothing run here can be written back to the database. Start with "@aihelp" to ask in plain English instead, e.g. "@aihelp which students have unpaid invoices".'
                required
              />
              <div className="flex justify-end">
                <Button type="submit" icon={Play} loading={pending}>
                  Run Query
                </Button>
              </div>
            </form>

            {state && !state.ok && <ErrorState title="Query Failed" description={state.error} />}

            {state?.ok && (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-secondary">
                  {state.rowCount} row{state.rowCount === 1 ? "" : "s"} found
                  {state.truncated ? ` — showing the first ${state.rows.length}` : ""}
                </p>
                {state.rows.length > 0 ? (
                  <QueryResultsTable columns={state.columns} rows={state.rows} />
                ) : (
                  <p className="text-sm text-secondary">Query ran successfully — no rows returned.</p>
                )}
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Recent Queries" />
        <CardBody>
          <Table
            columns={RECENT_COLUMNS}
            rows={recent}
            rowKey={(row) => row.id}
            empty={
              <EmptyState
                title="No Queries Yet"
                description="Every attempt run above will show up here, whether it succeeded or not."
              />
            }
          />
        </CardBody>
      </Card>
    </>
  );
}
