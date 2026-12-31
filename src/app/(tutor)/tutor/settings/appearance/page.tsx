import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { HighlightSettings } from "@/components/feature/HighlightSettings";

export default async function TutorHighlightSettingsPage() {
  const user = await requireRole(Role.TUTOR);
  return <HighlightSettings userId={user.id} settingsHref="/tutor/settings" />;
}
