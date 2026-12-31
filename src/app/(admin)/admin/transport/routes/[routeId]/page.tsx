import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { getCurrentVehiclesByDriverId } from "@/services/queries/driver";
import { PageHeader } from "@/components/ui/PageHeader";
import { RouteForm } from "../RouteForm";

export default async function EditRoutePage({
  params,
}: {
  params: Promise<{ routeId: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const { routeId } = await params;

  const [route, drivers] = await Promise.all([
    prisma.transportRoute.findUnique({
      where: { id: routeId },
      select: {
        id: true,
        name: true,
        areasServed: true,
        driverId: true,
        monthlyFee: true,
        pickupWindowStart: true,
        pickupWindowEnd: true,
        _count: { select: { reservations: { where: { status: "ACTIVE" } } } },
      },
    }),
    prisma.driverProfile.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        user: { select: { name: true } },
      },
      orderBy: { user: { name: "asc" } },
    }),
  ]);
  if (!route) notFound();
  const vehiclesByDriverId = await getCurrentVehiclesByDriverId(drivers.map((driver) => driver.id));

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/admin/transport"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Transport Oversight
          </Link>
        }
        title={route.name}
        description={`${route._count.reservations} student${route._count.reservations === 1 ? "" : "s"} booked on this route.`}
      />

      <RouteForm
        route={{
          id: route.id,
          name: route.name,
          areasServed: route.areasServed,
          driverId: route.driverId ?? "",
          monthlyFee: Number(route.monthlyFee),
          pickupWindowStart: route.pickupWindowStart,
          pickupWindowEnd: route.pickupWindowEnd,
        }}
        driverOptions={drivers.map((driver) => ({
          value: driver.id,
          label: `${driver.user.name} · ${vehiclesByDriverId.get(driver.id)?.seats ?? 0} seats`,
        }))}
      />
    </>
  );
}
