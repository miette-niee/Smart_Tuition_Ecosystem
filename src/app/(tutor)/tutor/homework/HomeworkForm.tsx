"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useRef, useState } from "react";
import { Plus, Save, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DateTimePicker } from "@/components/ui/DateTimePicker";
import { Input, Textarea } from "@/components/ui/Input";
import { DatePicker } from "@/components/ui/DatePicker";
import { InfoHint } from "@/components/ui/InfoHint";
import { ActionForm } from "@/components/feature/ActionForm";
import { ClassOfferingChecklist, type ClassOfferingOption } from "@/components/feature/ClassOfferingChecklist";
import { StagedFileTile } from "@/components/feature/StagedFileTile";
import { createHomework, updateHomework } from "@/services/actions/coursework";
import { toDateInputValue, toDatetimeLocalValue } from "@/lib/format";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { findDuplicateFiles } from "@/lib/attachment-duplicates";
import { DuplicateAttachmentModal } from "@/components/feature/DuplicateAttachmentModal";

const ACCEPT = ".pdf,.doc,.docx,.xlsx,.csv,.ppt,.pptx,.png,.jpg,.jpeg,.webp";

export function HomeworkForm({
  classOptions,
  initialCourseOfferingId,
  returnTo,
  existing,
}: {
  classOptions: ClassOfferingOption[];
  initialCourseOfferingId?: string;
  returnTo: string;
  existing?: {
    id: string;
    title: string;
    description: string | null;
    dueDate: Date;
    postAt: Date | null;
    closesAt: Date | null;
    allowResubmit: boolean;
  };
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pendingDuplicates, setPendingDuplicates] = useState<File[] | null>(null);
  const lockedClass = classOptions.find((c) => c.value === initialCourseOfferingId);
  const [selectedClasses, setSelectedClasses] = useState<string[]>(
    lockedClass ? [lockedClass.value] : [],
  );

  function syncInputFiles(next: File[]) {
    const transfer = new DataTransfer();
    for (const file of next) transfer.items.add(file);
    if (fileInputRef.current) fileInputRef.current.files = transfer.files;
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

  return (
    <>
    <ActionForm
      action={existing ? updateHomework : createHomework}
      submitLabel={existing ? "Save Changes" : "Create Homework"}
      submitIcon={existing ? Save : Plus}
      submitVariant="success"
      errorTitle={existing ? "Could not save those changes" : "Could not post the homework"}
      onSuccess={() => router.push(returnTo)}
      requireDirty
      footer={
        <Link href={returnTo}>
          <Button type="button" variant="ghostDanger">
            Cancel
          </Button>
        </Link>
      }
    >
      {({ fieldErrors }) => (
        <>
          {existing && <input type="hidden" name="id" value={existing.id} />}
          {existing ? null : (
            <ClassOfferingChecklist
              name="courseOfferingIds"
              options={classOptions}
              selected={selectedClasses}
              onChange={setSelectedClasses}
              error={fieldErrors?.courseOfferingIds}
            />
          )}
          <Input
            label="Title"
            name="title"
            required
            defaultValue={existing?.title}
            error={fieldErrors?.title}
          />
          <Textarea
            label="Instructions"
            name="description"
            rows={3}
            hint="Optional."
            defaultValue={existing?.description ?? undefined}
            error={fieldErrors?.description}
          />

          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
              Materials
              <InfoHint
                label="What files are accepted"
                text="Worksheets, references, a PDF — anything the student needs to do the work. Word, Excel, PowerPoint, CSV, PDF or an image, up to 10MB each."
              />
            </span>
            {files.length > 0 && (
              <ul className="flex flex-wrap gap-3">
                {files.map((file, index) => (
                  <li key={`${file.name}-${index}`}>
                    <StagedFileTile file={file} onRemove={() => removeFile(index)} />
                  </li>
                ))}
              </ul>
            )}
            {fileError && <p className="text-xs text-error">{fileError}</p>}
            <input
              ref={fileInputRef}
              type="file"
              name="materials"
              multiple
              accept={ACCEPT}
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

          <DatePicker
            label="Due Date"
            name="dueDate"
            required
            defaultValue={existing ? toDateInputValue(existing.dueDate) : undefined}
            error={fieldErrors?.dueDate}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <DateTimePicker
              label="Post at"
              name="postAt"
              defaultValue={existing ? toDatetimeLocalValue(existing.postAt) : undefined}
              hint="Leave blank to make it visible right away."
            />
            <DateTimePicker
              label="Closes at"
              name="closesAt"
              defaultValue={existing ? toDatetimeLocalValue(existing.closesAt) : undefined}
              hint="Leave blank to keep accepting submissions."
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-primary">
            <input
              type="checkbox"
              name="allowResubmit"
              defaultChecked={existing ? existing.allowResubmit : true}
              className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
            />
            Allow students to unsubmit and resubmit
          </label>
        </>
      )}
    </ActionForm>
    <DuplicateAttachmentModal
      files={pendingDuplicates}
      onSkip={skipDuplicates}
      onAttachAnyway={attachDuplicatesAnyway}
    />
    </>
  );
}
