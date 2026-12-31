"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Flag, LogOut, Navigation } from "lucide-react";
import { StrikeBell } from "@/components/ui/StrikeBell";
import { cn } from "@/lib/cn";
import { Role } from "@prisma/client";
import { signOutAction } from "@/services/actions/auth";
import { switchDemoAccount } from "@/services/actions/demo";
import { markNotificationsRead } from "@/services/actions/notifications";
import type { DemoAccount } from "@/lib/demo-accounts";
import { ROLE_LABEL } from "./nav";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { MobileNavDrawer } from "./MobileNavDrawer";
import { BOTTOM_TAB_ROLES } from "./nav";

export interface Notification {
  id: string;
  title: string;
  detail: string;
  at: Date;
  tone?: "neutral" | "warning" | "error";
  href?: string;
  unread?: boolean;
}

const NAVIGATE_ROLES: Role[] = [Role.STUDENT, Role.PARENT, Role.DRIVER, Role.TUTOR];

export function TopBar({
  name,
  role,
  email,
  notifications,
  demoAccounts,
  hiddenNavHrefs,
  unreadMessagesCount,
  todayAttendance,
  navigateUrl,
}: {
  name: string;
  role: Role;
  email?: string;
  notifications: Notification[];
  demoAccounts: DemoAccount[];
  hiddenNavHrefs?: string[];
  unreadMessagesCount?: number;
  todayAttendance?: { clockInAt: Date | null; clockOutAt: Date | null } | null;
  navigateUrl?: string | null;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const unreadCount = notifications.filter((notification) => notification.unread).length;
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onClickOutside(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 flex min-h-14 shrink-0 items-center justify-between gap-1 border-b border-border bg-bg/85 px-2 pt-[env(safe-area-inset-top)] backdrop-blur-lg md:gap-3 md:bg-bg md:px-5 md:backdrop-blur-none">
      <div className="flex min-w-0 items-center gap-1 md:hidden">
        {BOTTOM_TAB_ROLES.has(role) ? (
          <span className="w-2" aria-hidden />
        ) : (
          <MobileNavDrawer
            role={role}
            hiddenHrefs={hiddenNavHrefs}
            unreadMessagesCount={unreadMessagesCount}
            todayAttendance={todayAttendance}
          />
        )}
        <span className="truncate text-sm font-semibold text-primary">
          Bright Path Tuition
        </span>
      </div>
      <span className="hidden md:block" />

      <div className="flex items-center gap-1">
        {navigateUrl && NAVIGATE_ROLES.includes(role) && (
          <a
            href={navigateUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Navigate to the center"
            title="Navigate to the center"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-secondary hover:bg-surface hover:text-primary"
          >
            <Navigation className="h-4 w-4" aria-hidden />
          </a>
        )}

        <Link
          href="/report"
          aria-label="Report a problem"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-secondary hover:bg-surface hover:text-primary"
        >
          <Flag className="h-4 w-4" aria-hidden />
        </Link>

        <button
          type="button"
          onClick={() => {
            setNotificationsOpen(true);
            if (unreadCount > 0) void markNotificationsRead();
          }}
          aria-label={`Notifications (${notifications.length}, ${unreadCount} unread)`}
          className="relative flex h-11 w-11 items-center justify-center rounded-lg text-secondary hover:bg-surface hover:text-primary"
        >
          <StrikeBell className="h-4 w-4" aria-hidden />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-semibold text-on-fill">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            className="flex h-11 items-center gap-2 rounded-lg px-2 text-sm text-primary hover:bg-surface"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface text-xs font-medium text-secondary">
              {name.slice(0, 1).toUpperCase()}
            </span>
            <span className="hidden max-w-[10rem] truncate sm:inline">{name}</span>
            <ChevronDown className="h-4 w-4 text-secondary" aria-hidden />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1 w-56 rounded-lg border border-border bg-bg p-1">
              <div className="border-b border-border px-3 py-2">
                <p className="truncate text-sm font-medium text-primary">{name}</p>
                <p className="text-xs text-secondary">{ROLE_LABEL[role]}</p>
              </div>
              {demoAccounts.length > 0 && (
                <div className="border-b border-border py-1">
                  <p className="px-3 pt-1 pb-1.5 text-xs font-medium text-secondary">
                    Switch demo account
                  </p>
                  {demoAccounts.map((account) => {
                    const current = account.email === email;
                    return (
                      <form key={account.email} action={switchDemoAccount}>
                        <input
                          type="hidden"
                          name="email"
                          value={account.email}
                        />
                        <button
                          type="submit"
                          disabled={current}
                          className={cn(
                            "flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-3 text-left text-sm",
                            current
                              ? "text-secondary"
                              : "text-primary hover:bg-surface",
                          )}
                        >
                          <span className="truncate">
                            {ROLE_LABEL[account.role]}
                            <span className="ml-1 text-xs text-secondary">
                              {account.name}
                            </span>
                          </span>
                          {current && (
                            <Check
                              className="h-4 w-4 shrink-0 text-secondary"
                              aria-hidden
                            />
                          )}
                        </button>
                      </form>
                    );
                  })}
                </div>
              )}

              <form action={signOutAction}>
                <button
                  type="submit"
                  className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm text-primary hover:bg-surface"
                >
                  <LogOut className="h-4 w-4 text-secondary" aria-hidden />
                  Sign out
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        title="Notifications"
        className="max-h-[95vh] sm:max-w-3xl"
      >
        {notifications.length === 0 ? (
          <EmptyState
            title="Nothing Needs Your Attention"
            description="New approvals, due dates and fee reminders will appear here."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {notifications.map((notification) => {
              const body = (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-primary">
                      {notification.title}
                    </p>
                    {notification.tone && notification.tone !== "neutral" && (
                      <Badge tone={notification.tone}>Action needed</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-secondary">
                    {notification.detail}
                  </p>
                </>
              );

              return (
                <li
                  key={notification.id}
                  className={cn(
                    "rounded-lg border p-3",
                    notification.unread ? "border-border bg-surface" : "border-border",
                  )}
                >
                  {notification.href ? (
                    <Link
                      href={notification.href}
                      onClick={() => setNotificationsOpen(false)}
                      className="block"
                    >
                      {body}
                    </Link>
                  ) : (
                    body
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Modal>
    </header>
  );
}
