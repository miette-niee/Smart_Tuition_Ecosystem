import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId, getTutorThreads } from "@/services/queries/tutor";
import { getMyAdminThread, toAdminConversation } from "@/services/queries/adminMessages";
import { getMyPendingRequests } from "@/services/queries/pings";
import { PageHeader } from "@/components/ui/PageHeader";
import { LivePoll } from "@/components/feature/LivePoll";
import { MessagesPanel, type Conversation } from "@/components/feature/MessagesPanel";
import {
  classGroupMembers,
  getClassGroupThreads,
  getStartableClassGroups,
} from "@/services/queries/classGroups";
import { getCustomGroupThreads } from "@/services/queries/customGroups";
import { candidateClassesForTutor } from "@/services/messaging/customGroups";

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
    groupKind: "class" as const,
    runByViewer: group.runByViewer,
    postingLocked: group.postingLocked,
    silencedIsMe: group.silencedIsMe,
  }));
}

async function customGroupConversations(userId: string): Promise<Conversation[]> {
  const groups = await getCustomGroupThreads(userId);

  return groups.map((group) => ({
    id: group.id,
    threadId: group.id,
    otherName: group.name,
    subtitle: `Group · ${group.memberCount} ${group.memberCount === 1 ? "member" : "members"}`,
    studentId: "",
    tutorId: "",
    muted: group.muted,
    messages: group.messages,
    kind: "group" as const,
    groupKind: "custom" as const,
    groupCourseOfferingId: group.courseOfferingId ?? undefined,
    runByViewer: group.runByViewer,
    postingLocked: group.postingLocked,
    silencedIsMe: group.silencedIsMe,
    senderNames: Object.fromEntries([
      [group.ownerId, group.ownerName],
      ...group.members.map((member) => [member.id, member.name]),
    ]),
    groupInfo: {
      subject: null,
      schedule: null,
      room: null,
      tutorName: group.ownerName,
      students: group.members.map((member) => ({
        id: member.id,
        studentId: member.studentId,
        memberUserId: member.id,
        name: member.name,
        silenced: member.silenced,
      })),
      ownedByViewer: group.ownedByViewer,
    },
  }));
}

export default async function TutorMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ thread?: string }>;
}) {
  const { thread } = await searchParams;
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const [threads, adminThread, pingableRequests, startableGroups, candidateClasses] =
    await Promise.all([
      getTutorThreads(tutorId, user.id),
      getMyAdminThread(user.id),
      getMyPendingRequests(user),
      getStartableClassGroups(tutorId),
      candidateClassesForTutor(tutorId),
    ]);

  const conversations: Conversation[] = threads.map((thread) => ({
    id: thread.id,
    threadId: thread.id,
    otherName: thread.parent.user.name,
    subtitle: `About ${thread.student.user.name} · ${thread.student.gradeLevel.label}`,
    standard: thread.student.gradeLevel.label,
    studentId: thread.studentId,
    tutorId: thread.tutorId,
    muted: thread.mutedByTutor,
    messages: thread.messages,
  }));
  const [adminConversation, classGroups, customGroups] = await Promise.all([
    toAdminConversation(adminThread),
    classGroupConversations(user.id),
    customGroupConversations(user.id),
  ]);
  conversations.push(adminConversation, ...classGroups, ...customGroups);

  return (
    <>
      <LivePoll />
      <PageHeader
        title="Messages"
        description="Every parent who has started a conversation with you, your groups, and your own thread with admin."
      />

      <MessagesPanel
        conversations={conversations}
        currentUserId={user.id}
        now={new Date()}
        viewerRole="TUTOR"
        pingableRequests={pingableRequests}
        startableGroups={startableGroups}
        candidateClasses={candidateClasses}
        initialThreadId={thread ?? null}
      />
    </>
  );
}
