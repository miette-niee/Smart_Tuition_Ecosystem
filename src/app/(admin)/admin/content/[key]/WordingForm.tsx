"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { StepForm, type FormStep } from "@/components/feature/StepForm";
import { savePageContent } from "@/services/actions/content";

export function WordingForm({
  slotKey,
  defaultTitle,
  defaultSubtitle,
  title,
  subtitle,
}: {
  slotKey: string;
  defaultTitle: string;
  defaultSubtitle?: string;
  title: string;
  subtitle: string;
}) {
  const step: FormStep = {
    id: "wording",
    title: "Heading and Sublabel",
    description: "Leave a field empty to fall back to the built-in wording.",
    fields: ["title", "subtitle"],
    render: ({ fieldErrors }) => (
      <>
        <input type="hidden" name="key" value={slotKey} />
        <Input
          label="Heading"
          name="title"
          defaultValue={title}
          error={fieldErrors?.title}
          hint={`Built-in: ${defaultTitle}`}
        />
        <Textarea
          label="Sublabel"
          name="subtitle"
          rows={3}
          defaultValue={subtitle}
          error={fieldErrors?.subtitle}
          hint={
            defaultSubtitle
              ? `Built-in: ${defaultSubtitle}`
              : "Keep it to one sentence so it holds a single line."
          }
        />
        <p className="text-sm text-secondary">
          Placeholders in braces are filled in per student —{" "}
          <code className="font-mono text-xs">{"{gradeLevel}"}</code> becomes
          their year group, so one line covers every form.
        </p>
      </>
    ),
  };

  return (
    <StepForm
      action={savePageContent}
      steps={[step]}
      submitLabel="Save Wording"
      submitIcon={Check}
      submitVariant="success"
      title="Could not save the wording"
      onCancel={
        <Link href="/admin/content">
          <Button type="button" variant="ghostDanger">
            Cancel
          </Button>
        </Link>
      }
    />
  );
}
