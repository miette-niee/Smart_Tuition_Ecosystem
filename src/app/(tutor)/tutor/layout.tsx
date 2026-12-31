import { Role } from "@prisma/client";
import { AppShell } from "@/components/layout/AppShell";
import { requireRole } from "@/middleware/auth/guards";
import { readSidebarOrder } from "@/services/people/profile";
import { getNotifications } from "@/services/queries/common";
import { getUnreadMessageCount } from "@/services/conversations";
import { getHiddenNavHrefs } from "@/services/queries/roleNav";

export default async function TutorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(Role.TUTOR);
  const [notifications, sidebarOrder, unreadMessagesCount, hiddenNavHrefs] =
    await Promise.all([
      getNotifications(user),
      readSidebarOrder(user.id),
      getUnreadMessageCount(user.id, false),
      getHiddenNavHrefs(Role.TUTOR),
    ]);

  return (
    <AppShell
      role={Role.TUTOR}
      name={user.name}
      email={user.email}
      notifications={notifications}
      sidebarOrder={sidebarOrder}
      unreadMessagesCount={unreadMessagesCount}
      hiddenNavHrefs={hiddenNavHrefs}
    >
      {children}
    </AppShell>
  );
}
