"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StepForm, type FormStep } from "@/components/feature/StepForm";
import { saveContentBlock } from "@/services/actions/content";

const TONE_OPTIONS = [
  { value: "INFO", label: "Plain — grey box" },
  { value: "WARNING", label: "Attention — amber box" },
  { value: "SUCCESS", label: "Positive — green box" },
];

export function BlockForm({
  pageKey,
  block,
}: {
  pageKey: string;
  block?: { id: string; heading: string | null; body: string | null; tone: string };
}) {
  const step: FormStep = {
    id: "block",
    title: "Box Content",
    description: "Appears on the page directly under that heading.",
    fields: ["heading", "body", "tone"],
    render: ({ fieldErrors }) => (
      <>
        <input type="hidden" name="pageKey" value={pageKey} />
        {block && <input type="hidden" name="id" value={block.id} />}

        <Input
          label="Heading"
          name="heading"
          defaultValue={block?.heading ?? ""}
          error={fieldErrors?.heading}
        />
        <Textarea
          label="Text"
          name="body"
          rows={6}
          defaultValue={block?.body ?? ""}
          error={fieldErrors?.body}
          hint="Line breaks are kept. Plain text only — no HTML."
        />
        <Select
          label="Style"
          name="tone"
          options={TONE_OPTIONS}
          defaultValue={block?.tone ?? "INFO"}
        />
      </>
    ),
  };

  return (
    <StepForm
      action={saveContentBlock}
      steps={[step]}
      submitLabel={block ? "Save Box" : "Add Box"}
      submitIcon={block ? Check : undefined}
      submitVariant="success"
      title="Could not save the box"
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
