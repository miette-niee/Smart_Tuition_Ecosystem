"use client";

import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { StagedFileTile } from "@/components/feature/StagedFileTile";
import { checkClaimUpload } from "@/lib/uploads.client";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { findDuplicateFiles } from "@/lib/attachment-duplicates";
import { DuplicateAttachmentModal } from "@/components/feature/DuplicateAttachmentModal";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp";

export function ClaimAttachmentField({ error }: { error?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const [pendingDuplicates, setPendingDuplicates] = useState<File[] | null>(null);

  useEffect(() => {
    if (!inputRef.current) return;
    const dt = new DataTransfer();
    files.forEach((file) => dt.items.add(file));
    inputRef.current.files = dt.files;
  }, [files]);

  function stageFiles(toAdd: File[]) {
    if (toAdd.length === 0) return;
    setFiles((prev) => {
      const room = MAX_ATTACHMENTS - prev.length;
      const accepted = toAdd.slice(0, Math.max(0, room));
      if (accepted.length < toAdd.length) {
        setLocalError(`You can attach up to ${MAX_ATTACHMENTS} files at a time.`);
      }
      return [...prev, ...accepted];
    });
  }

  function addFiles(picked: FileList | null) {
    setLocalError(null);
    if (!picked || picked.length === 0) return;
    for (const file of Array.from(picked)) {
      const problem = checkClaimUpload(file);
      if (problem) {
        setLocalError(problem);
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

  function removeAt(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  return (
    <>
    <Field
      label="Receipts"
      error={error ?? localError ?? undefined}
      hint={`A photo or scan of each receipt — PDF or image, up to 10MB each, ${MAX_ATTACHMENTS} max. Optional, but speeds up approval.`}
    >
      <input
        ref={inputRef}
        type="file"
        name="attachments"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(event) => addFiles(event.target.files)}
      />
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((file, index) => (
            <StagedFileTile key={`${file.name}-${index}`} file={file} onRemove={() => removeAt(index)} />
          ))}
        </div>
      )}
      {files.length < MAX_ATTACHMENTS && (
        <Button
          type="button"
          variant="secondary"
          icon={Upload}
          onClick={() => inputRef.current?.click()}
          className="w-full"
        >
          {files.length > 0 ? "Upload More Receipts" : "Upload a Receipt"}
        </Button>
      )}
    </Field>
    <DuplicateAttachmentModal
      files={pendingDuplicates}
      onSkip={skipDuplicates}
      onAttachAnyway={attachDuplicatesAnyway}
    />
    </>
  );
}
