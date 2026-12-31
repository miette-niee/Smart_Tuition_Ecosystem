"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { createPortal } from "react-dom";
import { LogOut, Menu, X } from "lucide-react";
import { Role } from "@prisma/client";
import { cn } from "@/lib/cn";
import { PrefetchLink } from "@/components/ui/PrefetchLink";
import { visibleNavItems } from "./nav";
import { isActive } from "./Sidebar";
import { iconMotion } from "@/components/ui/iconMotion";
import { StaffClockButton } from "@/components/feature/StaffClockButton";

export function MobileNavDrawer({
  role,
  hiddenHrefs,
  unreadMessagesCount,
  todayAttendance,
}: {
  role: Role;
  hiddenHrefs?: string[];
  unreadMessagesCount?: number;
  todayAttendance?: { clockInAt: Date | null; clockOutAt: Date | null } | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const items = visibleNavItems(role, hiddenHrefs);
  const rootHref = items[0].href;
  const allHrefs = items.map((item) => item.href);
  const showClock = role === Role.ADMIN && todayAttendance !== undefined;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-secondary hover:bg-surface hover:text-primary md:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden />
      </button>

      {open && createPortal(
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 h-full w-full cursor-default bg-primary/30 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
            tabIndex={-1}
          />
          <div className="relative flex h-full w-[82%] max-w-xs animate-drawer-in flex-col overflow-y-auto border-r border-border bg-bg pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-[4px_0_24px_rgba(0,0,0,0.1)]">
            <div className="flex items-center justify-between px-4 py-4">
              <p className="text-sm font-semibold text-primary">Bright Path Tuition</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-md text-secondary hover:text-error"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            {showClock && (
              <div className="border-b border-border px-4 pb-4">
                <StaffClockButton today={todayAttendance ?? null} />
              </div>
            )}

            <ul className="flex flex-1 flex-col gap-0.5 p-2">
              {items.map((item) => {
                const active = isActive(pathname, item.href, rootHref, allHrefs);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <PrefetchLink
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-12 items-center gap-3 rounded-lg px-3 py-3 text-sm transition-colors active:bg-surface",
                        active ? "bg-surface font-medium text-primary" : "text-primary hover:bg-surface",
                      )}
                    >
                      <Icon
                        className={cn("h-4 w-4 shrink-0", active ? "text-primary" : "text-secondary")}
                        data-motion={iconMotion(Icon)}
                        aria-hidden
                        strokeWidth={active ? 2.5 : 2}
                      />
                      <span className="flex-1">{item.href === rootHref ? "Home" : item.label}</span>
                      {item.href.endsWith("/messages") && (unreadMessagesCount ?? 0) > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-success px-1 text-[10px] font-semibold text-on-fill">
                          {unreadMessagesCount}
                        </span>
                      )}
                    </PrefetchLink>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-border p-2">
              <form action="/api/auth/sign-out" method="post">
                <button
                  type="submit"
                  className="flex min-h-12 w-full items-center gap-3 rounded-lg px-4 py-3 text-sm text-primary transition-colors hover:bg-surface active:bg-surface"
                >
                  <LogOut className="h-4 w-4 shrink-0 text-secondary" data-motion={iconMotion(LogOut)} aria-hidden />
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
