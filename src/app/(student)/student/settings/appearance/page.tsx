import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { HighlightSettings } from "@/components/feature/HighlightSettings";

export default async function StudentHighlightSettingsPage() {
  const user = await requireRole(Role.STUDENT);
  return <HighlightSettings userId={user.id} settingsHref="/student/settings" />;
}
