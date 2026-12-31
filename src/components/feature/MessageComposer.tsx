"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Check, Link2, Paperclip, Send, X } from "lucide-react";
import { VoiceRecorderButton } from "@/components/feature/VoiceRecorderButton";
import { editMessage, sendMessage } from "@/services/actions/messages";
import { editAdminMessage, sendMessageToAdmin } from "@/services/actions/adminMessages";
import { sendClassGroupMessage } from "@/services/actions/classGroups";
import type { MessageAttachmentData } from "@/components/feature/MessagesPanel";
import { StagedFileTile } from "@/components/feature/StagedFileTile";
import { DuplicateAttachmentModal } from "@/components/feature/DuplicateAttachmentModal";
import { checkPostAttachment } from "@/lib/uploads.client";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { findDuplicateFiles, type KnownAttachment } from "@/lib/attachment-duplicates";
import { EmojiPicker } from "@/components/ui/EmojiPicker";
import { ComposerHint, useSubmitOnEnter } from "@/components/ui/ComposerHint";
import type { PingableRequest } from "@/services/queries/pings";
import { PING_TYPE_SHORT_LABEL } from "@/services/pings";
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

export function MessageComposer({
  threadId,
  studentId,
  tutorId,
  mode = "family",
  pingableRequests = [],
  sentBeforeInThread = [],
  onSent,
  editing,
  initialBody,
  initialAttachments,
  onCancelEdit,
  onEditSaved,
  onTyping,
}: {
  threadId?: string;
  studentId?: string;
  tutorId?: string;
  mode?: "family" | "admin" | "group";
  pingableRequests?: PingableRequest[];
  sentBeforeInThread?: KnownAttachment[];
  onSent?: () => void;
  editing?: { id: string } | null;
  initialBody?: string;
  initialAttachments?: MessageAttachmentData[];
  onCancelEdit?: () => void;
  onEditSaved?: () => void;
  onTyping?: () => void;
}) {
  const sendAction =
    mode === "admin" ? sendMessageToAdmin : mode === "group" ? sendClassGroupMessage : sendMessage;
  const editAction = mode === "admin" ? editAdminMessage : editMessage;
  const toast = useToast();
  const [, formAction, pending] = useActionResult(sendAction, {
    toastSuccess: false,
    onSuccess: () => {
      setBody("");
      setFiles([]);
      setStagedPings([]);
      setFileError(null);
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
  const [stagedPings, setStagedPings] = useState<PingableRequest[]>([]);
  const [pingPickerOpen, setPingPickerOpen] = useState(false);
  const pingPickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pingPickerOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (pingPickerRef.current && !pingPickerRef.current.contains(event.target as Node)) {
        setPingPickerOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setPingPickerOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [pingPickerOpen]);
  const [pingFilter, setPingFilter] = useState<string>("ALL");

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

  const pingTypeTabs = [...new Set(pingableRequests.map((request) => request.type))].map((type) => ({
    type,
    label: PING_TYPE_SHORT_LABEL[type],
  }));
  const filteredPingableRequests =
    pingFilter === "ALL"
      ? pingableRequests
      : pingableRequests.filter((request) => request.type === pingFilter);

  const canSend = editing
    ? editDirty && hasContentLeft && !savingEdit
    : (body.trim().length > 0 || files.length > 0 || stagedPings.length > 0) && !pending;

  const handleKeyDown = useSubmitOnEnter(formRef, canSend);

  function toggleStagedPing(request: PingableRequest) {
    setStagedPings((current) =>
      current.some((p) => p.type === request.type && p.id === request.id)
        ? current.filter((p) => !(p.type === request.type && p.id === request.id))
        : [...current, request],
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (!editing) return;
    event.preventDefault();
    if (!canSend) return;
    setSavingEdit(true);
    const formData = new FormData();
    formData.set("body", body);
    for (const id of removedExistingIds) formData.append("removeAttachmentIds", id);
    for (const file of files) formData.append("attachments", file);
    const result = await editAction(editing.id, formData);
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
      {mode === "group" && threadId && (
        <input type="hidden" name="conversationId" value={threadId} />
      )}
      {mode === "family" && (
        <>
          <input type="hidden" name="studentId" value={studentId} />
          <input type="hidden" name="tutorId" value={tutorId} />
        </>
      )}
      {!editing &&
        stagedPings.map((ping) => (
          <Fragment key={`${ping.type}:${ping.id}`}>
            <input type="hidden" name="pingType" value={ping.type} />
            <input type="hidden" name="pingId" value={ping.id} />
          </Fragment>
        ))}

      {stagedPings.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {stagedPings.map((ping) => (
            <div
              key={`${ping.type}:${ping.id}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-2.5 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-primary">{ping.typeLabel}</p>
                <p className="truncate text-xs text-secondary">{ping.label}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleStagedPing(ping)}
                aria-label="Remove attached request"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-secondary hover:text-error"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      )}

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
          onChange={(event) => {
            setBody(event.target.value);
            if (!editing) onTyping?.();
          }}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder="Write a message"
          aria-label="Write a message"
          className="min-h-9 flex-1 resize-none overflow-hidden border-0 bg-transparent py-2 text-sm leading-6 text-primary placeholder:text-secondary focus:outline-none"
        />

        <div className="flex shrink-0 items-center gap-0.5 py-1 pr-1">
          <EmojiPicker value={body} onChange={setBody} textareaRef={textareaRef} className="h-8 w-8" />

          {!editing && (
            <VoiceRecorderButton
              onRecorded={(file) => {
                setFileError(null);
                stageFiles([file]);
              }}
              onError={setFileError}
            />
          )}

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

          {!editing && pingableRequests.length > 0 && (
            <div className="relative" ref={pingPickerRef}>
              <button
                type="button"
                onClick={() => setPingPickerOpen((v) => !v)}
                aria-label="Attach a pending request"
                title="Attach a pending request"
                aria-expanded={pingPickerOpen}
                className="flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary"
              >
                <Link2 className="h-4 w-4" aria-hidden />
              </button>
              {pingPickerOpen && (
                <div className="absolute bottom-full right-0 z-20 mb-1 w-72 rounded-lg border border-border bg-bg shadow-sm">
                  <div className="max-h-56 overflow-y-auto">
                    {filteredPingableRequests.map((request) => {
                      const selected = stagedPings.some(
                        (p) => p.type === request.type && p.id === request.id,
                      );
                      return (
                        <label
                          key={`${request.type}:${request.id}`}
                          className="flex w-full cursor-pointer items-start gap-2 border-b border-border px-3 py-2 text-left last:border-b-0 hover:bg-surface"
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleStagedPing(request)}
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--color-action)]"
                          />
                          <span className="min-w-0">
                            <p className="truncate text-xs font-medium text-primary">{request.typeLabel}</p>
                            <p className="truncate text-xs text-secondary">{request.label}</p>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {pingTypeTabs.length > 1 && (
                    <div className="flex gap-1 overflow-x-auto border-t border-border px-2 pt-1.5 pb-2">
                      <button
                        type="button"
                        onClick={() => setPingFilter("ALL")}
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
                          pingFilter === "ALL"
                            ? "bg-action text-action-text"
                            : "bg-surface text-secondary hover:text-primary",
                        )}
                      >
                        All
                      </button>
                      {pingTypeTabs.map((tab) => (
                        <button
                          key={tab.type}
                          type="button"
                          onClick={() => setPingFilter(tab.type)}
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap",
                            pingFilter === tab.type
                              ? "bg-action text-action-text"
                              : "bg-surface text-secondary hover:text-primary",
                          )}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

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
