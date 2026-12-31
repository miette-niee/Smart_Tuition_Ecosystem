import { prisma } from "@/models/db/prisma";
import { writeSetting } from "@/services/settings-write";
import { CENTER_TIME_ZONE } from "@/services/queries/common";

export const OT_WAGE_THRESHOLD = 4000;

const NORMAL_WORK_DAYS_PER_MONTH = 26;
const NORMAL_HOURS_PER_DAY = 8;
const STATUTORY_OT_MULTIPLIER = 1.5;

export const OT_MONTHLY_HOUR_CAP = 104;

const WORKDAY_END_MINUTES = 18 * 60;

export function overtimeMinutesForDay(clockOutAt: Date | null): number {
  if (!clockOutAt) return 0;
  const [hour, minute] = new Intl.DateTimeFormat("en-GB", {
    timeZone: CENTER_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(clockOutAt)
    .split(":")
    .map(Number);
  const minutesOfDay = hour * 60 + minute;
  return Math.max(0, minutesOfDay - WORKDAY_END_MINUTES);
}

export function statutoryHourlyRate(baseSalary: number): number {
  return baseSalary / NORMAL_WORK_DAYS_PER_MONTH / NORMAL_HOURS_PER_DAY;
}

export interface OvertimeRateSettings {
  belowThresholdRateRm: number | null;
  belowThresholdMultiplier: number | null;
  aboveThresholdRateRm: number | null;
  aboveThresholdMultiplier: number | null;
}

const BELOW_THRESHOLD_KEY = "overtime_below_threshold_rate_rm";
const BELOW_THRESHOLD_MULTIPLIER_KEY = "overtime_below_threshold_multiplier";
const ABOVE_THRESHOLD_KEY = "overtime_above_threshold_rate_rm";
const ABOVE_THRESHOLD_MULTIPLIER_KEY = "overtime_above_threshold_multiplier";

export async function getOvertimeRateSettings(): Promise<OvertimeRateSettings> {
  const keys = [
    BELOW_THRESHOLD_KEY,
    BELOW_THRESHOLD_MULTIPLIER_KEY,
    ABOVE_THRESHOLD_KEY,
    ABOVE_THRESHOLD_MULTIPLIER_KEY,
  ];
  const rows = await prisma.systemSetting.findMany({ where: { key: { in: keys } } });
  const byKey = new Map(rows.map((row) => [row.key, row.value]));
  const parse = (value: string | undefined): number | null => {
    const num = Number(value);
    return value && Number.isFinite(num) && num > 0 ? num : null;
  };
  return {
    belowThresholdRateRm: parse(byKey.get(BELOW_THRESHOLD_KEY)),
    belowThresholdMultiplier: parse(byKey.get(BELOW_THRESHOLD_MULTIPLIER_KEY)),
    aboveThresholdRateRm: parse(byKey.get(ABOVE_THRESHOLD_KEY)),
    aboveThresholdMultiplier: parse(byKey.get(ABOVE_THRESHOLD_MULTIPLIER_KEY)),
  };
}

export async function setOvertimeRateSettings(
  values: OvertimeRateSettings,
  updatedById: string,
): Promise<void> {
  const asString = (value: number | null) => (value == null ? "" : String(value));
  await Promise.all([
    writeSetting(BELOW_THRESHOLD_KEY, asString(values.belowThresholdRateRm), updatedById),
    writeSetting(
      BELOW_THRESHOLD_MULTIPLIER_KEY,
      asString(values.belowThresholdMultiplier),
      updatedById,
    ),
    writeSetting(ABOVE_THRESHOLD_KEY, asString(values.aboveThresholdRateRm), updatedById),
    writeSetting(
      ABOVE_THRESHOLD_MULTIPLIER_KEY,
      asString(values.aboveThresholdMultiplier),
      updatedById,
    ),
  ]);
}

export interface OvertimePay {
  hours: number;
  rate: number;
  amount: number;
}

export function computeOvertimePay(
  totalOvertimeMinutes: number,
  baseSalary: number,
  rates: OvertimeRateSettings,
): OvertimePay {
  const cappedMinutes = Math.min(totalOvertimeMinutes, OT_MONTHLY_HOUR_CAP * 60);
  const hours = Math.round((cappedMinutes / 60) * 100) / 100;
  if (hours === 0) return { hours: 0, rate: 0, amount: 0 };

  const belowThreshold = baseSalary < OT_WAGE_THRESHOLD;
  const rate = belowThreshold
    ? (rates.belowThresholdRateRm ??
        (rates.belowThresholdMultiplier != null
          ? statutoryHourlyRate(baseSalary) * rates.belowThresholdMultiplier
          : statutoryHourlyRate(baseSalary) * STATUTORY_OT_MULTIPLIER))
    : (rates.aboveThresholdRateRm ??
        (rates.aboveThresholdMultiplier != null
          ? statutoryHourlyRate(baseSalary) * rates.aboveThresholdMultiplier
          : null));
  if (rate == null) return { hours: 0, rate: 0, amount: 0 };

  const roundedRate = Math.round(rate * 100) / 100;
  return { hours, rate: roundedRate, amount: Math.round(hours * roundedRate * 100) / 100 };
}
