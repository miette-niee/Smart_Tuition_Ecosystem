"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Input";
import { updateMaintenanceBanner } from "@/services/actions/admin";

export function MaintenanceBannerForm({
  active: initialActive,
  message,
}: {
  active: boolean;
  message: string;
}) {
  const [active, setActive] = useState(initialActive);

  return (
    <ActionForm
      action={updateMaintenanceBanner}
      submitLabel="Save"
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not save the banner"
      requireDirty
    >
      <div className="flex flex-col gap-4">
        <input type="hidden" name="maintenance_banner_active" value={active ? "true" : "false"} />
        <div className="flex items-center gap-3">
          <Switch checked={active} onChange={setActive} label="Show maintenance banner" />
          <div>
            <p className="text-sm font-medium text-primary">Show maintenance banner</p>
            <p className="text-xs text-secondary">
              When on, every signed-in user sees this message at the top of every page.
            </p>
          </div>
        </div>

        <Textarea
          label="Banner Message"
          name="maintenance_banner_message"
          defaultValue={message}
          rows={3}
          hint="Shown as-is. Leave blank to use the default maintenance message."
        />
      </div>
    </ActionForm>
  );
}
