import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { GuardianForm } from "./GuardianForm";

const RETURN_TO = "/student/settings/profile";

export default async function AddGuardianPage() {
  await requireRole(Role.STUDENT);

  const relationshipTypes = await prisma.relationshipType.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, label: true },
  });

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            items={[
              { label: "Settings", href: "/student/settings" },
              { label: "Profile Information", href: RETURN_TO },
              { label: "Add Parent / Guardian" },
            ]}
          />
        }
        title="Add Parent / Guardian"
        description="Links an existing parent account to yours, or creates a new one pending admin approval."
      />

      <Card>
        <CardHeader title="Parent / Guardian Details" />
        <CardBody>
          <GuardianForm
            relationshipTypes={relationshipTypes.map((r) => ({ value: r.id, label: r.label }))}
            returnTo={RETURN_TO}
          />
        </CardBody>
      </Card>
    </>
  );
}
