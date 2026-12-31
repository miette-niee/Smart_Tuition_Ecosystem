"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/DatePicker";
import { StepForm, type FormStep } from "@/components/feature/StepForm";
import { saveRoute } from "@/services/actions/transport";
import { minutesToTime } from "@/lib/format";

export interface RouteDraft {
  id: string;
  name: string;
  areasServed: string;
  driverId: string;
  monthlyFee: number;
  pickupWindowStart: number | null;
  pickupWindowEnd: number | null;
}

export function RouteForm({
  driverOptions,
  route,
}: {
  driverOptions: { value: string; label: string }[];
  route?: RouteDraft;
}) {
  const details: FormStep = {
    id: "route",
    title: "Route",
    description: "Where the van goes, and what it costs a family each month.",
    fields: ["name", "areasServed", "monthlyFee"],
    requiredFields: {
      name: "a route name",
      areasServed: "the areas served",
    },
    render: ({ fieldErrors }) => (
      <>
        {route && <input type="hidden" name="id" value={route.id} />}
        <Input
          label="Route Name"
          name="name"
          defaultValue={route?.name}
          required
          error={fieldErrors?.name}
        />
        <Input
          label="Areas Served"
          name="areasServed"
          defaultValue={route?.areasServed}
          required
          hint="Comma-separated neighbourhoods."
          error={fieldErrors?.areasServed}
        />
        <Input
          label="Monthly Fee (RM)"
          name="monthlyFee"
          type="number"
          min={0}
          step="0.01"
          defaultValue={route?.monthlyFee ?? 0}
          error={fieldErrors?.monthlyFee}
          hint="Charged per student per month, whatever the number of pickups."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <DatePicker
            mode="time"
            label="Pickup Window Starts"
            name="pickupWindowStart"
            defaultValue={
              route?.pickupWindowStart != null
                ? minutesToTime(route.pickupWindowStart)
                : undefined
            }
            error={fieldErrors?.pickupWindowStart}
            hint="Leave both times blank if this isn't scheduled yet."
          />
          <DatePicker
            mode="time"
            label="Pickup Window Ends"
            name="pickupWindowEnd"
            defaultValue={
              route?.pickupWindowEnd != null
                ? minutesToTime(route.pickupWindowEnd)
                : undefined
            }
            error={fieldErrors?.pickupWindowEnd}
          />
        </div>
      </>
    ),
  };

  const driver: FormStep = {
    id: "driver",
    title: "Driver",
    description: "Seat capacity comes from the assigned driver's vehicle.",
    fields: ["driverId"],
    render: () => (
      <Select
        label="Driver"
        name="driverId"
        options={driverOptions}
        placeholder="Unassigned"
        defaultValue={route?.driverId}
        hint="Leave unassigned until a driver is confirmed. Bookings are refused on a route with no driver."
      />
    ),
  };

  return (
    <StepForm
      action={saveRoute}
      steps={[details, driver]}
      submitLabel={route ? "Save Route" : "Create Route"}
      submitIcon={route ? Check : undefined}
      submitVariant="success"
      title="Could not save the route"
      onCancel={
        <Link href="/admin/transport">
          <Button type="button" variant="ghostDanger">
            Cancel
          </Button>
        </Link>
      }
    />
  );
}
