"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BellOff,
  EllipsisVertical,
  MessagesSquare,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { FilterButton } from "@/components/ui/FilterButton";
import { Select } from "@/components/ui/Select";
import { Avatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import { chatDayDividerLabel, formatTime12h } from "@/lib/format";
import { FILL_REMAINING_CLASSES } from "@/components/layout/fillRemaining";
import { AttachmentTiles } from "@/components/feature/AttachmentTiles";
import { MuteToggleButton } from "@/components/feature/MuteToggleButton";
import { ReadStateButton } from "@/components/feature/ReadStateButton";
import {
  EDIT_WINDOW_MS,
  PingCard,
  ReadTicks,
  renderFormattedText,
  stripFormatting,
  type MessageAttachmentData,
} from "@/components/feature/MessagesPanel";
import {
  deleteAdminMessage,
  markAdminThreadRead,
  markAdminThreadUnread,
  searchUsersToMessage,
  startAdminConversation,
  toggleAdminThreadMute,
  type MessageableUser,
} from "@/services/actions/adminMessages";
import { pingAdminHref } from "@/services/pings";
import type { ResolvedPing } from "@/services/queries/pings";
import { cn } from "@/lib/cn";
import { AdminMessageComposer } from "./AdminMessageComposer";

export interface AdminConversationMessage {
  id: string;
  senderId: string;
  body: string;
  attachments: MessageAttachmentData[];
  deliveredAt: Date | null;
  readAt: Date | null;
  unreadByViewer: boolean;
  editedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  pings: ResolvedPing[];
}

export interface AdminConversation {
  threadId: string | null;
  otherName: string;
  otherRoleLabel: string;
  muted: boolean;
  messages: AdminConversationMessage[];
}

export function AdminMessagesPanel({
  conversations,
  currentUserId,
  now,
  isAdmin,
}: {
  conversations: AdminConversation[];
  currentUserId: string;
  now: Date;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const singleThread = !isAdmin;
  const [selectedIndex, setSelectedIndex] = useState<number | null>(singleThread ? 0 : null);
  const [readFilter, setReadFilter] = useState<"all" | "unread">("all");
  const [roleFilter, setRoleFilter] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [editingMessage, setEditingMessage] = useState<AdminConversationMessage | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<MessageableUser[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [pendingSelectThreadId, setPendingSelectThreadId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const unreadCounts = useMemo(() => {
    return conversations.map(
      (conversation) => conversation.messages.filter((m) => m.unreadByViewer).length,
    );
  }, [conversations]);

  const totalUnread = unreadCounts.reduce((a, b) => a + b, 0);

  const roleOptions = useMemo(() => {
    const unique = Array.from(new Set(conversations.map((c) => c.otherRoleLabel))).sort();
    return unique.map((label) => ({ value: label, label }));
  }, [conversations]);

  const readFilterOptions = useMemo(
    () =>
      [
        { value: "all", label: "All" },
        { value: "unread", label: totalUnread > 0 ? `Unread (${totalUnread})` : "Unread" },
      ],
    [totalUnread],
  );

  const activeFilterCount = (readFilter !== "all" ? 1 : 0) + (roleFilter ? 1 : 0);

  const orderedIndexes = useMemo(() => {
    return conversations
      .map((_, index) => index)
      .filter((index) => readFilter !== "unread" || unreadCounts[index] > 0)
      .filter((index) => !roleFilter || conversations[index].otherRoleLabel === roleFilter)
      .sort((a, b) => {
        const aLast = conversations[a].messages.at(-1)?.createdAt ?? new Date(0);
        const bLast = conversations[b].messages.at(-1)?.createdAt ?? new Date(0);
        return bLast.getTime() - aLast.getTime();
      });
  }, [conversations, readFilter, roleFilter, unreadCounts]);

  const selected = selectedIndex !== null ? conversations[selectedIndex] : null;
  const [markedUnreadId, setMarkedUnreadId] = useState<string | null>(null);
  const showsAsUnread = Boolean(
    selected?.threadId &&
      (markedUnreadId === selected.threadId ||
        (selectedIndex !== null && unreadCounts[selectedIndex] > 0)),
  );

  useEffect(() => {
    if (!selected?.threadId) return;
    markAdminThreadRead(selected.threadId)
      .then(() => router.refresh())
      .catch(() => toast("Could not update read status.", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.threadId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [selectedIndex, selected?.messages.length]);

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed.length < 2) return;
    const timeout = window.setTimeout(() => {
      setSearching(true);
      searchUsersToMessage(trimmed)
        .then(setSearchResults)
        .catch(() => toast("Could not search for people.", "error"))
        .finally(() => setSearching(false));
    }, 300);
    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const [conversationsForPendingSelect, setConversationsForPendingSelect] = useState(conversations);
  if (conversations !== conversationsForPendingSelect) {
    setConversationsForPendingSelect(conversations);
    if (pendingSelectThreadId) {
      const index = conversations.findIndex((c) => c.threadId === pendingSelectThreadId);
      if (index !== -1) {
        setSelectedIndex(index);
        setPendingSelectThreadId(null);
      }
    }
  }

  function selectConversation(index: number | null) {
    setEditingMessage(null);
    setSelectedIndex(index);
  }

  function clearSearch() {
    setSearch("");
    setSearchResults(null);
  }

  async function startConversationWith(person: MessageableUser) {
    if (person.threadId) {
      const index = conversations.findIndex((c) => c.threadId === person.threadId);
      if (index !== -1) selectConversation(index);
      clearSearch();
      return;
    }
    setStartingId(person.id);
    const result = await startAdminConversation(person.id);
    setStartingId(null);
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    setPendingSelectThreadId(result.threadId);
    clearSearch();
    router.refresh();
  }

  async function confirmDelete() {
    const messageId = confirmDeleteId;
    setConfirmDeleteId(null);
    if (!messageId) return;
    const result = await deleteAdminMessage(messageId);
    if (!result.ok) toast(result.error, "error");
    router.refresh();
  }

  async function safeToggleMute() {
    if (!selected?.threadId) return;
    try {
      await toggleAdminThreadMute(selected.threadId);
      router.refresh();
    } catch {
      toast("Could not update mute for this conversation.", "error");
    }
  }

  async function toggleReadState() {
    if (!selected?.threadId) return;
    const markingRead = showsAsUnread;
    setMarkedUnreadId(markingRead ? null : selected.threadId);
    try {
      if (markingRead) await markAdminThreadRead(selected.threadId);
      else await markAdminThreadUnread(selected.threadId);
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
      {!singleThread && (
        <aside
          className={cn(
            "flex w-full flex-col border-r border-border md:w-80",
            selected && "hidden md:flex",
          )}
        >
          <div className="flex h-14 items-center justify-between gap-2 border-b border-border bg-header px-3">
            <p className="text-sm font-medium text-primary">Conversations</p>
            <FilterButton onClick={() => setFilterOpen(true)} activeCount={activeFilterCount} />
          </div>

          <div className="relative border-b border-border p-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-5 h-3.5 w-3.5 -translate-y-1/2 text-secondary"
              aria-hidden
            />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search people to message"
              aria-label="Search people to message"
              className="h-9 w-full rounded-lg border border-border bg-field pr-8 pl-8 text-sm text-primary placeholder:text-secondary focus:border-secondary focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute top-1/2 right-4 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-secondary hover:text-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto">
            {search.trim().length >= 2 ? (
              searching ? (
                <p className="p-4 text-sm text-secondary">Searching…</p>
              ) : !searchResults || searchResults.length === 0 ? (
                <p className="p-4 text-sm text-secondary">No one matches &ldquo;{search.trim()}&rdquo;.</p>
              ) : (
                searchResults.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => startConversationWith(person)}
                    disabled={startingId === person.id}
                    className="flex w-full items-center gap-3 border-b border-border p-3 text-left hover:bg-surface disabled:opacity-60"
                  >
                    <Avatar name={person.name} className="h-10 w-10 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-primary">{person.name}</span>
                      <span className="block truncate text-xs text-secondary">{person.roleLabel}</span>
                    </span>
                    {startingId === person.id && (
                      <span className="shrink-0 text-xs text-secondary">Starting…</span>
                    )}
                  </button>
                ))
              )
            ) : orderedIndexes.length === 0 ? (
              <p className="p-4 text-sm text-secondary">
                {conversations.length === 0
                  ? "No conversations yet. Search above to message someone."
                  : "No conversations match."}
              </p>
            ) : (
              orderedIndexes.map((index) => {
                const conversation = conversations[index];
                const last = conversation.messages.at(-1);
                const unread = unreadCounts[index];
                return (
                  <button
                    key={conversation.threadId ?? index}
                    type="button"
                    onClick={() => selectConversation(index)}
                    className={cn(
                      "flex w-full items-start gap-3 border-b border-border p-3 text-left hover:bg-surface",
                      selectedIndex === index && "bg-surface",
                    )}
                  >
                    <Avatar name={conversation.otherName} className="h-10 w-10 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-primary">
                          <span className="min-w-0 truncate">{conversation.otherName}</span>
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
                          {conversation.otherRoleLabel}
                          {last &&
                            ` · ${
                              last.deletedAt
                                ? "This message was deleted"
                                : stripFormatting(last.body) ||
                                  (last.attachments.length > 1
                                    ? `Sent ${last.attachments.length} attachments`
                                    : "Sent an attachment")
                            }`}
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
      )}

      <section className={cn("flex min-w-0 flex-1 flex-col", !singleThread && !selected && "hidden md:flex")}>
        {!selected ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-secondary">
            <MessagesSquare className="h-10 w-10" aria-hidden />
            <p className="text-sm">Select a conversation to start messaging.</p>
          </div>
        ) : (
          <>
            <header className="flex h-14 items-center gap-3 border-b border-border bg-header px-3">
              {!singleThread && (
                <button
                  type="button"
                  onClick={() => selectConversation(null)}
                  aria-label="Back to conversations"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-surface md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                </button>
              )}
              <Avatar name={selected.otherName} className="h-10 w-10 text-sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-primary">{selected.otherName}</p>
                <p className="truncate text-xs text-secondary">{selected.otherRoleLabel}</p>
              </div>

              {selected.threadId && (
                <ReadStateButton unread={showsAsUnread} onToggle={toggleReadState} />
              )}
              {selected.threadId && (
                <MuteToggleButton muted={selected.muted} onToggle={safeToggleMute} />
              )}
            </header>

            <div ref={scrollRef} className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
              {selected.messages.length === 0 ? (
                <p className="m-auto max-w-xs text-center text-sm text-secondary">
                  Send a message to start the conversation with {selected.otherName}.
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
                  const showMenu = !message.deletedAt && mine && withinEditWindow;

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
                        <div className="absolute bottom-full right-0 z-10 mb-1 flex flex-col overflow-hidden rounded-lg border border-border bg-bg shadow-sm">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setEditingMessage(message);
                            }}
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
                        </div>
                      )}
                    </div>
                  );

                  return (
                    <div key={message.id} id={`admin-msg-${message.id}`} className="flex min-w-0 flex-col">
                      {showDivider && (
                        <div className="mb-3 flex justify-center">
                          <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-secondary">
                            {chatDayDividerLabel(message.createdAt)}
                          </span>
                        </div>
                      )}
                      <div
                        className={cn(
                          "group flex min-w-0 items-end gap-1",
                          !showDivider && senderChanged && "mt-3",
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
                          )}
                        >
                          {message.deletedAt ? (
                            <p className="text-sm">This message was deleted</p>
                          ) : (
                            <>
                              {message.pings.map((ping) => (
                                <PingCard
                                  key={`${ping.type}:${ping.id}`}
                                  ping={ping}
                                  href={isAdmin ? pingAdminHref(ping.type, ping.id) : undefined}
                                />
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
                  );
                })
              )}
            </div>

            <div className="border-t border-border">
              <AdminMessageComposer
                key={editingMessage?.id ?? "compose"}
                sentBeforeInThread={selected.messages.flatMap((m) => m.attachments)}
                threadId={selected.threadId ?? undefined}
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
            </div>
          </>
        )}
      </section>

      <Modal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Conversations"
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setReadFilter("all");
                setRoleFilter("");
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
        <Select
          label="Role"
          value={roleFilter}
          placeholder="All Roles"
          options={roleOptions}
          onChange={(event) => setRoleFilter(event.target.value)}
        />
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
