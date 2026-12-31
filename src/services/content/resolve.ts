import { prisma } from "@/models/db/prisma";

export type ToneCode = "INFO" | "WARNING" | "SUCCESS";

export const TONE_CODES: readonly ToneCode[] = ["INFO", "WARNING", "SUCCESS"];

export type AnnounceToneCode = "INFO" | "WARNING" | "URGENT";

export const ANNOUNCE_TONE_CODES: readonly AnnounceToneCode[] = [
  "INFO",
  "WARNING",
  "URGENT",
];

const TONE_LABELS: Record<string, string> = {
  INFO: "Information",
  WARNING: "Warning",
  SUCCESS: "Success",
  URGENT: "Urgent",
};

const TONE_ORDER = ["INFO", "SUCCESS", "WARNING", "URGENT"];

export async function pageIdForKey(key: string): Promise<string> {
  const page = await prisma.page.upsert({
    where: { key },
    create: { key },
    update: {},
    select: { id: true },
  });
  return page.id;
}

export async function toneIdForCode(
  code: ToneCode | AnnounceToneCode,
): Promise<string> {
  const tone = await prisma.tone.upsert({
    where: { code },
    create: {
      code,
      label: TONE_LABELS[code] ?? code,
      sortOrder: TONE_ORDER.indexOf(code),
    },
    update: {},
    select: { id: true },
  });
  return tone.id;
}

export function asToneCode(value: string): ToneCode {
  return (TONE_CODES as readonly string[]).includes(value)
    ? (value as ToneCode)
    : "INFO";
}

export function asAnnounceToneCode(value: string): AnnounceToneCode {
  return (ANNOUNCE_TONE_CODES as readonly string[]).includes(value)
    ? (value as AnnounceToneCode)
    : "INFO";
}

export type AudienceCode =
  | "ALL"
  | "STUDENT"
  | "PARENT"
  | "TUTOR"
  | "DRIVER"
  | "ADMIN"
  | "SYSTEM_ADMIN";

export const AUDIENCE_CODES: readonly AudienceCode[] = [
  "ALL",
  "STUDENT",
  "PARENT",
  "TUTOR",
  "DRIVER",
  "ADMIN",
  "SYSTEM_ADMIN",
];

const AUDIENCE_LABELS: Record<AudienceCode, string> = {
  ALL: "Everybody",
  STUDENT: "Students",
  PARENT: "Parents",
  TUTOR: "Tutors",
  DRIVER: "Drivers",
  ADMIN: "Staff",
  SYSTEM_ADMIN: "System Admins",
};

export function asAudienceCode(value: string): AudienceCode | null {
  return (AUDIENCE_CODES as readonly string[]).includes(value)
    ? (value as AudienceCode)
    : null;
}

export async function audienceIdsForCodes(
  codes: readonly AudienceCode[],
): Promise<string[]> {
  const rows = await Promise.all(
    codes.map((code) =>
      prisma.audience.upsert({
        where: { code },
        create: {
          code,
          label: AUDIENCE_LABELS[code],
          sortOrder: AUDIENCE_CODES.indexOf(code),
        },
        update: {},
        select: { id: true },
      }),
    ),
  );
  return rows.map((row) => row.id);
}
