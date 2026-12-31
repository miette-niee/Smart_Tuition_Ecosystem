"use client";

import { useRef, useState } from "react";
import { Clock, GraduationCap, Plus, Upload, X } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ActionButton, ActionForm } from "@/components/feature/ActionForm";
import { MaterialGrid } from "@/components/feature/MaterialGrid";
import { StagedFileTile } from "@/components/feature/StagedFileTile";
import { MetaItem } from "@/components/ui/MetaItem";
import { InfoHint } from "@/components/ui/InfoHint";
import { addCourseMaterial, deleteCourseMaterial } from "@/services/actions/coursework";
import type { getClassMaterialsForTutor } from "@/services/queries/tutor";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { findDuplicateFiles } from "@/lib/attachment-duplicates";
import { DuplicateAttachmentModal } from "@/components/feature/DuplicateAttachmentModal";

const ACCEPT = ".pdf,.doc,.docx,.xlsx,.csv,.ppt,.pptx,.png,.jpg,.jpeg,.webp";

export function ClassMaterials({
  courseOfferingId,
  currentSubjectName,
  currentGradeLevelId,
  materials,
  siblingOfferings = [],
}: {
  courseOfferingId: string;
  currentSubjectName: string;
  currentGradeLevelId: string;
  materials: NonNullable<Awaited<ReturnType<typeof getClassMaterialsForTutor>>>;
  siblingOfferings?: {
    value: string;
    name: string;
    time: string;
    gradeLevel: string;
    gradeLevelId: string;
    subjectName: string;
  }[];
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pendingDuplicates, setPendingDuplicates] = useState<File[] | null>(null);
  const [alsoShareWith, setAlsoShareWith] = useState<string[]>([]);

  function toggleSibling(id: string) {
    setAlsoShareWith((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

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
    const known = [
      ...materials.map((material) => ({ fileName: material.fileName, sizeBytes: material.sizeBytes })),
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
    const next = files.filter((_, i) => i !== index);
    setFiles(next);
    syncInputFiles(next);
  }

  function reset() {
    setFiles([]);
    setFileError(null);
    setPendingDuplicates(null);
    setAlsoShareWith([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <>
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader
          title="Add Material"
          description="Upload one or more files, or paste a link if it already lives somewhere like a drive folder."
        />
        <CardBody>
          <ActionForm
            action={addCourseMaterial}
            submitLabel="Add Material"
            submitIcon={Plus}
            submitVariant="success"
            errorTitle="Could not add the material"
            resetOnSuccess
            onSuccess={reset}
          >
            {({ fieldErrors }) => (
              <>
                <input type="hidden" name="courseOfferingIds" value={courseOfferingId} />
                <Input
                  label="Title"
                  name="title"
                  hint={files.length > 1 ? "Each file keeps its own file name instead." : undefined}
                  disabled={files.length > 1}
                  error={fieldErrors?.title}
                />

                {siblingOfferings.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
                      Share Across
                      <InfoHint
                        label="What Share Across does"
                        text="Every class you teach — tick any of this same subject and Standard to post the material there too."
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
                                name="courseOfferingIds"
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

                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium text-primary">File</span>
                  {files.length > 0 && (
                    <ul className="flex flex-wrap gap-3">
                      {files.map((file, index) => (
                        <li key={`${file.name}-${index}`}>
                          <StagedFileTile file={file} onRemove={() => removeFile(index)} />
                        </li>
                      ))}
                    </ul>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    name="files"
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
                  {fileError && <p className="text-sm text-error">{fileError}</p>}
                  {fieldErrors?.file && <p className="text-sm text-error">{fieldErrors.file}</p>}
                  <span className="text-xs text-secondary">
                    Word, Excel, PowerPoint, CSV, PDF or an image, up to 10MB each.
                  </span>
                </div>

                <Input
                  label="Or a File Link"
                  name="fileUrl"
                  type="url"
                  disabled={files.length > 0}
                  error={fieldErrors?.fileUrl}
                />
              </>
            )}
          </ActionForm>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Uploaded Materials" />
        <CardBody>
          {materials.length === 0 ? (
            <EmptyState
              title="Nothing Added Yet"
              description="Anything you add appears here and on the student's own class page."
            />
          ) : (
            <MaterialGrid
              materials={materials}
              renderActions={(material) => (
                <ActionButton
                  action={deleteCourseMaterial}
                  fields={{ id: material.id }}
                  label={<X className="h-3.5 w-3.5" aria-hidden />}
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 min-w-0 shrink-0 rounded-full p-0 text-secondary hover:bg-transparent hover:text-error"
                  confirm={`Delete "${material.title}"?`}
                />
              )}
            />
          )}
        </CardBody>
      </Card>
    </div>
    <DuplicateAttachmentModal
      files={pendingDuplicates}
      onSkip={skipDuplicates}
      onAttachAnyway={attachDuplicatesAnyway}
    />
    </>
  );
}
