import { RequestStatus } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { addDays, minutesNowAtCenter, startOfToday, toDateKey } from "@/lib/dateTime";
import { formatDate } from "@/lib/format";
import {
  driverDailyRun,
  driverOnLeaveToday,
  licenceExpiringSoon,
  routeHasNoDriver,
  vanApproaching,
} from "../alerts";

const APPROACH_WINDOW_MINUTES = 10;
const LICENCE_WARNING_DAYS = 30;

function dayKey(): string {
  return toDateKey(startOfToday());
}

export async function sweepApproachingPickups(): Promise<number> {
  const nowMinutes = minutesNowAtCenter();
  const day = dayKey();

  const due = await prisma.transportReservation.findMany({
    where: {
      status: "ACTIVE",
      pickupTime: { gt: nowMinutes, lte: nowMinutes + APPROACH_WINDOW_MINUTES },
      route: { driver: { onDuty: true } },
    },
    select: { id: true, studentId: true, route: { select: { name: true } } },
  });

  for (const reservation of due) {
    await vanApproaching(reservation.studentId, {
      route: reservation.route.name,
      reservationId: reservation.id,
      day,
    });
  }
  return due.length;
}

export async function sweepDriversOnLeave(): Promise<number> {
  const today = startOfToday();
  const day = dayKey();

  const onLeave = await prisma.leaveRequestDetail.findMany({
    where: {
      dateFrom: { lte: today },
      dateTo: { gte: today },
      approvalRequest: { status: RequestStatus.APPROVED, requesterRole: "DRIVER" },
    },
    select: { approvalRequest: { select: { requesterId: true } } },
  });
  if (onLeave.length === 0) return 0;

  const routes = await prisma.transportRoute.findMany({
    where: { driver: { userId: { in: onLeave.map((row) => row.approvalRequest.requesterId) } } },
    select: {
      name: true,
      reservations: { where: { status: "ACTIVE" }, select: { studentId: true } },
    },
  });

  let sent = 0;
  for (const route of routes) {
    for (const reservation of route.reservations) {
      await driverOnLeaveToday(reservation.studentId, { route: route.name, day });
      sent += 1;
    }
  }
  return sent;
}

export async function sweepDriverRuns(): Promise<number> {
  const day = dayKey();
  const routes = await prisma.transportRoute.findMany({
    where: { driverId: { not: null } },
    select: {
      driver: { select: { userId: true } },
      _count: { select: { reservations: { where: { status: "ACTIVE" } } } },
    },
  });

  let sent = 0;
  for (const route of routes) {
    if (!route.driver || route._count.reservations === 0) continue;
    await driverDailyRun(route.driver.userId, { count: route._count.reservations, day });
    sent += 1;
  }
  return sent;
}

export async function sweepUnstaffedRoutes(): Promise<number> {
  const day = dayKey();
  const routes = await prisma.transportRoute.findMany({
    where: { driverId: null, reservations: { some: { status: "ACTIVE" } } },
    select: { id: true, name: true },
  });

  for (const route of routes) {
    await routeHasNoDriver({ route: route.name, routeId: route.id, day });
  }
  return routes.length;
}

export async function sweepLicenceExpiry(): Promise<number> {
  const today = startOfToday();
  const drivers = await prisma.driverProfile.findMany({
    where: {
      deletedAt: null,
      licenseExpiry: { gte: today, lt: addDays(today, LICENCE_WARNING_DAYS) },
    },
    select: { id: true, userId: true, licenseExpiry: true },
  });

  for (const driver of drivers) {
    if (!driver.licenseExpiry) continue;
    const days = Math.max(
      1,
      Math.ceil((driver.licenseExpiry.getTime() - today.getTime()) / 86_400_000),
    );
    await licenceExpiringSoon(driver.userId, {
      days,
      expiry: formatDate(driver.licenseExpiry),
      driverId: driver.id,
    });
  }
  return drivers.length;
}
