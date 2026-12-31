"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { SubjectForm } from "./SubjectForm";

export function AddSubjectButton({
  gradeLevelOptions,
}: {
  gradeLevelOptions: { id: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" variant="success" size="sm" icon={Plus} onClick={() => setOpen(true)}>
        Add Subject
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add Subject"
        description="One subject, priced per Standard — tick every Standard it's offered at and set each one's fee."
        className="max-w-xl"
      >
        <SubjectForm
          gradeLevelOptions={gradeLevelOptions}
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </Modal>
    </>
  );
}
