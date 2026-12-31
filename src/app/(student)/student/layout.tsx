import { Role } from "@prisma/client";
import { AppShell } from "@/components/layout/AppShell";
import { requireRole } from "@/middleware/auth/guards";
import { readSidebarOrder } from "@/services/people/profile";
import { getNotifications } from "@/services/queries/common";
import { prisma } from "@/models/db/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { signOutAction } from "@/services/actions/auth";
import { getUnreadMessageCount } from "@/services/conversations";
import { getHiddenNavHrefs } from "@/services/queries/roleNav";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(Role.STUDENT);

  const [profile, sidebarOrder] = await Promise.all([
    prisma.studentProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    }),
    readSidebarOrder(user.id),
  ]);

  if (!profile) {
    return (
      <AppShell role={Role.STUDENT} name={user.name} email={user.email} notifications={[]}>
        <PageHeader title="Account Not Ready" />
        <EmptyState
          title="Your Student Record Has Not Been Set Up Yet"
          description="The center still has to finish creating your profile. Your timetable, fees and attendance appear here once they have. Contact them if this has not changed in a day or two."
          action={
            <form action={signOutAction}>
              <Button type="submit" variant="secondary">
                Sign Out
              </Button>
            </form>
          }
        />
      </AppShell>
    );
  }

  const [notifications, unreadMessagesCount, hiddenNavHrefs] = await Promise.all([
    getNotifications(user),
    getUnreadMessageCount(user.id, false),
    getHiddenNavHrefs(Role.STUDENT),
  ]);

  return (
    <AppShell
      role={Role.STUDENT}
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
