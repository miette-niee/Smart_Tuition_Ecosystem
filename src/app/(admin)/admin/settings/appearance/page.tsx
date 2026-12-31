import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { HighlightSettings } from "@/components/feature/HighlightSettings";

export default async function AdminHighlightSettingsPage() {
  const user = await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  return <HighlightSettings userId={user.id} settingsHref="/admin/settings" />;
}
