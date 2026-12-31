import { startOfToday } from "@/services/queries/common";
import { defaultDueDateForPeriod } from "@/services/billing/periods";
import { getServiceTaxRate } from "@/services/queries/settings";
import { billAllUnbilledStudents, billScheduledStudents } from "@/services/billing/create";
import { createBranchedCronRoute } from "@/lib/tenancy/cronRoute";
import { autoBillFoundNobody } from "@/services/notifications/alerts";

const handler = createBranchedCronRoute({
  name: "auto-bill",
  changed: (result) => result.billedCount > 0,
  work: async () => {
    const period = startOfToday().toISOString().slice(0, 7);
    const taxRate = await getServiceTaxRate();
    const dueDate = new Date(`${defaultDueDateForPeriod(period)}T00:00:00.000Z`);

    const scheduled = await billScheduledStudents(period, {
      dueDate,
      note: "Billed automatically — recurring schedule.",
    });
    const { billedCount, billedNames } = await billAllUnbilledStudents(period, {
      dueDate,
      taxRate,
      note: "Billed automatically.",
    });

    const total = scheduled.billedCount + billedCount;
    if (total === 0) await autoBillFoundNobody({ period });

    return {
      period,
      billedCount: total,
      scheduledBilledCount: scheduled.billedCount,
      billedNames: [...scheduled.billedNames, ...billedNames].slice(0, 20),
    };
  },
});

export const GET = handler;
export const POST = handler;
