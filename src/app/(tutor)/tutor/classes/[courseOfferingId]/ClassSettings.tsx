"use client";

import { Check } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ActionForm } from "@/components/feature/ActionForm";
import { useToast } from "@/components/ui/Toast";
import {
  setArchivedVisibleToStudents,
  updateExamSubmissionSettings,
} from "@/services/actions/classParticipants";

function ArchivedVisibilityToggle({
  courseOfferingId,
  show,
}: {
  courseOfferingId: string;
  show: boolean;
}) {
  const [state, formAction, pending] = useActionState(setArchivedVisibleToStudents, null);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();
  const lastHandled = useRef<typeof state>(null);

  useEffect(() => {
    if (!state || state === lastHandled.current) return;
    lastHandled.current = state;
    toast(state.ok ? (state.message ?? "Saved.") : state.error, state.ok ? "success" : "error");
  }, [state, toast]);

  return (
    <form key={`${courseOfferingId}-${show}`} ref={formRef} action={formAction}>
      <input type="hidden" name="courseOfferingId" value={courseOfferingId} />
      <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-primary">
        <span className="relative inline-flex h-5 w-9 shrink-0 items-center">
          <input
            type="checkbox"
            name="show"
            value="true"
            defaultChecked={show}
            disabled={pending}
            onChange={() => formRef.current?.requestSubmit()}
            className="peer sr-only"
          />
          <span className="pointer-events-none absolute inset-0 rounded-full bg-border transition-colors peer-checked:bg-primary" />
          <span className="pointer-events-none absolute left-0.5 h-4 w-4 rounded-full bg-bg shadow-sm transition-transform peer-checked:translate-x-4" />
        </span>
        Show this class to students once archived
      </label>
    </form>
  );
}

export function ClassSettings({
  courseOfferingId,
  examSubmissionEnabled,
  examSubmissionTitle,
  archivedVisibleToStudents,
}: {
  courseOfferingId: string;
  examSubmissionEnabled: boolean;
  examSubmissionTitle: string;
  archivedVisibleToStudents: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader
          title="Exam Submission"
          description="Let students in this class submit their school exam score for you to check."
        />
        <CardBody>
          <ActionForm
            action={updateExamSubmissionSettings}
            submitLabel="Save"
            submitIcon={Check}
            submitVariant="success"
            errorTitle="Could not save that"
            requireDirty
          >
            {({ fieldErrors }) => (
              <>
                <input type="hidden" name="courseOfferingId" value={courseOfferingId} />
                <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-primary">
                  <span className="relative inline-flex h-5 w-9 shrink-0 items-center">
                    <input
                      type="checkbox"
                      name="enabled"
                      value="true"
                      defaultChecked={examSubmissionEnabled}
                      className="peer sr-only"
                    />
                    <span className="pointer-events-none absolute inset-0 rounded-full bg-border transition-colors peer-checked:bg-primary" />
                    <span className="pointer-events-none absolute left-0.5 h-4 w-4 rounded-full bg-bg shadow-sm transition-transform peer-checked:translate-x-4" />
                  </span>
                  Allow students to submit school exam results
                </label>

                <Input
                  label="Form Title"
                  name="title"
                  defaultValue={examSubmissionTitle}
                  hint='Shown at the top of the submission form, e.g. "Mid-Term Examination Results".'
                  error={fieldErrors?.title}
                />
              </>
            )}
          </ActionForm>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Archived Visibility"
          description="Once you archive this class, choose whether students enrolled in it can still find it under Archived on their own Classes page."
        />
        <CardBody>
          <ArchivedVisibilityToggle
            courseOfferingId={courseOfferingId}
            show={archivedVisibleToStudents}
          />
        </CardBody>
      </Card>
    </div>
  );
}
