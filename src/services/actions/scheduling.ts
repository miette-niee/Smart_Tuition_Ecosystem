"use server";

import { requireRoleForAction } from "@/middleware/auth/guards";
import { Role } from "@prisma/client";
import { getSessionsOnDate } from "@/services/queries/common";

export async function fetchSessionsOnDate(dateString: string) {
  await requireRoleForAction(Role.TUTOR, Role.ADMIN, Role.SYSTEM_ADMIN);
  const date = new Date(`${dateString}T00:00:00.000Z`);
  return getSessionsOnDate(date);
}
