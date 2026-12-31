"use client";

import { useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { ActionButton } from "@/components/feature/ActionForm";
import { cancelReservation, reassignReservationRoute } from "@/services/actions/transport";
import { useActionResult } from "@/lib/useActionResult";

export function ReservationActions({
  reservationId,
  studentName,
  routeOptions,
}: {
  reservationId: string;
  studentName: string;
  routeOptions: { value: string; label: string }[];
}) {
  const [reassigning, setReassigning] = useState(false);
  const [routeId, setRouteId] = useState(routeOptions[0]?.value ?? "");
  const [, formAction, pending] = useActionResult(reassignReservationRoute, {
    onSuccess: () => {
      setReassigning(false);
    },
  });

  if (reassigning) {
    return (
      <div className="flex items-center justify-end gap-2">
        <div className="w-40">
          <Select
            options={routeOptions}
            value={routeId}
            onChange={(event) => {
              const next = event.target.value;
              setRouteId(next);
              const data = new FormData();
              data.set("reservationId", reservationId);
              data.set("routeId", next);
              formAction(data);
            }}
            name="routeId"
            aria-label="Move to route"
            disabled={pending}
          />
        </div>
        <Button
          type="button"
          variant="ghostDanger"
          size="md"
          onClick={() => setReassigning(false)}
        >
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <div className="flex justify-end gap-2">
      {routeOptions.length > 0 && (
        <Button
          type="button"
          variant="secondary"
          size="md"
          icon={ArrowRightLeft}
          onClick={() => setReassigning(true)}
        >
          Reassign Driver
        </Button>
      )}
      <ActionButton
        action={cancelReservation}
        fields={{ reservationId }}
        label="Cancel"
        icon="delete"
        variant="danger"
        size="md"
        confirm={`Cancel ${studentName}'s transport reservation? They will need a new booking to ride again.`}
      />
    </div>
  );
}
