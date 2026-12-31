import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getDriver, getDriverAvailability } from "@/services/queries/driver";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Clock } from "lucide-react";
import { ActionButton } from "@/components/feature/ActionForm";
import { AvailabilityForm } from "./AvailabilityForm";
import { RouteChange } from "./RouteChange";
import { prisma } from "@/models/db/prisma";
import { removeDriverAvailability } from "@/services/actions/transport";
import { DAY_NAMES, formatTimeRange } from "@/lib/format";

export default async function DriverAvailabilityPage() {
  const user = await requireRole(Role.DRIVER);
  const driver = await getDriver(user.id);

  const [slots, routes, myRoutes, requests] = await Promise.all([
    getDriverAvailability(driver.id),
    prisma.transportRoute.findMany({
      where: { isActive: true },
      select: { id: true, name: true, areasServed: true, driverId: true },
      orderBy: { name: "asc" },
    }),
    prisma.transportRoute.findMany({
      where: { driverId: driver.id },
      select: { name: true },
    }),
    prisma.routeChangeDetail.findMany({
      where: { driverId: driver.id },
      select: {
        approvalRequestId: true,
        requestedRoute: { select: { name: true } },
        approvalRequest: {
          select: { status: true, reason: true, reviewNote: true, submittedAt: true },
        },
      },
      orderBy: { approvalRequest: { submittedAt: "desc" } },
    }),
  ]);

  const toRow = (row: (typeof requests)[number]) => ({
    id: row.approvalRequestId,
    status: row.approvalRequest.status,
    reason: row.approvalRequest.reason,
    reviewNote: row.approvalRequest.reviewNote,
    requestedRouteName: row.requestedRoute?.name ?? null,
    createdAt: row.approvalRequest.submittedAt,
  });

  const byDay = DAY_NAMES.map((label, index) => ({
    label,
    index,
    slots: slots.filter((slot) => slot.dayOfWeek === index),
  })).filter((day) => day.slots.length > 0);

  return (
    <>
      <PageHeader
        title="Availability"
        description="The weekly windows you can drive. The center uses this when planning routes."
      />

      <Card>
        <CardHeader
          title="Add a Slot"
          description="Slots that overlap one you already set for the same day are rejected."
        />
        <CardBody>
          <AvailabilityForm />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Your Week" />
        <CardBody>
          {byDay.length === 0 ? (
            <EmptyState
              title="No Availability Set"
              description="Add at least one slot so the center knows when you can drive."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {byDay.map((day) => (
                <li key={day.index}>
                  <p className="text-sm font-medium text-primary">{day.label}</p>
                  <ul className="mt-1 flex flex-col gap-2">
                    {day.slots.map((slot) => (
                      <li
                        key={slot.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
                      >
                        <span className="flex items-center gap-1.5 text-sm text-primary">
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {formatTimeRange(slot.startTime, slot.endTime)}
                        </span>
                        <ActionButton
                          action={removeDriverAvailability}
                          fields={{ id: slot.id }}
                          label="Remove"
                          icon="delete"
                          variant="danger"
                          confirm={`Remove ${formatTimeRange(slot.startTime, slot.endTime)}? The center will stop assigning you routes in that window.`}
                        />
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
      <Card>
        <CardHeader
          title="Your Route"
          description="Ask to swap routes or come off one. The center decides, but the request comes from you."
        />
        <CardBody>
          <RouteChange
            routes={routes
              .filter((route) => route.driverId !== driver.id)
              .map((route) => ({
                value: route.id,
                label: `${route.name} · ${route.areasServed}${route.driverId ? " (currently driven)" : " (free)"}`,
              }))}
            currentRoute={myRoutes.map((route) => route.name).join(", ") || null}
            pending={
              requests
                .filter((row) => row.approvalRequest.status === "PENDING")
                .map(toRow)[0] ?? null
            }
            history={requests
              .filter((row) => row.approvalRequest.status !== "PENDING")
              .map(toRow)}
          />
        </CardBody>
      </Card>
    </>
  );
}
