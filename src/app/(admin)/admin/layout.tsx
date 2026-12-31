import { Role } from "@prisma/client";
import { AppShell } from "@/components/layout/AppShell";
import { requireRole } from "@/middleware/auth/guards";
import { getNotifications } from "@/services/queries/common";
import { isAiBlocked } from "@/services/ai/access";
import { getUnreadMessageCount } from "@/services/conversations";
import { getHiddenNavHrefs } from "@/services/queries/roleNav";
import { readAiWidgetEnabled } from "@/services/people/profile";
import { getTodayStaffAttendance } from "@/services/queries/staffAttendance";
import { AiFloatingWidget } from "@/components/feature/AiFloatingWidget";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const [notifications, aiBlocked, unreadMessagesCount, hiddenNavHrefs, aiWidgetEnabled, todayAttendance] =
    await Promise.all([
      getNotifications(user),
      isAiBlocked(user.id),
      user.role === Role.ADMIN ? getUnreadMessageCount(user.id, true) : Promise.resolve(undefined),
      getHiddenNavHrefs(user.role),
      readAiWidgetEnabled(user.id),
      user.role === Role.ADMIN ? getTodayStaffAttendance(user.id) : Promise.resolve(undefined),
    ]);

  return (
    <>
      <AppShell
        role={user.role}
        name={user.name}
        email={user.email}
        notifications={notifications}
        hiddenNavHrefs={aiBlocked ? [...hiddenNavHrefs, "/admin/ai-assistant"] : hiddenNavHrefs}
        unreadMessagesCount={unreadMessagesCount}
        todayAttendance={todayAttendance}
      >
        {children}
      </AppShell>
      {aiWidgetEnabled && !aiBlocked && (
        <AiFloatingWidget userName={user.name} moneyTopicsBlocked={user.role === Role.SYSTEM_ADMIN} />
      )}
    </>
  );
}
