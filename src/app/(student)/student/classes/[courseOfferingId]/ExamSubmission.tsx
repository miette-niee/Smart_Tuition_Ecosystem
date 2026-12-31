"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Plus, Send } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ActionForm } from "@/components/feature/ActionForm";
import { StagedFileTile } from "@/components/feature/StagedFileTile";
import { submitClassExamResult } from "@/services/actions/coursework";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { findDuplicateFiles } from "@/lib/attachment-duplicates";
import { DuplicateAttachmentModal } from "@/components/feature/DuplicateAttachmentModal";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp";

export function ExamSubmission({
  courseOfferingId,
  title,
}: {
  courseOfferingId: string;
  title: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pendingDuplicates, setPendingDuplicates] = useState<File[] | null>(null);

  function syncInputFiles(next: File[]) {
    const transfer = new DataTransfer();
    for (const file of next) transfer.items.add(file);
    if (inputRef.current) inputRef.current.files = transfer.files;
  }

  function stageFiles(toAdd: File[]) {
    if (toAdd.length === 0) return;
    const room = MAX_ATTACHMENTS - files.length;
    const accepted = toAdd.slice(0, Math.max(0, room));
    if (accepted.length < toAdd.length) {
      setFileError(`You can attach up to ${MAX_ATTACHMENTS} files at a time.`);
    }
    if (accepted.length === 0) return;
    const next = [...files, ...accepted];
    setFiles(next);
    syncInputFiles(next);
  }

  function addFiles(picked: FileList | null) {
    setFileError(null);
    if (!picked || picked.length === 0) return;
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
    const next = files.filter((_, i) => i !== index);
    setFiles(next);
    syncInputFiles(next);
  }

  function reset() {
    setFiles([]);
    setFileError(null);
    setPendingDuplicates(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <>
    <Card>
      <CardHeader
        title={title}
        description="Enter your school exam score for this subject. Your tutor checks it against the report card before it counts."
      />
      <CardBody>
        <ActionForm
          action={submitClassExamResult}
          submitLabel="Submit"
          submitIcon={Send}
          errorTitle="Could not submit that result"
          resetOnSuccess
          onSuccess={reset}
        >
          {({ fieldErrors }) => (
            <>
              <input type="hidden" name="courseOfferingId" value={courseOfferingId} />

              <Input
                label="Score"
                name="score"
                type="number"
                min={0}
                max={100}
                hint="Out of 100"
                error={fieldErrors?.score}
              />

              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-primary">Report Card</span>
                <input
                  ref={inputRef}
                  type="file"
                  name="attachments"
                  multiple
                  accept={ACCEPT}
                  className="hidden"
                  onChange={(event) => addFiles(event.target.files)}
                />
                <div className="flex flex-wrap gap-2">
                  {files.length < MAX_ATTACHMENTS && (
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      aria-label="Add a file"
                      className="flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-secondary hover:border-secondary hover:text-primary"
                    >
                      <Plus className="h-4 w-4" aria-hidden />
                      <span className="text-[10px]">Upload</span>
                    </button>
                  )}
                  {files.map((file, index) => (
                    <StagedFileTile
                      key={`${file.name}-${index}`}
                      file={file}
                      onRemove={() => removeFile(index)}
                      size="sm"
                    />
                  ))}
                </div>
                {fileError && <p className="text-sm text-error">{fileError}</p>}
                {fieldErrors?.attachments && (
                  <p className="text-sm text-error">{fieldErrors.attachments}</p>
                )}
                <span className="text-xs text-secondary">
                  A scan or photo of your report card (optional). Up to {MAX_ATTACHMENTS} pages.
                </span>
              </div>

              <p className="text-xs text-secondary">
                See the outcome on your{" "}
                <Link href="/student/results" className="text-primary hover:underline">
                  Test Results
                </Link>{" "}
                page once your tutor reviews it.
              </p>
            </>
          )}
        </ActionForm>
      </CardBody>
    </Card>
    <DuplicateAttachmentModal
      files={pendingDuplicates}
      onSkip={skipDuplicates}
      onAttachAnyway={attachDuplicatesAnyway}
    />
    </>
  );
}
