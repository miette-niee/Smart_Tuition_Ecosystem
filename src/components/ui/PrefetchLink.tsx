"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

type PrefetchLinkProps = Omit<
  ComponentProps<typeof Link>,
  "prefetch" | "onMouseEnter" | "onFocus" | "onTouchStart"
>;

export function PrefetchLink(props: PrefetchLinkProps) {
  const [intent, setIntent] = useState(false);
  const showIntent = () => setIntent(true);

  return (
    <Link
      {...props}
      prefetch={intent ? true : "auto"}
      onMouseEnter={showIntent}
      onFocus={showIntent}
      onTouchStart={showIntent}
    />
  );
}
