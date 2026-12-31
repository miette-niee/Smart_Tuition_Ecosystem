"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { Archive, CalendarClock, Clock, FileText, GraduationCap, Upload, X } from "lucide-react";
import { postClassAnnouncement } from "@/services/actions/classStream";
import { checkPostAttachment } from "@/lib/uploads.client";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { useToast } from "@/components/ui/Toast";
import { EmojiPicker } from "@/components/ui/EmojiPicker";
import { Button } from "@/components/ui/Button";
import { DateTimePicker } from "@/components/ui/DateTimePicker";
import { MetaItem } from "@/components/ui/MetaItem";
import { InfoHint } from "@/components/ui/InfoHint";
import { extensionOf, iconForExtension } from "@/components/feature/MaterialGrid";
import { findDuplicateFiles } from "@/lib/attachment-duplicates";
import { DuplicateAttachmentModal } from "@/components/feature/DuplicateAttachmentModal";
import { cn } from "@/lib/cn";

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

export function PostComposer({
  courseOfferingId,
  viewerName,
  returnTo,
  currentSubjectName,
  currentGradeLevelId,
  siblingOfferings = [],
}: {
  courseOfferingId: string;
  viewerName: string;
  returnTo: string;
  currentSubjectName?: string;
  currentGradeLevelId?: string;
  siblingOfferings?: {
    value: string;
    name: string;
    time: string;
    gradeLevel: string;
    gradeLevelId: string;
    subjectName: string;
  }[];
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(postClassAnnouncement, null);
  const toast = useToast();
  const lastHandled = useRef<typeof state>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pendingDuplicates, setPendingDuplicates] = useState<File[] | null>(null);
  const [scheduledAt, setScheduledAt] = useState("");
  const [autoArchiveAt, setAutoArchiveAt] = useState("");
  const [alsoShareWith, setAlsoShareWith] = useState<string[]>([]);

  function toggleSibling(id: string) {
    setAlsoShareWith((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  useEffect(() => {
    if (!state || state === lastHandled.current) return;
    lastHandled.current = state;
    if (state.ok) {
      toast(state.message ?? "Published.", "success");
      router.push(returnTo);
    } else {
      toast(state.error, "error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, toast]);

  useEffect(() => {
    if (!fileInputRef.current) return;
    const dt = new DataTransfer();
    files.forEach((file) => dt.items.add(file));
    fileInputRef.current.files = dt.files;
  }, [files]);

  const previewUrls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  function stageFiles(toAdd: File[]) {
    if (toAdd.length === 0) return;
    setFiles((prev) => {
      const room = MAX_ATTACHMENTS - prev.length;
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
    const known = files.map((file) => ({ fileName: file.name, sizeBytes: file.size }));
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
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  const hasContent = body.trim().length > 0 || files.length > 0;
  const canSubmit = hasContent && !pending;

  return (
    <>
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="courseOfferingId" value={courseOfferingId} />

      {siblingOfferings.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
            Share Across
            <InfoHint
              label="What Share Across does"
              text="Every class you teach — tick any of this same subject and Standard to post there too."
            />
          </span>
          <ul className="grid gap-2 sm:grid-cols-2">
            {siblingOfferings.map((offering) => {
              const isChecked = alsoShareWith.includes(offering.value);
              const disabled =
                offering.subjectName !== currentSubjectName ||
                offering.gradeLevelId !== currentGradeLevelId;
              return (
                <li key={offering.value}>
                  <label
                    className={
                      disabled
                        ? "flex min-h-11 cursor-not-allowed items-center gap-2 rounded-lg border border-border p-3 text-sm text-secondary opacity-50"
                        : "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border p-3 text-sm text-primary transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                    }
                  >
                    <input
                      type="checkbox"
                      name="courseOfferingId"
                      value={offering.value}
                      checked={isChecked}
                      disabled={disabled}
                      onChange={() => toggleSibling(offering.value)}
                      className="h-4 w-4 shrink-0 accent-[var(--color-action)] disabled:cursor-not-allowed"
                    />
                    <span className="flex flex-1 flex-col gap-0.5">
                      <span>{offering.name}</span>
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                        <MetaItem icon={Clock}>{offering.time}</MetaItem>
                        <MetaItem icon={GraduationCap}>{offering.gradeLevel}</MetaItem>
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div>
        <p className="mb-1 text-xs font-medium text-secondary">Preview</p>
        <div className="rounded-lg border border-border bg-surface p-3">
          {hasContent ? (
            <>
              <p className="text-sm font-medium text-primary">{viewerName}</p>
              {body.trim() && (
                <p className="mt-1 whitespace-pre-line text-sm text-primary">{body}</p>
              )}
              {files.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {files.map((file, index) => {
                    const ext = extensionOf(file.name);
                    const isImage = IMAGE_EXTENSIONS.has(ext);
                    const FileIcon = iconForExtension(ext);
                    return isImage ? (
                      <img
                        key={index}
                        src={previewUrls[index]}
                        alt={file.name}
                        className="h-16 w-16 rounded-lg border border-border object-cover"
                      />
                    ) : (
                      <div
                        key={index}
                        title={file.name}
                        className="flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-lg border border-border bg-surface p-1 text-secondary"
                      >
                        <FileIcon className="h-5 w-5 shrink-0" aria-hidden />
                        <span className="w-full truncate px-0.5 text-center text-[10px] leading-tight">
                          {file.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-secondary italic">
              What you type below shows up here, exactly as students will see it.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          {files.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {files.map((file, index) => {
                const FileIcon = iconForExtension(extensionOf(file.name));
                return (
                  <div key={index} className="relative w-28">
                    <div className="flex aspect-square w-28 flex-col items-center justify-center gap-2 rounded-lg border border-border p-2 text-center">
                      <FileIcon className="h-6 w-6 shrink-0 text-secondary" aria-hidden />
                      <span className="w-full truncate text-xs font-medium text-primary">
                        {file.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      aria-label={`Remove ${file.name}`}
                      className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-bg text-secondary hover:text-error"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            name="image"
            multiple
            accept=".pdf,.doc,.docx,.xlsx,.csv,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(event) => addFiles(event.target.files)}
          />
          <Button
            type="button"
            variant="secondary"
            icon={Upload}
            onClick={() => fileInputRef.current?.click()}
            disabled={files.length >= MAX_ATTACHMENTS}
            className="w-full"
          >
            {files.length > 0 ? "Upload More Files" : "Upload a File"}
          </Button>
        </div>
        {fileError && <p className="text-xs text-error">{fileError}</p>}

        <span className="text-sm font-medium text-primary">Instructions</span>
        <div className={cn("flex items-center gap-1 rounded-lg border border-border bg-field pl-3 focus-within:border-secondary")}>
          <textarea
            ref={textareaRef}
            name="body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={2}
            aria-label="Post to the class"
            className="min-h-9 flex-1 resize-none border-0 bg-transparent py-2 text-sm text-primary placeholder:text-secondary focus:outline-none"
          />

          <div className="flex shrink-0 items-center gap-0.5 self-end py-1 pr-1">
            <EmojiPicker value={body} onChange={setBody} textareaRef={textareaRef} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <DateTimePicker
            label={
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="h-4 w-4" aria-hidden />
                Post at
              </span>
            }
            name="scheduledAt"
            value={scheduledAt}
            onChange={(event) => setScheduledAt(event.target.value)}
            hint="Leave blank to post right away."
          />
          <DateTimePicker
            label={
              <span className="inline-flex items-center gap-1.5">
                <Archive className="h-4 w-4" aria-hidden />
                Auto-archive at
              </span>
            }
            name="autoArchiveAt"
            value={autoArchiveAt}
            onChange={(event) => setAutoArchiveAt(event.target.value)}
            hint="Leave blank to keep it up until archived by hand."
          />
        </div>

        <div className="mt-2 flex items-center gap-2 border-t border-border pt-3">
          <span className="flex-1" />
          <Button
            type="button"
            variant="ghostDanger"
            onClick={() => router.push(returnTo)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            name="intent"
            value="draft"
            variant="secondary"
            icon={FileText}
            disabled={!hasContent || pending}
          >
            Save Draft
          </Button>
          <Button type="submit" variant="success" disabled={!canSubmit} loading={pending}>
            Publish
          </Button>
        </div>
      </div>
    </form>
    <DuplicateAttachmentModal
      files={pendingDuplicates}
      onSkip={skipDuplicates}
      onAttachAnyway={attachDuplicatesAnyway}
    />
    </>
  );
}
