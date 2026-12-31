import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { resolveSelectedChild } from "@/services/queries/parent";
import { getTransportForStudent } from "@/services/queries/student";
import { minutesNowAtCenter, REARRANGE_LOCK_MINUTES } from "@/services/queries/common";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ChildSwitcher } from "@/components/feature/ChildSwitcher";
import { DriverLocationMap } from "@/components/feature/DriverLocationMap";
import { ActionButton } from "@/components/feature/ActionForm";
import {
  PickupSection,
  ReserveTransportForm,
} from "@/components/feature/TransportForms";
import { cancelReservation } from "@/services/actions/transport";
import { formatTime } from "@/lib/format";

export default async function ParentPickupPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string }>;
}) {
  const user = await requireRole(Role.PARENT);
  const { child } = await searchParams;
  const { children, selected } = await resolveSelectedChild(user.id, child);

  if (!selected) {
    return (
      <>
        <PageHeader title="Pickup Settings" />
        <EmptyState
          title="No Children Linked to Your Account"
          description="Ask the center to link your child's account to yours."
        />
      </>
    );
  }

  const { reservation, routes, lastPing, driverOnLeaveToday } =
    await getTransportForStudent(selected.studentId);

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
        title="Pickup Settings"
        description={`Transport arrangements for ${selected.name}.`}
      />

      <ChildSwitcher options={children} selectedId={selected.studentId} />

      {reservation && driverOnLeaveToday && (
        <div className="rounded-lg border border-error/30 bg-error-surface p-3 text-sm text-error">
          {reservation.route.driver?.user.name ?? "The driver"} is on approved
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
                  confirm={`Cancel transport for ${selected.name}?`}
                  disabled={rearrangeLocked}
                />
              }
            />
            <CardBody className="flex flex-col gap-4">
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
                driverName={reservation.route.driver?.user.name ?? "The driver"}
                onDuty={reservation.route.driver?.onDuty ?? false}
              />
            </CardBody>
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader
            title="Reserve Transport"
            description={`${selected.name} is not booked on a route yet.`}
          />
          <CardBody>
            {routes.length === 0 ? (
              <EmptyState
                title="No Routes Available"
                description="The center has not set up transport routes yet."
              />
            ) : (
              <ReserveTransportForm
                studentId={selected.studentId}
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
