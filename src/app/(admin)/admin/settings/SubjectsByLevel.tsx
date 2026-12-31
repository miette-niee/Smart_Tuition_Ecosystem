"use client";

import { useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, type Column } from "@/components/ui/Table";
import { ActionButton } from "@/components/feature/ActionForm";
import { deleteSubject } from "@/services/actions/admin";
import { formatMoney } from "@/lib/format";
import { EditSubjectDialog } from "./EditSubjectDialog";

export interface SubjectListRow {
  id: string;
  name: string;
  code: string;
  feePerTerm: number;
  gradeLevelId: string;
  gradeLevelLabel: string;
  offeringCount: number;
  description: string | null;
  syllabus: string[];
}

export function SubjectsByLevel({
  subjects,
  gradeLevelOptions,
}: {
  subjects: SubjectListRow[];
  gradeLevelOptions: { id: string; label: string }[];
}) {
  const [level, setLevel] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingSubject = subjects.find((subject) => subject.id === editingId);

  const shown = useMemo(
    () => (level === "all" ? subjects : subjects.filter((subject) => subject.gradeLevelId === level)),
    [subjects, level],
  );

  const columns: Column<SubjectListRow>[] = [
    {
      key: "name",
      header: "Subject",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-primary">{row.name}</p>
          <p className="text-xs text-secondary">{row.code}</p>
        </div>
      ),
    },
    ...(level === "all"
      ? [
          {
            key: "standard",
            header: "Standard",
            render: (row: SubjectListRow) => <span className="text-sm text-primary">{row.gradeLevelLabel}</span>,
          } as Column<SubjectListRow>,
        ]
      : []),
    {
      key: "classes",
      header: "Classes",
      render: (row) => (
        <Badge>
          {row.offeringCount} class{row.offeringCount === 1 ? "" : "es"}
        </Badge>
      ),
    },
    {
      key: "fee",
      header: "Fee per Term",
      render: (row) => (
        <span className="text-sm text-primary">{formatMoney(row.feePerTerm)}</span>
      ),
    },
    {
      key: "actions",
      header: "",
      hideLabelOnMobile: true,
      render: (row) => (
        <div className="flex flex-wrap items-end justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            icon={Pencil}
            size="sm"
            onClick={() => setEditingId(row.id)}
          >
            Edit
          </Button>
          <ActionButton
            action={deleteSubject}
            fields={{ id: row.id }}
            label="Remove"
            icon="delete"
            variant="danger"
            confirm={`Remove ${row.name} (${row.gradeLevelLabel})? It disappears from the subject list everywhere.`}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="max-w-xs">
        <Select
          label="Standard"
          value={level}
          options={[{ value: "all", label: "All" }, ...gradeLevelOptions.map((l) => ({ value: l.id, label: l.label }))]}
          onChange={(event) => setLevel(event.target.value)}
        />
      </div>

      {shown.length === 0 ? (
        level !== "all" ? (
          <EmptyState
            title="Nothing Matches Those Filters"
            description="Try a different search term, or clear the filters."
            action={
              <Button variant="secondary" onClick={() => setLevel("all")}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState title="No Subjects Yet" description="Add one above." />
        )
      ) : (
        <Table
          columns={columns}
          rows={shown}
          rowKey={(row) => row.id}
          caption="Subjects at the chosen level"
        />
      )}

      {editingSubject && (
        <EditSubjectDialog subject={editingSubject} onClose={() => setEditingId(null)} />
      )}
    </div>
  );
}
