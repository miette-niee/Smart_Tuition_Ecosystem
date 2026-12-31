import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { auth } from "./auth";
import { isSessionCurrent } from "./accountState";
import { prisma } from "@/models/db/prisma";
import { resolveBranchFromHost } from "@/lib/tenancy/resolveBranchFromHost";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  branchId: string;
  centreId: string;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveSession() {
  const session = await auth();
  if (!session?.user?.id) return null;
  if (!UUID_PATTERN.test(session.user.id)) return null;

  const [requestBranch, current] = await Promise.all([
    resolveBranchFromHost(),
    isSessionCurrent(session.user.id, session.user.role, session.user.credentialStamp),
  ]);
  if (requestBranch.branchId !== session.user.branchId || !current) {
    redirect("/api/auth/branch-mismatch-signout");
  }

  return session;
}

function toSessionUser(session: NonNullable<Awaited<ReturnType<typeof resolveSession>>>): SessionUser {
  return {
    id: session.user.id,
    name: session.user.name ?? "",
    email: session.user.email ?? "",
    role: session.user.role,
    branchId: session.user.branchId,
    centreId: session.user.centreId,
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await resolveSession();
  return session ? toSessionUser(session) : null;
}

export async function getSessionMfaState(): Promise<{
  user: SessionUser;
  mfaVerified: boolean;
  mustChangePassword: boolean;
} | null> {
  const session = await resolveSession();
  return session
    ? {
        user: toSessionUser(session),
        mfaVerified: session.user.mfaVerified,
        mustChangePassword: session.user.mustChangePassword,
      }
    : null;
}

export async function getSessionPasswordState(): Promise<{ user: SessionUser; mustChangePassword: boolean } | null> {
  const session = await resolveSession();
  return session
    ? { user: toSessionUser(session), mustChangePassword: session.user.mustChangePassword }
    : null;
}

export class AuthorizationError extends Error {
  constructor(message = "You do not have permission to do that.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

async function requireResolvedSession(
  onUnauthenticated: () => never,
  onMustChangePassword: () => never,
  onMfaUnverified: () => never,
): Promise<NonNullable<Awaited<ReturnType<typeof resolveSession>>>> {
  const session = await resolveSession();
  if (!session) onUnauthenticated();
  if (session.user.mustChangePassword) onMustChangePassword();
  if (!session.user.mfaVerified) onMfaUnverified();
  return session;
}

export async function requireUser(): Promise<SessionUser> {
  const session = await requireResolvedSession(
    () => redirect("/login"),
    () => redirect("/login/change-password"),
    () => redirect("/login/mfa"),
  );
  return toSessionUser(session);
}

export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    redirect(HOME_FOR_ROLE[user.role]);
  }
  return user;
}

export async function requireRoleForAction(...roles: Role[]): Promise<SessionUser> {
  const session = await requireResolvedSession(
    () => {
      throw new AuthorizationError("Sign in to continue.");
    },
    () => {
      throw new AuthorizationError("Set your own password before continuing.");
    },
    () => {
      throw new AuthorizationError("Finish signing in with your authenticator app first.");
    },
  );
  const user = toSessionUser(session);
  if (!roles.includes(user.role)) throw new AuthorizationError();
  return user;
}

export const HOME_FOR_ROLE: Record<Role, string> = {
  STUDENT: "/student",
  TUTOR: "/tutor",
  ADMIN: "/admin",
  PARENT: "/parent",
  DRIVER: "/driver",
  SYSTEM_ADMIN: "/admin",
};

export async function requireStudentProfile(userId: string) {
  const profile = await prisma.studentProfile.findUnique({ where: { userId } });
  if (!profile || profile.deletedAt) {
    throw new AuthorizationError("No student profile on this account.");
  }
  return profile;
}

export async function requireTutorProfile(userId: string) {
  const profile = await prisma.tutorProfile.findUnique({ where: { userId } });
  if (!profile || profile.deletedAt) {
    throw new AuthorizationError("No tutor profile on this account.");
  }
  return profile;
}

export async function requireParentProfile(userId: string) {
  const profile = await prisma.parentProfile.findUnique({ where: { userId } });
  if (!profile || profile.deletedAt) {
    throw new AuthorizationError("No parent profile on this account.");
  }
  return profile;
}

export async function requireDriverProfile(userId: string) {
  const profile = await prisma.driverProfile.findUnique({ where: { userId } });
  if (!profile || profile.deletedAt) {
    throw new AuthorizationError("No driver profile on this account.");
  }
  return profile;
}

export function isAdminRole(role: Role): boolean {
  return role === Role.ADMIN || role === Role.SYSTEM_ADMIN;
}

export async function assertCanAccessStudent(
  user: SessionUser,
  studentId: string,
): Promise<void> {
  if (isAdminRole(user.role)) return;

  if (user.role === Role.STUDENT) {
    const profile = await prisma.studentProfile.findUnique({
      where: { userId: user.id },
      select: { id: true, deletedAt: true },
    });
    if (profile && !profile.deletedAt && profile.id === studentId) return;
    throw new AuthorizationError();
  }

  if (user.role === Role.PARENT) {
    const link = await prisma.parentStudentLink.findFirst({
      where: { studentId, parent: { userId: user.id } },
      select: { id: true },
    });
    if (link) return;
    throw new AuthorizationError();
  }

  if (user.role === Role.TUTOR) {
    const enrolment = await prisma.enrolment.findFirst({
      where: {
        studentId,
        status: "ACTIVE",
        courseOffering: { tutor: { userId: user.id } },
      },
      select: { id: true },
    });
    if (enrolment) return;
    throw new AuthorizationError();
  }

  throw new AuthorizationError();
}

export async function assertOwnsOffering(
  user: SessionUser,
  courseOfferingId: string,
): Promise<void> {
  if (isAdminRole(user.role)) return;
  const offering = await prisma.courseOffering.findFirst({
    where: { id: courseOfferingId, tutor: { userId: user.id } },
    select: { id: true },
  });
  if (!offering) throw new AuthorizationError();
}

export async function assertEnrolledInOffering(
  user: SessionUser,
  courseOfferingId: string,
): Promise<void> {
  const enrolment = await prisma.enrolment.findFirst({
    where: {
      courseOfferingId,
      status: "ACTIVE",
      student: { userId: user.id },
    },
    select: { id: true },
  });
  if (!enrolment) throw new AuthorizationError("That class is not on your timetable.");
}

export async function assertOwnsOfferingsSameSubject(
  user: SessionUser,
  courseOfferingIds: string[],
): Promise<void> {
  const offerings = await prisma.courseOffering.findMany({
    where: {
      id: { in: courseOfferingIds },
      ...(isAdminRole(user.role) ? {} : { tutor: { userId: user.id } }),
    },
    select: { id: true, subjectId: true, subject: { select: { gradeLevelId: true } } },
  });
  if (offerings.length !== new Set(courseOfferingIds).size) {
    throw new AuthorizationError();
  }
  if (new Set(offerings.map((offering) => offering.subjectId)).size > 1) {
    throw new AuthorizationError("Selected classes have to all be the same subject.");
  }
  if (new Set(offerings.map((offering) => offering.subject.gradeLevelId)).size > 1) {
    throw new AuthorizationError("Selected classes have to all be the same Standard.");
  }
}

export async function assertOwnsRoute(
  user: SessionUser,
  routeId: string,
): Promise<void> {
  if (isAdminRole(user.role)) return;
  const route = await prisma.transportRoute.findFirst({
    where: { id: routeId, driver: { userId: user.id } },
    select: { id: true },
  });
  if (!route) throw new AuthorizationError();
}
