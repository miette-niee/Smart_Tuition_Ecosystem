"use client";

import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function OfflineOverlay() {
  const isOffline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  );

  if (!isOffline) return null;

  return (
    <section
      role="alert"
      aria-live="assertive"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-bg px-4 text-center"
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-warning-surface text-warning">
        <WifiOff className="h-7 w-7" aria-hidden="true" />
      </span>
      <hgroup className="max-w-md">
        <h2 className="text-xl text-primary sm:text-2xl">No Internet Connection</h2>
        <p className="mt-2 text-sm text-secondary">
          You&apos;re offline. Nothing you do here will save until the
          connection comes back — this screen closes on its own the moment
          it does.
        </p>
      </hgroup>
    </section>
  );
}
