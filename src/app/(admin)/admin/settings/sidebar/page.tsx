import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { NAV_BY_ROLE, isLockedNavHref } from "@/components/layout/nav";
import { getHiddenNavHrefsByRole } from "@/services/queries/roleNav";
import { getHiddenSectionsByRole } from "@/services/queries/roleSections";
import { sectionsForRole } from "@/components/layout/sections";
import { RoleSidebarForm, type RoleNavItem, type RoleSectionItem } from "./RoleSidebarForm";

const ROLES: Role[] = [
  Role.STUDENT,
  Role.PARENT,
  Role.TUTOR,
  Role.ADMIN,
  Role.DRIVER,
];

export default async function RoleSidebarSettingsPage() {
  await requireRole(Role.SYSTEM_ADMIN);
  const [hiddenByRole, hiddenSectionsByRole] = await Promise.all([
    getHiddenNavHrefsByRole(ROLES),
    getHiddenSectionsByRole(ROLES),
  ]);

  const itemsByRole: Record<string, RoleNavItem[]> = Object.fromEntries(
    ROLES.map((role) => [
      role,
      NAV_BY_ROLE[role].map((item) => ({
        href: item.href,
        label: item.label,
        locked: isLockedNavHref(role, item.href),
      })),
    ]),
  );

  const sectionsByRole: Record<string, RoleSectionItem[]> = Object.fromEntries(
    ROLES.map((role) => [role, sectionsForRole(role)]),
  );

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            items={[
              { label: "Settings", href: "/admin/settings" },
              { label: "Sidebar by Role" },
            ]}
          />
        }
        title="Sidebar by Role"
        description="Choose which pages each role sees, and which sections appear on them."
      />
      <RoleSidebarForm
        roles={ROLES}
        itemsByRole={itemsByRole}
        hiddenByRole={hiddenByRole}
        sectionsByRole={sectionsByRole}
        hiddenSectionsByRole={hiddenSectionsByRole}
      />
    </>
  );
}
