"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Role } from "@prisma/client";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { InfoHint } from "@/components/ui/InfoHint";
import { updateRoleSidebar } from "@/services/actions/admin";
import { useActionResult } from "@/lib/useActionResult";
import { ROLE_LABEL } from "@/components/layout/nav";

function fingerprint(hrefs: string[] | undefined): string {
  return [...(hrefs ?? [])].sort().join("|");
}

export interface RoleNavItem {
  href: string;
  label: string;
  locked: boolean;
}

export interface RoleSectionItem {
  key: string;
  href: string;
  label: string;
}

export function RoleSidebarForm({
  roles,
  itemsByRole,
  hiddenByRole,
  sectionsByRole,
  hiddenSectionsByRole,
}: {
  roles: Role[];
  itemsByRole: Record<string, RoleNavItem[]>;
  hiddenByRole: Record<string, string[]>;
  sectionsByRole: Record<string, RoleSectionItem[]>;
  hiddenSectionsByRole: Record<string, string[]>;
}) {
  const [role, setRole] = useState<Role>(roles[0]);
  const [saved, setSaved] = useState(hiddenByRole);
  const [draft, setDraft] = useState(hiddenByRole);
  const [, formAction, pending] = useActionResult(updateRoleSidebar);

  const [savedSections, setSavedSections] = useState(hiddenSectionsByRole);
  const [draftSections, setDraftSections] = useState(hiddenSectionsByRole);

  if (saved !== hiddenByRole) {
    setSaved(hiddenByRole);
    setDraft(hiddenByRole);
  }
  if (savedSections !== hiddenSectionsByRole) {
    setSavedSections(hiddenSectionsByRole);
    setDraftSections(hiddenSectionsByRole);
  }

  const items = itemsByRole[role] ?? [];
  const hiddenForRole = new Set(draft[role] ?? []);
  const dirty = roles.some(
    (option) => fingerprint(draft[option]) !== fingerprint(saved[option]),
  );

  const sections = sectionsByRole[role] ?? [];
  const sectionsFor = (href: string) => sections.filter((section) => section.href === href);
  const hiddenSectionsForRole = new Set(draftSections[role] ?? []);
  const sectionsDirty = roles.some(
    (option) => fingerprint(draftSections[option]) !== fingerprint(savedSections[option]),
  );

  function toggleSection(key: string, visible: boolean) {
    setDraftSections((current) => {
      const next = new Set(current[role] ?? []);
      if (visible) next.delete(key);
      else next.add(key);
      return { ...current, [role]: [...next] };
    });
  }

  function toggle(href: string, visible: boolean) {
    setDraft((current) => {
      const next = new Set(current[role] ?? []);
      if (visible) next.delete(href);
      else next.add(href);
      return { ...current, [role]: [...next] };
    });
  }

  return (
    <Card>
      <CardHeader
        title="Sidebar by Role"
        description="Pick a role, then choose what that role sees in the sidebar."
      />
      <FilterBar>
        <div className="w-56">
          <Select
            label="Role Type"
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
            options={roles.map((option) => ({
              value: option,
              label: ROLE_LABEL[option],
            }))}
          />
        </div>
      </FilterBar>
      <CardBody>
        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="role" value={role} />
          <ul className="flex flex-col gap-1">
            {items.map((item) => {
              const visible = item.locked || !hiddenForRole.has(item.href);
              return (
                <li key={item.href}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm text-primary hover:bg-surface">
                    <input
                      type="checkbox"
                      name="visibleHrefs"
                      value={item.href}
                      checked={visible}
                      disabled={item.locked}
                      onChange={(event) => toggle(item.href, event.target.checked)}
                      className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
                    />
                    <span className="flex items-center gap-1">
                      {item.label}
                      {item.locked && (
                        <InfoHint
                          label="Always visible"
                          text="Dashboard and Settings stay visible so the role can always sign in and reach their own profile."
                        />
                      )}
                    </span>
                    <span className="ml-auto text-xs text-secondary">{item.href}</span>
                  </label>

                  {visible && sectionsFor(item.href).length > 0 && (
                    <ul className="mt-0.5 mb-1 ml-6 flex flex-col gap-0.5 border-l border-border pl-3">
                      {sectionsFor(item.href).map((section) => (
                        <li key={section.key}>
                          <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm text-secondary hover:bg-surface">
                            <input
                              type="checkbox"
                              name="visibleSections"
                              value={section.key}
                              checked={!hiddenSectionsForRole.has(section.key)}
                              onChange={(event) =>
                                toggleSection(section.key, event.target.checked)
                              }
                              className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
                            />
                            <span>{section.label}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex justify-end">
            <Button type="submit" variant="success" icon={Check} disabled={pending || (!dirty && !sectionsDirty)}>
              Save Changes
            </Button>
          </div>
        </form>


      </CardBody>
    </Card>
  );
}
