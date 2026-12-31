"use client";

import { Check } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Textarea } from "@/components/ui/Input";
import { updateBannedWords } from "@/services/actions/admin";

export function BannedWordsForm({ words }: { words: string[] }) {
  return (
    <ActionForm
      action={updateBannedWords}
      submitLabel="Save"
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not save the banned word list"
      requireDirty
    >
      <Textarea
        label="Banned words"
        name="banned_words"
        defaultValue={words.join("\n")}
        rows={8}
        hint={`${words.length} word${words.length === 1 ? "" : "s"} currently banned.`}
      />
    </ActionForm>
  );
}
