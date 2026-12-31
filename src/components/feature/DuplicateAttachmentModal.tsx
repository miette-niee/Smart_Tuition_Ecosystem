"use client";

import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

export function DuplicateAttachmentModal({
  files,
  onSkip,
  onAttachAnyway,
}: {
  files: File[] | null;
  onSkip: () => void;
  onAttachAnyway: () => void;
}) {
  const list = files ?? [];
  const single = list.length === 1;

  return (
    <Modal
      open={list.length > 0}
      onClose={onSkip}
      title={single ? "Already Sent This File" : "Already Sent These Files"}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onAttachAnyway}>
            Attach Anyway
          </Button>
          <Button type="button" variant="success" onClick={onSkip}>
            Skip
          </Button>
        </>
      }
    >
      <p className="text-sm text-primary">
        {single
          ? `"${list[0]?.name}" — same name and size as a file already in this conversation. Attach it again anyway?`
          : `These files match ones already in this conversation, by name and size. Attach them again anyway?`}
      </p>
      {!single && (
        <ul className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-2 text-sm text-secondary">
          {list.map((file, index) => (
            <li key={`${file.name}-${index}`} className="truncate">
              {file.name}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
