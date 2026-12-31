"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { InfoHint } from "@/components/ui/InfoHint";
import { ActionForm } from "@/components/feature/ActionForm";
import { addGuardian } from "@/services/actions/settings";

export function GuardianForm({
  relationshipTypes,
  returnTo,
}: {
  relationshipTypes: { value: string; label: string }[];
  returnTo: string;
}) {
  const router = useRouter();

  return (
    <ActionForm
      action={addGuardian}
      submitLabel="Add Parent / Guardian"
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not add that parent / guardian"
      onSuccess={() => router.push(returnTo)}
      requireDirty
      footer={
        <Link href={returnTo}>
          <Button type="button" variant="ghostDanger">
            Cancel
          </Button>
        </Link>
      }
    >
      {({ fieldErrors }) => (
        <>
          <Select
            label="Relationship to You"
            name="relationshipTypeId"
            options={relationshipTypes}
            placeholder="Choose a relationship"
            required
            error={fieldErrors?.relationshipTypeId}
          />
          <Input label="Full Name" name="name" required error={fieldErrors?.name} />
          <Input label="Phone" name="phone" required error={fieldErrors?.phone} />
          <Input label="Email" name="email" type="email" required error={fieldErrors?.email} />
          <Input label="Address Line 1" name="addressLine1" />
          <Input label="Address Line 2" name="addressLine2" />
          <Input label="Postcode" name="postcode" />
          <Input label="City" name="city" />
          <Input label="State" name="state" />
          <Input label="Country" name="country" />
          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-primary">
            <input
              type="checkbox"
              name="isEmergencyContact"
              value="on"
              defaultChecked
              className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
            />
            <span className="inline-flex items-center gap-1">
              Mark as Emergency Contact
              <InfoHint
                label="Emergency contact"
                text="The center calls whoever is marked here if something happens to you."
              />
            </span>
          </label>
        </>
      )}
    </ActionForm>
  );
}
