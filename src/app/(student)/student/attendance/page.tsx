import { plural } from "@/lib/statInsights";
import Link from "next/link";
import { Section } from "@/components/layout/Section";
import { BarChart3, Calendar, CircleGauge } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getAttendanceForStudent,
  getAttendanceRate,
  getStudentId,
} from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table, type Column } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import { percentTone } from "@/components/ui/Chart";
import { attendanceStatusLabel, attendanceTone, formatDate, monthNameLabel } from "@/lib/format";
import { cn } from "@/lib/cn";
import { periodChanges } from "@/components/ui/Trend";
import { counted, monthlyAttendanceRates, pointChange, weeklyMomentum } from "@/lib/insights";
import { startOfToday, startOfWeek } from "@/lib/dateTime";
import { MetaItem } from "@/components/ui/MetaItem";
import { MarkAttendanceByCodeButton } from "@/components/feature/MarkAttendanceByCodeButton";
import { AttendanceBySubject } from "./AttendanceBySubject";
import { AttendanceHistoryFilters } from "./AttendanceHistoryFilters";

type Row = Awaited<ReturnType<typeof getAttendanceForStudent>>[number];

const ATTENDANCE_TREND_MONTHS = 6;

function monthKey(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function StudentAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; month?: string; view?: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);
  const { subject: rawSubject, month: rawMonth, view: rawView } = await searchParams;
  const view = rawView === "ring" ? "ring" : "bar";

  const [records, rate] = await Promise.all([
    getAttendanceForStudent(studentId),
    getAttendanceRate(studentId),
  ]);

  const bySubject = new Map<string, { name: string; present: number; total: number }>();
  for (const record of records) {
    const subject = record.classSession.courseOffering.subject;
    const entry = bySubject.get(subject.id) ?? {
      name: subject.name,
      present: 0,
      total: 0,
    };
    entry.total++;
    if (record.status === "PRESENT" || record.status === "LATE") entry.present++;
    bySubject.set(subject.id, entry);
  }

  const attended = records.filter(
    (record) => record.status === "PRESENT" || record.status === "LATE",
  ).length;
  const absences = records.filter((record) => record.status === "ABSENT");
  const missed = absences.length;
  const lastAbsence = absences.reduce<Date | null>(
    (latest, record) => (latest && latest > record.classSession.date ? latest : record.classSession.date),
    null,
  );
  const late = records.filter((record) => record.status === "LATE").length;

  const weekStart = startOfWeek();
  const sessionsWhere = (isMatch: (record: Row) => boolean) =>
    weeklyMomentum(
      records.filter(isMatch).map((record) => ({ at: record.classSession.date, by: 1 })),
      weekStart,
    );
  const monthRates = monthlyAttendanceRates(
    records.map((record) => ({ status: record.status, date: record.classSession.date })),
    startOfToday(),
    ATTENDANCE_TREND_MONTHS,
  ).map((month) => month.rate);

  const activeSubject = bySubject.has(rawSubject ?? "") ? (rawSubject as string) : "";
  const months = [...new Set(records.map((r) => monthKey(r.classSession.date)))].sort(
    (a, b) => (a < b ? 1 : -1),
  );
  const activeMonth = months.includes(rawMonth ?? "") ? (rawMonth as string) : "";

  const filteredRecords = records.filter(
    (record) =>
      (!activeSubject || record.classSession.courseOffering.subject.id === activeSubject) &&
      (!activeMonth || monthKey(record.classSession.date) === activeMonth),
  );

  const columns: Column<Row>[] = [
    {
      key: "date",
      header: "Date",
      render: (row) => (
        <MetaItem icon={Calendar}>{formatDate(row.classSession.date)}</MetaItem>
      ),
    },
    {
      key: "subject",
      header: "Subject",
      render: (row) => row.classSession.courseOffering.subject.name,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={attendanceTone[row.status]}>{attendanceStatusLabel[row.status]}</Badge>
      ),
    },
    {
      key: "note",
      header: "Note",
      render: (row) => row.note ?? "—",
    },
  ];

  return (
    <>
      <PageHeader
        title="Attendance"
        description="Every class the center has marked for you."
        action={<MarkAttendanceByCodeButton />}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Overall Attendance"
          value={rate === null ? "—" : `${rate}%`}
          tone={percentTone(rate)}
          insight={`Across ${plural(records.length, "marked session")}`}
          trend={monthRates}
          changes={[
            {
              change: pointChange(monthRates.at(-1) ?? null, monthRates.at(-2) ?? null),
              unit: " pts",
              suffix: "this month vs last",
            },
          ]}
        />
        <StatCard
          label="Attended"
          value={attended}
          changes={periodChanges(sessionsWhere((record) => counted(record.status)), "week")}
          detail="Present or late"
          insight={late > 0 ? `${plural(late, "late arrival")} among them` : "Always on time"}
        />
        <StatCard
          label="Missed"
          value={missed}
          changes={periodChanges(
            sessionsWhere((record) => record.status === "ABSENT"),
            "week",
            { goodWhen: "down" },
          )}
          insight={lastAbsence ? `Last absent ${formatDate(lastAbsence)}` : "No absences"}
        />
      </div>

      <Section sectionKey="student.attendance.bySubject">
        <Card>
          <CardHeader
            title="By Subject"
            description="Green is 85% or above, amber 70% or above, red below."
            action={
              bySubject.size > 0 && (
                <div className="flex gap-1 rounded-lg border border-border p-1">
                  {(
                    [
                      { value: "bar", label: "Bar", icon: BarChart3 },
                      { value: "ring", label: "Ring", icon: CircleGauge },
                    ] as const
                  ).map((option) => {
                    const params = new URLSearchParams();
                    if (activeSubject) params.set("subject", activeSubject);
                    if (activeMonth) params.set("month", activeMonth);
                    if (option.value !== "bar") params.set("view", option.value);
                    const query = params.toString();
                    const Icon = option.icon;
                    return (
                      <Link
                        key={option.value}
                        href={`/student/attendance${query ? `?${query}` : ""}`}
                        scroll={false}
                        aria-pressed={view === option.value}
                        className={cn(
                          "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium",
                          view === option.value
                            ? "bg-surface text-primary"
                            : "text-secondary hover:text-primary",
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden />
                        {option.label}
                      </Link>
                    );
                  })}
                </div>
              )
            }
          />
          <CardBody>
            {bySubject.size === 0 ? (
              <EmptyState
                title="Nothing Marked Yet"
                description="Each subject appears here once its first class is marked."
              />
            ) : (
              <AttendanceBySubject entries={[...bySubject.values()]} view={view} />
            )}
          </CardBody>
        </Card>
      </Section>

      <Section sectionKey="student.attendance.history">
        <Card>
          <CardHeader title="History" />
          <CardBody className="flex flex-col gap-4">
            {bySubject.size > 0 && (
              <AttendanceHistoryFilters
                subject={activeSubject}
                month={activeMonth}
                subjectOptions={[...bySubject.entries()].map(([id, entry]) => ({
                  value: id,
                  label: entry.name,
                }))}
                monthOptions={months.map((value) => ({
                  value,
                  label: monthNameLabel(value),
                }))}
              />
            )}
            <Table
              columns={columns}
              rows={filteredRecords}
              rowKey={(row) => row.id}
              caption="Attendance history"
              empty={
                <EmptyState
                  title="Nothing Marked Yet"
                  description="Attendance appears here once your tutor marks a class."
                />
              }
            />
          </CardBody>
        </Card>
      </Section>
    </>
  );
}
