import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { getCurrentVehiclesByDriverId } from "@/services/queries/driver";
import { PageHeader } from "@/components/ui/PageHeader";
import { RouteForm } from "../RouteForm";

export default async function NewRoutePage() {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const drivers = await prisma.driverProfile.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      user: { select: { name: true } },
    },
    orderBy: { user: { name: "asc" } },
  });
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
        title="New Route"
        description="Students can book a seat as soon as a driver is assigned."
      />

      <RouteForm
        driverOptions={drivers.map((driver) => ({
          value: driver.id,
          label: `${driver.user.name} · ${vehiclesByDriverId.get(driver.id)?.seats ?? 0} seats`,
        }))}
      />
    </>
  );
}
