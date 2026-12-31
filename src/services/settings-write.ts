import { Prisma, SettingValueType } from "@prisma/client";
import { prisma } from "@/models/db/prisma";

export function settingValueType(value: string): SettingValueType {
  const trimmed = value.trim();
  if (trimmed === "true" || trimmed === "false") return SettingValueType.BOOLEAN;
  if (/^-?\d+$/.test(trimmed)) return SettingValueType.INT;
  if (/^-?\d*\.\d+$/.test(trimmed)) return SettingValueType.DECIMAL;
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return SettingValueType.JSON;
  return SettingValueType.STRING;
}

export function settingUpsertArgs(
  key: string,
  value: string,
  updatedById?: string,
  label?: string,
): Prisma.SystemSettingUpsertArgs {
  const valueType = settingValueType(value);
  const updatedAt = new Date();
  return {
    where: { key },
    create: { key, value, valueType, updatedAt, updatedById, label },
    update: { value, valueType, updatedAt, updatedById },
  };
}

export async function writeSetting(
  key: string,
  value: string,
  updatedById?: string,
): Promise<void> {
  await prisma.systemSetting.upsert(settingUpsertArgs(key, value, updatedById));
}
