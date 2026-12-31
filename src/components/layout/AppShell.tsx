import { cookies } from "next/headers";
import type { Role } from "@prisma/client";
import { Sidebar } from "./Sidebar";
import { SIDEBAR_COOKIE } from "./sidebarState";
import { TopBar, type Notification } from "./TopBar";
import { BottomTabBar } from "./BottomTabBar";
import { BOTTOM_TAB_ROLES, TAB_BAR_HEIGHT } from "./nav";
import { MaintenanceBanner } from "./MaintenanceBanner";
import { APP_SCROLL_ID, ScrollToTop } from "./ScrollToTop";
import { DEMO_ACCOUNTS, DEMO_SWITCHING_ENABLED } from "@/lib/demo-accounts";
import { prisma } from "@/models/db/prisma";
import { getCentreNavigationUrl, getMaintenanceBanner } from "@/services/queries/settings";
import { getSessionUser } from "@/middleware/auth/guards";
import { readHighlightColor, readTheme, readUiStyle } from "@/services/people/profile";
import { DEFAULT_UI_STYLE, UI_STYLE_COOKIE } from "@/lib/uiStyle";
import { DEFAULT_THEME, THEME_COOKIE } from "@/lib/theme";
import { DEFAULT_HIGHLIGHT, highlightHex } from "@/lib/highlight";

async function readAppearance() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return { highlight: DEFAULT_HIGHLIGHT, theme: DEFAULT_THEME, uiStyle: DEFAULT_UI_STYLE };
  }
  const [highlight, theme, uiStyle] = await Promise.all([
    readHighlightColor(sessionUser.id),
    readTheme(sessionUser.id),
    readUiStyle(sessionUser.id),
  ]);
  return { highlight, theme, uiStyle };
}

async function readDemoAccounts() {
  if (!DEMO_SWITCHING_ENABLED) return [];
  const rows = await prisma.user.findMany({
    where: { email: { in: DEMO_ACCOUNTS.map((account) => account.email) } },
    select: { email: true, name: true },
  });
  const liveName = new Map(rows.map((row) => [row.email, row.name]));
  return DEMO_ACCOUNTS.map((account) => ({
    ...account,
    name: liveName.get(account.email) ?? account.name,
  }));
}

export async function AppShell({
  role,
  name,
  email,
  notifications = [],
  sidebarOrder,
  hiddenNavHrefs,
  unreadMessagesCount,
  todayAttendance,
  children,
}: {
  role: Role;
  name: string;
  email?: string;
  notifications?: Notification[];
  sidebarOrder?: string[];
  hiddenNavHrefs?: string[];
  unreadMessagesCount?: number;
  todayAttendance?: { clockInAt: Date | null; clockOutAt: Date | null } | null;
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const collapsed = cookieStore.get(SIDEBAR_COOKIE)?.value === "true";

  const [banner, navigateUrl, { highlight, theme, uiStyle }, demoAccounts] = await Promise.all([
    getMaintenanceBanner(),
    getCentreNavigationUrl(),
    readAppearance(),
    readDemoAccounts(),
  ]);
  const syncScript = [
    cookieStore.get(THEME_COOKIE)?.value !== theme &&
      `document.documentElement.dataset.theme=${JSON.stringify(theme)};document.cookie=${JSON.stringify(`${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`)};`,
    cookieStore.get(UI_STYLE_COOKIE)?.value !== uiStyle &&
      `document.documentElement.dataset.style=${JSON.stringify(uiStyle)};document.cookie=${JSON.stringify(`${UI_STYLE_COOKIE}=${uiStyle}; path=/; max-age=31536000; samesite=lax`)};`,
  ]
    .filter(Boolean)
    .join("");

  const hasTabBar = BOTTOM_TAB_ROLES.has(role);
  const tabBarStyle = hasTabBar
    ? `@media (max-width: 767.98px) { :root { --tabbar-h: ${TAB_BAR_HEIGHT}; --page-tabs-pb: 0px; } }`
    : "";

  return (
    <div className="flex h-dvh overflow-hidden">
      <style>{`:root { --highlight: ${highlightHex(highlight)}; }${tabBarStyle}`}</style>
      {syncScript && <script dangerouslySetInnerHTML={{ __html: syncScript }} />}
      <Sidebar
        role={role}
        defaultCollapsed={collapsed}
        order={sidebarOrder}
        hiddenHrefs={hiddenNavHrefs}
        unreadMessagesCount={unreadMessagesCount}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {banner && <MaintenanceBanner message={banner.message} />}
        <TopBar
          name={name}
          role={role}
          email={email}
          notifications={notifications}
          demoAccounts={demoAccounts}
          hiddenNavHrefs={hiddenNavHrefs}
          unreadMessagesCount={unreadMessagesCount}
          todayAttendance={todayAttendance}
          navigateUrl={navigateUrl}
        />
        <main
          id={APP_SCROLL_ID}
          className="relative flex min-h-0 flex-1 scroll-pt-32 flex-col overflow-y-auto px-4 md:px-5"
        >
          <div className="flex w-full flex-1 flex-col gap-4 pt-6 pb-[calc(0.5rem+var(--tabbar-h,0px))] *:shrink-0 md:pb-6">
            {children}
          </div>
        </main>
      </div>
      <ScrollToTop />
      {hasTabBar && (
        <BottomTabBar
          role={role}
          hiddenHrefs={hiddenNavHrefs}
          unreadMessagesCount={unreadMessagesCount}
        />
      )}
    </div>
  );
}
