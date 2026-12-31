import { prisma } from "@/models/db/prisma";
import { settingUpsertArgs } from "@/services/settings-write";

const KEY_PREFIX = "cron.lastRun.";

export const CRON_SCHEDULE_HOURS: Record<string, number> = {
  "auto-bill": 24,
  "finalize-drops": 24,
  "mark-absent": 1,
  "notification-sweep": 1,
  "year-end-rollover": 24,
};

export async function recordCronRun(job: string): Promise<void> {
  const key = `${KEY_PREFIX}${job}`;
  const value = new Date().toISOString();
  try {
    await prisma.systemSetting.upsert(settingUpsertArgs(key, value));
  } catch (error) {
    console.error(`Could not record the ${job} cron run:`, error);
  }
}

export async function overdueCronJobs(now = new Date()): Promise<string[]> {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { startsWith: KEY_PREFIX } },
    select: { key: true, value: true },
  });
  const lastRunByJob = new Map(rows.map((row) => [row.key.slice(KEY_PREFIX.length), row.value]));

  return Object.entries(CRON_SCHEDULE_HOURS)
    .filter(([job, hours]) => {
      const lastRun = lastRunByJob.get(job);
      if (!lastRun) return false;
      const elapsed = now.getTime() - new Date(lastRun).getTime();
      return elapsed > hours * 2 * 3_600_000;
    })
    .map(([job]) => job);
}
