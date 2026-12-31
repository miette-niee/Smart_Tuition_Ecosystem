import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { HighlightSettings } from "@/components/feature/HighlightSettings";

export default async function DriverHighlightSettingsPage() {
  const user = await requireRole(Role.DRIVER);
  return <HighlightSettings userId={user.id} settingsHref="/driver/settings" />;
}
