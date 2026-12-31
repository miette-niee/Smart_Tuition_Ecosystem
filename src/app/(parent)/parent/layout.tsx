import { Role } from "@prisma/client";
import { AppShell } from "@/components/layout/AppShell";
import { requireRole } from "@/middleware/auth/guards";
import { getNotifications } from "@/services/queries/common";
import { getUnreadMessageCount } from "@/services/conversations";
import { getHiddenNavHrefs } from "@/services/queries/roleNav";

export default async function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(Role.PARENT);
  const [notifications, unreadMessagesCount, hiddenNavHrefs] = await Promise.all([
    getNotifications(user),
    getUnreadMessageCount(user.id, false),
    getHiddenNavHrefs(Role.PARENT),
  ]);

  return (
    <AppShell
      role={Role.PARENT}
      name={user.name}
      email={user.email}
      notifications={notifications}
      unreadMessagesCount={unreadMessagesCount}
      hiddenNavHrefs={hiddenNavHrefs}
    >
      {children}
    </AppShell>
  );
}
