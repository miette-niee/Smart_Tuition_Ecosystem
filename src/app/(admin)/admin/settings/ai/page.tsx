import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getDefaultAiModel } from "@/services/ai/access";
import { listAiAccessUsersPaged } from "@/services/queries/admin";
import { pageMeta, parseTableParams, type RawSearchParams } from "@/services/queries/table";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { AiDefaultModelForm } from "../AiDefaultModelForm";
import { AiAccessTable } from "./AiAccessTable";

export default async function AiSettingsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const sysAdmin = await requireRole(Role.SYSTEM_ADMIN);

  const raw = await searchParams;
  const params = parseTableParams(raw, { filterKeys: ["role", "status"] });

  const [model, { rows, total }] = await Promise.all([
    getDefaultAiModel(),
    listAiAccessUsersPaged(params),
  ]);

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Settings", href: "/admin/settings" }, { label: "AI" }]} />
        } title="AI" description="The default model every AI feature uses, and who can use one at all." />

      <Card>
        <CardHeader title="Default Model" />
        <CardBody>
          <AiDefaultModelForm model={model} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="AI Access"
          description="Block a specific person from using any AI feature, independent of their role."
        />
        <CardBody className="flex flex-col gap-4">
          <AiAccessTable rows={rows} meta={pageMeta(params, total)} currentUserId={sysAdmin.id} />
        </CardBody>
      </Card>
    </>
  );
}
