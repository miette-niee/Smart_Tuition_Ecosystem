"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { pingDriverLocation, setDutyStatus } from "@/services/actions/transport";
import { relativeTime } from "@/lib/format";

const PING_INTERVAL_MS = 30_000;

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}
const isTabVisible = () => document.visibilityState === "visible";
const assumeVisibleOnServer = () => true;

const noSubscription = () => () => {};
const hasGeolocation = () => "geolocation" in navigator;
const assumeSupportedOnServer = () => true;

export function DutyToggle({
  initialOnDuty,
  lastPingAt,
}: {
  initialOnDuty: boolean;
  lastPingAt: Date | null;
}) {
  const [onDuty, setOnDuty] = useState(initialOnDuty);
  const [pending, startTransition] = useTransition();
  const [lastSent, setLastSent] = useState<Date | null>(lastPingAt);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [pingError, setPingError] = useState<string | null>(null);
  const toast = useToast();

  const visible = useSyncExternalStore(
    subscribeToVisibility,
    isTabVisible,
    assumeVisibleOnServer,
  );
  const paused = onDuty && !visible;

  const geoSupported = useSyncExternalStore(
    noSubscription,
    hasGeolocation,
    assumeSupportedOnServer,
  );

  const sendPing = useCallback(() => {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        setGeoError(null);
        const result = await pingDriverLocation(
          position.coords.latitude,
          position.coords.longitude,
        );
        if (result.ok) {
          setLastSent(new Date());
          setPingError(null);
        } else {
          setPingError(result.error);
        }
      },
      (error) => {
        setGeoError(
          error.code === error.PERMISSION_DENIED
            ? "Location permission is blocked. Allow location for this site in your browser settings, then toggle duty again."
            : "Could not read your location just now. It will retry in 30 seconds.",
        );
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 10_000 },
    );
  }, []);

  useEffect(() => {
    if (!onDuty || !visible || !geoSupported) return;
    sendPing();
    const timer = setInterval(sendPing, PING_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [onDuty, visible, geoSupported, sendPing]);

  const locationProblem = geoSupported
    ? (geoError ?? pingError)
    : "This browser cannot share a location. Families will see your last known position instead.";

  function toggle() {
    const next = !onDuty;
    startTransition(async () => {
      const result = await setDutyStatus(next);
      if (result.ok) {
        setOnDuty(next);
        if (!next) {
          setLastSent(null);
          setPingError(null);
        }
        if (result.message) toast(result.message, "success");
      } else {
        toast(result.error, "error");
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-primary">Location Sharing</p>
            <Badge tone={onDuty ? "success" : "neutral"}>
              {onDuty ? "On duty" : "Off duty"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-secondary">
            {onDuty
              ? paused
                ? "Paused — this tab is in the background. Bring it back to the front to resume."
                : lastSent
                  ? `Last sent ${relativeTime(lastSent)}. Updating every 30 seconds.`
                  : "Waiting for the first location fix…"
              : "Families see nothing while you are off duty."}
          </p>
        </div>

        <Button
          onClick={toggle}
          loading={pending}
          variant={onDuty ? "destructive" : "primary"}
        >
          {onDuty ? "Go off duty" : "Go on duty"}
        </Button>
      </div>

      {locationProblem && (
        <ErrorState title="Location Not Shared" description={locationProblem} />
      )}

      <div className="rounded-lg border border-border bg-surface p-4">
        <p className="text-sm font-medium text-primary">
          How this works, and what it cannot do
        </p>
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-4 text-sm text-secondary">
          <li>
            Your location is sent every 30 seconds only while this tab is open
            and in front of you.
          </li>
          <li>
            It stops when you lock the phone or switch apps — browsers suspend
            background work, so continuous tracking is not possible here.
          </li>
          <li>
            Families see &ldquo;last known location, updated X minutes ago&rdquo;
            — never a live trail.
          </li>
          <li>
            Going off duty deletes the shared location. Nothing older than 24
            hours is kept.
          </li>
        </ul>
      </div>
    </div>
  );
}
