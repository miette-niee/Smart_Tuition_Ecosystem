"use client";

import { useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";

function subscribe() {
  return () => {};
}

export function WebOnly({ children }: { children: React.ReactNode }) {
  const isNative = useSyncExternalStore(
    subscribe,
    () => Capacitor.isNativePlatform(),
    () => false,
  );

  if (isNative) return null;
  return <>{children}</>;
}
