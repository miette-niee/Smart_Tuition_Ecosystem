import { prisma } from "@/models/db/prisma";
import { requireDriverProfile } from "@/middleware/auth/guards";

export async function getDriver(userId: string) {
  return requireDriverProfile(userId);
}

export async function getCurrentVehicle(driverId: string) {
  const assignment = await prisma.driverVehicleAssignment.findFirst({
    where: { driverId, assignedTo: null },
    orderBy: { assignedFrom: "desc" },
    select: { vehicle: { select: { plate: true, model: true, seats: true } } },
  });
  return assignment?.vehicle ?? null;
}

export async function getCurrentVehiclesByDriverId(
  driverIds: string[],
): Promise<Map<string, { plate: string; model: string | null; seats: number }>> {
  if (driverIds.length === 0) return new Map();
  const assignments = await prisma.driverVehicleAssignment.findMany({
    where: { driverId: { in: driverIds }, assignedTo: null },
    orderBy: { assignedFrom: "desc" },
    select: { driverId: true, vehicle: { select: { plate: true, model: true, seats: true } } },
  });
  const byDriverId = new Map<string, { plate: string; model: string | null; seats: number }>();
  for (const assignment of assignments) {
    if (!byDriverId.has(assignment.driverId)) byDriverId.set(assignment.driverId, assignment.vehicle);
  }
  return byDriverId;
}

export async function getDriverRoutes(driverId: string) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  return prisma.transportRoute.findMany({
    where: { driverId },
    include: {
      reservations: {
        where: { status: "ACTIVE" },
        include: {
          student: { include: { user: true } },
          logs: { where: { timestamp: { gte: startOfDay } } },
        },
        orderBy: { pickupTime: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });
}

export async function getDriverAvailability(driverId: string) {
  return prisma.driverAvailability.findMany({
    where: { driverId },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
}

export async function getLastPing(driverId: string) {
  return prisma.driverLocationPing.findFirst({
    where: { driverId },
    orderBy: { timestamp: "desc" },
  });
}
