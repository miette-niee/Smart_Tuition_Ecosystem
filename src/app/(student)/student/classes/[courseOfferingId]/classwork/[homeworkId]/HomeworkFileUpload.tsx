"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { removeHomeworkFile, uploadHomeworkFile } from "@/services/actions/coursework";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { AttachmentTiles } from "@/components/feature/AttachmentTiles";
import { InfoHint } from "@/components/ui/InfoHint";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { findDuplicateFiles } from "@/lib/attachment-duplicates";
import { DuplicateAttachmentModal } from "@/components/feature/DuplicateAttachmentModal";

const ACCEPT =
  ".pdf,.doc,.docx,.xlsx,.csv,.ppt,.pptx,.png,.jpg,.jpeg,.webp";

type Attachment = { id: string; url: string; fileName: string; sizeBytes: number };

export function HomeworkFileUpload({
  homeworkId,
  attachments,
}: {
  homeworkId: string;
  attachments: Attachment[];
}) {
  const [state, formAction, pending] = useActionState(uploadHomeworkFile, null);
  const toast = useToast();
  const lastHandled = useRef<typeof state>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingPicked, setPendingPicked] = useState<File[] | null>(null);
  const [pendingDuplicates, setPendingDuplicates] = useState<File[] | null>(null);

  useEffect(() => {
    if (!state || state === lastHandled.current) return;
    lastHandled.current = state;
    if (state.ok) {
      if (state.message) toast(state.message, "success");
    } else {
      toast(state.error, "error");
    }
    formRef.current?.reset();
  }, [state, toast]);

  function submitFiles(filesToSubmit: File[]) {
    if (filesToSubmit.length === 0) return;
    const dt = new DataTransfer();
    filesToSubmit.forEach((file) => dt.items.add(file));
    if (inputRef.current) inputRef.current.files = dt.files;
    formRef.current?.requestSubmit();
  }

  function handleFilesPicked(picked: FileList | null) {
    if (!picked || picked.length === 0) return;
    const files = Array.from(picked);
    const known = attachments.map((attachment) => ({
      fileName: attachment.fileName,
      sizeBytes: attachment.sizeBytes,
    }));
    const duplicates = findDuplicateFiles(files, known);
    if (duplicates.length === 0) {
      submitFiles(files);
      return;
    }
    setPendingPicked(files);
    setPendingDuplicates(duplicates);
  }

  function skipDuplicates() {
    if (pendingPicked && pendingDuplicates) {
      submitFiles(pendingPicked.filter((file) => !pendingDuplicates.includes(file)));
    }
    setPendingPicked(null);
    setPendingDuplicates(null);
  }

  function attachDuplicatesAnyway() {
    if (pendingPicked) submitFiles(pendingPicked);
    setPendingPicked(null);
    setPendingDuplicates(null);
  }

  return (
    <>
    <div className="flex flex-col gap-2">
      <AttachmentTiles
        attachments={attachments}
        renderRemove={(attachment) => (
          <RemoveAttachmentButton attachmentId={attachment.id} />
        )}
      />

      <div className="flex items-center gap-1.5">
        <span className="text-xs text-secondary">Accepted files</span>
        <InfoHint
          label="What files are accepted"
          text="Word, Excel, PowerPoint, CSV, PDF or an image — up to 10MB each. Every upload is checked against this list before it is accepted."
        />
      </div>

      <form ref={formRef} action={formAction}>
        <input type="hidden" name="homeworkId" value={homeworkId} />
        <input
          ref={inputRef}
          type="file"
          name="files"
          multiple
          accept={ACCEPT}
          className="hidden"
          onChange={(event) => handleFilesPicked(event.target.files)}
        />
        {attachments.length < MAX_ATTACHMENTS && (
          <Button
            type="button"
            variant="secondary"
            icon={Upload}
            loading={pending}
            onClick={() => inputRef.current?.click()}
            className="w-full"
          >
            {attachments.length > 0 ? "Upload More Files" : "Upload a File"}
          </Button>
        )}
      </form>
    </div>
    <DuplicateAttachmentModal
      files={pendingDuplicates}
      onSkip={skipDuplicates}
      onAttachAnyway={attachDuplicatesAnyway}
    />
    </>
  );
}

function RemoveAttachmentButton({ attachmentId }: { attachmentId: string }) {
  const [state, formAction, pending] = useActionState(removeHomeworkFile, null);
  const toast = useToast();
  const lastHandled = useRef<typeof state>(null);

  useEffect(() => {
    if (!state || state === lastHandled.current) return;
    lastHandled.current = state;
    if (state.ok) {
      if (state.message) toast(state.message, "success");
    } else {
      toast(state.error, "error");
    }
  }, [state, toast]);

  return (
    <form action={formAction}>
      <input type="hidden" name="attachmentId" value={attachmentId} />
      <button
        type="submit"
        disabled={pending}
        aria-label="Remove file"
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border bg-bg text-secondary shadow-sm hover:text-error"
      >
        <X className="h-3 w-3" aria-hidden />
      </button>
    </form>
  );
}
