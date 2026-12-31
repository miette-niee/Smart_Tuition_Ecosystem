import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";

export interface LookupRow {
  id: string;
  code: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
  usage?: number;
}

export function LookupTable({
  table,
  title,
  description,
  rows,
}: {
  table: "gender" | "gradeLevel" | "relationshipType" | "paymentMethod" | "mcCategory";
  title: string;
  description: string;
  rows: LookupRow[];
}) {
  return (
    <Card>
      <CardHeader
        title={title}
        description={description}
        action={
          <Link href={`/admin/settings/options/${table}`}>
            <Button icon={Plus} size="sm" variant="secondary">
              Add
            </Button>
          </Link>
        }
      />
      <CardBody>
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-primary">
                  {row.label}
                </span>
                <span className="font-mono text-xs text-secondary">
                  {row.code}
                </span>
                {!row.isActive && <Badge tone="neutral">Retired</Badge>}
                {row.usage !== undefined && row.usage > 0 && (
                  <Badge>{row.usage} in use</Badge>
                )}
              </div>
              <Link href={`/admin/settings/options/${table}?id=${row.id}`}>
                <Button icon={Pencil} size="sm" variant="secondary">
                  Edit
                </Button>
              </Link>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}
