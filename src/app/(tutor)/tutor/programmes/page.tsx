import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { NewProgrammeForm } from "@/components/feature/NewProgrammeForm";
import { PROGRAMME_CATEGORY_LABEL } from "@/services/programmes";

const STATUS_TONE: Record<string, BadgeTone> = {
  DRAFT: "neutral",
  REVIEW: "warning",
  APPROVED: "warning",
  PUBLISHED: "success",
  RETIRED: "error",
};

export default async function TutorProgrammesPage() {
  await requireRole(Role.TUTOR);

  const programmes = await prisma.programme.findMany({
    orderBy: [{ category: "asc" }, { createdAt: "desc" }],
    select: { id: true, category: true, name: true, description: true, status: true },
  });

  return (
    <>
      <PageHeader
        title="Programmes"
        description="Author content for IT & Programming, Multimedia, Career Exploration and Driving Theory. An Admin publishes it once it's ready."
      />

      <Card>
        <CardHeader title="New Programme" description="Created as a draft, visible to Admin for review and publishing." />
        <CardBody>
          <NewProgrammeForm />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="All Programmes" />
        <CardBody className="flex flex-col gap-3">
          {programmes.length === 0 ? (
            <EmptyState title="Nothing Created Yet" description="Add one above to get started." />
          ) : (
            programmes.map((programme) => (
              <div key={programme.id} className="rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-primary">{programme.name}</p>
                  <Badge tone={STATUS_TONE[programme.status]}>{programme.status}</Badge>
                  <Badge tone="neutral">{PROGRAMME_CATEGORY_LABEL[programme.category] ?? programme.category}</Badge>
                </div>
                <p className="mt-0.5 text-sm text-secondary">{programme.description}</p>
              </div>
            ))
          )}
        </CardBody>
      </Card>
    </>
  );
}
