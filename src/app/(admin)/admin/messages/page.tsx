import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getAdminThreads } from "@/services/queries/adminMessages";
import { PageHeader } from "@/components/ui/PageHeader";
import { LivePoll } from "@/components/feature/LivePoll";
import { ROLE_LABEL } from "@/components/layout/nav";
import { AdminMessagesPanel, type AdminConversation } from "@/components/feature/AdminMessagesPanel";

export default async function AdminMessagesPage() {
  const user = await requireRole(Role.ADMIN);
  const threads = await getAdminThreads();

  const conversations: AdminConversation[] = threads.map((thread) => ({
    threadId: thread.id,
    otherName: thread.otherUser.name,
    otherRoleLabel: ROLE_LABEL[thread.otherUser.role],
    muted: thread.mutedByAdmin,
    messages: thread.messages,
  }));

  return (
    <>
      <LivePoll />
      <PageHeader
        title="Messages"
        description="Every tutor, parent and student who has messaged admin, or search to start a new conversation."
      />

      <AdminMessagesPanel conversations={conversations} currentUserId={user.id} now={new Date()} isAdmin />
    </>
  );
}
