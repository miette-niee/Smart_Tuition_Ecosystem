import { resolveHighlight, type HighlightKey } from "@/lib/highlight";
import { resolveTheme, type Theme } from "@/lib/theme";
import { resolveUiStyle, type UiStyle } from "@/lib/uiStyle";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import type { ProfileInfoValues } from "./profileValues";
import { toDateKey } from "@/lib/dateTime";

export type MedicalFields = {
  medicalNotes: string | null;
  allergies: string | null;
  insuranceCompanyName: string | null;
  hospitalPhone: string | null;
};

export type BankingFields = {
  bankBeneficiaryName: string | null;
  bankName: string | null;
  bankAccountNumber: string | null;
  epfNumber: string | null;
  socsoNumber: string | null;
  tinNumber: string | null;
};

export const EMPTY_MEDICAL: MedicalFields = {
  medicalNotes: null,
  allergies: null,
  insuranceCompanyName: null,
  hospitalPhone: null,
};

export function medicalUpsert(
  userId: string,
  data: Partial<MedicalFields>,
): Prisma.PrismaPromise<unknown> {
  return prisma.personMedicalProfile.upsert({
    where: { userId },
    create: { userId, ...data },
    update: { ...data },
  });
}

export async function readMedical(userId: string): Promise<MedicalFields> {
  const row = await prisma.personMedicalProfile.findUnique({
    where: { userId },
    select: {
      medicalNotes: true,
      allergies: true,
      insuranceCompanyName: true,
      hospitalPhone: true,
    },
  });
  return row ?? EMPTY_MEDICAL;
}

export function employmentUpsert(
  userId: string,
  data: Partial<
    BankingFields & {
      jobTitle: string | null;
      department: string | null;
      monthlySalary: Prisma.Decimal | number | null;
      hourlyRate: Prisma.Decimal | number | null;
      joinedOn: Date | null;
      employmentTypeId: string | null;
    }
  >,
): Prisma.PrismaPromise<unknown> {
  return prisma.employmentProfile.upsert({
    where: { userId },
    create: { userId, ...data },
    update: { ...data },
  });
}

export async function readSidebarOrder(userId: string): Promise<string[]> {
  const row = await prisma.userPreference.findUnique({
    where: { userId },
    select: { sidebarOrder: true },
  });
  return row?.sidebarOrder ?? [];
}

export async function writeSidebarOrder(
  userId: string,
  order: string[],
): Promise<void> {
  await prisma.userPreference.upsert({
    where: { userId },
    create: { userId, sidebarOrder: order },
    update: { sidebarOrder: order },
  });
}

export async function readAiWidgetEnabled(userId: string): Promise<boolean> {
  const row = await prisma.userPreference.findUnique({
    where: { userId },
    select: { aiWidgetEnabled: true },
  });
  return row?.aiWidgetEnabled ?? false;
}

export async function writeAiWidgetEnabled(
  userId: string,
  enabled: boolean,
): Promise<void> {
  await prisma.userPreference.upsert({
    where: { userId },
    create: { userId, aiWidgetEnabled: enabled },
    update: { aiWidgetEnabled: enabled },
  });
}

export const EMPLOYMENT_TYPE_CODES = ["PART_TIME", "FULL_TIME"] as const;

export async function employmentTypeIdForCode(
  code: string,
): Promise<string | null> {
  if (!(EMPLOYMENT_TYPE_CODES as readonly string[]).includes(code)) return null;
  const row = await prisma.employmentType.upsert({
    where: { code },
    create: {
      code,
      label: code
        .split("_")
        .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
        .join(" "),
      isSalaried: code === "FULL_TIME",
    },
    update: {},
    select: { id: true, isSalaried: true },
  });
  return row.id;
}

export function isSalariedCode(code: string): boolean {
  return code === "FULL_TIME";
}

export async function readProfileEditorData(userId: string) {
  const [user, genders, medical, emergencyContacts, employment, driver] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        icNumber: true,
        email: true,
        phone: true,
        addressLine1: true,
        addressLine2: true,
        city: true,
        state: true,
        postcode: true,
        totpEnabledAt: true,
        tutorProfile: { select: { bio: true, specialty: true, qualification: true } },
        studentProfile: {
          select: {
            id: true,
            school: true,
            previousSchool: true,
            gradeLevel: { select: { label: true } },
          },
        },
      },
    }),
    prisma.gender.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, label: true, code: true },
    }),
    readMedical(userId),
    prisma.emergencyContact.findMany({
      where: { userId },
      orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        addressLine1: true,
        addressLine2: true,
        city: true,
        state: true,
        postcode: true,
      },
    }),
    prisma.employmentProfile.findUnique({
      where: { userId },
      select: {
        bankBeneficiaryName: true,
        bankName: true,
        bankAccountNumber: true,
        epfNumber: true,
        socsoNumber: true,
        tinNumber: true,
        jobTitle: true,
        department: true,
        hourlyRate: true,
        monthlySalary: true,
        employmentType: { select: { code: true } },
      },
    }),
    prisma.driverProfile.findUnique({
      where: { userId },
      select: { licenseNumber: true, licenseExpiry: true },
    }),
  ]);

  const student = user?.studentProfile;
  const guardianLinks = student
    ? await prisma.parentStudentLink.findMany({
        where: { studentId: student.id },
        include: { parent: { include: { user: true } }, relationshipType: true },
      })
    : [];
  const tutorNotes = student
    ? await prisma.tutorStudentNote.findMany({
        where: { studentId: student.id, noteForStudent: { not: null } },
        select: {
          noteForStudent: true,
          tutor: { select: { user: { select: { name: true } } } },
        },
      })
    : [];
  const primaryGuardian = guardianLinks[0]?.parent.user;

  const values: ProfileInfoValues = {
    name: user?.name ?? "",
    icNumber: user?.icNumber ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    addressLine1: user?.addressLine1 ?? "",
    addressLine2: user?.addressLine2 ?? "",
    city: user?.city ?? "",
    state: user?.state ?? "",
    postcode: user?.postcode ?? "",
    school: student?.school ?? "",
    previousSchool: student?.previousSchool ?? "",
    gradeLevelLabel: student?.gradeLevel?.label ?? "",
    guardians: guardianLinks.map((link) => ({
      id: link.id,
      name: link.parent.user.name,
      relationship: link.relationshipType.label,
      phone: link.parent.user.phone ?? "",
      email: link.parent.user.email,
      isEmergencyContact: link.isEmergencyContact,
    })),
    guardianRelationship: [
      ...new Set(guardianLinks.map((link) => link.relationshipType.label)),
    ].join(", "),
    guardianAddressLine1: primaryGuardian?.addressLine1 ?? "",
    guardianAddressLine2: primaryGuardian?.addressLine2 ?? "",
    guardianCity: primaryGuardian?.city ?? "",
    guardianState: primaryGuardian?.state ?? "",
    guardianPostcode: primaryGuardian?.postcode ?? "",
    medicalNotes: medical.medicalNotes ?? "",
    allergies: medical.allergies ?? "",
    insuranceCompanyName: medical.insuranceCompanyName ?? "",
    hospitalPhone: medical.hospitalPhone ?? "",
    tutorNotesForStudent: tutorNotes.map((note) => ({
      tutorName: note.tutor.user.name,
      note: note.noteForStudent ?? "",
    })),
    bio: user?.tutorProfile?.bio ?? "",
    specialty: user?.tutorProfile?.specialty ?? "",
    qualification: user?.tutorProfile?.qualification ?? "",
    bankBeneficiaryName: employment?.bankBeneficiaryName ?? "",
    bankName: employment?.bankName ?? "",
    bankAccountNumber: employment?.bankAccountNumber ?? "",
    epfNumber: employment?.epfNumber ?? "",
    socsoNumber: employment?.socsoNumber ?? "",
    tinNumber: employment?.tinNumber ?? "",
    jobTitle: employment?.jobTitle ?? "",
    department: employment?.department ?? "",
    employmentTypeCode: employment?.employmentType?.code ?? "PART_TIME",
    hourlyRate: employment?.hourlyRate?.toString() ?? "",
    monthlySalary: employment?.monthlySalary?.toString() ?? "",
    licenseNumber: driver?.licenseNumber ?? "",
    licenseExpiry: driver?.licenseExpiry ? toDateKey(driver.licenseExpiry) : "",
  };

  return {
    values,
    genders: genders.map((gender) => ({
      value: gender.id,
      label: gender.label,
      code: gender.code,
    })),
    emergencyContacts,
    mfaEnabled: Boolean(user?.totpEnabledAt),
  };
}

export async function readHighlightColor(userId: string): Promise<HighlightKey> {
  const row = await prisma.userPreference.findUnique({
    where: { userId },
    select: { highlightColor: true },
  });
  return resolveHighlight(row?.highlightColor);
}

export async function writeHighlightColor(userId: string, key: HighlightKey): Promise<void> {
  await prisma.userPreference.upsert({
    where: { userId },
    create: { userId, highlightColor: key },
    update: { highlightColor: key },
  });
}

export async function readTheme(userId: string): Promise<Theme> {
  const row = await prisma.userPreference.findUnique({
    where: { userId },
    select: { theme: true },
  });
  return resolveTheme(row?.theme);
}

export async function writeTheme(userId: string, theme: Theme): Promise<void> {
  await prisma.userPreference.upsert({
    where: { userId },
    create: { userId, theme },
    update: { theme },
  });
}

export async function readUiStyle(userId: string): Promise<UiStyle> {
  const row = await prisma.userPreference.findUnique({
    where: { userId },
    select: { uiStyle: true },
  });
  return resolveUiStyle(row?.uiStyle);
}

export async function writeUiStyle(userId: string, uiStyle: UiStyle): Promise<void> {
  await prisma.userPreference.upsert({
    where: { userId },
    create: { userId, uiStyle },
    update: { uiStyle },
  });
}
