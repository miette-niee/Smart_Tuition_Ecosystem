"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { DayPart } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StepForm, type FormStep } from "@/components/feature/StepForm";
import { MCAttachmentField } from "@/components/feature/MCAttachmentField";
import { submitMCApplication } from "@/services/actions/mc";
import { workingDaysBetween } from "@/services/leave/rules";

export function MCApplicationForm({
  returnTo,
  childOptions,
  leaveTypeOptions,
  initialDate,
  closedDates,
}: {
  returnTo: string;
  childOptions?: { value: string; label: string }[];
  leaveTypeOptions?: { value: string; label: string; disabled?: boolean }[];
  initialDate?: string;
  closedDates: string[];
}) {
  const staff = Boolean(leaveTypeOptions && leaveTypeOptions.length > 0);

  const [dateFrom, setDateFrom] = useState(initialDate ?? "");
  const [dateTo, setDateTo] = useState(initialDate ?? "");
  const [dayPart, setDayPart] = useState<DayPart>("FULL");
  const closed = useMemo(() => new Set(closedDates), [closedDates]);
  const from = new Date(dateFrom);
  const to = new Date(dateTo);
  const days =
    Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from
      ? null
      : workingDaysBetween(from, to, dayPart, closed);

  const who: FormStep = {
    id: "who",
    title: "Who and What Kind",
    description: staff
      ? "Leave is deducted from the balance you pick here."
      : "Tell us who is going to be away.",
    fields: ["onBehalfOfStudentId", "leaveTypeId"],
    requiredFields: {
      ...(childOptions ? { onBehalfOfStudentId: "who this is for" } : {}),
      ...(staff ? { leaveTypeId: "a leave type" } : {}),
    },
    render: ({ fieldErrors }) => (
      <>
        <input type="hidden" name="returnTo" value={returnTo} />
        {childOptions && (
          <Select
            label="For"
            name="onBehalfOfStudentId"
            options={childOptions}
            placeholder="Choose a child"
            required
            error={fieldErrors?.onBehalfOfStudentId}
          />
        )}
        {staff && (
          <Select
            label="Leave Type"
            name="leaveTypeId"
            options={leaveTypeOptions!}
            placeholder="Choose"
            required
            error={fieldErrors?.leaveTypeId}
            hint="Your remaining balance is shown against each one."
          />
        )}
        {!childOptions && !staff && (
          <p className="text-sm text-secondary">
            This application is filed in your own name.
          </p>
        )}
      </>
    ),
  };

  const when: FormStep = {
    id: "when",
    title: "Dates",
    description:
      "Sundays and public holidays are not counted against your leave.",
    fields: ["dateFrom", "dateTo", "dayPart"],
    requiredFields: { dateFrom: "the start date", dateTo: "the end date" },
    render: ({ fieldErrors }) => (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <DatePicker
            label="From"
            name="dateFrom"
            defaultValue={initialDate}
            required
            error={fieldErrors?.dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
          />
          <DatePicker
            label="To"
            name="dateTo"
            defaultValue={initialDate}
            required
            error={fieldErrors?.dateTo}
            onChange={(event) => setDateTo(event.target.value)}
          />
        </div>
        <Select
          label="How Much of the Day"
          name="dayPart"
          defaultValue="FULL"
          options={[
            { value: "FULL", label: "Full day" },
            { value: "AM", label: "Morning only" },
            { value: "PM", label: "Afternoon only" },
          ]}
          hint="A half day counts as 0.5 and only excuses classes in that half. Ignored when the dates span more than one day."
          error={fieldErrors?.dayPart}
          onChange={(event) => setDayPart(event.target.value as DayPart)}
        />
        <p className="text-sm text-secondary">
          {days === null
            ? "Pick an end date on or after the start date."
            : `You're applying for ${days} day${days === 1 ? "" : "s"} of leave.`}
        </p>
      </>
    ),
  };

  const why: FormStep = {
    id: "why",
    title: "Reason",
    description: "The admin sees this when deciding.",
    fields: ["reason", "attachmentUrl"],
    requiredFields: { reason: "a reason" },
    render: ({ fieldErrors }) => (
      <>
        <Textarea
          label="Reason"
          name="reason"
          required
          hint="A sentence is enough — what happened and how long you need."
          error={fieldErrors?.reason}
        />
        <MCAttachmentField error={fieldErrors?.attachment} />
      </>
    ),
  };

  return (
    <StepForm
      action={submitMCApplication}
      steps={[who, when, why]}
      submitLabel="Submit Application"
      submitVariant="success"
      title="Could not submit the application"
      onCancel={
        <Link href={returnTo}>
          <Button type="button" variant="ghostDanger">
            Cancel
          </Button>
        </Link>
      }
    />
  );
}
