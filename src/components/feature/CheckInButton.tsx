"use client";

import { useTransition } from "react";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/services/actions/result";

type Action = (
  prev: ActionResult | null,
  formData: FormData,
) => Promise<ActionResult>;

export function CheckInButton({
  action,
  fields,
  label = "Check In",
}: {
  action: Action;
  fields: Record<string, string>;
  label?: string;
}) {
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  function handleClick() {
    if (!("geolocation" in navigator)) {
      toast("This browser cannot share your location.", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const formData = new FormData();
        for (const [key, value] of Object.entries(fields)) {
          formData.set(key, value);
        }
        formData.set("lat", String(position.coords.latitude));
        formData.set("lng", String(position.coords.longitude));

        startTransition(async () => {
          const result = await action(null, formData);
          if (result.ok) {
            if (result.message) toast(result.message, "success");
          } else {
            toast(result.error, "error");
          }
        });
      },
      (error) => {
        toast(
          error.code === error.PERMISSION_DENIED
            ? "Location permission is blocked. Allow location for this site, then try again."
            : "Could not read your location just now. Try again.",
          "error",
        );
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      icon={MapPin}
      loading={pending}
      onClick={handleClick}
    >
      {label}
    </Button>
  );
}
