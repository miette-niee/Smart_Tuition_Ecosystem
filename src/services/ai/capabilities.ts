import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { AuthorizationError } from "@/middleware/auth/guards";

export const AI_CAPABILITY_CODES = [
  "STUDENT_USE_LEARNING_AI",
  "STUDENT_USE_CAREER_EXPLORATION",
  "STUDENT_USE_DRIVING_EDUCATION",
  "STUDENT_USE_IT_LEARNING",
  "TUTOR_CREATE_QUIZ",
  "TUTOR_CREATE_LIVE_QUIZ",
  "TUTOR_GRADE_HOMEWORK",
  "TUTOR_USE_AI_MARKING",
  "TUTOR_CREATE_IT_CONTENT",
  "TUTOR_REVIEW_IT_PROJECT",
  "TUTOR_CREATE_CAREER_ACTIVITY",
  "TUTOR_CREATE_DRIVING_CONTENT",
  "ADMIN_MANAGE_PROGRAMMES",
  "ADMIN_MANAGE_IT_COURSES",
  "ADMIN_MANAGE_MULTIMEDIA_COURSES",
  "ADMIN_MANAGE_CAREER_CATALOGUE",
  "ADMIN_MANAGE_DRIVING_PROGRAMME",
  "ADMIN_VIEW_PROGRAMME_ANALYTICS",
  "ADMIN_USE_OPERATIONS_AI",
] as const;
export type AiCapabilityCode = (typeof AI_CAPABILITY_CODES)[number];

export async function hasAiCapability(role: Role, code: AiCapabilityCode): Promise<boolean> {
  const grant = await prisma.aiRoleGrant.findFirst({
    where: { role, capability: { code, isActive: true } },
    select: { id: true },
  });
  return grant !== null;
}

export async function requireAiCapability(role: Role, code: AiCapabilityCode): Promise<void> {
  if (!(await hasAiCapability(role, code))) {
    throw new AuthorizationError(`This role isn't granted the "${code}" AI capability.`);
  }
}
