import { Role } from "@prisma/client";
import { AppShell } from "@/components/layout/AppShell";
import { requireRole } from "@/middleware/auth/guards";
import { getNotifications } from "@/services/queries/common";
import { getHiddenNavHrefs } from "@/services/queries/roleNav";

export default async function DriverLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(Role.DRIVER);
  const [notifications, hiddenNavHrefs] = await Promise.all([
    getNotifications(user),
    getHiddenNavHrefs(Role.DRIVER),
  ]);

  return (
    <AppShell
      role={Role.DRIVER}
      name={user.name}
      email={user.email}
      notifications={notifications}
      hiddenNavHrefs={hiddenNavHrefs}
    >
      {children}
    </AppShell>
  );
}
