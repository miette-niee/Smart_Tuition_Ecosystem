import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getChildThreads, resolveSelectedChild } from "@/services/queries/parent";
import { getMyAdminThread, toAdminConversation } from "@/services/queries/adminMessages";
import { getMyPendingRequests } from "@/services/queries/pings";
import { PageHeader } from "@/components/ui/PageHeader";
import { ChildSwitcher } from "@/components/feature/ChildSwitcher";
import { LivePoll } from "@/components/feature/LivePoll";
import { MessagesPanel, type Conversation } from "@/components/feature/MessagesPanel";
import {
  classGroupMembers,
  getClassGroupThreads,
} from "@/services/queries/classGroups";

async function classGroupConversations(userId: string): Promise<Conversation[]> {
  const groups = await getClassGroupThreads(userId);
  const memberLists = await Promise.all(
    groups.map((group) => classGroupMembers(group.id)),
  );

  return groups.map((group, index) => ({
    id: group.id,
    threadId: group.id,
    otherName: group.name,
    subtitle: `Class group · ${group.memberCount} ${group.memberCount === 1 ? "member" : "members"}`,
    studentId: "",
    tutorId: "",
    muted: group.muted,
    messages: group.messages,
    kind: "group" as const,
    senderNames: Object.fromEntries(
      memberLists[index].map((member) => [member.userId, member.user.name]),
    ),
    groupInfo: group.info ?? undefined,
  }));
}

export default async function ParentMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string }>;
}) {
  const user = await requireRole(Role.PARENT);
  const { child } = await searchParams;
  const [{ children, selected }, adminThread, pingableRequests] = await Promise.all([
    resolveSelectedChild(user.id, child),
    getMyAdminThread(user.id),
    getMyPendingRequests(user),
  ]);

  if (!selected) {
    return (
      <>
        <PageHeader title="Messages" description="Your own thread with admin — link a child to also message their tutors." />
        <MessagesPanel
          conversations={[await toAdminConversation(adminThread)]}
          currentUserId={user.id}
          now={new Date()}
          viewerRole="PARENT"
          showStandardFilter={false}
          pingableRequests={pingableRequests}
        />
      </>
    );
  }

  const { threads, tutors } = await getChildThreads(user.id, selected.studentId);
  const threadByTutor = new Map(threads.map((thread) => [thread.tutorId, thread]));

  const conversations: Conversation[] = tutors.map((tutor) => {
    const thread = threadByTutor.get(tutor.id);
    const subjects = Array.from(new Set(tutor.offerings.map((offering) => offering.subject.name)));
    return {
      id: thread?.id ?? `pending:${tutor.id}`,
      threadId: thread?.id ?? null,
      otherName: tutor.user.name,
      subtitle: subjects.join(", ") || "Tutor",
      studentId: selected.studentId,
      tutorId: tutor.id,
      muted: false,
      messages: thread?.messages ?? [],
    };
  });
  conversations.push(await toAdminConversation(adminThread));
  conversations.push(...(await classGroupConversations(user.id)));

  return (
    <>
      <LivePoll />
      <PageHeader
        title="Tutor Follow-up"
        description={`One thread per tutor teaching ${selected.name}, plus your own thread with admin.`}
      />

      <ChildSwitcher options={children} selectedId={selected.studentId} />

      <MessagesPanel
        conversations={conversations}
        currentUserId={user.id}
        now={new Date()}
        viewerRole="PARENT"
        showStandardFilter={false}
        pingableRequests={pingableRequests}
      />
    </>
  );
}
