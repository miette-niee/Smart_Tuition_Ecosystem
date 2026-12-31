import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { HighlightSettings } from "@/components/feature/HighlightSettings";

export default async function ParentHighlightSettingsPage() {
  const user = await requireRole(Role.PARENT);
  return <HighlightSettings userId={user.id} settingsHref="/parent/settings" />;
}
