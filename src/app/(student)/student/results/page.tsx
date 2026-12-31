import { Role } from "@prisma/client";
import { Calendar } from "lucide-react";
import { requireRole } from "@/middleware/auth/guards";
import { getStudentId, getTestResultsForStudent } from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Table, type Column } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetaItem } from "@/components/ui/MetaItem";
import { formatDateAutoYear } from "@/lib/format";
import { ResultsFilters } from "./ResultsFilters";

const STATUS_TONE: Record<string, BadgeTone> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "error",
};

type Row = Awaited<ReturnType<typeof getTestResultsForStudent>>[number];

function percentTone(percent: number) {
  if (percent >= 75) return "success" as const;
  if (percent >= 50) return "warning" as const;
  return "error" as const;
}

const SORTERS: Record<string, (a: Row, b: Row) => number> = {
  date_desc: (a, b) => b.date.getTime() - a.date.getTime(),
  date_asc: (a, b) => a.date.getTime() - b.date.getTime(),
  score_desc: (a, b) => b.score / b.maxScore - a.score / a.maxScore,
  score_asc: (a, b) => a.score / a.maxScore - b.score / b.maxScore,
};

export default async function StudentResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; sort?: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);
  const results = await getTestResultsForStudent(studentId);

  const bySubject = new Map<string, { label: string; rows: Row[] }>();
  for (const result of results) {
    const key = result.subject.id;
    const entry = bySubject.get(key) ?? {
      label: result.subject.name,
      rows: [],
    };
    entry.rows.push(result);
    bySubject.set(key, entry);
  }

  const { subject: rawSubject, sort: rawSort } = await searchParams;
  const activeSubject = bySubject.has(rawSubject ?? "") ? (rawSubject as string) : "";
  const sort = SORTERS[rawSort ?? ""] ? (rawSort as string) : "date_desc";
  const sorter = SORTERS[sort];

  const visibleGroups = [...bySubject.entries()]
    .filter(([id]) => !activeSubject || id === activeSubject)
    .map(([id, group]) => ({
      id,
      label: group.label,
      rows: [...group.rows].sort(sorter),
    }));

  const columns: Column<Row>[] = [
    { key: "test", header: "Test", render: (row) => row.testName },
    {
      key: "date",
      header: "Date",
      render: (row) => (
        <MetaItem icon={Calendar}>{formatDateAutoYear(row.date)}</MetaItem>
      ),
    },
    {
      key: "score",
      header: "Score",
      render: (row) => {
        const percent = Math.round((row.score / row.maxScore) * 100);
        return (
          <span className="flex items-center gap-2">
            <span>
              {row.score}/{row.maxScore}
            </span>
            <Badge tone={percentTone(percent)}>{percent}%</Badge>
          </span>
        );
      },
    },
    {
      key: "source",
      header: "Source",
      render: (row) => (
        <span className="flex items-center gap-1.5">
          <Badge tone="neutral">{row.source === "SCHOOL" ? "School" : "Tuition"}</Badge>
          {row.source === "SCHOOL" && row.status !== "APPROVED" && (
            <Badge tone={STATUS_TONE[row.status]}>
              {row.status === "PENDING" ? "Awaiting review" : "Rejected"}
            </Badge>
          )}
        </span>
      ),
    },
    { key: "remarks", header: "Remarks", render: (row) => row.remarks ?? "—" },
  ];

  return (
    <>
      <PageHeader
        title="Test Results"
        description="Scores and tutor remarks, grouped by subject."
      />

      {bySubject.size === 0 ? (
        <EmptyState
          title="No Results Recorded Yet"
          description="Your tutors add results here after each test."
        />
      ) : (
        <>
          <ResultsFilters
            subject={activeSubject}
            sort={sort}
            subjectOptions={[...bySubject.entries()].map(([id, group]) => ({
              value: id,
              label: group.label,
            }))}
          />

          {visibleGroups.map((group) => (
            <Card key={group.id}>
              <CardHeader title={group.label} />
              <CardBody>
                <Table
                  columns={columns}
                  rows={group.rows}
                  rowKey={(row) => row.id}
                  caption={`Results for ${group.label}`}
                />
              </CardBody>
            </Card>
          ))}
        </>
      )}
    </>
  );
}
