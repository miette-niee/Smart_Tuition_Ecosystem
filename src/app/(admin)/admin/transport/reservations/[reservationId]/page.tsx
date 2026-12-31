import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, MapPin, User } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getReservationTimeline } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatDateTime, formatMoney, formatTime, humanise } from "@/lib/format";
import { periodChanges } from "@/components/ui/Trend";
import { startOfWeek } from "@/lib/dateTime";
import { weeklyMomentum } from "@/lib/insights";
import { shareOf } from "@/lib/statInsights";

const LOG_TONE: Record<string, BadgeTone> = {
  PICKUP: "success",
  DROP: "success",
  NO_SHOW: "error",
};

export default async function ReservationTimelinePage({
  params,
}: {
  params: Promise<{ reservationId: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const { reservationId } = await params;

  const reservation = await getReservationTimeline(reservationId);
  if (!reservation) notFound();

  const pickupLogs = reservation.logs.filter((log) => log.type === "PICKUP");
  const noShowLogs = reservation.logs.filter((log) => log.type === "NO_SHOW");
  const pickups = pickupLogs.length;
  const noShows = noShowLogs.length;
  const weeklyCount = (logs: typeof reservation.logs) =>
    weeklyMomentum(
      logs.map((log) => ({ at: log.timestamp, by: 1 })),
      startOfWeek(),
    );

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
        title={reservation.studentName}
        description={`${reservation.gradeLevel} · ${reservation.routeName}`}
        action={
          <Badge tone={reservation.status === "ACTIVE" ? "success" : "neutral"}>
            {humanise(reservation.status)}
          </Badge>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Pickups Logged"
          value={pickups}
          insight={pickupLogs[0] ? `Last ${formatDateTime(pickupLogs[0].timestamp)}` : "None logged yet"}
          changes={periodChanges(weeklyCount(pickupLogs), "week")}
        />
        <StatCard
          label="No-Shows"
          value={noShows}
          tone={noShows > 0 ? "warning" : "success"}
          insight={shareOf(noShows, pickups + noShows, "runs")}
          changes={periodChanges(weeklyCount(noShowLogs), "week", { goodWhen: "down" })}
        />
        <StatCard
          label="Monthly Fee"
          value={formatMoney(reservation.monthlyFee)}
          insight={`Reserved since ${formatDate(reservation.createdAt)}`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader
              title="Timeline"
              description="Every pickup, drop-off and no-show logged for this reservation, newest first."
            />
            <CardBody>
              {reservation.logs.length === 0 ? (
                <EmptyState
                  title="Nothing Logged Yet"
                  description="Pickup and drop-off events appear here as the driver marks them."
                />
              ) : (
                <ul className="flex flex-col gap-2">
                  {reservation.logs.map((log) => (
                    <li
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-sm font-medium text-primary">
                          <Badge tone={LOG_TONE[log.type] ?? "neutral"}>
                            {humanise(log.type)}
                          </Badge>
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {formatDateTime(log.timestamp)}
                        </p>
                        {log.note && (
                          <p className="mt-1 text-xs text-secondary">{log.note}</p>
                        )}
                      </div>
                      <span className="flex items-center gap-1.5 text-xs text-secondary">
                        <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {log.markedBy}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Reservation Details" />
            <CardBody className="flex flex-col gap-3 text-sm">
              <div>
                <p className="text-secondary">Route</p>
                <p className="text-primary">{reservation.routeName}</p>
                <p className="flex items-center gap-1.5 text-xs text-secondary">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {reservation.areasServed}
                </p>
              </div>
              <div>
                <p className="text-secondary">Pickup</p>
                <p className="flex items-center gap-1.5 text-primary">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {formatTime(reservation.pickupTime)} · {reservation.pickupAddress}
                </p>
              </div>
              {reservation.dropoffAddress && (
                <div>
                  <p className="text-secondary">Drop-off</p>
                  <p className="text-primary">{reservation.dropoffAddress}</p>
                </div>
              )}
              {reservation.notes && (
                <div>
                  <p className="text-secondary">Notes</p>
                  <p className="text-primary">{reservation.notes}</p>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
