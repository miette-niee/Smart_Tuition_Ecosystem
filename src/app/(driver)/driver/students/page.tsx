import { Clock } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getDriver, getDriverRoutes } from "@/services/queries/driver";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/feature/ActionForm";
import { markPickupDrop } from "@/services/actions/transport";
import { formatDateTime, formatTime } from "@/lib/format";

export default async function DriverStudentsPage() {
  const user = await requireRole(Role.DRIVER);
  const driver = await getDriver(user.id);
  const routes = await getDriverRoutes(driver.id);

  return (
    <>
      <PageHeader
        title="Students"
        description="Grouped by route, in pickup order. One tap to mark pickup or drop."
      />

      {routes.length === 0 ? (
        <EmptyState
          title="No Routes Assigned"
          description="An admin assigns you to a route from transport oversight."
        />
      ) : (
        routes.map((route) => (
          <Card key={route.id}>
            <CardHeader
              title={route.name}
              description={route.areasServed}
              action={
                <Badge>
                  {route.reservations.length} student
                  {route.reservations.length === 1 ? "" : "s"}
                </Badge>
              }
            />
            <CardBody>
              {route.reservations.length === 0 ? (
                <EmptyState
                  title="Nobody Booked"
                  description="Reservations appear here as families book them."
                />
              ) : (
                <ul className="flex flex-col gap-3">
                  {route.reservations.map((reservation) => {
                    const pickedUp = reservation.logs.find(
                      (log) => log.type === "PICKUP",
                    );
                    const droppedOff = reservation.logs.find(
                      (log) => log.type === "DROP",
                    );
                    const noShow = reservation.logs.find(
                      (log) => log.type === "NO_SHOW",
                    );
                    return (
                      <li
                        key={reservation.id}
                        className="rounded-lg border border-border p-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-primary">
                              {reservation.student.user.name}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-sm text-secondary">
                              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                              {formatTime(reservation.pickupTime)} ·{" "}
                              {reservation.pickupAddress}
                            </p>
                            {reservation.student.user.phone && (
                              <a
                                href={`tel:${reservation.student.user.phone}`}
                                className="mt-1 inline-block text-xs text-primary underline"
                              >
                                {reservation.student.user.phone}
                              </a>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {noShow ? (
                              <Badge tone="error">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3 shrink-0" aria-hidden />
                                  No show {formatDateTime(noShow.timestamp)}
                                </span>
                              </Badge>
                            ) : pickedUp ? (
                              <Badge tone="success">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3 shrink-0" aria-hidden />
                                  Picked up {formatDateTime(pickedUp.timestamp)}
                                </span>
                              </Badge>
                            ) : (
                              <>
                                <ActionButton
                                  action={markPickupDrop}
                                  fields={{
                                    reservationId: reservation.id,
                                    type: "PICKUP",
                                  }}
                                  label="Mark Pickup"
                                  icon="check"
                                  variant="success"
                                />
                                <ActionButton
                                  action={markPickupDrop}
                                  fields={{
                                    reservationId: reservation.id,
                                    type: "NO_SHOW",
                                  }}
                                  label="Not Shown Up"
                                  variant="danger"
                                  confirm={`Mark ${reservation.student.user.name} as not shown up today?`}
                                />
                              </>
                            )}

                            {!noShow &&
                              (droppedOff ? (
                                <Badge tone="success">
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3 shrink-0" aria-hidden />
                                    Dropped {formatDateTime(droppedOff.timestamp)}
                                  </span>
                                </Badge>
                              ) : (
                                <ActionButton
                                  action={markPickupDrop}
                                  fields={{
                                    reservationId: reservation.id,
                                    type: "DROP",
                                  }}
                                  label="Mark Drop"
                                  icon="check"
                                  variant="success"
                                />
                              ))}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardBody>
          </Card>
        ))
      )}
    </>
  );
}
