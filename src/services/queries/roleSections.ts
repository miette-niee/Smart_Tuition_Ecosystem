import { cache } from "react";
import type { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { isKnownSection } from "@/components/layout/sections";

export function roleSectionSettingKey(role: Role): string {
  return `sections_hidden_${role}`;
}

function parseKeys(value: string | undefined, role: Role): string[] {
  if (!value) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (key): key is string => typeof key === "string" && isKnownSection(role, key),
  );
}

export const getHiddenSections = cache(async (role: Role): Promise<Set<string>> => {
  const row = await prisma.systemSetting.findUnique({
    where: { key: roleSectionSettingKey(role) },
    select: { value: true },
  });
  return new Set(parseKeys(row?.value, role));
});

export async function getHiddenSectionsByRole(
  roles: Role[],
): Promise<Record<string, string[]>> {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: roles.map(roleSectionSettingKey) } },
    select: { key: true, value: true },
  });
  const byKey = new Map(rows.map((row) => [row.key, row.value]));
  return Object.fromEntries(
    roles.map((role) => [
      role,
      parseKeys(byKey.get(roleSectionSettingKey(role)), role),
    ]),
  );
}
