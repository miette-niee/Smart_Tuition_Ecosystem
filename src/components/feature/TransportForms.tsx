"use client";

import { useRef, useState } from "react";
import { Bus, Check, LocateFixed, Pencil } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Input } from "@/components/ui/Input";
import { DatePicker } from "@/components/ui/DatePicker";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { createReservation, updatePickupTime } from "@/services/actions/transport";
import { formatTime, minutesToTime } from "@/lib/format";

export interface RouteOption {
  value: string;
  label: string;
}

function UseLocationButton({
  inputRef,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const [locating, setLocating] = useState(false);
  const toast = useToast();

  function setAddress(value: string) {
    if (inputRef.current) {
      inputRef.current.value = value;
      inputRef.current.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  async function reverseGeocode(latitude: number, longitude: number): Promise<string> {
    const coords = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
        { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) },
      );
      if (!response.ok) return coords;
      const data = await response.json();
      return typeof data?.display_name === "string" ? data.display_name : coords;
    } catch {
      return coords;
    }
  }

  function locate() {
    if (!navigator.geolocation) {
      toast("Location isn't available on this device.", "error");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        setAddress(await reverseGeocode(latitude, longitude));
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast("Could not get your location. Check permissions and try again.", "error");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <Button
      type="button"
      variant="secondary"
      icon={LocateFixed}
      loading={locating}
      onClick={locate}
      title="Use my current location"
    >
      Locate Me
    </Button>
  );
}

export function ReserveTransportForm({
  routeOptions,
  studentId,
}: {
  routeOptions: RouteOption[];
  studentId?: string;
}) {
  const addressRef = useRef<HTMLInputElement>(null);

  return (
    <ActionForm
      action={createReservation}
      submitLabel="Reserve"
      submitIcon={Bus}
      errorTitle="Could not reserve transport"
    >
      {({ fieldErrors }) => (
        <>
          {studentId && (
            <input type="hidden" name="studentId" value={studentId} />
          )}
          <Select
            label="Route"
            name="routeId"
            options={routeOptions}
            placeholder="Choose a route"
            required
            error={fieldErrors?.routeId}
          />
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Input
                ref={addressRef}
                label="Pickup Address"
                name="pickupAddress"
                required
                error={fieldErrors?.pickupAddress}
              />
            </div>
            <UseLocationButton inputRef={addressRef} />
          </div>
          <DatePicker
            mode="time"
            label="Preferred Pickup Time"
            name="pickupTime"
            defaultValue="15:30"
            required
            hint="Check the route's pickup window above — your driver only passes through in that range."
            error={fieldErrors?.pickupTime}
          />
        </>
      )}
    </ActionForm>
  );
}

function UpdatePickupForm({
  reservationId,
  pickupAddress,
  pickupTime,
  onSuccess,
}: {
  reservationId: string;
  pickupAddress: string;
  pickupTime: string;
  onSuccess?: () => void;
}) {
  const addressRef = useRef<HTMLInputElement>(null);

  return (
    <ActionForm
      action={updatePickupTime}
      submitLabel="Save Changes"
      submitIcon={Check}
      submitVariant="success"
      errorTitle="Could not update the pickup details"
      onSuccess={onSuccess}
      requireDirty
    >
      {({ fieldErrors }) => (
        <>
          <input type="hidden" name="reservationId" value={reservationId} />
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Input
                ref={addressRef}
                label="Pickup Address"
                name="pickupAddress"
                defaultValue={pickupAddress}
                required
                error={fieldErrors?.pickupAddress}
              />
            </div>
            <UseLocationButton inputRef={addressRef} />
          </div>
          <DatePicker
            mode="time"
            label="Pickup Time"
            name="pickupTime"
            defaultValue={pickupTime}
            required
            hint="Your driver sees the change immediately."
            error={fieldErrors?.pickupTime}
          />
        </>
      )}
    </ActionForm>
  );
}

export function PickupSection({
  reservationId,
  pickupAddress,
  pickupTime,
  locked,
}: {
  reservationId: string;
  pickupAddress: string;
  pickupTime: number;
  locked: boolean;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <>
      <dl className="grid gap-3 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-secondary">Pickup time</dt>
          <dd className="mt-0.5 text-sm text-primary">{formatTime(pickupTime)}</dd>
        </div>
        <div className="flex items-end justify-between gap-3 sm:col-span-2">
          <div className="min-w-0">
            <dt className="text-xs text-secondary">Pickup address</dt>
            <dd className="mt-0.5 truncate text-sm text-primary">{pickupAddress}</dd>
          </div>
          <Button
            variant="secondary"
            icon={Pencil}
            onClick={() => setEditing(true)}
            disabled={locked}
          >
            Rearrange
          </Button>
        </div>
      </dl>

      <Modal open={editing} onClose={() => setEditing(false)} title="Rearrange Pickup">
        <UpdatePickupForm
          reservationId={reservationId}
          pickupAddress={pickupAddress}
          pickupTime={minutesToTime(pickupTime)}
          onSuccess={() => setEditing(false)}
        />
      </Modal>
    </>
  );
}
