"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Paperclip, Send, X } from "lucide-react";
import { editAdminMessage, sendMessageToAdmin } from "@/services/actions/adminMessages";
import type { MessageAttachmentData } from "@/components/feature/MessagesPanel";
import { StagedFileTile } from "@/components/feature/StagedFileTile";
import { DuplicateAttachmentModal } from "@/components/feature/DuplicateAttachmentModal";
import { checkPostAttachment } from "@/lib/uploads.client";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { findDuplicateFiles, type KnownAttachment } from "@/lib/attachment-duplicates";
import { EmojiPicker } from "@/components/ui/EmojiPicker";
import { ComposerHint, useSubmitOnEnter } from "@/components/ui/ComposerHint";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/ui/Toast";
import { useActionResult } from "@/lib/useActionResult";

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp"]);
const ATTACH_ACCEPT =
  ".pdf,.doc,.docx,.xlsx,.csv,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.webm,.m4a,.mp3,.ogg,.opus,.wav";

function extOf(name: string) {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

function ExistingAttachmentTile({
  attachment,
  onRemove,
}: {
  attachment: MessageAttachmentData;
  onRemove: () => void;
}) {
  const isImage = IMAGE_EXTENSIONS.has(extOf(attachment.fileName));
  return (
    <div className="relative w-fit">
      {isImage ? (
         
        <img
          src={attachment.url}
          alt={attachment.fileName}
          className="h-16 w-16 rounded-lg border border-border object-cover"
        />
      ) : (
        <div className="flex aspect-square h-16 flex-col items-center justify-center gap-1 rounded-lg border border-border bg-surface p-1.5 text-center text-primary">
          <Paperclip className="h-4 w-4 shrink-0" aria-hidden />
          <span className="w-full truncate text-[10px] leading-tight">{attachment.fileName}</span>
        </div>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${attachment.fileName}`}
        className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-bg text-secondary shadow-sm hover:text-error"
      >
        <X className="h-3 w-3" aria-hidden />
      </button>
    </div>
  );
}

export function AdminMessageComposer({
  threadId,
  sentBeforeInThread = [],
  onSent,
  editing,
  initialBody,
  initialAttachments,
  onCancelEdit,
  onEditSaved,
}: {
  threadId?: string;
  sentBeforeInThread?: KnownAttachment[];
  onSent?: () => void;
  editing?: { id: string } | null;
  initialBody?: string;
  initialAttachments?: MessageAttachmentData[];
  onCancelEdit?: () => void;
  onEditSaved?: () => void;
}) {
  const toast = useToast();
  const [, formAction, pending] = useActionResult(sendMessageToAdmin, {
    toastSuccess: false,
    onSuccess: () => {
      setBody("");
      setFiles([]);
      setPendingDuplicates(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      formRef.current?.reset();
      onSent?.();
    },
  });
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [body, setBody] = useState(initialBody ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [removedExistingIds, setRemovedExistingIds] = useState<Set<string>>(new Set());
  const [fileError, setFileError] = useState<string | null>(null);
  const [pendingDuplicates, setPendingDuplicates] = useState<File[] | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const existingAttachments = initialAttachments ?? [];
  const remainingExisting = existingAttachments.filter((a) => !removedExistingIds.has(a.id));

  useEffect(() => {
    if (!initialBody) return;
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.focus();
    const caret = initialBody.length;
    textarea.setSelectionRange(caret, caret);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function syncNativeInput(nextFiles: File[]) {
    const input = fileInputRef.current;
    if (!input) return;
    const transfer = new DataTransfer();
    for (const file of nextFiles) transfer.items.add(file);
    input.files = transfer.files;
  }

  function stageFiles(toAdd: File[]) {
    if (toAdd.length === 0) return;
    setFiles((current) => {
      const room = MAX_ATTACHMENTS - remainingExisting.length - current.length;
      const accepted = toAdd.slice(0, Math.max(0, room));
      if (accepted.length < toAdd.length) {
        setFileError(`You can attach up to ${MAX_ATTACHMENTS} files at a time.`);
      }
      const merged = [...current, ...accepted];
      syncNativeInput(merged);
      return merged;
    });
  }

  function addFiles(picked: FileList | null) {
    setFileError(null);
    if (!picked || picked.length === 0) return;
    const next: File[] = [];
    for (const file of Array.from(picked)) {
      const problem = checkPostAttachment(file);
      if (problem) {
        setFileError(problem);
        continue;
      }
      next.push(file);
    }
    if (next.length === 0) return;

    const known = [
      ...sentBeforeInThread,
      ...files.map((file) => ({ fileName: file.name, sizeBytes: file.size })),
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

  function removeFile(index: number) {
    setFileError(null);
    setFiles((current) => {
      const next = current.filter((_, i) => i !== index);
      syncNativeInput(next);
      return next;
    });
  }

  function removeExisting(id: string) {
    setRemovedExistingIds((current) => new Set(current).add(id));
  }

  const bodyChanged = editing ? body.trim() !== (initialBody ?? "").trim() : false;
  const attachmentsChanged = editing
    ? removedExistingIds.size > 0 || files.length > 0
    : false;
  const editDirty = bodyChanged || attachmentsChanged;
  const hasContentLeft = body.trim().length > 0 || remainingExisting.length > 0 || files.length > 0;

  const canSend = editing
    ? editDirty && hasContentLeft && !savingEdit
    : (body.trim().length > 0 || files.length > 0) && !pending;

  const handleKeyDown = useSubmitOnEnter(formRef, canSend);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (!editing) return;
    event.preventDefault();
    if (!canSend) return;
    setSavingEdit(true);
    const formData = new FormData();
    formData.set("body", body);
    for (const id of removedExistingIds) formData.append("removeAttachmentIds", id);
    for (const file of files) formData.append("attachments", file);
    const result = await editAdminMessage(editing.id, formData);
    setSavingEdit(false);
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    onEditSaved?.();
  }

  return (
    <>
    <form ref={formRef} action={formAction} onSubmit={handleSubmit} className="flex flex-col gap-1.5 p-3">
      {threadId && <input type="hidden" name="threadId" value={threadId} />}

      {(remainingExisting.length > 0 || files.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {remainingExisting.map((attachment) => (
            <ExistingAttachmentTile
              key={attachment.id}
              attachment={attachment}
              onRemove={() => removeExisting(attachment.id)}
            />
          ))}
          {files.map((file, index) => (
            <StagedFileTile key={`${file.name}-${index}`} file={file} onRemove={() => removeFile(index)} size="sm" />
          ))}
        </div>
      )}
      {fileError && <p className="text-xs text-error">{fileError}</p>}

      <div className="flex items-center gap-1 rounded-lg border border-border bg-field pl-3 focus-within:border-secondary">
        {editing && (
          <button
            type="button"
            onClick={onCancelEdit}
            aria-label="Cancel edit"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-error"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
        <textarea
          ref={textareaRef}
          name="body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder="Write a message"
          aria-label="Write a message"
          className="min-h-9 flex-1 resize-none overflow-hidden border-0 bg-transparent py-2 text-sm leading-6 text-primary placeholder:text-secondary focus:outline-none"
        />

        <div className="flex shrink-0 items-center gap-0.5 py-1 pr-1">
          <EmojiPicker value={body} onChange={setBody} textareaRef={textareaRef} className="h-8 w-8" />

          <label className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary">
            <Paperclip className="h-4 w-4" aria-hidden />
            <input
              ref={fileInputRef}
              type="file"
              name={editing ? undefined : "attachments"}
              multiple
              accept={ATTACH_ACCEPT}
              className="hidden"
              onChange={(event) => addFiles(event.target.files)}
            />
          </label>

          <button
            type="submit"
            disabled={!canSend}
            aria-label={editing ? "Save changes" : "Send"}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full transition-colors",
              canSend
                ? editing
                  ? "text-success hover:bg-success-surface"
                  : "text-primary hover:bg-surface"
                : "text-secondary",
            )}
          >
            {editing ? <Check className="h-4 w-4" aria-hidden /> : <Send className="h-3.5 w-3.5" aria-hidden />}
          </button>
        </div>
      </div>
      <ComposerHint />
    </form>
    <DuplicateAttachmentModal
      files={pendingDuplicates}
      onSkip={skipDuplicates}
      onAttachAnyway={attachDuplicatesAnyway}
    />
    </>
  );
}
