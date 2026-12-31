import Link from "next/link";
import { Bus, CalendarDays, Clock, Route, ShieldCheck, UserCheck } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listAnnouncementsFor } from "@/services/queries/announcements";
import { NoticeBoard } from "@/components/feature/NoticeBoard";
import { getCurrentVehicle, getDriver, getDriverRoutes } from "@/services/queries/driver";
import { getDriverInsights } from "@/services/queries/dashboard";
import { getTodayStaffAttendance } from "@/services/queries/staffAttendance";
import { minutesNowAtCenter } from "@/services/queries/common";
import { StaffClockButton } from "@/components/feature/StaffClockButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar, RingChart } from "@/components/ui/Chart";
import { LineChart } from "@/components/ui/TrendCharts";
import { DashboardStats, type DashboardStat } from "@/components/feature/dashboard/DashboardStats";
import { Bento, BentoItem } from "@/components/feature/dashboard/Bento";
import { formatDateShort, formatTime } from "@/lib/format";
import { expiryLabel, expiryTone, ratePercent, runStatus, type RunStatus } from "@/lib/insights";

const RUN_BADGE: Record<RunStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: "Waiting", tone: "neutral" },
  PICKUP: { label: "Picked up", tone: "warning" },
  DROP: { label: "Dropped off", tone: "success" },
  NO_SHOW: { label: "No-show", tone: "error" },
};

function seatTone(occupied: number, capacity: number): "success" | "warning" | "error" {
  if (capacity <= 0) return "success";
  const share = occupied / capacity;
  if (share <= 0.5) return "success";
  if (share <= 0.8) return "warning";
  return "error";
}

export default async function DriverDashboard() {
  const user = await requireRole(Role.DRIVER);
  const [notices, driver] = await Promise.all([
    listAnnouncementsFor(user.role, user.id),
    getDriver(user.id),
  ]);
  const [routes, todayAttendance, vehicle, insights] = await Promise.all([
    getDriverRoutes(driver.id),
    getTodayStaffAttendance(user.id),
    getCurrentVehicle(driver.id),
    getDriverInsights(driver.id),
  ]);
  const vehicleSeats = vehicle?.seats ?? 0;

  const runs = routes.flatMap((route) =>
    route.reservations.map((reservation) => ({ reservation, status: runStatus(reservation.logs) })),
  );
  const count = (status: RunStatus) => runs.filter((run) => run.status === status).length;
  const handled = runs.length - count("PENDING");
  const nowMinutes = minutesNowAtCenter();
  const waiting = runs
    .filter((run) => run.status === "PENDING")
    .sort((a, b) => a.reservation.pickupTime - b.reservation.pickupTime);
  const nextPickup = waiting.find((run) => run.reservation.pickupTime >= nowMinutes) ?? waiting[0];
  const busiestRoute = Math.max(0, ...routes.map((route) => route.reservations.length));
  const complianceAlerts = insights.compliance.filter((item) => expiryTone(item.daysLeft) !== "success").length;

  const stats: DashboardStat[] = [
    {
      label: "Today's Pickups",
      value: `${count("PICKUP") + count("DROP")}/${runs.length}`,
      tone: runs.length === 0 ? "neutral" : handled === runs.length ? "success" : "warning",
      detail: `${count("DROP")} dropped off · ${count("NO_SHOW")} no-show`,
      icon: UserCheck,
    },
    {
      label: "Next Pickup",
      value: nextPickup ? formatTime(nextPickup.reservation.pickupTime) : "—",
      detail: nextPickup
        ? nextPickup.reservation.student.user.name
        : runs.length === 0
          ? "Nobody booked today"
          : "Everyone accounted for",
      icon: Clock,
    },
    {
      label: "Routes",
      value: routes.length,
      detail: `${runs.length} student${runs.length === 1 ? "" : "s"} booked`,
      icon: Route,
    },
    {
      label: "Vehicle",
      value: vehicle?.plate ?? "—",
      tone: vehicleSeats > 0 ? seatTone(busiestRoute, vehicleSeats) : "neutral",
      detail: vehicle
        ? `${vehicleSeats} seats · busiest route ${ratePercent(busiestRoute, vehicleSeats) ?? 0}% full`
        : "No vehicle assigned",
      icon: Bus,
    },
    {
      label: "This Month",
      trend: insights.weeklyPickups.map((week) => week.count),
      changes: [
        {
          change: insights.month.pickups - insights.month.pickupsLastMonthToDate,
          suffix: "vs same point last month",
        },
      ],
      value: insights.month.pickups,
      detail: `Pickups over ${insights.month.daysDriven} day${insights.month.daysDriven === 1 ? "" : "s"} · ${insights.month.noShows} no-show${insights.month.noShows === 1 ? "" : "s"}`,
      icon: CalendarDays,
    },
    {
      label: "Documents",
      value: complianceAlerts === 0 ? "All valid" : `${complianceAlerts} to check`,
      tone: insights.compliance.some((item) => expiryTone(item.daysLeft) === "error")
        ? "error"
        : complianceAlerts > 0
          ? "warning"
          : "success",
      detail: "Licence, road tax, insurance and inspection",
      icon: ShieldCheck,
    },
  ];

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name.split(" ")[0]}`}
        description="Your routes for today, and how the month is going."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StaffClockButton
              today={
                todayAttendance && {
                  clockInAt: todayAttendance.clockInAt,
                  clockOutAt: todayAttendance.clockOutAt,
                }
              }
            />
            <Link href="/driver/duty">
              <Button variant={driver.onDuty ? "secondary" : "primary"}>
                {driver.onDuty ? "Manage duty" : "Go on duty"}
              </Button>
            </Link>
          </div>
        }
      />

      <NoticeBoard notices={notices} />

      <DashboardStats stats={stats} />

      <Bento>
        <BentoItem span="twoThirds">
          <Card>
            <CardHeader
              title="Pickups per Week"
              description="Students picked up on your routes each week over the last eight weeks. Each bar is labelled with the Sunday its week starts."
            />
            <CardBody className="flex flex-col gap-3">
              <p className="text-sm text-secondary">
                <span className="text-2xl font-bold text-primary">
                  {insights.weeklyPickups.reduce((sum, week) => sum + week.count, 0)}
                </span>{" "}
                pickups in the last eight weeks
              </p>
              <LineChart
                points={insights.weeklyPickups.map((week) => ({
                  label: formatDateShort(week.start),
                  value: week.count,
                }))}
              />
            </CardBody>
          </Card>
        </BentoItem>
        <BentoItem span="third">
          <Card>
            <CardHeader
              title="Documents & Vehicle"
              description="Days left before each document or check expires. Anything within 30 days is flagged."
            />
            <CardBody>
              <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
                {insights.compliance.map((item) => (
                  <li key={item.label} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <span className="text-sm text-primary">{item.label}</span>
                    <Badge tone={expiryTone(item.daysLeft)}>{expiryLabel(item.daysLeft)}</Badge>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </BentoItem>
        <BentoItem span="third" fit>
          <Card>
            <CardHeader
              title="Today's Run"
              description="Students accounted for today — picked up, dropped off or marked as a no-show."
              action={
                <Badge tone={driver.onDuty ? "success" : "neutral"}>{driver.onDuty ? "On duty" : "Off duty"}</Badge>
              }
            />
            <CardBody className="flex flex-col gap-3">
              {runs.length === 0 ? (
                <EmptyState title="Nobody Booked" description="Reservations on your routes appear here." />
              ) : (
                <>
                  <RingChart
                    label="Accounted for"
                    percent={ratePercent(handled, runs.length)}
                    tone="neutral"
                    detail={`${handled} of ${runs.length} students`}
                    className="self-center"
                  />
                  {routes.map((route) => (
                    <ProgressBar
                      key={route.id}
                      label={route.name}
                      percent={ratePercent(
                        route.reservations.filter((reservation) => runStatus(reservation.logs) !== "PENDING").length,
                        route.reservations.length,
                      )}
                      tone="neutral"
                      detail={`${route.reservations.length} booked`}
                    />
                  ))}
                </>
              )}
            </CardBody>
          </Card>
        </BentoItem>
        {routes.length === 0 ? (
          <BentoItem span="twoThirds">
            <EmptyState
              title="No Routes Assigned"
              description="An admin assigns you to a route from transport oversight."
            />
          </BentoItem>
        ) : (
          routes.map((route) => (
            <BentoItem key={route.id} span="twoThirds">
              <Card>
                <CardHeader
                  title={route.name}
                  description={route.areasServed}
                  action={
                    <Badge tone={seatTone(route.reservations.length, vehicleSeats)}>
                      {route.reservations.length}/{vehicleSeats}
                    </Badge>
                  }
                />
                <CardBody>
                  {route.reservations.length === 0 ? (
                    <EmptyState
                      title="Nobody Booked on This Route"
                      description="Reservations appear here as families book them."
                    />
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {route.reservations.map((reservation) => {
                        const badge = RUN_BADGE[runStatus(reservation.logs)];
                        return (
                          <li key={reservation.id}>
                            <div className="flex flex-col gap-1.5 rounded-lg border border-border p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)] sm:hidden">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-medium text-primary">
                                  {reservation.student.user.name}
                                </p>
                                <Badge tone={badge.tone}>{badge.label}</Badge>
                              </div>
                              <div className="flex items-center justify-between gap-2 text-sm text-secondary">
                                <p className="min-w-0 truncate">
                                  {reservation.pickupAddress}
                                </p>
                                <span className="shrink-0">
                                  {formatTime(reservation.pickupTime)}
                                </span>
                              </div>
                            </div>

                            <div className="hidden flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3 sm:flex">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-primary">
                                  {reservation.student.user.name}
                                </p>
                                <p className="mt-0.5 text-sm text-secondary">
                                  {reservation.pickupAddress}
                                </p>
                              </div>
                              <span className="flex shrink-0 items-center gap-3 text-sm text-secondary">
                                {formatTime(reservation.pickupTime)}
                                <Badge tone={badge.tone}>{badge.label}</Badge>
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardBody>
              </Card>
            </BentoItem>
          ))
        )}
      </Bento>
    </>
  );
}
