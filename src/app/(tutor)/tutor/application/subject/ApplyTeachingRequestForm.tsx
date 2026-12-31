"use client";

import { useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Input";
import { ActionForm } from "@/components/feature/ActionForm";
import { requestToTeachSubject } from "@/services/actions/teaching";

export function ApplyTeachingRequestForm({
  subjects,
}: {
  subjects: { id: string; name: string; gradeLevelId: string; gradeLevelLabel: string }[];
}) {
  const [gradeLevelId, setGradeLevelId] = useState("");

  const gradeLevelOptions = [
    ...new Map(
      subjects.map((subject) => [
        subject.gradeLevelId,
        { value: subject.gradeLevelId, label: subject.gradeLevelLabel },
      ]),
    ).values(),
  ];
  const subjectOptions = gradeLevelId
    ? subjects
        .filter((subject) => subject.gradeLevelId === gradeLevelId)
        .map((subject) => ({ value: subject.id, label: subject.name }))
    : [];

  return (
    <Card>
      <CardHeader title="New Request" />
      <CardBody>
        {subjects.length === 0 ? (
          <EmptyState
            title="Nothing Left to Apply For"
            description="You are already assigned to, or have a pending request for, every subject."
          />
        ) : (
          <ActionForm
            action={requestToTeachSubject}
            submitLabel="Send Request"
            errorTitle="Could not send the request"
            requireDirty
          >
            {({ fieldErrors }) => (
              <>
                <Select
                  label="Standard"
                  value={gradeLevelId}
                  options={gradeLevelOptions}
                  placeholder="Choose a Standard"
                  onChange={(event) => setGradeLevelId(event.target.value)}
                />
                <Select
                  label="Subject"
                  name="subjectId"
                  options={subjectOptions}
                  placeholder={gradeLevelId ? "Choose a subject" : "Choose a Standard first"}
                  disabled={subjectOptions.length === 0}
                  required
                  error={fieldErrors?.subjectId}
                />
                <Textarea
                  label="Reason"
                  name="reason"
                  rows={3}
                  hint="Why you should teach this — qualifications, experience covering it, etc."
                  error={fieldErrors?.reason}
                />
                <p className="text-sm text-secondary">
                  Pay for this subject isn&rsquo;t set here — once approved, an admin
                  follows up with HR to work out the rate.
                </p>
              </>
            )}
          </ActionForm>
        )}
      </CardBody>
    </Card>
  );
}
