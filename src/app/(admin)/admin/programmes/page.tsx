import Link from "next/link";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/feature/ActionForm";
import { NewProgrammeForm } from "@/components/feature/NewProgrammeForm";
import { publishProgramme, retireProgramme } from "@/services/actions/programmes";
import { PROGRAMME_CATEGORY_LABEL } from "@/services/programmes";

const STATUS_TONE: Record<string, BadgeTone> = {
  DRAFT: "neutral",
  REVIEW: "warning",
  APPROVED: "warning",
  PUBLISHED: "success",
  RETIRED: "error",
};

export default async function AdminProgrammesPage() {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const programmes = await prisma.programme.findMany({
    orderBy: [{ category: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      category: true,
      name: true,
      description: true,
      status: true,
      version: true,
      _count: { select: { levels: true, enrolments: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Programmes"
        description="IT & Programming, Multimedia, University & Career Exploration, and Driving Theory — centre-wide content, same authoring model as Subjects."
      />

      <Card>
        <CardHeader title="New Programme" description="Created as a draft — publish separately once it's ready." />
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
              <div
                key={programme.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/programmes/${programme.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {programme.name}
                    </Link>
                    <Badge tone={STATUS_TONE[programme.status]}>{programme.status}</Badge>
                    <Badge tone="neutral">{PROGRAMME_CATEGORY_LABEL[programme.category] ?? programme.category}</Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-secondary">{programme.description}</p>
                  <p className="mt-1 text-xs text-secondary">
                    {programme._count.levels} level{programme._count.levels === 1 ? "" : "s"} ·{" "}
                    {programme._count.enrolments} enrolment{programme._count.enrolments === 1 ? "" : "s"} · v
                    {programme.version}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {programme.status !== "PUBLISHED" && programme.status !== "RETIRED" && (
                    <ActionButton
                      action={publishProgramme}
                      fields={{ programmeId: programme.id }}
                      label="Publish"
                      icon="send"
                      variant="success"
                      size="sm"
                    />
                  )}
                  {programme.status !== "RETIRED" && (
                    <ActionButton
                      action={retireProgramme}
                      fields={{ programmeId: programme.id }}
                      label="Retire"
                      icon="archive"
                      variant="secondary"
                      size="sm"
                      confirm={`Retire "${programme.name}"? Students already enrolled keep their progress, but it drops off the catalogue.`}
                    />
                  )}
                </div>
              </div>
            ))
          )}
        </CardBody>
      </Card>
    </>
  );
}
