import { cache } from "react";
import type { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { NAV_BY_ROLE } from "@/components/layout/nav";

export function roleSidebarSettingKey(role: Role): string {
  return `sidebar_hidden_${role}`;
}

function parseHrefs(value: string | undefined, role: Role): string[] {
  if (!value) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const known = new Set(NAV_BY_ROLE[role].map((item) => item.href));
  return parsed.filter(
    (href): href is string => typeof href === "string" && known.has(href),
  );
}

export const getHiddenNavHrefs = cache(async (role: Role): Promise<string[]> => {
  const row = await prisma.systemSetting.findUnique({
    where: { key: roleSidebarSettingKey(role) },
    select: { value: true },
  });
  return parseHrefs(row?.value, role);
});

export async function getHiddenNavHrefsByRole(
  roles: Role[],
): Promise<Record<string, string[]>> {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: roles.map(roleSidebarSettingKey) } },
    select: { key: true, value: true },
  });
  const byKey = new Map(rows.map((row) => [row.key, row.value]));
  return Object.fromEntries(
    roles.map((role) => [role, parseHrefs(byKey.get(roleSidebarSettingKey(role)), role)]),
  );
}
