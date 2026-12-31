"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BellOff,
  Check,
  CheckCheck,
  ChevronDown,
  EllipsisVertical,
  Mic,
  MicOff,
  MessagesSquare,
  Pencil,
  Pin,
  PinOff,
  Search,
  Trash2,
  UsersRound,
  X,
} from "lucide-react";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { FilterButton } from "@/components/ui/FilterButton";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { chatDayDividerLabel, formatDateTime, formatTime12h, requestTone } from "@/lib/format";
import { FILL_REMAINING_CLASSES } from "@/components/layout/fillRemaining";
import { AttachmentTiles } from "@/components/feature/AttachmentTiles";
import {
  deleteMessage,
  markThreadRead,
  markThreadUnread,
  toggleThreadMute,
  togglePinMessage,
} from "@/services/actions/messages";
import { openClassGroup } from "@/services/actions/classGroups";
import {
  addStudentsToCustomGroup,
  removeStudentFromCustomGroup,
  startCustomGroup,
} from "@/services/actions/customGroups";
import {
  setGroupPostingLocked,
  setStudentSilenced,
} from "@/services/actions/groupModeration";
import {
  deleteAdminMessage,
  markAdminThreadRead,
  markAdminThreadUnread,
  toggleAdminThreadMute,
} from "@/services/actions/adminMessages";
import type { PingableRequest, ResolvedPing } from "@/services/queries/pings";
import { cn } from "@/lib/cn";
import { typingLabel, useTypingChannel } from "@/lib/useTypingChannel";
import { MessageComposer } from "./MessageComposer";
import { MuteToggleButton } from "./MuteToggleButton";
import { ReadStateButton } from "./ReadStateButton";

export interface MessageAttachmentData {
  id: string;
  url: string;
  fileName: string;
  sizeBytes: number;
}

export interface ConversationMessage {
  id: string;
  senderId: string;
  body: string;
  attachments: MessageAttachmentData[];
  deliveredAt: Date | null;
  readAt: Date | null;
  unreadByViewer: boolean;
  editedAt: Date | null;
  deletedAt: Date | null;
  pinnedByMe: boolean;
  createdAt: Date;
  pings: ResolvedPing[];
  system?: boolean;
}

const PING_STATUS_LABEL: Record<ResolvedPing["status"], string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export function PingCard({ ping, href }: { ping: ResolvedPing; href?: string }) {
  const content = (
    <>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-primary">{ping.typeLabel}</p>
        <p className="truncate text-xs text-secondary">{ping.label}</p>
      </div>
      <Badge tone={requestTone[ping.status]}>{PING_STATUS_LABEL[ping.status]}</Badge>
    </>
  );
  if (href) {
    return (
      <Link
        href={href}
        className="mb-1 flex items-center justify-between gap-2 rounded-lg border border-border bg-bg px-2.5 py-2 hover:border-secondary"
      >
        {content}
      </Link>
    );
  }
  return (
    <div className="mb-1 flex items-center justify-between gap-2 rounded-lg border border-border bg-bg px-2.5 py-2">
      {content}
    </div>
  );
}

export interface StartableGroupOption {
  courseOfferingId: string;
  name: string;
  studentCount: number;
}

export interface ClassGroupInfo {
  subject: string | null;
  schedule: string | null;
  room: string | null;
  tutorName: string;
  students: {
    id: string;
    studentId?: string | null;
    memberUserId?: string;
    name: string;
    silenced?: boolean;
  }[];
  ownedByViewer?: boolean;
}

export interface GroupCandidateOption {
  userId: string;
  name: string;
  standard: string;
}

export interface CandidateClassOption {
  courseOfferingId: string;
  name: string;
  students: GroupCandidateOption[];
}

export interface Conversation {
  id: string;
  threadId: string | null;
  otherName: string;
  subtitle: string;
  standard?: string;
  studentId: string;
  tutorId: string;
  muted: boolean;
  messages: ConversationMessage[];
  kind?: "admin" | "group";
  groupKind?: "class" | "custom";
  groupCourseOfferingId?: string;
  runByViewer?: boolean;
  postingLocked?: boolean;
  silencedIsMe?: boolean;
  senderNames?: Record<string, string>;
  groupInfo?: ClassGroupInfo;
}

export const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

const FILE_PREVIEW_COUNT = 3;

const MESSAGE_SEARCH_MIN_LENGTH = 3;

export function highlightMatch(text: string, needle: string): ReactNode[] {
  const query = needle.trim();
  if (!query) return [text];
  const pattern = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig");
  return text
    .split(pattern)
    .filter((part) => part !== "")
    .map((part, index) =>
      part.toLowerCase() === query.toLowerCase() ? (
        <strong key={index} className="font-semibold text-primary">
          {part}
        </strong>
      ) : (
        <span key={index}>{part}</span>
      ),
    );
}

export function renderFormattedText(text: string): ReactNode[] {
  const pattern = /(\*[^*\n]+\*|_[^_\n]+_)/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const token = match[0];
    const inner = token.slice(1, -1);
    nodes.push(token.startsWith("*") ? <strong key={key++}>{inner}</strong> : <em key={key++}>{inner}</em>);
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

export function stripFormatting(text: string): string {
  return text.replace(/\*([^*\n]+)\*/g, "$1").replace(/_([^_\n]+)_/g, "$1");
}

export function ReadTicks({ message }: { message: { readAt: Date | null; deliveredAt: Date | null } }) {
  if (message.readAt) {
    return <CheckCheck className="h-3.5 w-3.5 shrink-0 text-blue-500" aria-label="Read" />;
  }
  if (message.deliveredAt) {
    return <CheckCheck className="h-3.5 w-3.5 shrink-0" aria-label="Delivered" />;
  }
  return <Check className="h-3.5 w-3.5 shrink-0" aria-label="Sent" />;
}

const READ_FILTER_OPTIONS = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "read", label: "Read" },
];

export function MessagesPanel({
  conversations,
  currentUserId,
  now,
  viewerRole,
  showStandardFilter = true,
  pingableRequests = [],
  startableGroups = [],
  candidateClasses = [],
  initialThreadId = null,
}: {
  conversations: Conversation[];
  currentUserId: string;
  now: Date;
  viewerRole: "TUTOR" | "PARENT" | "STUDENT";
  showStandardFilter?: boolean;
  pingableRequests?: PingableRequest[];
  startableGroups?: StartableGroupOption[];
  candidateClasses?: CandidateClassOption[];
  initialThreadId?: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(initialThreadId);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customClassId, setCustomClassId] = useState("");
  const [customMembers, setCustomMembers] = useState<string[]>([]);
  const [addMembersOpen, setAddMembersOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [showAllFiles, setShowAllFiles] = useState(false);
  const [messageQuery, setMessageQuery] = useState("");
  const [markedUnreadId, setMarkedUnreadId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
  const [standard, setStandard] = useState("");
  const [editingMessage, setEditingMessage] = useState<ConversationMessage | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [jumpedToId, setJumpedToId] = useState<string | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [hasNewBelow, setHasNewBelow] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevSelectedIdRef = useRef(selectedId);

  const sharedFiles = useMemo(() => {
    if (!selectedId) return [];
    const conversation = conversations.find((item) => item.id === selectedId);
    if (!conversation) return [];
    return conversation.messages
      .filter((message) => !message.deletedAt)
      .flatMap((message) =>
        message.attachments.map((attachment) => ({
          attachment,
          senderName:
            message.senderId === currentUserId
              ? "You"
              : (conversation.senderNames?.[message.senderId] ?? conversation.otherName),
          createdAt: message.createdAt,
        })),
      )
      .reverse();
  }, [conversations, selectedId, currentUserId]);

  const unreadCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const conversation of conversations) {
      const count = conversation.messages.filter((m) => m.unreadByViewer).length;
      counts.set(conversation.id, count);
    }
    return counts;
  }, [conversations]);

  const standardOptions = useMemo(() => {
    if (!showStandardFilter) return [];
    const unique = Array.from(
      new Set(conversations.map((c) => c.standard).filter((v): v is string => Boolean(v))),
    ).sort();
    return unique.map((label) => ({ value: label, label }));
  }, [conversations, showStandardFilter]);

  const totalUnread = Array.from(unreadCounts.values()).reduce((a, b) => a + b, 0);
  const readFilterOptions = useMemo(
    () =>
      READ_FILTER_OPTIONS.map((option) =>
        option.value === "unread" && totalUnread > 0
          ? { ...option, label: `Unread (${totalUnread})` }
          : option,
      ),
    [totalUnread],
  );

  const activeFilterCount = (readFilter !== "all" ? 1 : 0) + (standard ? 1 : 0);

  const visibleConversations = useMemo(() => {
    return conversations
      .filter((conversation) => {
        const unread = unreadCounts.get(conversation.id) ?? 0;
        if (readFilter === "unread") return unread > 0;
        if (readFilter === "read") return unread === 0 && conversation.messages.length > 0;
        return true;
      })
      .filter((conversation) => !standard || conversation.standard === standard)
      .filter((conversation) => {
        const needle = search.trim().toLowerCase();
        if (!needle) return true;
        if (conversation.otherName.toLowerCase().includes(needle)) return true;
        return conversation.messages.some(
          (message) =>
            !message.deletedAt && stripFormatting(message.body).toLowerCase().includes(needle),
        );
      })
      .sort((a, b) => {
        const aLast = a.messages.at(-1)?.createdAt ?? new Date(0);
        const bLast = b.messages.at(-1)?.createdAt ?? new Date(0);
        return bLast.getTime() - aLast.getTime();
      });
  }, [conversations, readFilter, standard, search, unreadCounts]);

  const selected = conversations.find((c) => c.id === selectedId) ?? null;
  const { typists, notifyTyping } = useTypingChannel(
    selected && selected.kind !== "admin" ? selected.id : null,
  );

  const showsAsUnread = Boolean(
    selected &&
      (markedUnreadId === selected.id || (unreadCounts.get(selected.id) ?? 0) > 0),
  );
  const runsGroup = Boolean(selected?.kind === "group" && selected.runByViewer);
  const iAmSilenced = Boolean(selected?.silencedIsMe);
  const postingLocked = Boolean(selected?.postingLocked);
  const canPost = runsGroup || (!iAmSilenced && !postingLocked);

  const ownsCustomGroup = Boolean(
    selected?.groupKind === "custom" && selected.groupInfo?.ownedByViewer,
  );
  const selectedClassStudents = useMemo(
    () =>
      candidateClasses.find((option) => option.courseOfferingId === customClassId)?.students ?? [],
    [candidateClasses, customClassId],
  );
  const addableCandidates = useMemo(() => {
    if (!ownsCustomGroup || !selected?.groupInfo) return [];
    const source = candidateClasses.find(
      (option) => option.courseOfferingId === selected.groupCourseOfferingId,
    );
    if (!source) return [];
    const present = new Set(selected.groupInfo.students.map((student) => student.id));
    return source.students.filter((candidate) => !present.has(candidate.userId));
  }, [ownsCustomGroup, selected, candidateClasses]);
  const trimmedMessageQuery = messageQuery.trim();
  const messageResults = useMemo(() => {
    if (!selected || trimmedMessageQuery.length < MESSAGE_SEARCH_MIN_LENGTH) return [];
    const needle = trimmedMessageQuery.toLowerCase();
    return selected.messages
      .filter(
        (message) =>
          !message.deletedAt && stripFormatting(message.body).toLowerCase().includes(needle),
      )
      .reverse();
  }, [selected, trimmedMessageQuery]);

  const pinnedMessages = useMemo(
    () => (selected ? selected.messages.filter((m) => m.pinnedByMe && !m.deletedAt) : []),
    [selected],
  );

  useEffect(() => {
    if (!selected?.threadId) return;
    if (markedUnreadId === selected.id) return;
    const markRead = selected.kind === "admin" ? markAdminThreadRead : markThreadRead;
    markRead(selected.threadId)
      .then(() => router.refresh())
      .catch(() => toast("Could not update read status.", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.threadId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const switchedConversation = prevSelectedIdRef.current !== selectedId;
    prevSelectedIdRef.current = selectedId;

    const messages = selected?.messages ?? [];
    const lastMessage = messages[messages.length - 1];
    const lastIsMine = lastMessage?.senderId === currentUserId;

    if (switchedConversation || atBottom || lastIsMine) {
      el.scrollTo({ top: el.scrollHeight, behavior: switchedConversation ? "auto" : "smooth" });
      setAtBottom(true);
      setHasNewBelow(false);
    } else {
      setHasNewBelow(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, selected?.messages.length]);

  function handleMessageScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setAtBottom(nearBottom);
    if (nearBottom) setHasNewBelow(false);
  }

  function jumpToBottom() {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setAtBottom(true);
    setHasNewBelow(false);
  }

  function selectConversation(id: string | null) {
    setMarkedUnreadId(null);
    setInfoOpen(false);
    setShowAllFiles(false);
    setMessageQuery("");
    setEditingMessage(null);
    setSelectedId(id);
  }

  function startEdit(message: ConversationMessage) {
    setOpenMenuId(null);
    setEditingMessage(message);
  }

  async function confirmDelete() {
    const messageId = confirmDeleteId;
    setConfirmDeleteId(null);
    if (!messageId) return;
    const remove = selected?.kind === "admin" ? deleteAdminMessage : deleteMessage;
    const result = await remove(messageId);
    if (!result.ok) toast(result.error, "error");
    router.refresh();
  }

  async function togglePin(messageId: string) {
    setOpenMenuId(null);
    try {
      await togglePinMessage(messageId);
      router.refresh();
    } catch {
      toast("Could not update that pin.", "error");
    }
  }

  function jumpToMessage(messageId: string) {
    setInfoOpen(false);
    setMessageQuery("");
    document.getElementById(`msg-${messageId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setJumpedToId(null);
    requestAnimationFrame(() => setJumpedToId(messageId));
    window.setTimeout(() => {
      setJumpedToId((current) => (current === messageId ? null : current));
    }, 1000);
  }

  async function safeToggleMute() {
    if (!selected?.threadId) return;
    try {
      if (selected.kind === "admin") await toggleAdminThreadMute(selected.threadId);
      else await toggleThreadMute(selected.threadId);
      router.refresh();
    } catch {
      toast("Could not update mute for this conversation.", "error");
    }
  }

  async function toggleReadState() {
    if (!selected?.threadId) return;
    const isAdminThread = selected.kind === "admin";
    try {
      if (showsAsUnread) {
        setMarkedUnreadId(null);
        if (isAdminThread) await markAdminThreadRead(selected.threadId);
        else await markThreadRead(selected.threadId);
      } else {
        setMarkedUnreadId(selected.id);
        if (isAdminThread) await markAdminThreadUnread(selected.threadId);
        else await markThreadUnread(selected.threadId);
      }
      router.refresh();
    } catch {
      setMarkedUnreadId(null);
      toast("Could not update read status.", "error");
    }
  }

  return (
    <div
      className={cn(FILL_REMAINING_CLASSES, "flex min-h-[28rem] overflow-hidden rounded-lg border border-border")}
    >
      <aside
        className={cn(
          "flex w-full flex-col border-r border-border md:w-80",
          selected && "hidden md:flex",
        )}
      >
        <div className="flex h-14 items-center justify-between gap-1 border-b border-border bg-header px-3">
          <p className="text-sm font-medium text-primary">Conversations</p>
          <span className="flex items-center gap-1">
            {(startableGroups.length > 0 || candidateClasses.length > 0) && (
              <button
                type="button"
                onClick={() => setNewGroupOpen(true)}
                aria-label="Start a group"
                title="Start a group"
                className="flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary"
              >
                <UsersRound className="h-4 w-4" aria-hidden />
              </button>
            )}
            <FilterButton onClick={() => setFilterOpen(true)} activeCount={activeFilterCount} />
          </span>
        </div>

        <div className="relative p-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-5 h-3.5 w-3.5 -translate-y-1/2 text-secondary"
            aria-hidden
          />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search conversations"
            aria-label="Search conversations"
            className="h-11 w-full rounded-full border border-border bg-field pr-8 pl-8 text-sm text-primary placeholder:text-secondary focus:border-secondary focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-4 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-secondary hover:text-primary"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {visibleConversations.length === 0 ? (
            <p className="p-4 text-sm text-secondary">No conversations match.</p>
          ) : (
            visibleConversations.map((conversation) => {
              const last = conversation.messages.at(-1);
              const unread = unreadCounts.get(conversation.id) ?? 0;
              const needle = search.trim();
              const matched = needle
                ? conversation.messages.find(
                    (message) =>
                      !message.deletedAt &&
                      stripFormatting(message.body).toLowerCase().includes(needle.toLowerCase()),
                  )
                : undefined;
              return (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => selectConversation(conversation.id)}
                  className={cn(
                    "flex w-full items-start gap-3 p-3 text-left hover:bg-surface",
                    selectedId === conversation.id && "bg-surface",
                  )}
                >
                  <Avatar name={conversation.otherName} className="h-10 w-10 text-sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-primary">
                        <span className="min-w-0 truncate">
                          {highlightMatch(conversation.otherName, needle)}
                        </span>
                        {conversation.muted && (
                          <BellOff className="h-3.5 w-3.5 shrink-0 text-secondary" aria-label="Muted" />
                        )}
                      </span>
                      {last && (
                        <span className="shrink-0 text-xs text-secondary">
                          {formatTime12h(last.createdAt)}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-secondary">
                        {matched
                          ? highlightMatch(stripFormatting(matched.body), needle)
                          : last
                            ? last.deletedAt
                              ? "This message was deleted"
                              : stripFormatting(last.body) ||
                                (last.attachments.length > 1
                                  ? `Sent ${last.attachments.length} attachments`
                                  : "Sent an attachment")
                            : "No messages yet"}
                      </span>
                      {unread > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-success px-1 text-[10px] font-semibold text-on-fill">
                          {unread}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>

      <section
        className={cn(
          "flex min-w-0 flex-1 flex-col",
          !selected && "hidden md:flex",
          infoOpen && "hidden lg:flex",
        )}
      >
        {!selected ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-secondary">
            <MessagesSquare className="h-10 w-10" aria-hidden />
            <p className="text-sm">Select a conversation to start messaging.</p>
          </div>
        ) : (
          <>
            <header className="flex h-14 items-center gap-3 border-b border-border bg-header px-3">
              <button
                type="button"
                onClick={() => selectConversation(null)}
                aria-label="Back to conversations"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-surface md:hidden"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </button>
              <Avatar name={selected.otherName} className="h-10 w-10 text-sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-primary">{selected.otherName}</p>
                <p className="truncate text-xs text-secondary">{selected.subtitle}</p>
              </div>

              {selected.threadId && (
                <ReadStateButton unread={showsAsUnread} onToggle={toggleReadState} />
              )}
              {(selected.kind === "admin" ||
                selected.kind === "group" ||
                viewerRole === "TUTOR") &&
                selected.threadId && (
                <MuteToggleButton muted={selected.muted} onToggle={safeToggleMute} />
              )}

              <button
                type="button"
                onClick={() => setInfoOpen((open) => !open)}
                aria-label={selected.kind === "group" ? "Group information" : "Chat Information"}
                title={selected.kind === "group" ? "Group information" : "Chat Information"}
                aria-expanded={infoOpen}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary"
              >
                <EllipsisVertical className="h-4 w-4" aria-hidden />
              </button>
            </header>

            <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
            <div ref={scrollRef} onScroll={handleMessageScroll} className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
              {selected.messages.length === 0 ? (
                <p className="m-auto max-w-xs text-center text-sm text-secondary">
                  {selected.kind === "group"
                    ? `Nothing here yet. Send the first message to ${selected.otherName}.`
                    : `Send a message to start the conversation with ${selected.otherName}.`}
                </p>
              ) : (
                selected.messages.map((message, index) => {
                  const previous = selected.messages[index - 1];
                  const showDivider =
                    !previous ||
                    chatDayDividerLabel(previous.createdAt) !== chatDayDividerLabel(message.createdAt);
                  const senderChanged = !previous || previous.senderId !== message.senderId;
                  const mine = message.senderId === currentUserId;
                  const withinEditWindow = now.getTime() - message.createdAt.getTime() < EDIT_WINDOW_MS;
                  const showMenu =
                    !message.system &&
                    !message.deletedAt &&
                    (selected.kind !== "admin" || (mine && withinEditWindow));
                  const senderName = selected.senderNames?.[message.senderId];

                  const menuButton = (
                    <div className="relative shrink-0 self-end opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => setOpenMenuId((current) => (current === message.id ? null : message.id))}
                        aria-label="Message actions"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary"
                      >
                        <EllipsisVertical className="h-4 w-4" aria-hidden />
                      </button>
                      {openMenuId === message.id && (
                        <div
                          className={cn(
                            "absolute bottom-full z-10 mb-1 flex flex-col overflow-hidden rounded-lg border border-border bg-bg shadow-sm",
                            mine ? "right-0" : "left-0",
                          )}
                        >
                          {selected.kind !== "admin" && (
                            <button
                              type="button"
                              onClick={() => togglePin(message.id)}
                              className="flex items-center gap-2 px-3 py-2 text-left text-xs text-primary whitespace-nowrap hover:bg-surface"
                            >
                              {message.pinnedByMe ? (
                                <PinOff className="h-3.5 w-3.5 shrink-0" aria-hidden />
                              ) : (
                                <Pin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                              )}
                              {message.pinnedByMe ? "Unpin" : "Pin"}
                            </button>
                          )}
                          {mine && withinEditWindow && (
                            <>
                              <button
                                type="button"
                                onClick={() => startEdit(message)}
                                className="flex items-center gap-2 px-3 py-2 text-left text-xs text-primary whitespace-nowrap hover:bg-surface"
                              >
                                <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmDeleteId(message.id);
                                }}
                                className="flex items-center gap-2 px-3 py-2 text-left text-xs text-error whitespace-nowrap hover:bg-error/10"
                              >
                                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );

                  return (
                    <div key={message.id} id={`msg-${message.id}`} className="flex min-w-0 flex-col">
                      {showDivider && (
                        <div className="mb-3 flex justify-center">
                          <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-secondary">
                            {chatDayDividerLabel(message.createdAt)}
                          </span>
                        </div>
                      )}
                      {message.system ? (
                        <p className="my-1 text-center text-xs text-secondary">{message.body}</p>
                      ) : (
                      <div
                        className={cn(
                          "group flex min-w-0 flex-col",
                          !showDivider && senderChanged && "mt-3",
                        )}
                      >
                        {selected.kind === "group" && !mine && senderChanged && senderName && (
                          <span className="mb-0.5 ml-1 text-xs font-medium text-secondary">
                            {senderName}
                          </span>
                        )}
                        <div
                          className={cn(
                            "flex min-w-0 items-end gap-1",
                            mine ? "justify-end" : "justify-start",
                          )}
                        >
                        {mine && showMenu && menuButton}

                        <div
                          className={cn(
                            "min-w-0 max-w-[50%] rounded-lg px-3 py-2",
                            message.deletedAt
                              ? "border border-border bg-surface text-secondary italic"
                              : mine
                                ? "border border-success/30 bg-bubble-own text-primary"
                                : "bg-surface text-primary",
                            jumpedToId === message.id && "border-2 border-secondary message-jump-flash",
                          )}
                        >
                          {message.pinnedByMe && !message.deletedAt && (
                            <div className="mb-1 flex items-center gap-1 text-[10px] text-secondary">
                              <Pin className="h-3 w-3 shrink-0" aria-hidden />
                              Pinned
                            </div>
                          )}
                          {message.deletedAt ? (
                            <p className="text-sm">This message was deleted</p>
                          ) : (
                            <>
                              {message.pings.map((ping) => (
                                <PingCard key={`${ping.type}:${ping.id}`} ping={ping} />
                              ))}
                              {message.attachments.length > 0 && (
                                <div className="mb-1">
                                  <AttachmentTiles attachments={message.attachments} />
                                </div>
                              )}
                              {message.body && (
                                <p className="text-sm whitespace-pre-wrap break-words">
                                  {renderFormattedText(message.body)}
                                </p>
                              )}
                              <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-secondary">
                                {message.editedAt && <span>(edited)</span>}
                                {formatTime12h(message.createdAt)}
                                {mine && <ReadTicks message={message} />}
                              </div>
                            </>
                          )}
                        </div>

                        {!mine && showMenu && menuButton}
                        </div>
                      </div>
                      )}
                    </div>
                  );
                })
              )}

              {typists.length > 0 && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-1.5 rounded-2xl bg-surface px-3 py-2">
                    <span className="sr-only">{typingLabel(typists)}</span>
                    <span className="flex items-center gap-1" aria-hidden>
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary [animation-delay:-0.3s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary [animation-delay:-0.15s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary" />
                    </span>
                    <span className="text-xs text-secondary">{typingLabel(typists)}</span>
                  </div>
                </div>
              )}
            </div>

            {hasNewBelow && (
              <button
                type="button"
                onClick={jumpToBottom}
                aria-label="Jump to latest messages"
                className="absolute bottom-3 left-1/2 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-border bg-bg text-primary shadow-sm transition-colors hover:bg-surface"
              >
                <ChevronDown className="h-4 w-4" aria-hidden />
              </button>
            )}
            </div>

            <div className="border-t border-border">
              {!canPost ? (
                <div className="flex items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 py-3 text-sm text-secondary">
                  <MicOff className="h-4 w-4 shrink-0" aria-hidden />
                  {iAmSilenced
                    ? "You have been muted in this group."
                    : "Only the tutor can post in this group right now."}
                </div>
              ) : (
              <MessageComposer
                key={editingMessage?.id ?? "compose"}
                mode={
                  selected.kind === "admin"
                    ? "admin"
                    : selected.kind === "group"
                      ? "group"
                      : "family"
                }
                pingableRequests={pingableRequests}
                sentBeforeInThread={selected.messages.flatMap((m) => m.attachments)}
                threadId={selected.threadId ?? undefined}
                studentId={selected.studentId}
                tutorId={selected.tutorId}
                onTyping={notifyTyping}
                onSent={() => router.refresh()}
                editing={editingMessage ? { id: editingMessage.id } : null}
                initialBody={editingMessage?.body}
                initialAttachments={editingMessage?.attachments}
                onCancelEdit={() => setEditingMessage(null)}
                onEditSaved={() => {
                  setEditingMessage(null);
                  router.refresh();
                }}
              />
              )}
            </div>
          </>
        )}
      </section>

      {selected && infoOpen && (
        <aside className="flex w-full shrink-0 flex-col border-l border-border lg:w-80">
          <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-header px-3">
            <p className="truncate text-sm font-medium text-primary">
              {selected.kind === "group" ? "Group info" : "Chat Information"}
            </p>
            <button
              type="button"
              onClick={() => {
                setInfoOpen(false);
                setShowAllFiles(false);
                setMessageQuery("");
              }}
              aria-label="Close panel"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <div className="relative shrink-0 p-3">
            <Search
              className="pointer-events-none absolute top-1/2 left-6 h-3.5 w-3.5 -translate-y-1/2 text-secondary"
              aria-hidden
            />
            <input
              type="text"
              value={messageQuery}
              onChange={(event) => setMessageQuery(event.target.value)}
              placeholder="Search in this chat"
              aria-label="Search in this chat"
              className="h-9 w-full rounded-full border border-border bg-field pr-8 pl-8 text-sm text-primary placeholder:text-secondary focus:border-secondary focus:outline-none"
            />
            {messageQuery && (
              <button
                type="button"
                onClick={() => setMessageQuery("")}
                aria-label="Clear message search"
                className="absolute top-1/2 right-5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-secondary hover:text-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            )}
          </div>

          {trimmedMessageQuery.length > 0 ? (
            <div className="flex flex-1 flex-col overflow-y-auto px-4 pb-4">
              {trimmedMessageQuery.length < MESSAGE_SEARCH_MIN_LENGTH ? (
                <p className="text-sm text-secondary">
                  Type at least {MESSAGE_SEARCH_MIN_LENGTH} characters to search this chat.
                </p>
              ) : messageResults.length === 0 ? (
                <p className="text-sm text-secondary">
                  Nothing in this chat matches “{trimmedMessageQuery}”.
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {messageResults.map((message) => (
                    <li key={message.id}>
                      <button
                        type="button"
                        onClick={() => jumpToMessage(message.id)}
                        className="flex w-full flex-col gap-0.5 rounded-lg px-2 py-2 text-left hover:bg-surface"
                      >
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="min-w-0 truncate text-xs font-medium text-primary">
                            {message.senderId === currentUserId
                              ? "You"
                              : (selected.senderNames?.[message.senderId] ?? selected.otherName)}
                          </span>
                          <span className="shrink-0 text-[10px] text-secondary">
                            {formatDateTime(message.createdAt)}
                          </span>
                        </span>
                        <span className="line-clamp-2 text-sm text-secondary">
                          {highlightMatch(
                            stripFormatting(message.body) || "Attachment",
                            trimmedMessageQuery,
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
          <div className="flex flex-1 flex-col gap-7 overflow-y-auto p-4">
            {selected.kind === "group" && selected.groupInfo && (
              <>
                <div className="flex flex-col items-center gap-2 pt-2">
                  <Avatar name={selected.otherName} className="h-16 w-16 text-lg" />
                  <p className="text-center text-sm font-medium text-primary">
                    {selected.groupInfo.subject ?? selected.otherName}
                  </p>
                  <p className="text-center text-xs text-secondary">
                    {selected.groupInfo.schedule
                      ? `${selected.groupInfo.schedule}${selected.groupInfo.room ? ` · ${selected.groupInfo.room}` : ""}`
                      : `${selected.groupInfo.students.length + 1} members`}
                  </p>
                </div>

                {runsGroup && (
                  <form
                    className="-mb-2"
                    action={async (formData: FormData) => {
                      const result = await setGroupPostingLocked(null, formData);
                      if (!result.ok) {
                        toast(result.error, "error");
                        return;
                      }
                      router.refresh();
                    }}
                  >
                    <input type="hidden" name="conversationId" value={selected.id} />
                    <input type="hidden" name="locked" value={postingLocked ? "false" : "true"} />
                    <button
                      type="submit"
                      className={cn(
                        "flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium",
                        postingLocked
                          ? "border-error text-error hover:bg-surface"
                          : "border-border text-primary hover:bg-surface",
                      )}
                    >
                      {postingLocked ? (
                        <MicOff className="h-4 w-4 shrink-0" aria-hidden />
                      ) : (
                        <Mic className="h-4 w-4 shrink-0" aria-hidden />
                      )}
                      {postingLocked ? "Everyone is muted — unmute all" : "Mute all students"}
                    </button>
                  </form>
                )}

                <ul className="my-3 flex flex-col gap-3">
                  <li className="flex items-center gap-2">
                    <Avatar name={selected.groupInfo.tutorName} className="h-7 w-7 text-[10px]" />
                    <span className="min-w-0 flex-1 truncate text-sm text-primary">
                      {selected.groupInfo.tutorName}
                    </span>
                    <span className="shrink-0 text-xs text-secondary">Tutor</span>
                  </li>
                  {selected.groupInfo.students.map((student) => {
                    const profileId = student.studentId ?? student.id;
                    return (
                    <li key={student.id} className="flex items-center gap-2">
                      <Avatar name={student.name} className="h-7 w-7 text-[10px]" />
                      {viewerRole === "TUTOR" ? (
                        <Link
                          href={`/tutor/students/${profileId}`}
                          className="min-w-0 flex-1 truncate text-sm text-primary hover:underline"
                        >
                          {student.name}
                        </Link>
                      ) : (
                        <span className="min-w-0 flex-1 truncate text-sm text-primary">
                          {student.name}
                        </span>
                      )}
                      {runsGroup && student.memberUserId ? (
                        <form
                          action={async (formData: FormData) => {
                            const result = await setStudentSilenced(null, formData);
                            if (!result.ok) {
                              toast(result.error, "error");
                              return;
                            }
                            router.refresh();
                          }}
                        >
                          <input type="hidden" name="conversationId" value={selected.id} />
                          <input type="hidden" name="memberId" value={student.memberUserId} />
                          <input
                            type="hidden"
                            name="silenced"
                            value={student.silenced ? "false" : "true"}
                          />
                          <button
                            type="submit"
                            aria-label={`${student.silenced ? "Unmute" : "Mute"} ${student.name}`}
                            title={student.silenced ? "Unmute" : "Mute"}
                            className={cn(
                              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full hover:bg-surface",
                              student.silenced
                                ? "text-error"
                                : "text-secondary hover:text-primary",
                            )}
                          >
                            {student.silenced ? (
                              <MicOff className="h-3.5 w-3.5" aria-hidden />
                            ) : (
                              <Mic className="h-3.5 w-3.5" aria-hidden />
                            )}
                          </button>
                        </form>
                      ) : null}
                      {ownsCustomGroup ? (
                        <form
                          action={async (formData: FormData) => {
                            const result = await removeStudentFromCustomGroup(null, formData);
                            if (!result.ok) {
                              toast(result.error, "error");
                              return;
                            }
                            router.refresh();
                          }}
                        >
                          <input type="hidden" name="conversationId" value={selected.id} />
                          <input type="hidden" name="memberId" value={student.id} />
                          <button
                            type="submit"
                            aria-label={`Remove ${student.name}`}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-error"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        </form>
                      ) : runsGroup ? null : (
                        <span className="shrink-0 text-xs text-secondary">Student</span>
                      )}
                    </li>
                    );
                  })}
                </ul>

                {ownsCustomGroup && addableCandidates.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setAddMembersOpen((open) => !open)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      {addMembersOpen ? "Cancel" : "Add students"}
                    </button>
                    {addMembersOpen && (
                      <form
                        className="mt-3 flex flex-col gap-3"
                        action={async (formData: FormData) => {
                          const result = await addStudentsToCustomGroup(null, formData);
                          if (!result.ok) {
                            toast(result.error, "error");
                            return;
                          }
                          setAddMembersOpen(false);
                          router.refresh();
                        }}
                      >
                        <input type="hidden" name="conversationId" value={selected.id} />
                        <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto">
                          {addableCandidates.map((candidate) => (
                            <li key={candidate.userId}>
                              <label className="flex items-center gap-2 text-sm text-primary">
                                <input
                                  type="checkbox"
                                  name="memberIds"
                                  value={candidate.userId}
                                  className="h-4 w-4 accent-primary"
                                />
                                <span className="min-w-0 flex-1 truncate">{candidate.name}</span>
                                <span className="shrink-0 text-xs text-secondary">
                                  {candidate.standard}
                                </span>
                              </label>
                            </li>
                          ))}
                        </ul>
                        <Button type="submit" size="sm">
                          Add to Group
                        </Button>
                      </form>
                    )}
                  </div>
                )}
              </>
            )}

            {pinnedMessages.length > 0 && (
              <div>
                <p className="mb-3 text-xs font-medium tracking-wide text-secondary uppercase">
                  Pinned ({pinnedMessages.length})
                </p>
                <ul className="flex flex-col gap-1">
                  {pinnedMessages.map((message) => (
                    <li key={message.id}>
                      <button
                        type="button"
                        onClick={() => jumpToMessage(message.id)}
                        className="flex w-full items-baseline gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-surface"
                      >
                        <Pin className="h-3 w-3 shrink-0 translate-y-0.5 text-secondary" aria-hidden />
                        <span className="min-w-0 flex-1 truncate text-sm text-primary">
                          {stripFormatting(message.body) || "Attachment"}
                        </span>
                        <span className="shrink-0 text-[10px] text-secondary">
                          {formatTime12h(message.createdAt)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-xs font-medium tracking-wide text-secondary uppercase">
                  Media and files ({sharedFiles.length})
                </p>
                {sharedFiles.length > FILE_PREVIEW_COUNT && (
                  <button
                    type="button"
                    onClick={() => setShowAllFiles((open) => !open)}
                    className="shrink-0 text-xs font-medium text-primary hover:underline"
                  >
                    {showAllFiles ? "Show less" : "Show all"}
                  </button>
                )}
              </div>
              {sharedFiles.length === 0 ? (
                <p className="text-sm text-secondary">
                  {selected.kind === "group"
                    ? "Nothing shared in this group yet."
                    : "Nothing shared in this conversation yet."}
                </p>
              ) : (
                <ul className="grid grid-cols-3 gap-2">
                  {(showAllFiles ? sharedFiles : sharedFiles.slice(0, FILE_PREVIEW_COUNT)).map(
                    ({ attachment, senderName, createdAt }) => (
                      <li key={attachment.id} className="min-w-0">
                        <AttachmentTiles attachments={[attachment]} tileClassName="w-full" />
                        <p className="mt-1 truncate text-xs text-secondary">
                          {senderName} · {formatDateTime(createdAt)}
                        </p>
                      </li>
                    ),
                  )}
                </ul>
              )}
            </div>
          </div>
          )}
        </aside>
      )}

      <Modal
        open={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        title="Start a Group"
        description="A class group tracks enrolment automatically. A custom group holds the students you pick."
      >
        <p className="mb-3 text-xs font-medium tracking-wide text-secondary uppercase">
          Class groups
        </p>
        {startableGroups.length === 0 ? (
          <EmptyState
            title="Every Class Already Has a Group"
            description="Classes with Show classmates turned off are not listed — a group chat shows every member's name."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {startableGroups.map((option) => (
              <li key={option.courseOfferingId}>
                <form
                  action={async (formData: FormData) => {
                    const result = await openClassGroup(null, formData);
                    if (!result.ok) {
                      toast(result.error, "error");
                      return;
                    }
                    setNewGroupOpen(false);
                    router.refresh();
                  }}
                >
                  <input
                    type="hidden"
                    name="courseOfferingId"
                    value={option.courseOfferingId}
                  />
                  <button
                    type="submit"
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-border p-3 text-left transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-primary">
                        {option.name}
                      </span>
                      <span className="text-xs text-secondary">
                        {option.studentCount} student{option.studentCount === 1 ? "" : "s"}
                      </span>
                    </span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}

        {candidateClasses.length > 0 && (
          <form
            className="mt-6 flex flex-col gap-3 border-t border-border pt-5"
            action={async (formData: FormData) => {
              const result = await startCustomGroup(null, formData);
              if (!result.ok) {
                toast(result.error, "error");
                return;
              }
              setCustomName("");
              setCustomClassId("");
              setCustomMembers([]);
              setNewGroupOpen(false);
              router.refresh();
            }}
          >
            <p className="text-xs font-medium tracking-wide text-secondary uppercase">
              Custom group
            </p>
            <Select
              label="Class"
              name="courseOfferingId"
              value={customClassId}
              onChange={(event) => {
                setCustomClassId(event.target.value);
                setCustomMembers([]);
              }}
              options={candidateClasses.map((option) => ({
                value: option.courseOfferingId,
                label: option.name,
              }))}
              placeholder="Choose a class"
            />
            <Input
              label="Group Name"
              name="name"
              value={customName}
              onChange={(event) => setCustomName(event.target.value)}
            />
            {selectedClassStudents.length > 0 && (
              <ul className="flex max-h-56 flex-col gap-2 overflow-y-auto">
                {selectedClassStudents.map((candidate) => (
                  <li key={candidate.userId}>
                    <label className="flex items-center gap-2 text-sm text-primary">
                      <input
                        type="checkbox"
                        name="memberIds"
                        value={candidate.userId}
                        checked={customMembers.includes(candidate.userId)}
                        onChange={(event) =>
                          setCustomMembers((current) =>
                            event.target.checked
                              ? [...current, candidate.userId]
                              : current.filter((id) => id !== candidate.userId),
                          )
                        }
                        className="h-4 w-4 accent-primary"
                      />
                      <span className="min-w-0 flex-1 truncate">{candidate.name}</span>
                      <span className="shrink-0 text-xs text-secondary">{candidate.standard}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <Button
              type="submit"
              disabled={
                customClassId === "" ||
                customName.trim().length === 0 ||
                customMembers.length === 0
              }
            >
              Create Group
            </Button>
          </form>
        )}
      </Modal>

      <Modal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Conversations"
        bodyClassName="min-h-[22rem]"
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setReadFilter("all");
                setStandard("");
              }}
              disabled={activeFilterCount === 0}
            >
              Reset
            </Button>
            <Button type="button" onClick={() => setFilterOpen(false)}>
              Done
            </Button>
          </>
        }
      >
        <Select
          label="Status"
          value={readFilter}
          options={readFilterOptions}
          onChange={(event) => setReadFilter(event.target.value as typeof readFilter)}
        />
        {showStandardFilter && (
          <Select
            label="Standard"
            value={standard}
            placeholder="All Standards"
            options={standardOptions}
            onChange={(event) => setStandard(event.target.value)}
          />
        )}
      </Modal>

      <Modal
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title="Delete This Message?"
        description={'This can’t be undone. The other side will see "This message was deleted" in its place.'}
        footer={
          <>
            <Button type="button" variant="ghostDanger" onClick={() => setConfirmDeleteId(null)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" icon={Trash2} onClick={confirmDelete}>
              Delete
            </Button>
          </>
        }
      />
    </div>
  );
}
