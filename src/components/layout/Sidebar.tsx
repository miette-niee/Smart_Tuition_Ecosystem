"use client";

import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { Role } from "@prisma/client";
import { cn } from "@/lib/cn";
import { PrefetchLink } from "@/components/ui/PrefetchLink";
import { NAV_ACTIVE_ALIASES, visibleNavItems } from "./nav";
import { iconMotion } from "@/components/ui/iconMotion";
import { SIDEBAR_COOKIE } from "./sidebarState";

export function isActive(
  pathname: string,
  href: string,
  rootHref: string,
  allHrefs: string[],
) {
  const effectivePathname = NAV_ACTIVE_ALIASES[pathname] ?? pathname;
  if (href === rootHref) return effectivePathname === rootHref;
  const matches = (candidate: string) =>
    effectivePathname === candidate || effectivePathname.startsWith(`${candidate}/`);
  if (!matches(href)) return false;
  return !allHrefs.some(
    (other) => other !== href && other.length > href.length && matches(other),
  );
}

const WIDE_QUERY = "(min-width: 1024px)";

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useLabelsShown(collapsed: boolean) {
  const wide = useSyncExternalStore(
    subscribeToWidth,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => true,
  );
  return wide && !collapsed;
}

export function Sidebar({
  role,
  defaultCollapsed,
  order,
  hiddenHrefs,
  unreadMessagesCount,
}: {
  role: Role;
  defaultCollapsed: boolean;
  order?: string[];
  hiddenHrefs?: string[];
  unreadMessagesCount?: number;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const labelsShown = useLabelsShown(collapsed);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  const defaultItems = visibleNavItems(role, hiddenHrefs);
  const items =
    order && order.length > 0
      ? [
          ...order
            .map((href) => defaultItems.find((item) => item.href === href))
            .filter((item): item is (typeof defaultItems)[number] => !!item),
          ...defaultItems.filter((item) => !order.includes(item.href)),
        ]
      : defaultItems;
  const rootHref = defaultItems[0].href;

  return (
    <nav
      aria-label="Main"
      className={cn(
        "sticky top-0 hidden h-screen min-w-0 shrink-0 self-start overflow-hidden border-r border-border bg-bg transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none md:block md:w-14",
        collapsed ? "lg:w-14" : "lg:w-52",
      )}
    >
      <div className="flex h-full flex-col">
        <div
          className={cn(
            "relative flex h-14 items-center border-b border-border px-2 lg:pl-3",
            collapsed ? "lg:pr-0" : "lg:pr-12",
          )}
        >
          <span className="mx-auto text-sm font-semibold text-primary lg:hidden">
            BP
          </span>

          <span
            aria-hidden={collapsed}
            className={cn(
              "hidden min-w-0 flex-1 truncate text-sm font-semibold whitespace-nowrap text-primary transition-opacity duration-200 lg:inline",
              collapsed && "lg:opacity-0",
            )}
          >
            Bright Path
          </span>

          <button
            type="button"
            onClick={toggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="absolute top-2.5 right-2.5 hidden h-9 w-9 items-center justify-center rounded-lg text-secondary hover:bg-surface hover:text-primary lg:flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden />
            )}
          </button>
        </div>

        <ul className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-2 lg:pt-4">
          {items.map((item) => {
            const active = isActive(
              pathname,
              item.href,
              rootHref,
              items.map((i) => i.href),
            );
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <PrefetchLink
                  href={item.href}
                  title={labelsShown ? undefined : item.label}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors lg:justify-start lg:px-3",
                    active
                      ? "bg-surface font-medium text-primary"
                      : "text-secondary hover:bg-surface hover:text-primary",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" data-motion={iconMotion(Icon)} aria-hidden />
                  <span
                    aria-hidden={collapsed}
                    className={cn(
                      "hidden min-w-0 flex-1 items-center justify-between gap-2 whitespace-nowrap transition-opacity duration-200 lg:flex",
                      collapsed && "lg:opacity-0",
                    )}
                  >
                    <span className="truncate">{item.label}</span>
                    {item.href.endsWith("/messages") && (unreadMessagesCount ?? 0) > 0 && (
                      <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-success px-1 text-[10px] font-semibold text-on-fill">
                        {unreadMessagesCount}
                      </span>
                    )}
                  </span>
                </PrefetchLink>
              </li>
            );
          })}
        </ul>

        <div className="border-t border-border p-2">
          <form action="/api/auth/sign-out" method="post">
            <button
              type="submit"
              title={labelsShown ? undefined : "Sign out"}
              className={cn(
                "flex w-full items-center justify-center gap-3 rounded-lg px-2.5 py-2 text-sm text-secondary transition-colors hover:bg-surface hover:text-primary lg:justify-start lg:px-3",
              )}
            >
              <LogOut className="h-4 w-4 shrink-0" data-motion={iconMotion(LogOut)} aria-hidden />
              <span
                aria-hidden={collapsed}
                className={cn(
                  "hidden whitespace-nowrap transition-opacity duration-200 lg:inline",
                  collapsed && "lg:opacity-0",
                )}
              >
                Sign out
              </span>
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}
