"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { AttachmentTiles } from "@/components/feature/AttachmentTiles";
import { extensionOf, iconForExtension } from "@/components/feature/MaterialGrid";
import {
  Archive,
  ArchiveRestore,
  Bookmark,
  Calendar,
  CalendarClock,
  Clock,
  Pencil,
  Pin,
  Plus,
  Reply,
  Trash2,
  X,
  Check,
} from "lucide-react";
import { ActionForm, ActionButton } from "@/components/feature/ActionForm";
import { findDuplicateFiles } from "@/lib/attachment-duplicates";
import { DuplicateAttachmentModal } from "@/components/feature/DuplicateAttachmentModal";
import { EmptyState } from "@/components/ui/EmptyState";
import { EmojiPicker } from "@/components/ui/EmojiPicker";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DateTimePicker } from "@/components/ui/DateTimePicker";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/cn";
import { relativeDateLabel, relativeDateTimeLabel, toDatetimeLocalValue } from "@/lib/format";
import { checkPostAttachment } from "@/lib/uploads.client";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import {
  archiveClassAnnouncement,
  deleteClassAnnouncement,
  deleteClassAnnouncementComment,
  editClassAnnouncement,
  publishClassAnnouncement,
  reactToClassAnnouncementComment,
  togglePersonalAnnouncementPin,
  togglePinClassAnnouncement,
} from "@/services/actions/classStream";
import { ReactionPicker } from "./ReactionPicker";
import { CommentComposer } from "./CommentComposer";
import type { ClassStreamPost } from "@/services/queries/student";

function isEffectivelyArchived(post: { archivedAt: Date | null; autoArchiveAt: Date | null }): boolean {
  if (post.archivedAt) return true;
  if (post.autoArchiveAt && post.autoArchiveAt.getTime() <= Date.now()) return true;
  return false;
}

export function ClassStream({
  posts,
  isTutor,
  viewerUserId,
}: {
  posts: ClassStreamPost[];
  isTutor: boolean;
  viewerUserId: string;
}) {
  const searchParams = useSearchParams();
  const focusPostId = searchParams.get("post");
  const focusReplyName = searchParams.get("replyName");

  const [filter, setFilter] = useState<"active" | "draft" | "archived" | "all">(
    focusPostId ? "all" : "active",
  );

  const visiblePosts = !isTutor
    ? posts
    : posts.filter((post) => {
        if (filter === "all") return true;
        if (filter === "draft") return post.isDraft;
        if (filter === "archived") return isEffectivelyArchived(post);
        return !post.isDraft && !isEffectivelyArchived(post);
      });

  return (
    <div className="flex flex-col gap-4">
      {isTutor && posts.length > 0 && (
        <Select
          label="Show"
          value={filter}
          onChange={(event) => setFilter(event.target.value as typeof filter)}
          options={[
            { value: "active", label: "Active" },
            { value: "draft", label: "Drafts" },
            { value: "archived", label: "Archived" },
            { value: "all", label: "All" },
          ]}
          className="w-40"
        />
      )}

      {visiblePosts.length === 0 ? (
        isTutor && filter !== "active" ? (
          <EmptyState
            title="Nothing Matches Those Filters"
            description="Try a different search term, or clear the filters."
            action={
              <Button variant="secondary" onClick={() => setFilter("active")}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="Nothing Posted Yet"
            description="Your tutor's updates for this class will appear here."
          />
        )
      ) : (
        <ul className="flex flex-col gap-4">
          {visiblePosts.map((post) => (
            <StreamPost
              key={post.id}
              post={post}
              isTutor={isTutor}
              viewerUserId={viewerUserId}
              autoFocus={post.id === focusPostId}
              autoReplyName={post.id === focusPostId ? focusReplyName : null}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

type StreamComment = ClassStreamPost["comments"][number];

function findParentId(comments: StreamComment[], index: number): string | null {
  const body = comments[index].body ?? "";
  if (!body.startsWith("@")) return null;

  const earlierAuthors = [
    ...new Set(comments.slice(0, index).map((c) => c.authorName)),
  ].sort((a, b) => b.length - a.length);

  for (const name of earlierAuthors) {
    if (body === `@${name}` || body.startsWith(`@${name} `)) {
      for (let j = index - 1; j >= 0; j--) {
        if (comments[j].authorName === name) return comments[j].id;
      }
    }
  }
  return null;
}

function StreamPost({
  post,
  isTutor,
  viewerUserId,
  autoFocus = false,
  autoReplyName = null,
}: {
  post: ClassStreamPost;
  isTutor: boolean;
  viewerUserId: string;
  autoFocus?: boolean;
  autoReplyName?: string | null;
}) {
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(
    autoReplyName ? { id: "gradebook-focus", name: autoReplyName } : null,
  );
  const [editing, setEditing] = useState(false);
  const liRef = useRef<HTMLLIElement>(null);

  const [highlighted, setHighlighted] = useState(autoFocus);
  const commentCountOnArrival = useRef(post.comments.length);

  useEffect(() => {
    if (autoFocus) liRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (highlighted && post.comments.length > commentCountOnArrival.current) {
      setHighlighted(false);
    }
  }, [highlighted, post.comments.length]);

  const childrenOf = useMemo(() => {
    const map = new Map<string | null, StreamComment[]>();
    post.comments.forEach((comment, index) => {
      const parentId = findParentId(post.comments, index);
      const bucket = map.get(parentId) ?? [];
      bucket.push(comment);
      map.set(parentId, bucket);
    });
    return map;
  }, [post.comments]);

  function renderComment(comment: StreamComment, nested: boolean) {
    if (comment.deleted) {
      return (
        <div
          key={comment.id}
          className={nested ? "border-l-2 border-border pl-3" : undefined}
        >
          <p className="text-sm text-secondary italic">
            Comment by {comment.authorName} removed by {comment.deletedByName}.
          </p>
        </div>
      );
    }

    const canDelete = isTutor || comment.authorId === viewerUserId;

    return (
      <div
        key={comment.id}
        className={nested ? "border-l-2 border-border pl-3" : undefined}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <p className="truncate text-sm font-medium text-primary">
              {comment.authorName}
            </p>
            <p className="inline-flex shrink-0 items-center gap-1 text-xs text-secondary">
              <Clock className="h-3 w-3 shrink-0" aria-hidden />
              {relativeDateTimeLabel(comment.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <ReactionPicker
              tally={comment.reactionTally}
              myReaction={comment.myReaction}
              action={reactToClassAnnouncementComment}
              fields={{ commentId: comment.id }}
            />
            {canDelete && (
              <ActionButton
                action={deleteClassAnnouncementComment}
                fields={{ commentId: comment.id }}
                label={<Trash2 className="h-3.5 w-3.5" aria-hidden />}
                variant="ghost"
                size="sm"
                className="h-7 w-7 md:h-7 min-w-0 shrink-0 rounded-full p-0 text-secondary hover:text-error"
                confirm={
                  isTutor && comment.authorId !== viewerUserId
                    ? "Remove this comment? This is logged as a moderation action."
                    : "Remove your comment?"
                }
              />
            )}
          </div>
        </div>
        {comment.body && (
          <p className="mt-0.5 text-sm text-primary">{comment.body}</p>
        )}
        {comment.attachmentUrl && (
          <div className="mt-2 flex h-20 w-20 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface">
            <Image
              src={comment.attachmentUrl}
              alt=""
              width={160}
              height={160}
              className="h-full w-full object-cover"
              unoptimized
            />
          </div>
        )}
        <button
          type="button"
          onClick={() => setReplyTo({ id: comment.id, name: comment.authorName })}
          className="mt-2 flex items-center gap-1 text-xs text-secondary italic hover:text-primary"
        >
          <Reply className="h-3.5 w-3.5" aria-hidden />
          Reply
        </button>

        {(childrenOf.get(comment.id) ?? []).length > 0 && (
          <div className="mt-3 flex flex-col gap-3">
            {childrenOf.get(comment.id)!.map((child) => renderComment(child, true))}
          </div>
        )}
      </div>
    );
  }

  const images = post.attachments;

  return (
    <li
      ref={liRef}
      className={cn(
        "rounded-lg border p-4",
        highlighted ? "border-secondary" : "border-border",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <p className="flex min-w-0 items-center gap-1.5 truncate text-sm font-medium text-primary">
            {post.pinned && (
              <Pin className="h-3.5 w-3.5 shrink-0 fill-current text-error" aria-hidden />
            )}
            {!isTutor && post.personallyPinned && (
              <Bookmark
                className="h-3.5 w-3.5 shrink-0 fill-current text-error"
                aria-hidden
              />
            )}
            {post.authorName}
          </p>
          <p className="inline-flex shrink-0 items-center gap-1 text-xs text-secondary">
            <Clock className="h-3 w-3 shrink-0" aria-hidden />
            {relativeDateTimeLabel(post.createdAt)}
            {post.editedAt && " (edited)"}
          </p>
          {isTutor && post.isDraft && <Badge tone="neutral">Draft</Badge>}
          {isTutor && isEffectivelyArchived(post) && <Badge tone="neutral">Archived</Badge>}
          {post.scheduledAt && new Date(post.scheduledAt) > new Date() && (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-secondary">
              <Calendar className="h-3 w-3 shrink-0" aria-hidden />
              Scheduled for {relativeDateLabel(post.scheduledAt)}
            </span>
          )}
        </div>
        {isTutor && (
          <div className="flex items-center gap-1">
            <ActionButton
              action={togglePinClassAnnouncement}
              fields={{ announcementId: post.id }}
              label={<Pin className={cn("h-3.5 w-3.5", post.pinned && "fill-current")} aria-hidden />}
              variant="ghost"
              size="sm"
              className={cn(
                "h-7 w-7 md:h-7 min-w-0 shrink-0 rounded-full p-0",
                post.pinned ? "text-error" : "text-secondary hover:text-primary",
              )}
            />
            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label="Edit post"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden />
            </button>
            <ActionButton
              action={archiveClassAnnouncement}
              fields={{ announcementId: post.id }}
              label={
                isEffectivelyArchived(post) ? (
                  <ArchiveRestore className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <Archive className="h-3.5 w-3.5" aria-hidden />
                )
              }
              variant="ghost"
              size="sm"
              className={cn(
                "h-7 w-7 md:h-7 min-w-0 shrink-0 rounded-full p-0",
                isEffectivelyArchived(post)
                  ? "text-primary"
                  : "text-secondary hover:text-primary",
              )}
              confirm={
                isEffectivelyArchived(post) ? undefined : "Archive this post? Students will no longer see it."
              }
            />
            <ActionButton
              action={deleteClassAnnouncement}
              fields={{ announcementId: post.id }}
              label={<Trash2 className="h-3.5 w-3.5" aria-hidden />}
              variant="ghost"
              size="sm"
              className="h-7 w-7 md:h-7 min-w-0 shrink-0 rounded-full p-0 text-secondary hover:text-error"
              confirm="Delete this post and all its comments?"
            />
          </div>
        )}
        {!isTutor && (
          <ActionButton
            action={togglePersonalAnnouncementPin}
            fields={{ announcementId: post.id }}
            label={
              <Bookmark
                className={cn("h-3.5 w-3.5", post.personallyPinned && "fill-current")}
                aria-hidden
              />
            }
            variant="ghost"
            size="sm"
            className={cn(
              "h-7 w-7 min-w-0 shrink-0 rounded-full p-0 md:h-7",
              post.personallyPinned ? "text-error" : "text-secondary hover:text-primary",
            )}
          />
        )}
      </div>

      <p className="mt-0.5 whitespace-pre-line text-sm text-primary">{post.body}</p>
      {images.length > 0 && (
        <div className="mt-2">
          <AttachmentTiles
            attachments={images.map((image) => ({
              id: image.id,
              url: image.url,
              fileName: image.url.split("/").pop() ?? "attachment",
            }))}
          />
        </div>
      )}

      {isTutor && editing && (
        <EditPostModal
          announcementId={post.id}
          body={post.body}
          images={images}
          scheduledAt={post.scheduledAt}
          autoArchiveAt={post.autoArchiveAt}
          isDraft={post.isDraft}
          onClose={() => setEditing(false)}
        />
      )}

      <div className="mt-4 flex flex-col gap-4 border-t border-border pt-4">
        {(childrenOf.get(null) ?? []).map((comment) => renderComment(comment, false))}

        <CommentComposer
          key={replyTo?.id ?? "default"}
          announcementId={post.id}
          initialBody={replyTo ? `@${replyTo.name} ` : ""}
        />
      </div>
    </li>
  );
}

function EditPostModal({
  announcementId,
  body: initialBody,
  images,
  scheduledAt,
  autoArchiveAt,
  isDraft,
  onClose,
}: {
  announcementId: string;
  body: string;
  images: { id: string; url: string; fileName: string; sizeBytes: number }[];
  scheduledAt: Date | null;
  autoArchiveAt: Date | null;
  isDraft: boolean;
  onClose: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [body, setBody] = useState(initialBody);
  const [showSchedule, setShowSchedule] = useState(false);
  const [scheduledAtValue, setScheduledAtValue] = useState(toDatetimeLocalValue(scheduledAt));
  const [autoArchiveAtValue, setAutoArchiveAtValue] = useState(toDatetimeLocalValue(autoArchiveAt));

  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pendingDuplicates, setPendingDuplicates] = useState<File[] | null>(null);
  const remainingImages = images.filter((image) => !removedIds.includes(image.id));

  const previewUrls = useMemo(() => newFiles.map((file) => URL.createObjectURL(file)), [newFiles]);
  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  useEffect(() => {
    if (!fileInputRef.current) return;
    const dt = new DataTransfer();
    newFiles.forEach((file) => dt.items.add(file));
    fileInputRef.current.files = dt.files;
  }, [newFiles]);

  function stageFiles(toAdd: File[]) {
    if (toAdd.length === 0) return;
    setNewFiles((prev) => {
      const room = MAX_ATTACHMENTS - remainingImages.length - prev.length;
      const accepted = toAdd.slice(0, Math.max(0, room));
      if (accepted.length < toAdd.length) {
        setFileError(`You can attach up to ${MAX_ATTACHMENTS} files at a time.`);
      }
      return [...prev, ...accepted];
    });
  }

  function addFiles(picked: FileList | null) {
    setFileError(null);
    if (!picked || picked.length === 0) return;
    for (const file of Array.from(picked)) {
      const problem = checkPostAttachment(file);
      if (problem) {
        setFileError(problem);
        return;
      }
    }
    const next = Array.from(picked);
    const known = [
      ...remainingImages.map((image) => ({ fileName: image.fileName, sizeBytes: image.sizeBytes })),
      ...newFiles.map((file) => ({ fileName: file.name, sizeBytes: file.size })),
    ];
    const duplicates = findDuplicateFiles(next, known);
    const fresh = duplicates.length === 0 ? next : next.filter((file) => !duplicates.includes(file));

    stageFiles(fresh);
    if (duplicates.length > 0) setPendingDuplicates(duplicates);
  }

  function skipDuplicates() {
    setPendingDuplicates(null);
  }

  function attachDuplicatesAnyway() {
    if (pendingDuplicates) stageFiles(pendingDuplicates);
    setPendingDuplicates(null);
  }

  return (
    <>
    <Modal open onClose={onClose} title="Edit Post">
      <ActionForm
        action={editClassAnnouncement}
        submitLabel="Save Changes"
        submitIcon={Check}
        submitVariant="success"
        errorTitle="Could not save that"
        onSuccess={onClose}
        requireDirty
        footer={
          <Button type="button" variant="ghostDanger" onClick={onClose}>
            Cancel
          </Button>
        }
        trailingFooter={
          isDraft && (
            <ActionButton
              action={publishClassAnnouncement}
              fields={{ announcementId }}
              label="Publish"
              variant="success"
              size="md"
              onSuccess={onClose}
            />
          )
        }
      >
        {({ fieldErrors }) => (
          <div className="flex flex-col gap-3">
            <input type="hidden" name="announcementId" value={announcementId} />
            {removedIds.map((id) => (
              <input key={id} type="hidden" name="removeAttachmentIds" value={id} />
            ))}

            <div className="flex flex-wrap gap-2">
              {remainingImages.length + newFiles.length < MAX_ATTACHMENTS && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Add a file"
                  className="flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-secondary hover:border-secondary hover:text-primary"
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  <span className="text-[10px]">Upload</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                name="image"
                multiple
                accept=".pdf,.doc,.docx,.xlsx,.csv,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(event) => {
                  addFiles(event.target.files);
                }}
              />
              <AttachmentTiles
                attachments={remainingImages.map((image) => ({
                  id: image.id,
                  url: image.url,
                  fileName: image.fileName,
                }))}
                renderRemove={(attachment) => (
                  <button
                    type="button"
                    onClick={() => setRemovedIds((prev) => [...prev, attachment.id])}
                    aria-label="Remove file"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border bg-bg text-secondary shadow-sm hover:text-error"
                  >
                    <X className="h-3 w-3" aria-hidden />
                  </button>
                )}
              />
              {newFiles.map((file, index) => {
                const ext = extensionOf(file.name);
                const isImage = ["png", "jpg", "jpeg", "webp", "gif"].includes(ext);
                const FileIcon = iconForExtension(ext);
                return (
                  <div key={index} className="relative w-fit">
                    {isImage ? (
                      <img
                        src={previewUrls[index]}
                        alt={file.name}
                        className="h-16 w-16 rounded-lg border border-border object-cover"
                      />
                    ) : (
                      <div
                        title={file.name}
                        className="flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-lg border border-border bg-surface p-1 text-secondary"
                      >
                        <FileIcon className="h-5 w-5 shrink-0" aria-hidden />
                        <span className="w-full truncate px-0.5 text-center text-[10px] leading-tight">
                          {file.name}
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setNewFiles((prev) => prev.filter((_, i) => i !== index))}
                      aria-label={`Remove ${file.name}`}
                      className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-bg text-secondary shadow-sm hover:text-error"
                    >
                      <X className="h-3 w-3" aria-hidden />
                    </button>
                  </div>
                );
              })}
            </div>
            {fileError && <p className="text-xs text-error">{fileError}</p>}

            <div className="flex items-center gap-1 rounded-lg border border-border bg-field pl-3 focus-within:border-secondary">
              <textarea
                name="body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={4}
                aria-label="Post"
                className="min-h-9 flex-1 resize-none border-0 bg-transparent py-2 text-sm text-primary placeholder:text-secondary focus:outline-none"
              />
              <div className="flex shrink-0 items-center gap-0.5 self-end py-1 pr-1">
                <EmojiPicker value={body} onChange={setBody} />
                <button
                  type="button"
                  onClick={() => setShowSchedule((v) => !v)}
                  aria-label="Edit post and auto-archive time"
                  aria-expanded={showSchedule}
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full hover:bg-surface hover:text-primary",
                    showSchedule || scheduledAtValue || autoArchiveAtValue
                      ? "text-primary"
                      : "text-secondary",
                  )}
                >
                  <CalendarClock className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
            {fieldErrors?.body && <p className="text-xs text-error">{fieldErrors.body}</p>}

            {(scheduledAtValue || autoArchiveAtValue) && (
              <p className="text-xs text-secondary">
                {scheduledAtValue && `Posts ${new Date(scheduledAtValue).toLocaleString()}`}
                {scheduledAtValue && autoArchiveAtValue ? " · " : ""}
                {autoArchiveAtValue && `Auto-archives ${new Date(autoArchiveAtValue).toLocaleString()}`}
              </p>
            )}

            {showSchedule && (
              <div className="flex flex-col gap-4 pt-1">
                <DateTimePicker
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="h-4 w-4" aria-hidden />
                      Post at
                    </span>
                  }
                  name="scheduledAt"
                  value={scheduledAtValue}
                  onChange={(event) => setScheduledAtValue(event.target.value)}
                  hint="Leave blank to keep it posted right away."
                />
                <DateTimePicker
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <Archive className="h-4 w-4" aria-hidden />
                      Auto-archive at
                    </span>
                  }
                  name="autoArchiveAt"
                  value={autoArchiveAtValue}
                  onChange={(event) => setAutoArchiveAtValue(event.target.value)}
                  hint="Leave blank to keep it up until archived by hand."
                />
              </div>
            )}
          </div>
        )}
      </ActionForm>
    </Modal>
    <DuplicateAttachmentModal
      files={pendingDuplicates}
      onSkip={skipDuplicates}
      onAttachAnyway={attachDuplicatesAnyway}
    />
    </>
  );
}
