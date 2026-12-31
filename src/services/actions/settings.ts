"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  AuthorizationError,
  getSessionUser,
  requireRoleForAction,
  requireStudentProfile,
} from "@/middleware/auth/guards";
import { profileInfoSchema } from "@/models/validation/schemas";
import { NAV_BY_ROLE } from "@/components/layout/nav";
import { readNric } from "@/lib/nric";
import { BANK_DETAILS_CHANGED } from "@/services/people/auditActions";
import {
  employmentUpsert,
  medicalUpsert,
  writeAiWidgetEnabled,
  writeHighlightColor,
  writeTheme,
  writeUiStyle,
  writeSidebarOrder,
} from "@/services/people/profile";
import { isHighlightKey } from "@/lib/highlight";
import { THEME_COOKIE, isTheme } from "@/lib/theme";
import { UI_STYLE_COOKIE, isUiStyle } from "@/lib/uiStyle";
import { cookies } from "next/headers";
import { isAiBlocked } from "@/services/ai/access";
import {
  emergencyContactWriteData,
  parseEmergencyContactRows,
} from "@/services/people/emergencyContacts";
import { bestEffort } from "@/services/notifications/emit";
import { childLinked, guardianLinked, ownBankDetailsChanged } from "@/services/notifications/alerts";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";

const PAID_ROLES: Role[] = [Role.TUTOR, Role.DRIVER, Role.ADMIN, Role.SYSTEM_ADMIN];

function maskAccount(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.length <= 4 ? "****" : `****${value.slice(-4)}`;
}

function maskBank(
  bank: {
    bankBeneficiaryName?: string | null;
    bankName?: string | null;
    bankAccountNumber?: string | null;
  } | null,
) {
  return {
    bankBeneficiaryName: bank?.bankBeneficiaryName ?? null,
    bankName: bank?.bankName ?? null,
    bankAccountNumber: maskAccount(bank?.bankAccountNumber),
  };
}

const NRIC = /^\d{12}$/;

const MAX_EMERGENCY_CONTACTS = 10;

function blankToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

export async function updateSidebarOrder(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.STUDENT);

    const order = formData.getAll("href").map(String);
    const validHrefs = new Set(NAV_BY_ROLE[user.role].map((item) => item.href));
    const filtered = order.filter((href) => validHrefs.has(href));
    if (filtered.length !== order.length || filtered.length === 0) {
      return fail("That order looks out of date — refresh and try again.");
    }

    await writeSidebarOrder(user.id, filtered);

    revalidatePath("/", "layout");
    return ok("Sidebar order saved.");
  });
}

export async function setAiWidgetEnabled(enabled: boolean): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
    if (await isAiBlocked(user.id)) {
      return fail("AI access is off for this account.");
    }

    await writeAiWidgetEnabled(user.id, enabled);

    revalidatePath("/", "layout");
    return ok();
  });
}

export async function setHighlightColor(key: string): Promise<ActionResult> {
  return guarded(async () => {
    const user = await getSessionUser();
    if (!user) throw new AuthorizationError();
    if (!isHighlightKey(key)) return fail("Pick one of the listed colours.");

    await writeHighlightColor(user.id, key);
    return ok();
  });
}

export async function setTheme(theme: string): Promise<ActionResult> {
  return guarded(async () => {
    const user = await getSessionUser();
    if (!user) throw new AuthorizationError();
    if (!isTheme(theme)) return fail("Pick light, dark or system.");

    await writeTheme(user.id, theme);
    (await cookies()).set(THEME_COOKIE, theme, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return ok();
  });
}

export async function setUiStyle(uiStyle: string): Promise<ActionResult> {
  return guarded(async () => {
    const user = await getSessionUser();
    if (!user) throw new AuthorizationError();
    if (!isUiStyle(uiStyle)) return fail("Pick flat or soft.");

    await writeUiStyle(user.id, uiStyle);
    (await cookies()).set(UI_STYLE_COOKIE, uiStyle, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return ok();
  });
}

export async function updateProfileInfo(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(
      Role.TUTOR,
      Role.STUDENT,
      Role.DRIVER,
      Role.ADMIN,
      Role.SYSTEM_ADMIN,
    );

    const parsed = profileInfoSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      return fail(
        "Check the highlighted fields.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }
    const data = parsed.data;

    const email = data.email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return fail("Check the highlighted fields.", { email: "Enter a valid email." });
    }
    const emailClash = await prisma.user.findFirst({
      where: { id: { not: user.id }, email },
      select: { id: true },
    });
    if (emailClash) {
      return fail("Check the highlighted fields.", {
        email: "Another account already uses that email.",
      });
    }

    const icNumber = (data.icNumber ?? "").replace(/\D/g, "");
    if (icNumber && !NRIC.test(icNumber)) {
      return fail("Check the highlighted fields.", {
        icNumber: "An NRIC is 12 digits, no dashes.",
      });
    }
    if (icNumber) {
      const clash = await prisma.user.findFirst({
        where: { id: { not: user.id }, icNumber },
        select: { id: true },
      });
      if (clash) {
        return fail("Check the highlighted fields.", {
          icNumber: "Another account already uses that NRIC.",
        });
      }
    }

    const keepsOwnEmergencyContacts = user.role !== Role.STUDENT;
    const emergencyContacts = keepsOwnEmergencyContacts
      ? parseEmergencyContactRows(formData)
      : [];
    if (emergencyContacts.length > MAX_EMERGENCY_CONTACTS) {
      return fail(
        `Keep it to ${MAX_EMERGENCY_CONTACTS} emergency contacts or fewer.`,
      );
    }
    for (const row of emergencyContacts) {
      if (row.name.length < 2) {
        return fail("Check the highlighted fields.", {
          [`emergencyContactName-${row.id}`]: "Enter their full name.",
        });
      }
      if (row.email && !/^\S+@\S+\.\S+$/.test(row.email)) {
        return fail("Check the highlighted fields.", {
          [`emergencyContactEmail-${row.id}`]: "Enter a valid email.",
        });
      }
    }

    const facts = icNumber ? readNric(icNumber) : null;
    const genderId = facts
      ? ((
          await prisma.gender.findFirst({
            where: { code: facts.genderCode },
            select: { id: true },
          })
        )?.id ?? null)
      : null;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        name: data.name.trim(),
        email,
        icNumber: icNumber || null,
        dateOfBirth: facts ? new Date(`${facts.dateOfBirth}T00:00:00Z`) : null,
        genderId,
        phone: blankToNull(data.phone),
        addressLine1: blankToNull(data.addressLine1),
        addressLine2: blankToNull(data.addressLine2),
        city: blankToNull(data.city),
        state: blankToNull(data.state),
        postcode: blankToNull(data.postcode),
        country: blankToNull(data.country),
      },
    });

    if (user.role === Role.STUDENT) {
      await medicalUpsert(user.id, {
        medicalNotes: blankToNull(data.medicalNotes),
        allergies: blankToNull(data.allergies),
        insuranceCompanyName: blankToNull(data.insuranceCompanyName),
        hospitalPhone: blankToNull(data.hospitalPhone),
      });
    }

    if (keepsOwnEmergencyContacts) {
      await prisma.$transaction(async (tx) => {
        await tx.emergencyContact.deleteMany({ where: { userId: user.id } });
        await tx.emergencyContact.createMany({
          data: emergencyContactWriteData(emergencyContacts, user.id),
        });
      });
    }

    if (user.role === Role.STUDENT) {
      await prisma.studentProfile.update({
        where: { userId: user.id },
        data: {
          school: blankToNull(data.school),
          previousSchool: blankToNull(data.previousSchool),
        },
      });
    } else if (user.role === Role.TUTOR) {
      await prisma.tutorProfile.update({
        where: { userId: user.id },
        data: {
          bio: blankToNull(data.bio),
          specialty: blankToNull(data.specialty),
          qualification: blankToNull(data.qualification),
        },
      });
    }

    if (user.role === Role.DRIVER) {
      const expiry = blankToNull(data.licenseExpiry);
      await prisma.driverProfile.update({
        where: { userId: user.id },
        data: {
          licenseNumber: blankToNull(data.licenseNumber),
          licenseExpiry: expiry ? new Date(expiry) : null,
        },
      });
    }

    if (PAID_ROLES.includes(user.role)) {
      const bank = {
        bankBeneficiaryName: blankToNull(data.bankBeneficiaryName),
        bankName: blankToNull(data.bankName),
        bankAccountNumber: blankToNull(data.bankAccountNumber),
      };
      const previous = await prisma.employmentProfile.findUnique({
        where: { userId: user.id },
        select: {
          bankBeneficiaryName: true,
          bankName: true,
          bankAccountNumber: true,
        },
      });

      await employmentUpsert(user.id, {
        ...bank,
        epfNumber: blankToNull(data.epfNumber),
        socsoNumber: blankToNull(data.socsoNumber),
        tinNumber: blankToNull(data.tinNumber),
      });

      const changed =
        (previous?.bankBeneficiaryName ?? null) !== bank.bankBeneficiaryName ||
        (previous?.bankName ?? null) !== bank.bankName ||
        (previous?.bankAccountNumber ?? null) !== bank.bankAccountNumber;

      if (changed) {
        await prisma.auditLog.create({
          data: {
            actorId: user.id,
            action: BANK_DETAILS_CHANGED,
            entityType: "EmploymentProfile",
            entityId: user.id,
            before: maskBank(previous),
            after: maskBank(bank),
          },
        });
        await ownBankDetailsChanged(user.id, {
          at: new Date().toISOString().slice(0, 16),
        });
      }
    }

    revalidatePath("/", "layout");
    return ok("Profile saved.");
  });
}

const PHONE = /^[0-9+\-\s()]{7,20}$/;

export async function addGuardian(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT);
    const student = await requireStudentProfile(user.id);

    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const phone = String(formData.get("phone") ?? "").trim();
    const relationshipTypeId = String(formData.get("relationshipTypeId") ?? "");
    const addressLine1 = blankToNull(String(formData.get("addressLine1") ?? ""));
    const addressLine2 = blankToNull(String(formData.get("addressLine2") ?? ""));
    const city = blankToNull(String(formData.get("city") ?? ""));
    const postcode = blankToNull(String(formData.get("postcode") ?? ""));
    const state = blankToNull(String(formData.get("state") ?? ""));
    const country = blankToNull(String(formData.get("country") ?? ""));

    const errors: Record<string, string> = {};
    if (name.length < 2) errors.name = "Enter their full name.";
    if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = "Enter a valid email.";
    if (!PHONE.test(phone)) errors.phone = "Enter a contact number.";
    if (!relationshipTypeId) errors.relationshipTypeId = "Choose how they're related to you.";
    if (Object.keys(errors).length > 0) {
      return fail("Check the fields below.", errors);
    }

    const existing = await prisma.user.findFirst({
      where: { email },
      select: { id: true, role: true, parentProfile: { select: { id: true } } },
    });
    if (existing && (existing.role !== Role.PARENT || !existing.parentProfile)) {
      return fail("Check the fields below.", {
        email: "That email belongs to an existing account that isn't a guardian.",
      });
    }

    const alreadyLinked = existing?.parentProfile
      ? await prisma.parentStudentLink.findUnique({
          where: {
            parentId_studentId: {
              parentId: existing.parentProfile.id,
              studentId: student.id,
            },
          },
        })
      : null;
    if (alreadyLinked) {
      return fail("Check the fields below.", {
        email: "That guardian is already linked to your account.",
      });
    }

    const parentProfileId = existing?.parentProfile
      ? existing.parentProfile.id
      : await (async () => {
          const passwordHash = await bcrypt.hash(randomBytes(16).toString("hex"), 10);
          const created = await prisma.parentProfile.create({
            data: {
              user: {
                create: {
                  email,
                  name,
                  phone,
                  role: Role.PARENT,
                  status: "PENDING",
                  passwordHash,
                  addressLine1,
                  addressLine2,
                  city,
                  postcode,
                  state,
                  country,
                },
              },
            },
          });
          return created.id;
        })();

    const link = await prisma.parentStudentLink.create({
      data: {
        parentId: parentProfileId,
        studentId: student.id,
        relationshipTypeId,
        isEmergencyContact: formData.get("isEmergencyContact") === "on",
      },
      select: { id: true, parent: { select: { userId: true, user: { select: { name: true } } } } },
    });
    await bestEffort(async () => {
      await guardianLinked(user.id, { guardianName: link.parent.user.name, linkId: link.id });
      await childLinked(link.parent.userId, { studentName: user.name, linkId: link.id });
    });

    revalidatePath("/", "layout");
    return ok(
      existing
        ? "Linked. That guardian can already sign in."
        : "Added. They'll need admin approval before they can sign in.",
    );
  });
}
