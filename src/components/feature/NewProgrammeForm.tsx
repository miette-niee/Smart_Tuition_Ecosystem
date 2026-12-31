"use client";

import { Plus } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { createProgramme } from "@/services/actions/programmes";
import { PROGRAMME_CATEGORY_OPTIONS } from "@/services/programmes";

export function NewProgrammeForm() {
  return (
    <ActionForm action={createProgramme} submitLabel="Create Draft" submitIcon={Plus} className="flex flex-col gap-4">
      <Select label="Category" name="category" required options={PROGRAMME_CATEGORY_OPTIONS} />
      <Input label="Name" name="name" required />
      <Textarea label="Description" name="description" required />
    </ActionForm>
  );
}
