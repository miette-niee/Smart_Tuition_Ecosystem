"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

type PrefetchLinkProps = Omit<ComponentProps<typeof Link>, "prefetch">;

export function PrefetchLink({ onMouseEnter, onFocus, onTouchStart, ...props }: PrefetchLinkProps) {
  const [intent, setIntent] = useState(false);

  return (
    <Link
      {...props}
      prefetch={intent ? true : "auto"}
      onMouseEnter={(event) => {
        setIntent(true);
        onMouseEnter?.(event);
      }}
      onFocus={(event) => {
        setIntent(true);
        onFocus?.(event);
      }}
      onTouchStart={(event) => {
        setIntent(true);
        onTouchStart?.(event);
      }}
    />
  );
}
