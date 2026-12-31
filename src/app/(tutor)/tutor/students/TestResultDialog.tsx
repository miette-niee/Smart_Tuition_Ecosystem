"use client";

import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/DatePicker";
import { ActionForm } from "@/components/feature/ActionForm";
import { createTestResult } from "@/services/actions/coursework";
import { toDateKey } from "@/lib/dateTime";

export function TestResultDialog({
  studentOptions,
  subjectOptions,
}: {
  studentOptions: { value: string; label: string }[];
  subjectOptions: { value: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button icon={Plus} onClick={() => setOpen(true)} disabled={studentOptions.length === 0}>
        Record Result
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Record a Test Result"
        description="Only students in your own classes can be selected."
      >
        <ActionForm
          action={createTestResult}
          submitLabel="Save Result"
          submitVariant="success"
          submitIcon={Check}
          errorTitle="Could not save the result"
          onSuccess={() => setOpen(false)}
        >
          {({ fieldErrors }) => (
            <>
              <Select
                label="Student"
                name="studentId"
                options={studentOptions}
                placeholder="Choose a student"
                required
                error={fieldErrors?.studentId}
              />
              <Select
                label="Subject"
                name="subjectId"
                options={subjectOptions}
                placeholder="Choose a subject"
                required
                error={fieldErrors?.subjectId}
              />
              <Input
                label="Test Name"
                name="testName"
                required
                error={fieldErrors?.testName}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Score"
                  name="score"
                  type="number"
                  min={0}
                  required
                  error={fieldErrors?.score}
                />
                <Input
                  label="Out Of"
                  name="maxScore"
                  type="number"
                  min={1}
                  defaultValue={100}
                  required
                  error={fieldErrors?.maxScore}
                />
              </div>
              <DatePicker
                label="Date"
                name="date"
                defaultValue={toDateKey(new Date())}
                required
                error={fieldErrors?.date}
              />
              <Textarea
                label="Remarks"
                name="remarks"
                hint="The student and their parents see this."
              />
            </>
          )}
        </ActionForm>
      </Modal>
    </>
  );
}
