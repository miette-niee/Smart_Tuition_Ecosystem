"use server";

import { revalidatePath } from "next/cache";
import { ApprovalKind, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import {
  assertCanAccessStudent,
  assertOwnsRoute,
  isAdminRole,
  requireDriverProfile,
  requireRoleForAction,
  requireStudentProfile,
  AuthorizationError,
} from "@/middleware/auth/guards";
import {
  availabilitySchema,
  locationPingSchema,
  pickupTimeSchema,
  reservationSchema,
  routeSchema,
} from "@/models/validation/schemas";
import { formatTime, timeToMinutes } from "@/lib/format";
import { minutesNowAtCenter, REARRANGE_LOCK_MINUTES } from "@/services/queries/common";
import { getCurrentVehicle } from "@/services/queries/driver";
import { bestEffort } from "@/services/notifications/emit";
import {
  childDroppedOff,
  childPickedUp,
  pickupTimeChanged,
  reservationConfirmed,
  reservationMoved,
  routeChangeDecided,
  studentAddedToRoute,
  studentCancelledToday,
} from "@/services/notifications/alerts";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";
import { toDateKey } from "@/lib/dateTime";

class RouteFullError extends Error {}

function minutesUntilPickup(pickupTime: number): number | null {
  const diff = pickupTime - minutesNowAtCenter();
  return diff >= 0 ? diff : null;
}

function rearrangeLockError(pickupTime: number): string | null {
  const minutesUntil = minutesUntilPickup(pickupTime);
  if (minutesUntil === null || minutesUntil >= REARRANGE_LOCK_MINUTES) return null;
  return `Too close to pickup to change now — it's in ${minutesUntil} minute${minutesUntil === 1 ? "" : "s"}. Call the center if this is urgent.`;
}

async function reservationParties(reservationId: string) {
  return prisma.transportReservation.findUnique({
    where: { id: reservationId },
    select: {
      studentId: true,
      student: { select: { user: { select: { name: true } } } },
      route: { select: { name: true, driver: { select: { userId: true } } } },
    },
  });
}

export async function createReservation(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT, Role.PARENT, Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = reservationSchema.safeParse({
      routeId: formData.get("routeId"),
      pickupAddress: formData.get("pickupAddress"),
      pickupTime: formData.get("pickupTime"),
      studentId: formData.get("studentId") || undefined,
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    let studentId: string;
    if (user.role === Role.STUDENT) {
      studentId = (await requireStudentProfile(user.id)).id;
    } else {
      if (!parsed.data.studentId) return fail("Choose which student this is for.");
      await assertCanAccessStudent(user, parsed.data.studentId);
      studentId = parsed.data.studentId;
    }

    const route = await prisma.transportRoute.findUnique({
      where: { id: parsed.data.routeId },
      include: { driver: true },
    });
    if (!route) return fail("That route no longer exists.");

    const pickupTime = timeToMinutes(parsed.data.pickupTime);
    if (route.pickupWindowStart != null && route.pickupWindowEnd != null) {
      if (pickupTime < route.pickupWindowStart || pickupTime > route.pickupWindowEnd) {
        return fail(
          `${route.name}'s driver passes through your area between ${formatTime(route.pickupWindowStart)} and ${formatTime(route.pickupWindowEnd)} — pick a time in that window.`,
          { pickupTime: "Outside the driver's pickup window for this route." },
        );
      }
    }

    const existingElsewhere = await prisma.transportReservation.findFirst({
      where: { studentId, status: "ACTIVE", routeId: { not: route.id } },
      include: { route: true },
    });
    if (existingElsewhere) {
      return fail(
        `Already booked on ${existingElsewhere.route.name}. Cancel that reservation first.`,
      );
    }

    const seats = route.driver ? ((await getCurrentVehicle(route.driver.id))?.seats ?? 0) : 0;

    try {
      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM transport_route WHERE id = ${route.id} FOR UPDATE`;

        const activeCount = await tx.transportReservation.count({
          where: { routeId: route.id, status: "ACTIVE" },
        });
        if (seats > 0 && activeCount >= seats) {
          throw new RouteFullError();
        }

        const existing = await tx.transportReservation.findFirst({
          where: { studentId, routeId: route.id },
          orderBy: { createdAt: "desc" },
        });
        if (existing) {
          await tx.transportReservation.update({
            where: { id: existing.id },
            data: { status: "ACTIVE", pickupAddress: parsed.data.pickupAddress, pickupTime },
          });
        } else {
          await tx.transportReservation.create({
            data: { studentId, routeId: route.id, pickupAddress: parsed.data.pickupAddress, pickupTime },
          });
        }
      });
    } catch (error) {
      if (error instanceof RouteFullError) {
        return fail(
          `${route.name} filled up just now (${seats} seats). Ask the center about another route.`,
        );
      }
      throw error;
    }

    const booked = await prisma.transportReservation.findFirst({
      where: { studentId, routeId: route.id, status: "ACTIVE" },
      select: { id: true, student: { select: { user: { select: { name: true } } } } },
    });
    if (booked) {
      const studentName = booked.student.user.name;
      await reservationConfirmed(studentId, {
        studentName,
        route: route.name,
        reservationId: booked.id,
      });
      if (route.driver) {
        await studentAddedToRoute(route.driver.userId, {
          studentName,
          route: route.name,
          reservationId: booked.id,
        });
      }
    }

    revalidatePath("/", "layout");
    return ok(`Transport reserved on ${route.name}.`);
  });
}

export async function cancelReservation(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT, Role.PARENT, Role.ADMIN, Role.SYSTEM_ADMIN);
    const id = String(formData.get("reservationId") ?? "");

    const reservation = await prisma.transportReservation.findUnique({
      where: { id },
    });
    if (!reservation) return fail("That reservation no longer exists.");
    await assertCanAccessStudent(user, reservation.studentId);

    if (!isAdminRole(user.role)) {
      const lockError = rearrangeLockError(reservation.pickupTime);
      if (lockError) return fail(lockError);
    }

    const parties = await reservationParties(id);

    await prisma.transportReservation.update({
      where: { id },
      data: { status: "CANCELLED" },
    });

    if (parties?.route.driver) {
      await studentCancelledToday(parties.route.driver.userId, {
        studentName: parties.student.user.name,
        reservationId: id,
        day: toDateKey(new Date()),
      });
    }

    revalidatePath("/", "layout");
    return ok("Transport cancelled.");
  });
}

export async function reassignReservationRoute(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const id = String(formData.get("reservationId") ?? "");
    const routeId = String(formData.get("routeId") ?? "");
    if (!routeId) return fail("Pick a route to move this reservation to.");

    const reservation = await prisma.transportReservation.findUnique({
      where: { id },
    });
    if (!reservation) return fail("That reservation no longer exists.");
    if (reservation.routeId === routeId) {
      return fail("That is already this student's route.");
    }

    const route = await prisma.transportRoute.findUnique({
      where: { id: routeId },
      include: { driver: { include: { user: { select: { name: true } } } } },
    });
    if (!route) return fail("That route no longer exists.");
    if (!route.driver) {
      return fail(`${route.name} has no driver assigned right now.`);
    }

    const alreadyOnRoute = await prisma.transportReservation.findFirst({
      where: { studentId: reservation.studentId, routeId },
    });
    if (alreadyOnRoute) {
      return fail(`This student already has a reservation on ${route.name}.`);
    }

    if (route.pickupWindowStart != null && route.pickupWindowEnd != null) {
      if (
        reservation.pickupTime < route.pickupWindowStart ||
        reservation.pickupTime > route.pickupWindowEnd
      ) {
        return fail(
          `${route.name}'s driver passes through between ${formatTime(route.pickupWindowStart)} and ${formatTime(route.pickupWindowEnd)} — this reservation's pickup time falls outside that window.`,
        );
      }
    }

    const seats = (await getCurrentVehicle(route.driver.id))?.seats ?? 0;
    const activeCount = await prisma.transportReservation.count({
      where: { routeId, status: "ACTIVE" },
    });
    if (seats > 0 && activeCount >= seats) {
      return fail(`${route.name} is already full (${seats} seats).`);
    }

    await prisma.transportReservation.update({
      where: { id },
      data: { routeId, status: "ACTIVE" },
    });

    const moved = await reservationParties(id);
    if (moved) {
      const studentName = moved.student.user.name;
      await reservationMoved(moved.studentId, {
        studentName,
        route: route.name,
        reservationId: id,
        movedAt: new Date().toISOString().slice(0, 13),
      });
      await studentAddedToRoute(route.driver.userId, {
        studentName,
        route: route.name,
        reservationId: id,
      });
    }

    revalidatePath("/", "layout");
    return ok(`Moved to ${route.name}, under ${route.driver.user.name}.`);
  });
}

export async function updatePickupTime(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.STUDENT, Role.PARENT, Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = pickupTimeSchema.safeParse({
      reservationId: formData.get("reservationId"),
      pickupTime: formData.get("pickupTime"),
      pickupAddress: formData.get("pickupAddress"),
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const reservation = await prisma.transportReservation.findUnique({
      where: { id: parsed.data.reservationId },
      include: { route: true },
    });
    if (!reservation) return fail("That reservation no longer exists.");
    await assertCanAccessStudent(user, reservation.studentId);

    const lockError = rearrangeLockError(reservation.pickupTime);
    if (lockError) return fail(lockError);

    const pickupTime = timeToMinutes(parsed.data.pickupTime);
    const { pickupWindowStart, pickupWindowEnd } = reservation.route;
    if (pickupWindowStart != null && pickupWindowEnd != null) {
      if (pickupTime < pickupWindowStart || pickupTime > pickupWindowEnd) {
        return fail(
          `${reservation.route.name}'s driver passes through your area between ${formatTime(pickupWindowStart)} and ${formatTime(pickupWindowEnd)} — pick a time in that window.`,
          { pickupTime: "Outside the driver's pickup window for this route." },
        );
      }
    }

    await prisma.transportReservation.update({
      where: { id: reservation.id },
      data: {
        pickupTime,
        pickupAddress: parsed.data.pickupAddress,
      },
    });

    const updated = await reservationParties(reservation.id);
    if (updated) {
      await pickupTimeChanged(updated.studentId, {
        studentName: updated.student.user.name,
        time: formatTime(pickupTime),
        reservationId: reservation.id,
        changedAt: new Date().toISOString().slice(0, 13),
      });
    }

    revalidatePath("/", "layout");
    return ok("Pickup details updated. Your driver sees the change immediately.");
  });
}

export async function saveRoute(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = routeSchema.safeParse({
      id: formData.get("id") || undefined,
      name: formData.get("name"),
      areasServed: formData.get("areasServed"),
      driverId: formData.get("driverId") || undefined,
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const monthlyFee = Number(formData.get("monthlyFee") ?? 0);
    if (!Number.isFinite(monthlyFee) || monthlyFee < 0) {
      return fail("Check the fields below.", {
        monthlyFee: "Enter the monthly charge, or 0 if the route is free.",
      });
    }

    const rawStart = String(formData.get("pickupWindowStart") ?? "").trim();
    const rawEnd = String(formData.get("pickupWindowEnd") ?? "").trim();
    if (Boolean(rawStart) !== Boolean(rawEnd)) {
      return fail("Check the fields below.", {
        pickupWindowStart: "Set both times, or leave both blank.",
      });
    }
    const pickupWindowStart = rawStart ? timeToMinutes(rawStart) : null;
    const pickupWindowEnd = rawEnd ? timeToMinutes(rawEnd) : null;
    if (
      pickupWindowStart !== null &&
      pickupWindowEnd !== null &&
      pickupWindowEnd <= pickupWindowStart
    ) {
      return fail("Check the fields below.", {
        pickupWindowEnd: "Must be after the window's start time.",
      });
    }

    const data = {
      name: parsed.data.name,
      areasServed: parsed.data.areasServed,
      driverId: parsed.data.driverId || null,
      monthlyFee,
      pickupWindowStart,
      pickupWindowEnd,
    };

    const duplicate = await prisma.transportRoute.findFirst({
      where: { name: data.name, id: parsed.data.id ? { not: parsed.data.id } : undefined },
    });
    if (duplicate) {
      return fail("A route with that name already exists.", {
        name: "Pick a different name.",
      });
    }

    if (parsed.data.id) {
      await prisma.transportRoute.update({ where: { id: parsed.data.id }, data });
    } else {
      await prisma.transportRoute.create({ data });
    }

    revalidatePath("/", "layout");
    return ok(parsed.data.id ? "Route updated." : "Route created.");
  });
}

export async function setDriverAvailability(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.DRIVER, Role.ADMIN, Role.SYSTEM_ADMIN);
    const driver = await requireDriverProfile(user.id);

    const parsed = availabilitySchema.safeParse({
      dayOfWeek: formData.get("dayOfWeek"),
      startTime: formData.get("startTime"),
      endTime: formData.get("endTime"),
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const startTime = timeToMinutes(parsed.data.startTime);
    const endTime = timeToMinutes(parsed.data.endTime);

    const overlap = await prisma.driverAvailability.findFirst({
      where: {
        driverId: driver.id,
        dayOfWeek: parsed.data.dayOfWeek,
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
    });
    if (overlap) {
      return fail("That overlaps a slot you already set for the same day.");
    }

    await prisma.driverAvailability.create({
      data: { driverId: driver.id, dayOfWeek: parsed.data.dayOfWeek, startTime, endTime },
    });

    revalidatePath("/", "layout");
    return ok("Availability added.");
  });
}

export async function removeDriverAvailability(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.DRIVER, Role.ADMIN, Role.SYSTEM_ADMIN);
    const driver = await requireDriverProfile(user.id);
    const id = String(formData.get("id") ?? "");

    const slot = await prisma.driverAvailability.findUnique({ where: { id } });
    if (!slot) return fail("That slot no longer exists.");
    if (slot.driverId !== driver.id) throw new AuthorizationError();

    await prisma.driverAvailability.delete({ where: { id } });
    revalidatePath("/", "layout");
    return ok("Slot removed.");
  });
}

export async function pingDriverLocation(lat: number, lng: number) {
  const user = await requireRoleForAction(Role.DRIVER);
  const driver = await requireDriverProfile(user.id);

  const parsed = locationPingSchema.safeParse({ lat, lng });
  if (!parsed.success) return { ok: false as const, error: "Invalid coordinates." };

  if (!driver.onDuty) {
    return { ok: false as const, error: "You are off duty — location is not shared." };
  }

  await prisma.driverLocationPing.create({
    data: { driverId: driver.id, lat: parsed.data.lat, lng: parsed.data.lng },
  });

  await prisma.driverLocationPing.deleteMany({
    where: {
      driverId: driver.id,
      timestamp: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
  });

  return { ok: true as const };
}

export async function setDutyStatus(onDuty: boolean): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.DRIVER);
    const driver = await requireDriverProfile(user.id);

    await prisma.driverProfile.update({
      where: { id: driver.id },
      data: { onDuty },
    });

    if (!onDuty) {
      await prisma.driverLocationPing.deleteMany({ where: { driverId: driver.id } });
    }

    revalidatePath("/", "layout");
    return ok(
      onDuty
        ? "On duty. Your location updates while this tab stays open and in front."
        : "Off duty. Your location is no longer shared.",
    );
  });
}

export async function markPickupDrop(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.DRIVER, Role.ADMIN, Role.SYSTEM_ADMIN);
    const reservationId = String(formData.get("reservationId") ?? "");
    const type = String(formData.get("type") ?? "");

    if (type !== "PICKUP" && type !== "DROP" && type !== "NO_SHOW") {
      return fail("That action could not be read.");
    }

    const reservation = await prisma.transportReservation.findUnique({
      where: { id: reservationId },
    });
    if (!reservation) return fail("That reservation no longer exists.");
    await assertOwnsRoute(user, reservation.routeId);

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const todaysLogs = await prisma.pickupDropLog.findMany({
      where: { reservationId, timestamp: { gte: startOfDay } },
    });
    if (todaysLogs.some((log) => log.type === type)) {
      return fail(`Already marked as ${type.toLowerCase().replace("_", " ")} today.`);
    }
    if (todaysLogs.some((log) => log.type === "NO_SHOW")) {
      return fail("Already marked as no-show for today.");
    }
    if (type === "NO_SHOW" && todaysLogs.some((log) => log.type === "PICKUP")) {
      return fail("Already picked up today.");
    }

    const log = await prisma.pickupDropLog.create({
      data: { reservationId, type, markedById: user.id },
      select: { id: true },
    });

    if (type === "PICKUP" || type === "DROP") {
      await bestEffort(async () => {
        const parties = await reservationParties(reservationId);
        if (!parties) return;
        const payload = {
          studentName: parties.student.user.name,
          route: parties.route.name,
          logId: log.id,
        };
        await (type === "PICKUP"
          ? childPickedUp(parties.studentId, payload)
          : childDroppedOff(parties.studentId, payload));
      });
    }

    revalidatePath("/", "layout");
    return ok(
      type === "PICKUP"
        ? "Pickup recorded."
        : type === "DROP"
          ? "Drop-off recorded."
          : "Marked as not shown up.",
    );
  });
}

export async function requestRouteChange(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.DRIVER);

    const reason = String(formData.get("reason") ?? "").trim();
    const requestedRouteId = String(formData.get("requestedRouteId") ?? "");

    if (reason.length < 10) {
      return fail("Say why, in a sentence.", {
        reason: "A little more detail helps the admin decide.",
      });
    }

    const driver = await prisma.driverProfile.findUnique({
      where: { userId: user.id },
      select: { id: true, routes: { select: { id: true } } },
    });
    if (!driver) return fail("No driver profile on this account.");

    const open = await prisma.routeChangeDetail.findFirst({
      where: { driverId: driver.id, approvalRequest: { status: "PENDING" } },
      select: { approvalRequestId: true },
    });
    if (open) {
      return fail(
        "You already have a request waiting. Withdraw it before raising another.",
      );
    }

    if (requestedRouteId) {
      const route = await prisma.transportRoute.findFirst({
        where: { id: requestedRouteId, isActive: true },
        select: { id: true },
      });
      if (!route) return fail("That route is not available.");
    }

    await prisma.approvalRequest.create({
      data: {
        requestKind: ApprovalKind.ROUTE_CHANGE,
        requesterId: user.id,
        requesterRole: user.role,
        reason,
        routeChangeDetails: {
          create: {
            driverId: driver.id,
            requestedRouteId: requestedRouteId || null,
            currentRouteId: driver.routes[0]?.id ?? null,
          },
        },
      },
    });

    revalidatePath("/", "layout");
    return ok("Request sent. The center will come back to you.");
  });
}

export async function withdrawRouteChange(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.DRIVER);

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Pick a request.");

    const { count } = await prisma.approvalRequest.deleteMany({
      where: {
        id,
        status: "PENDING",
        requestKind: ApprovalKind.ROUTE_CHANGE,
        routeChangeDetails: { some: { driver: { userId: user.id } } },
      },
    });
    if (count === 0) return fail("That request has already been decided.");

    revalidatePath("/", "layout");
    return ok("Request withdrawn.");
  });
}

async function announceRouteChangeDecision(requestId: string, approved: boolean): Promise<void> {
  try {
    const detail = await prisma.routeChangeDetail.findUnique({
      where: { approvalRequestId: requestId },
      select: {
        driver: { select: { userId: true } },
        requestedRoute: { select: { name: true } },
        currentRoute: { select: { name: true } },
      },
    });
    if (!detail) return;
    await routeChangeDecided(detail.driver.userId, {
      approved,
      route: detail.requestedRoute?.name ?? detail.currentRoute?.name ?? "Their route",
      requestId,
    });
  } catch (error) {
    console.error("Could not send the announceRouteChangeDecision notification:", error);
  }
}

export async function reviewRouteChange(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const id = String(formData.get("id") ?? "");
    const decision = String(formData.get("decision") ?? "");
    if (decision !== "APPROVED" && decision !== "REJECTED") {
      return fail("Choose approve or reject.");
    }

    const detail = await prisma.routeChangeDetail.findUnique({
      where: { approvalRequestId: id },
      select: {
        driverId: true,
        requestedRouteId: true,
        currentRouteId: true,
        approvalRequest: { select: { status: true } },
        driver: { select: { user: { select: { name: true } } } },
      },
    });
    if (!detail) return fail("That request no longer exists.");
    if (detail.approvalRequest.status !== "PENDING") {
      return fail("That request has already been decided.");
    }
    const request = detail;

    const reviewNote = String(formData.get("reviewNote") ?? "").trim();

    if (decision === "REJECTED") {
      await prisma.approvalRequest.update({
        where: { id },
        data: {
          status: "REJECTED",
          reviewedById: admin.id,
          reviewedAt: new Date(),
          reviewNote: reviewNote || null,
        },
      });
      await announceRouteChangeDecision(id, false);

      revalidatePath("/", "layout");
      return ok(`${request.driver.user.name} stays on their current route.`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.approvalRequest.update({
        where: { id },
        data: {
          status: "APPROVED",
          reviewedById: admin.id,
          reviewedAt: new Date(),
          reviewNote: reviewNote || null,
        },
      });
      if (request.currentRouteId) {
        await tx.transportRoute.update({
          where: { id: request.currentRouteId },
          data: { driverId: null },
        });
      }
      if (request.requestedRouteId) {
        await tx.transportRoute.update({
          where: { id: request.requestedRouteId },
          data: { driverId: request.driverId },
        });
      }
    });

    await announceRouteChangeDecision(id, true);

    revalidatePath("/", "layout");
    return ok(
      request.requestedRouteId
        ? `${request.driver.user.name} moved to the new route.`
        : `${request.driver.user.name} taken off their route.`,
    );
  });
}
