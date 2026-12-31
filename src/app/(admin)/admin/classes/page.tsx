import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listClassCards, summariseClasses } from "@/services/queries/classes";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { BarChart, ProgressBar, percentTone } from "@/components/ui/Chart";
import { ClassCardGrid } from "./ClassCardGrid";
import { periodChanges } from "@/components/ui/Trend";
import { getEnrolmentMomentum } from "@/services/queries/trends";
import { DAY_NAMES, formatNumber, formatTime } from "@/lib/format";

export default async function AdminClassesPage() {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const [cards, enrolmentMomentum] = await Promise.all([
    listClassCards(),
    getEnrolmentMomentum({ archivedAt: null }),
  ]);
  const summary = summariseClasses(cards);

  return (
    <>
      <PageHeader
        title="Classes"
        description="Every class the center runs. Open one to see its roster and how that group is doing."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Classes"
          value={cards.length}
          tone={cards.length === 0 ? "error" : "success"}
          insight={`${formatNumber(summary.totalEnrolled)} enrolments`}
          changes={periodChanges(enrolmentMomentum, "week", { unit: " enrolments" })}
        />
        <StatCard
          label="Largest Class"
          tone={percentTone(summary.utilisation)}
          value={summary.biggest ? summary.biggest.enrolled : "—"}
          insight={
            summary.biggest
              ? `${summary.biggest.subject} · ${DAY_NAMES[summary.biggest.dayOfWeek]}`
              : "No classes yet"
          }
        />
        <StatCard
          label="Busiest Day"
          tone={summary.busiestDay ? "success" : "warning"}
          value={
            summary.busiestDay ? DAY_NAMES[summary.busiestDay.dayOfWeek] : "—"
          }
          insight={
            summary.busiestDay
              ? `${formatNumber(summary.busiestDay.enrolled)} student places`
              : "No classes yet"
          }
        />
        <StatCard
          label="Busiest Time"
          tone={summary.busiestHour ? "success" : "warning"}
          value={
            summary.busiestHour
              ? formatTime(summary.busiestHour.hour * 60)
              : "—"
          }
          insight={
            summary.busiestHour
              ? `${formatNumber(summary.busiestHour.enrolled)} student places`
              : "No classes yet"
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Student Places by Day"
            description="Where demand sits across the week. Green is the busiest third, red the quietest."
          />
          <CardBody>
            {summary.byDay.length === 0 ? (
              <EmptyState title="No Classes Scheduled" />
            ) : (
              <BarChart
                band
                data={summary.byDay.map((row) => ({
                  label: DAY_NAMES[row.dayOfWeek].slice(0, 3),
                  value: row.enrolled,
                }))}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Student Places by Start Time"
            description="Which hours the center is fullest. Green is the busiest third, red the quietest."
          />
          <CardBody className="flex flex-col gap-5">
            {summary.byHour.length === 0 ? (
              <EmptyState title="No Classes Scheduled" />
            ) : (
              <BarChart
                band
                data={summary.byHour.map((row) => ({
                  label: formatTime(row.hour * 60),
                  value: row.enrolled,
                }))}
              />
            )}

            <ProgressBar
              label="Seat Utilisation"
              percent={summary.utilisation}
              tone={percentTone(summary.utilisation)}
              detail={`${formatNumber(summary.totalEnrolled)} of ${formatNumber(summary.totalSeats)} seats taken`}
            />
          </CardBody>
        </Card>
      </div>

      {cards.length === 0 ? (
        <EmptyState
          title="No Classes Yet"
          description="Tutors create classes from their own timetable."
        />
      ) : (
        <ClassCardGrid cards={cards} />
      )}
    </>
  );
}
