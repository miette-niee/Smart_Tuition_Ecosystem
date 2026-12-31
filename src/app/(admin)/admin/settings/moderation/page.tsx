import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getBannedWords } from "@/services/moderation/profanity";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { BannedWordsForm } from "../BannedWordsForm";

export default async function ModerationSettingsPage() {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const words = await getBannedWords();

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Settings", href: "/admin/settings" }, { label: "Auto-Moderation" }]} />
        }
        title="Auto-Moderation"
        description="Words a student can't post anywhere — messages, class group chat, announcement comments, and homework comments all get checked."
      />

      <Card>
        <CardHeader
          title="Banned Words"
          description="One per line, or comma-separated. Matching is case-insensitive and whole-word only."
        />
        <CardBody>
          <BannedWordsForm words={words} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="How Enforcement Escalates" />
        <CardBody>
          <ul className="flex flex-col gap-2 text-sm text-secondary">
            <li>A banned word is always replaced with random symbols before the post is saved.</li>
            <li>1st time: censored only, no warning.</li>
            <li>2nd time: censored, with a warning shown to the student.</li>
            <li>3rd time: censored, and the student is muted everywhere for 1 day.</li>
            <li>4th time and beyond: censored, and the student is muted everywhere for 1 week.</li>
          </ul>
        </CardBody>
      </Card>
    </>
  );
}
