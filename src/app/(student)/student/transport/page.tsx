import { Role } from "@prisma/client";
import { Clock } from "lucide-react";
import { requireRole } from "@/middleware/auth/guards";
import { getStudentId, getTransportForStudent } from "@/services/queries/student";
import { CENTER_TIME_ZONE, minutesNowAtCenter, REARRANGE_LOCK_MINUTES } from "@/services/queries/common";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { DriverLocationMap } from "@/components/feature/DriverLocationMap";
import { ActionButton } from "@/components/feature/ActionForm";
import { PickupSection, ReserveTransportForm } from "@/components/feature/TransportForms";
import { TransportStepper } from "@/components/feature/TransportStepper";
import { cancelReservation } from "@/services/actions/transport";
import { formatDateTime, formatTime, humanise } from "@/lib/format";

function centerDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: CENTER_TIME_ZONE }).format(date);
}

export default async function StudentTransportPage() {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);
  const { reservation, routes, lastPing, driverOnLeaveToday } =
    await getTransportForStudent(studentId);

  const today = centerDateKey(new Date());
  const todaysLatest = reservation?.logs.find(
    (log) => centerDateKey(log.timestamp) === today,
  );
  const stage: 0 | 1 | 2 =
    todaysLatest?.type === "DROP" ? 2 : todaysLatest?.type === "PICKUP" ? 1 : 0;

  const minutesUntilPickup = reservation
    ? reservation.pickupTime - minutesNowAtCenter()
    : null;
  const rearrangeLocked =
    minutesUntilPickup !== null &&
    minutesUntilPickup >= 0 &&
    minutesUntilPickup < REARRANGE_LOCK_MINUTES;

  return (
    <>
      <PageHeader
        title="Transport"
        description="Reserve a seat and see where your driver last checked in."
      />

      {reservation && driverOnLeaveToday && (
        <div className="rounded-lg border border-error/30 bg-error-surface p-3 text-sm text-error">
          {reservation.route.driver?.user.name ?? "Your driver"} is on approved
          leave today — {reservation.route.name} will not run. The center
          will arrange cover if one is available.
        </div>
      )}

      {reservation ? (
        <>
          <Card>
            <CardHeader
              title={reservation.route.name}
              description={reservation.route.areasServed}
              action={
                <ActionButton
                  action={cancelReservation}
                  fields={{ reservationId: reservation.id }}
                  label="Cancel"
                  icon="cancel"
                  variant="danger"
                  size="md"
                  confirm="Cancel your transport reservation?"
                  disabled={rearrangeLocked}
                />
              }
            />
            <CardBody className="flex flex-col gap-4">
              <div className="border-b border-border pb-4">
                <p className="mb-3 text-xs text-secondary">Today&apos;s ride</p>
                <TransportStepper stage={stage} />
              </div>

              {rearrangeLocked && (
                <div className="rounded-lg border border-warning/30 bg-warning-surface p-3 text-sm text-warning">
                  Too close to pickup to rearrange or cancel — today&apos;s pickup
                  is in {minutesUntilPickup} minute{minutesUntilPickup === 1 ? "" : "s"}.
                  Call the center if this is urgent.
                </div>
              )}

              <PickupSection
                reservationId={reservation.id}
                pickupAddress={reservation.pickupAddress}
                pickupTime={reservation.pickupTime}
                locked={rearrangeLocked}
              />

              {reservation.logs.length > 0 && (
                <div>
                  <p className="text-xs text-secondary">Recent pickups</p>
                  <ul className="mt-1 flex flex-col gap-1.5">
                    {reservation.logs.map((log) => (
                      <li
                        key={log.id}
                        className="flex items-center gap-3 text-sm text-primary"
                      >
                        <Badge className="w-16 justify-center">
                          {humanise(log.type)}
                        </Badge>
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {formatDateTime(log.timestamp)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Driver Location" />
            <CardBody>
              <DriverLocationMap
                lat={lastPing?.lat ?? null}
                lng={lastPing?.lng ?? null}
                timestamp={lastPing?.timestamp ?? null}
                minutesAgo={lastPing?.minutesAgo ?? 0}
                driverName={reservation.route.driver?.user.name ?? "Your driver"}
                onDuty={reservation.route.driver?.onDuty ?? false}
              />
            </CardBody>
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader
            title="Reserve Transport"
            description="One route at a time. Cancel before booking a different one."
          />
          <CardBody>
            {routes.length === 0 ? (
              <EmptyState
                title="No Routes Available"
                description="The center has not set up transport routes yet."
              />
            ) : (
              <ReserveTransportForm
                routeOptions={routes.map((route) => {
                  const seats = route.driver?.vehicleSeats ?? 0;
                  const left = seats - route._count.reservations;
                  const window =
                    route.pickupWindowStart != null && route.pickupWindowEnd != null
                      ? ` · pickup ${formatTime(route.pickupWindowStart)}–${formatTime(route.pickupWindowEnd)}`
                      : "";
                  return {
                    value: route.id,
                    label: `${route.name} — ${route.areasServed}${window}${
                      seats > 0 ? ` (${Math.max(left, 0)} seats left)` : ""
                    }`,
                  };
                })}
              />
            )}
          </CardBody>
        </Card>
      )}
    </>
  );
}
