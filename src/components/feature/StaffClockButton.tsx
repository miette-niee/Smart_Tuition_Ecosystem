"use client";

import { useTransition } from "react";
import { LogIn, LogOut } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { staffClockIn, staffClockOut } from "@/services/actions/staffAttendance";
import { formatTime12h } from "@/lib/format";

export function StaffClockButton({
  today,
}: {
  today: { clockInAt: Date | null; clockOutAt: Date | null } | null;
}) {
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  function handleClick(kind: "in" | "out") {
    if (!("geolocation" in navigator)) {
      toast("This browser cannot share your location.", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const formData = new FormData();
        formData.set("lat", String(position.coords.latitude));
        formData.set("lng", String(position.coords.longitude));

        startTransition(async () => {
          const action = kind === "in" ? staffClockIn : staffClockOut;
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

  if (today?.clockOutAt) {
    return (
      <span className="text-sm text-secondary">
        Clocked out {formatTime12h(today.clockOutAt)}
      </span>
    );
  }

  if (today?.clockInAt) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-sm text-secondary">
          Clocked in {formatTime12h(today.clockInAt)}
        </span>
        <Button
          type="button"
          variant="secondary"
          icon={LogOut}
          loading={pending}
          onClick={() => handleClick("out")}
        >
          Clock Out
        </Button>
      </div>
    );
  }

  return (
    <Button
      type="button"
      variant="secondary"
      icon={LogIn}
      loading={pending}
      onClick={() => handleClick("in")}
    >
      Clock In
    </Button>
  );
}
