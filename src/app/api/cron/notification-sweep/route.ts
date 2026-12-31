import { createBranchedCronRoute } from "@/lib/tenancy/cronRoute";
import { minutesNowAtCenter } from "@/lib/dateTime";
import { sweepFees } from "@/services/notifications/sweeps/fees";
import {
  sweepAbsenceStreaks,
  sweepAttendanceRates,
  sweepMissingArrivals,
  sweepUnmarkedRegisters,
  sweepWeeklyCentreAttendance,
} from "@/services/notifications/sweeps/attendance";
import {
  sweepClassCapacity,
  sweepGradingBacklog,
  sweepHomeworkDeadlines,
  sweepRoomClashes,
  sweepUpcomingClasses,
  sweepUpcomingHolidays,
} from "@/services/notifications/sweeps/classes";
import {
  sweepApproachingPickups,
  sweepDriverRuns,
  sweepDriversOnLeave,
  sweepLicenceExpiry,
  sweepUnstaffedRoutes,
} from "@/services/notifications/sweeps/transport";
import {
  sweepAgeingRequests,
  sweepDropsTakingEffect,
  sweepStaffClocking,
  sweepSystemHealth,
} from "@/services/notifications/sweeps/operations";

const EVERY_RUN = {
  missingArrivals: sweepMissingArrivals,
  unmarkedRegisters: sweepUnmarkedRegisters,
  upcomingClasses: sweepUpcomingClasses,
  approachingPickups: sweepApproachingPickups,
  systemHealth: sweepSystemHealth,
} as const;

const ONCE_A_DAY = {
  fees: sweepFees,
  attendanceRates: sweepAttendanceRates,
  absenceStreaks: sweepAbsenceStreaks,
  weeklyAttendance: sweepWeeklyCentreAttendance,
  upcomingHolidays: sweepUpcomingHolidays,
  roomClashes: sweepRoomClashes,
  classCapacity: sweepClassCapacity,
  homeworkDeadlines: sweepHomeworkDeadlines,
  gradingBacklog: sweepGradingBacklog,
  driversOnLeave: sweepDriversOnLeave,
  driverRuns: sweepDriverRuns,
  unstaffedRoutes: sweepUnstaffedRoutes,
  licenceExpiry: sweepLicenceExpiry,
  ageingRequests: sweepAgeingRequests,
  dropsTakingEffect: sweepDropsTakingEffect,
  staffClocking: sweepStaffClocking,
} as const;

const DAILY_SWEEP_HOUR = 6;

type SweepName = keyof typeof EVERY_RUN | keyof typeof ONCE_A_DAY;

const handler = createBranchedCronRoute({
  name: "notification-sweep",
  changed: (result) => result.sent > 0,
  work: async () => {
    const daily = Math.floor(minutesNowAtCenter() / 60) === DAILY_SWEEP_HOUR;
    const due: [SweepName, () => Promise<number>][] = [
      ...(Object.entries(EVERY_RUN) as [SweepName, () => Promise<number>][]),
      ...(daily ? (Object.entries(ONCE_A_DAY) as [SweepName, () => Promise<number>][]) : []),
    ];

    const counts: Partial<Record<SweepName, number>> = {};
    const failures: string[] = [];
    let sent = 0;

    for (const [name, sweep] of due) {
      try {
        const count = await sweep();
        counts[name] = count;
        sent += count;
      } catch (error) {
        console.error(`notification-sweep step ${name} failed:`, error);
        failures.push(name);
      }
    }

    return { sent, daily, counts, failures };
  },
});

export const GET = handler;
export const POST = handler;
