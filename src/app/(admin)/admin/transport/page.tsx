import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTransportOverview } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table, type Column } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import Link from "next/link";
import { Calendar, Clock, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatDate, formatTime } from "@/lib/format";
import { getDriverLeaveGaps } from "@/services/queries/cover";
import { getCurrentVehiclesByDriverId } from "@/services/queries/driver";
import { prisma } from "@/models/db/prisma";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { RouteRequests } from "./RouteRequests";
import { ReservationGradeFilter } from "./ReservationGradeFilter";
import { ReservationRouteFilter } from "./ReservationRouteFilter";
import { ReservationActions } from "./ReservationActions";
import { FilterBar } from "@/components/ui/FilterBar";

type Reservation = Awaited<
  ReturnType<typeof getTransportOverview>
>["reservations"][number];

function seatBookedTone(booked: number): "success" | "warning" | "error" {
  if (booked <= 5) return "success";
  if (booked <= 10) return "warning";
  return "error";
}

export default async function AdminTransportPage({
  searchParams,
}: {
  searchParams: Promise<{ grade?: string; route?: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const { grade, route: routeFilter } = await searchParams;
  const [{ routes, reservations: allReservations }, driverLeave, routeRequests] =
    await Promise.all([
      getTransportOverview(),
      getDriverLeaveGaps(),
      prisma.routeChangeDetail.findMany({
        where: { approvalRequest: { status: "PENDING" } },
        select: {
          approvalRequestId: true,
          driver: { select: { user: { select: { name: true } } } },
          currentRoute: { select: { name: true } },
          requestedRoute: {
            select: {
              name: true,
              driver: { select: { user: { select: { name: true } } } },
            },
          },
          approvalRequest: { select: { reason: true, submittedAt: true } },
        },
        orderBy: { approvalRequest: { submittedAt: "asc" } },
      }),
    ]);
  const vehiclesByDriverId = await getCurrentVehiclesByDriverId(
    routes.flatMap((route) => (route.driver ? [route.driver.id] : [])),
  );

  const grades = [...new Set(allReservations.map((row) => row.student.gradeLevel.label))].sort();
  const routeNames = [...new Set(allReservations.map((row) => row.route.name))].sort();
  const reservations = allReservations.filter(
    (row) =>
      (!grade || row.student.gradeLevel.label === grade) &&
      (!routeFilter || row.route.name === routeFilter),
  );

  const driveableRoutes = routes.filter((route) => route.driver);

  const columns: Column<Reservation>[] = [
    {
      key: "student",
      header: "Student",
      render: (row) => (
        <Link
          href={`/admin/transport/reservations/${row.id}`}
          className="font-medium text-primary hover:underline"
        >
          {row.student.user.name}
        </Link>
      ),
    },
    { key: "route", header: "Route", render: (row) => row.route.name },
    {
      key: "time",
      header: "Pickup",
      render: (row) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {formatTime(row.pickupTime)}
        </span>
      ),
    },
    {
      key: "address",
      header: "Address",
      render: (row) => (
        <span className="text-secondary">{row.pickupAddress}</span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "w-64",
      render: (row) => (
        <ReservationActions
          reservationId={row.id}
          studentName={row.student.user.name}
          routeOptions={driveableRoutes
            .filter((route) => route.id !== row.route.id)
            .map((route) => ({
              value: route.id,
              label: `${route.name} — ${route.driver!.user.name}`,
            }))}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Transport Oversight"
        description="Assign drivers to routes and see every active reservation."
        action={
          <Link href="/admin/transport/routes/new">
            <Button icon={Plus}>New Route</Button>
          </Link>
        }
      />

      <RouteRequests
        rows={routeRequests.map((row) => ({
          id: row.approvalRequestId,
          driverName: row.driver.user.name,
          currentRouteName: row.currentRoute?.name ?? null,
          requestedRouteName: row.requestedRoute?.name ?? null,
          requestedRouteTakenBy:
            row.requestedRoute?.driver?.user.name ?? null,
          reason: row.approvalRequest.reason,
          createdAt: row.approvalRequest.submittedAt,
        }))}
      />

      {driverLeave.length > 0 && (
        <div className="rounded-lg border border-warning/30 bg-warning-surface p-4">
          <p className="text-sm font-medium text-warning">
            {driverLeave.length} driver
            {driverLeave.length === 1 ? " is" : "s are"} on approved leave
          </p>
          <ul className="mt-2 flex flex-col gap-2">
            {driverLeave.map((gap) => (
              <li key={gap.id} className="text-sm text-primary">
                <span className="font-medium">{gap.driver}</span> —{" "}
                {gap.leaveLabel.toLowerCase()},{" "}
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {formatDate(gap.dateFrom)} to {formatDate(gap.dateTo)}
                </span>
                {gap.dayPart !== "FULL" && ` (${gap.dayPart} only)`}
                <span className="block text-xs text-secondary">
                  {gap.routes
                    .map(
                      (route) =>
                        `${route.name} — ${route.students} student${
                          route.students === 1 ? "" : "s"
                        }`,
                    )
                    .join(" · ")}{" "}
                  need another driver.
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Card>
        <CardHeader title="Routes" />
        <CardBody>
          {routes.length === 0 ? (
            <EmptyState
              title="No Routes Yet"
              description="Create a route, then assign a driver to it."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {routes.map((route) => {
                const seats = route.driver ? (vehiclesByDriverId.get(route.driver.id)?.seats ?? 0) : 0;
                const booked = route._count.reservations;
                return (
                  <li
                    key={route.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-primary">
                          {route.name}
                        </p>
                        {route.driver ? (
                          <Badge tone={route.driver.onDuty ? "success" : "neutral"}>
                            <Link
                              href={`/admin/users/${route.driver.userId}`}
                              className="hover:underline"
                            >
                              {route.driver.user.name}
                            </Link>
                            {route.driver.onDuty ? " · on duty" : ""}
                          </Badge>
                        ) : (
                          <Badge tone="warning">No driver assigned</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-secondary">
                        {route.areasServed}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge tone={seatBookedTone(booked)}>
                        {booked}
                        {seats > 0 ? `/${seats}` : ""} booked
                      </Badge>
                      <Link href={`/admin/transport/routes/${route.id}`}>
                        <Button variant="secondary" size="sm" icon={Pencil}>
                          Edit
                        </Button>
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Active Reservations"
          description={`${reservations.length} student${reservations.length === 1 ? "" : "s"} using transport.`}
        />
        <FilterBar>
          <ReservationGradeFilter grades={grades} />
          <ReservationRouteFilter routes={routeNames} />
        </FilterBar>
        <CardBody className="pt-0">
          <Table
            columns={columns}
            rows={reservations}
            rowKey={(row) => row.id}
            caption="Active transport reservations"
            empty={
              <FilteredEmptyState
                filterKeys={["grade", "route"]}
                emptyTitle="No Reservations"
                emptyDescription="Students and parents book transport from their own screens."
              />
            }
          />
        </CardBody>
      </Card>
    </>
  );
}
