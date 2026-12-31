"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutList, LogOut } from "lucide-react";
import type { Role } from "@prisma/client";
import { cn } from "@/lib/cn";
import { isActive } from "./Sidebar";
import { Modal } from "@/components/ui/Modal";
import { PrefetchLink } from "@/components/ui/PrefetchLink";
import { visibleNavItems, type NavItem } from "./nav";

function TabContent({
  icon: Icon,
  label,
  active,
  badge,
}: {
  icon: NavItem["icon"];
  label: string;
  active: boolean;
  badge?: number;
}) {
  return (
    <>
      <span
        className={cn(
          "relative flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-200",
          active ? "bg-surface text-primary" : "text-secondary",
        )}
      >
        <Icon
          className="h-5 w-5"
          strokeWidth={active ? 2.25 : 1.75}
          aria-hidden
        />
        {badge !== undefined && badge > 0 && (
          <span className="absolute -top-1 right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-semibold text-on-fill">
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </span>
      <span
        className={cn(
          "text-[11px] leading-none",
          active ? "font-semibold text-primary" : "text-secondary",
        )}
      >
        {label}
      </span>
    </>
  );
}

const TAB_CLASS =
  "flex h-full w-full flex-col items-center justify-center gap-1 transition-transform active:scale-95";

const TILE_CLASS =
  "flex flex-col items-center gap-2 rounded-xl p-2 text-center text-xs transition-colors active:bg-surface";

function MoreSheet({
  open,
  onClose,
  items,
  isCurrent,
}: {
  open: boolean;
  onClose: () => void;
  items: NavItem[];
  isCurrent: (href: string) => boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title="More" bodyClassName="pt-0">
      <ul className="grid grid-cols-3 gap-2">
        {items.map((item) => {
          const current = isCurrent(item.href);
          return (
            <li key={item.href}>
              <PrefetchLink
                href={item.href}
                onClick={onClose}
                aria-current={current ? "page" : undefined}
                className={cn(
                  TILE_CLASS,
                  current ? "font-semibold text-primary" : "text-secondary",
                )}
              >
                <span
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-2xl",
                    current
                      ? "bg-action text-action-text"
                      : "bg-surface text-primary",
                  )}
                >
                  <item.icon className="h-5 w-5" aria-hidden />
                </span>
                {item.label}
              </PrefetchLink>
            </li>
          );
        })}
        <li>
          <form action="/api/auth/sign-out" method="post">
            <button
              type="submit"
              className={cn(TILE_CLASS, "w-full text-error")}
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-error-surface">
                <LogOut className="h-5 w-5" aria-hidden />
              </span>
              Sign out
            </button>
          </form>
        </li>
      </ul>
    </Modal>
  );
}

export function BottomTabBar({
  role,
  hiddenHrefs,
  unreadMessagesCount,
}: {
  role: Role;
  hiddenHrefs?: string[];
  unreadMessagesCount?: number;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const items = visibleNavItems(role, hiddenHrefs);
  const rootHref = items[0].href;
  const allHrefs = items.map((item) => item.href);
  const isCurrent = (href: string) =>
    isActive(pathname, href, rootHref, allHrefs);
  const tabs = items.filter((item) => item.primary);
  const others = items.filter((item) => !item.primary);
  const onTab = tabs.some((tab) => isCurrent(tab.href));

  return (
    <>
      <nav
        aria-label="Primary"
        style={{ height: "var(--tabbar-h)" }}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden"
      >
        <ul
          className="grid h-full"
          style={{
            gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))`,
          }}
        >
          {tabs.map((tab) => {
            const active = isCurrent(tab.href);
            return (
              <li key={tab.href}>
                <PrefetchLink
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={TAB_CLASS}
                >
                  <TabContent
                    icon={tab.icon}
                    label={tab.href === rootHref ? "Home" : tab.label}
                    active={active}
                    badge={
                      tab.href.endsWith("/messages")
                        ? unreadMessagesCount
                        : undefined
                    }
                  />
                </PrefetchLink>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              className={TAB_CLASS}
            >
              <TabContent
                icon={LayoutList}
                label="More"
                active={!onTab || moreOpen}
              />
            </button>
          </li>
        </ul>
      </nav>
      <MoreSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        items={others}
        isCurrent={isCurrent}
      />
    </>
  );
}
