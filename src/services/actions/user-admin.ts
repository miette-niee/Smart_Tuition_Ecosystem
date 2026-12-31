"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { readNric } from "@/lib/nric";
import {
  employmentTypeIdForCode,
  isSalariedCode,
} from "@/services/people/profile";
import {
  emergencyContactWriteData,
  parseEmergencyContactRows,
} from "@/services/people/emergencyContacts";
import { fail, guarded, ok, type ActionResult } from "./result";

const NRIC = /^\d{12}$/;
const MAX_EMERGENCY_CONTACTS = 10;
const MAX_GUARDIANS = 10;
const PHONE = /^[0-9+\-\s()]{7,20}$/;

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function parseNewGuardianRows(formData: FormData) {
  const ids = new Set<string>();
  for (const key of formData.keys()) {
    const match = key.match(/^newGuardianName-(.+)$/);
    if (match) ids.add(match[1]);
  }
  return [...ids]
    .map((id) => ({
      id,
      name: text(formData, `newGuardianName-${id}`),
      email: text(formData, `newGuardianEmail-${id}`).toLowerCase(),
      phone: text(formData, `newGuardianPhone-${id}`),
      icNumber: text(formData, `newGuardianIcNumber-${id}`).replace(/\D/g, ""),
      relationshipTypeId: text(formData, `newGuardianRelationshipId-${id}`),
      isEmergencyContact:
        formData.get(`newGuardianIsEmergencyContact-${id}`) === "on",
      addressLine1: text(formData, `newGuardianAddressLine1-${id}`),
      addressLine2: text(formData, `newGuardianAddressLine2-${id}`),
      city: text(formData, `newGuardianCity-${id}`),
      state: text(formData, `newGuardianState-${id}`),
      postcode: text(formData, `newGuardianPostcode-${id}`),
    }))
    .filter((row) => row.name || row.email || row.phone || row.relationshipTypeId);
}

function payFields(formData: FormData) {
  const salaried = isSalariedCode(text(formData, "employmentType"));
  const rate = text(formData, "hourlyRate");
  const salary = text(formData, "monthlySalary");
  return {
    hourlyRate: salaried || !rate ? null : Number(rate),
    monthlySalary: salaried && salary ? Number(salary) : null,
  };
}

function bankFields(formData: FormData) {
  return {
    bankBeneficiaryName: text(formData, "bankBeneficiaryName") || null,
    bankName: text(formData, "bankName") || null,
    bankAccountNumber: text(formData, "bankAccountNumber") || null,
    epfNumber: text(formData, "epfNumber") || null,
    socsoNumber: text(formData, "socsoNumber") || null,
    tinNumber: text(formData, "tinNumber") || null,
  };
}

export async function createUser(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await guarded(async () => {
    const actor = await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const role = text(formData, "role") as Role;
    if (!Object.values(Role).includes(role)) {
      return fail("Choose the kind of account to create.", {
        role: "Pick a role.",
      });
    }
    if (role === Role.SYSTEM_ADMIN && actor.role !== Role.SYSTEM_ADMIN) {
      return fail("Check the fields below.", {
        role: "Only a system admin can create another system admin.",
      });
    }

    const name = text(formData, "name");
    const email = text(formData, "email").toLowerCase();
    const phone = text(formData, "phone");
    const icNumber = text(formData, "icNumber").replace(/\D/g, "");
    const password = text(formData, "password");
    const errors: Record<string, string> = {};

    if (name.length < 2) errors.name = "Enter the person's full name.";
    if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = "Enter a valid email.";
    if (!PHONE.test(phone)) errors.phone = "Enter a contact number.";
    if (icNumber && !NRIC.test(icNumber)) {
      errors.icNumber = "An NRIC is 12 digits, no dashes.";
    }
    if (password.length < 10) {
      errors.password = "At least 10 characters.";
    }

    if (role === Role.STUDENT && !text(formData, "gradeLevelId")) {
      errors.gradeLevelId = "Choose the year group.";
    }
    if (
      role === Role.PARENT &&
      formData.getAll("linkedStudentIds").length > 0 &&
      !text(formData, "parentRelationshipTypeId")
    ) {
      errors.parentRelationshipTypeId =
        "Choose how this guardian is related to the children ticked.";
    }

    const newGuardians = role === Role.STUDENT ? parseNewGuardianRows(formData) : [];
    if (newGuardians.length > MAX_GUARDIANS) {
      return fail(`Keep it to ${MAX_GUARDIANS} guardians or fewer.`);
    }
    const seenGuardianEmails = new Set<string>();
    for (const row of newGuardians) {
      if (row.name.length < 2) {
        errors[`newGuardianName-${row.id}`] = "Enter their full name.";
      }
      if (!/^\S+@\S+\.\S+$/.test(row.email)) {
        errors[`newGuardianEmail-${row.id}`] = "Enter a valid email.";
      } else if (row.email === email || seenGuardianEmails.has(row.email)) {
        errors[`newGuardianEmail-${row.id}`] =
          "That email is already used elsewhere in this form.";
      } else {
        seenGuardianEmails.add(row.email);
      }
      if (!row.relationshipTypeId) {
        errors[`newGuardianRelationshipId-${row.id}`] = "Choose how they're related.";
      }
      if (row.icNumber && !NRIC.test(row.icNumber)) {
        errors[`newGuardianIcNumber-${row.id}`] = "An NRIC is 12 digits, no dashes.";
      }
    }

    const emergencyContacts =
      role === Role.PARENT ? [] : parseEmergencyContactRows(formData);
    if (emergencyContacts.length > MAX_EMERGENCY_CONTACTS) {
      return fail(`Keep it to ${MAX_EMERGENCY_CONTACTS} emergency contacts or fewer.`);
    }
    for (const row of emergencyContacts) {
      if (row.name.length < 2) {
        errors[`emergencyContactName-${row.id}`] = "Enter their full name.";
      }
      if (row.email && !/^\S+@\S+\.\S+$/.test(row.email)) {
        errors[`emergencyContactEmail-${row.id}`] = "Enter a valid email.";
      }
    }

    if (Object.keys(errors).length > 0) {
      return fail("Check the fields below.", errors);
    }

    const clash = await prisma.user.findFirst({
      where: {
        OR: [{ email }, ...(icNumber ? [{ icNumber }] : [])],
      },
      select: { email: true, icNumber: true },
    });
    if (clash) {
      return fail(
        "Check the fields below.",
        clash.email === email
          ? { email: "An account already uses that email." }
          : { icNumber: "An account already uses that NRIC." },
      );
    }

    const guardianLookups = new Map<
      string,
      { userId: string; parentProfileId: string } | null
    >();
    const guardianNrics = newGuardians
      .map((row) => row.icNumber)
      .filter((value): value is string => value.length > 0);
    const [guardianAccounts, nricClashes] = await Promise.all([
      newGuardians.length > 0
        ? prisma.user.findMany({
            where: { email: { in: newGuardians.map((row) => row.email) } },
            select: {
              id: true,
              email: true,
              role: true,
              parentProfile: { select: { id: true } },
            },
          })
        : [],
      guardianNrics.length > 0
        ? prisma.user.findMany({
            where: { icNumber: { in: guardianNrics } },
            select: { icNumber: true },
          })
        : [],
    ]);
    const accountByEmail = new Map(
      guardianAccounts.map((account) => [account.email, account]),
    );
    const takenNrics = new Set(nricClashes.map((row) => row.icNumber));

    for (const row of newGuardians) {
      const existing = accountByEmail.get(row.email);
      if (existing && (existing.role !== Role.PARENT || !existing.parentProfile)) {
        return fail("Check the fields below.", {
          [`newGuardianEmail-${row.id}`]:
            "That email belongs to an existing account that isn't a guardian.",
        });
      }
      guardianLookups.set(
        row.id,
        existing
          ? { userId: existing.id, parentProfileId: existing.parentProfile!.id }
          : null,
      );

      if (!existing && row.icNumber && takenNrics.has(row.icNumber)) {
        return fail("Check the fields below.", {
          [`newGuardianIcNumber-${row.id}`]: "An account already uses that NRIC.",
        });
      }
    }

    const facts = icNumber ? readNric(icNumber) : null;
    const dateOfBirth = facts?.dateOfBirth ?? text(formData, "dateOfBirth");
    const genderId = facts
      ? ((
          await prisma.gender.findFirst({
            where: { code: facts.genderCode },
            select: { id: true },
          })
        )?.id ?? "")
      : text(formData, "genderId");

    const medicalData = {
      medicalNotes: text(formData, "medicalNotes") || null,
      allergies: text(formData, "allergies") || null,
      insuranceCompanyName: text(formData, "insuranceCompanyName") || null,
      hospitalPhone: text(formData, "hospitalPhone") || null,
    };
    const hasMedicalData =
      role === Role.STUDENT && Object.values(medicalData).some(Boolean);

    const passwordHash = await bcrypt.hash(password, 10);
    const employmentTypeId = await employmentTypeIdForCode(
      text(formData, "employmentType"),
    );

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          name,
          phone,
          role,
          status: "ACTIVE",
          passwordHash,
          mustChangePassword: true,
          icNumber: icNumber || null,
          dateOfBirth: dateOfBirth ? new Date(`${dateOfBirth}T00:00:00Z`) : null,
          genderId: genderId || null,
          addressLine1: text(formData, "addressLine1") || null,
          addressLine2: text(formData, "addressLine2") || null,
          city: text(formData, "city") || null,
          state: text(formData, "state") || null,
          postcode: text(formData, "postcode") || null,
        },
      });

      switch (role) {
        case Role.STUDENT: {
          const student = await tx.studentProfile.create({
            data: {
              userId: user.id,
              gradeLevelId: text(formData, "gradeLevelId"),
              school: text(formData, "school") || null,
              previousSchool: text(formData, "previousSchool") || null,
                },
          });

          for (const row of newGuardians) {
            const existing = guardianLookups.get(row.id);
            const parentProfileId = existing
              ? existing.parentProfileId
              : (
                  await tx.parentProfile.create({
                    data: {
                      user: {
                        create: {
                          email: row.email,
                          name: row.name,
                          phone: row.phone || null,
                          icNumber: row.icNumber || null,
                          role: Role.PARENT,
                          status: "ACTIVE",
                          passwordHash,
                          mustChangePassword: true,
                          addressLine1: row.addressLine1 || null,
                          addressLine2: row.addressLine2 || null,
                          city: row.city || null,
                          state: row.state || null,
                          postcode: row.postcode || null,
                        },
                      },
                    },
                  })
                ).id;

            await tx.parentStudentLink.upsert({
              where: {
                parentId_studentId: { parentId: parentProfileId, studentId: student.id },
              },
              create: {
                parentId: parentProfileId,
                studentId: student.id,
                relationshipTypeId: row.relationshipTypeId,
                isEmergencyContact: row.isEmergencyContact,
              },
              update: {
                relationshipTypeId: row.relationshipTypeId,
                isEmergencyContact: row.isEmergencyContact,
              },
            });
          }
          break;
        }
        case Role.TUTOR: {
          await tx.tutorProfile.create({
            data: {
              userId: user.id,
              specialty: text(formData, "specialty") || null,
              qualification: text(formData, "qualification") || null,
              bio: text(formData, "bio") || null,
            },
          });
          await tx.employmentProfile.create({
            data: {
              userId: user.id,
              employmentTypeId: employmentTypeId,
              jobTitle: text(formData, "jobTitle") || null,
              department: text(formData, "department") || null,
              ...payFields(formData),
              ...bankFields(formData),
            },
          });
          break;
        }
        case Role.PARENT: {
          const parent = await tx.parentProfile.create({
            data: { userId: user.id },
          });

          const linkedStudentIds = formData.getAll("linkedStudentIds").map(String);
          const parentRelationshipTypeId = text(formData, "parentRelationshipTypeId");
          if (linkedStudentIds.length > 0 && parentRelationshipTypeId) {
            await tx.parentStudentLink.createMany({
              data: linkedStudentIds.map((studentId) => ({
                parentId: parent.id,
                studentId,
                relationshipTypeId: parentRelationshipTypeId,
                isEmergencyContact:
                  formData.get("parentIsEmergencyContact") === "on",
              })),
            });
          }
          break;
        }
        case Role.DRIVER: {
          const expiry = text(formData, "licenseExpiry");
          await tx.driverProfile.create({
            data: {
              userId: user.id,
              licenseNumber: text(formData, "licenseNumber") || null,
              licenseExpiry: expiry ? new Date(`${expiry}T00:00:00Z`) : null,
            },
          });
          await tx.employmentProfile.create({
            data: {
              userId: user.id,
              employmentTypeId,
              jobTitle: text(formData, "jobTitle") || null,
              department: text(formData, "department") || null,
              ...payFields(formData),
              ...bankFields(formData),
            },
          });
          break;
        }
        case Role.ADMIN:
        case Role.SYSTEM_ADMIN:
          await tx.employmentProfile.create({
            data: {
              userId: user.id,
              employmentTypeId,
              jobTitle: text(formData, "jobTitle") || null,
              department: text(formData, "department") || null,
              ...payFields(formData),
              ...bankFields(formData),
            },
          });
          break;
      }

      if (emergencyContacts.length > 0) {
        await tx.emergencyContact.createMany({
          data: emergencyContactWriteData(emergencyContacts, user.id),
        });
      }
      if (hasMedicalData) {
        await tx.personMedicalProfile.create({
          data: { userId: user.id, ...medicalData },
        });
      }
    });

    revalidatePath("/", "layout");
    return ok(`${name} can sign in now.`);
  });

  if (result.ok) redirect("/admin/users");
  return result;
}
