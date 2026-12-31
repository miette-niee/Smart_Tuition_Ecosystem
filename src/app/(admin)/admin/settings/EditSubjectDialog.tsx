"use client";

import { Check } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Input, Textarea } from "@/components/ui/Input";
import { ActionForm } from "@/components/feature/ActionForm";
import { updateSubject } from "@/services/actions/admin";
import type { SubjectListRow } from "./SubjectsByLevel";

export function EditSubjectDialog({
  subject,
  onClose,
}: {
  subject: SubjectListRow;
  onClose: () => void;
}) {
  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${subject.name}`}
      description="This is what students see on the subject's enrolment page before they join."
    >
      <ActionForm
        action={updateSubject}
        submitLabel="Save Changes"
        submitVariant="success"
        submitIcon={Check}
        errorTitle="Could not save that"
        requireDirty
        onSuccess={onClose}
      >
        {({ fieldErrors }) => (
          <>
            <input type="hidden" name="id" value={subject.id} />
            <Input
              label="Subject"
              name="name"
              defaultValue={subject.name}
              required
              error={fieldErrors?.name}
            />
            <Textarea
              label="About This Course"
              name="description"
              defaultValue={subject.description ?? ""}
              rows={3}
              hint="A short blurb shown at the top of the subject page. Optional."
              error={fieldErrors?.description}
            />
            <Textarea
              label="Course Syllabus"
              name="syllabus"
              defaultValue={subject.syllabus.join("\n")}
              rows={6}
              hint="One topic per line."
              error={fieldErrors?.syllabus}
            />
          </>
        )}
      </ActionForm>
    </Modal>
  );
}
