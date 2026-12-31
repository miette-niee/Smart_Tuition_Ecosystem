"use client";

import { useState } from "react";
import type { RequestStatus, TestResultSource } from "@prisma/client";
import { Calendar } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Table, type Column } from "@/components/ui/Table";
import { AttachmentTiles } from "@/components/feature/AttachmentTiles";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { formatDate } from "@/lib/format";

export interface TestResultRow {
  id: string;
  testName: string;
  subjectName: string;
  score: number;
  maxScore: number;
  remarks: string | null;
  date: string;
  source: TestResultSource;
  status: RequestStatus;
  reviewNote: string | null;
  attachments: { id: string; url: string; fileName: string }[];
}

const STATUS_TONE: Record<RequestStatus, "success" | "warning" | "error"> = {
  APPROVED: "success",
  PENDING: "warning",
  REJECTED: "error",
};

export function TestResultsTable({ results }: { results: TestResultRow[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = results.find((row) => row.id === openId) ?? null;

  const columns: Column<TestResultRow>[] = [
    {
      key: "test",
      header: "Test",
      render: (row) => (
        <button
          type="button"
          onClick={() => setOpenId(row.id)}
          className="font-medium text-primary hover:underline"
        >
          {row.testName}
        </button>
      ),
    },
    { key: "subject", header: "Subject", render: (row) => row.subjectName },
    {
      key: "source",
      header: "Source",
      render: (row) => (
        <Badge tone="neutral">{row.source === "SCHOOL" ? "School" : "Tuition"}</Badge>
      ),
    },
    {
      key: "score",
      header: "Score",
      render: (row) => `${row.score}/${row.maxScore}`,
    },
    { key: "remarks", header: "Remarks", render: (row) => row.remarks ?? "—" },
  ];

  return (
    <>
      <Table
        columns={columns}
        rows={results}
        rowKey={(row) => row.id}
        caption="Test results"
        empty={
          <FilteredEmptyState
            filterKeys={["testSubject", "testScore"]}
            emptyTitle="No Results Yet"
            emptyDescription="Tutors record test results as they happen."
          />
        }
      />

      <Modal open={open !== null} onClose={() => setOpenId(null)} title={open?.testName ?? ""}>
        {open && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-3xl font-semibold text-primary">
                  {open.score}/{open.maxScore}
                </p>
                <p className="mt-1 text-sm text-secondary">{open.subjectName}</p>
                <p className="mt-1 flex items-center gap-1 text-sm text-secondary">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {formatDate(new Date(open.date))}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <Badge tone="neutral">{open.source === "SCHOOL" ? "School" : "Tuition"}</Badge>
                {open.status !== "APPROVED" && (
                  <Badge tone={STATUS_TONE[open.status]}>
                    {open.status === "PENDING" ? "Awaiting review" : "Rejected"}
                  </Badge>
                )}
              </div>
            </div>

            {open.remarks && (
              <div>
                <p className="text-xs font-medium text-secondary">Remarks</p>
                <p className="mt-1 text-sm text-primary">{open.remarks}</p>
              </div>
            )}

            {open.status === "REJECTED" && open.reviewNote && (
              <div className="rounded-md border border-error/30 bg-error-surface p-3">
                <p className="text-xs font-medium text-error">Why this was rejected</p>
                <p className="mt-1 text-sm text-primary">{open.reviewNote}</p>
              </div>
            )}

            {open.attachments.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-secondary">Attachments</p>
                <AttachmentTiles attachments={open.attachments} />
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
