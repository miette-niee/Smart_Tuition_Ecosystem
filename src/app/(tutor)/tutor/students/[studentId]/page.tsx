import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { Calendar, Clock } from "lucide-react";
import { requireRole } from "@/middleware/auth/guards";
import { getStudentDetailForTutor, getTutorId } from "@/services/queries/tutor";
import { BackButton } from "@/components/ui/BackButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { pointChange, recentChange, scorePercent } from "@/lib/insights";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, type Column } from "@/components/ui/Table";
import { MetaItem } from "@/components/ui/MetaItem";
import { ProgressBar, percentTone, scoreTone } from "@/components/ui/Chart";
import { ContactLines } from "@/components/feature/ContactLines";
import { SectionFilters } from "@/components/feature/SectionFilters";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { StudentNotesForm } from "./StudentNotesForm";
import { MuteControl, type MuteInfo } from "@/components/feature/MuteControl";
import { activeMutesForDisplay } from "@/services/moderation/mutes";
import {
  DAY_NAMES,
  formatAddress,
  formatDateNumeric,
  formatDateTime,
  formatTimeRange,
  humanise,
  monthNameLabel,
} from "@/lib/format";
import { FilterBar } from "@/components/ui/FilterBar";

function monthKey(date: Date) {
  const value = new Date(date);
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}`;
}

function scoreBucket(percent: number): "high" | "mid" | "low" {
  if (percent >= 75) return "high";
  if (percent >= 50) return "mid";
  return "low";
}

const SCORE_OPTIONS = [
  { value: "high", label: "High (≥75%)" },
  { value: "mid", label: "Medium (50–74%)" },
  { value: "low", label: "Low (<50%)" },
];

function dueBucket(dueDate: Date, today: Date): "overdue" | "today" | "upcoming" | "later" {
  const day = (date: Date) =>
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const diffDays = Math.round((day(dueDate) - day(today)) / 86400000);
  if (diffDays < 0) return "overdue";
  if (diffDays === 0) return "today";
  if (diffDays <= 7) return "upcoming";
  return "later";
}

const DUE_OPTIONS = [
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Due Today" },
  { value: "upcoming", label: "Upcoming (this week)" },
  { value: "later", label: "More than a week away" },
];

const TEST_TREND_SIZE = 8;

type StudentDetail = NonNullable<Awaited<ReturnType<typeof getStudentDetailForTutor>>>;
type ClassRow = StudentDetail["classes"][number];
type AttendanceRow = StudentDetail["attendance"][number];
type TestRow = StudentDetail["testResults"][number];
type HomeworkRow = StudentDetail["homework"][number];

const ATTENDANCE_TONE: Record<string, "success" | "warning" | "error" | "neutral"> = {
  PRESENT: "success",
  LATE: "warning",
  EXCUSED: "neutral",
  ABSENT: "error",
};

export default async function TutorStudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{
    attSubject?: string;
    attMonth?: string;
    attStatus?: string;
    testSubject?: string;
    testMonth?: string;
    testSource?: string;
    testScore?: string;
    hwSubject?: string;
    hwDue?: string;
    hwStatus?: string;
    hwScore?: string;
  }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { studentId } = await params;
  const {
    attSubject,
    attMonth,
    attStatus,
    testSubject,
    testMonth,
    testSource,
    testScore,
    hwSubject,
    hwDue,
    hwStatus,
    hwScore,
  } = await searchParams;

  const student = await getStudentDetailForTutor(tutorId, studentId);
  if (!student) notFound();

  const mutes = await activeMutesForDisplay(student.userId);
  const myTutorMute = mutes.find((mute) => mute.scope === "TUTOR" && mute.tutorId === user.id);
  const myMute: MuteInfo | null = myTutorMute
    ? {
        id: myTutorMute.id,
        label: "Muted for your classes",
        expiresLabel: myTutorMute.expiresAt ? `Until ${formatDateTime(myTutorMute.expiresAt)}` : "Permanent",
      }
    : null;
  const globalMute = mutes.find((mute) => mute.scope === "GLOBAL");
  const otherMutes: MuteInfo[] = globalMute
    ? [
        {
          id: globalMute.id,
          label: `Muted everywhere by ${globalMute.mutedByName}`,
          expiresLabel: globalMute.expiresAt ? `Until ${formatDateTime(globalMute.expiresAt)}` : "Permanent",
        },
      ]
    : [];

  const showSubjectFilter = student.subjects.length > 1;

  const today = new Date();

  const attendanceRows = student.attendance.filter(
    (row) =>
      (!attSubject || row.subject === attSubject) &&
      (!attMonth || monthKey(row.date) === attMonth) &&
      (!attStatus || row.status === attStatus),
  );
  const attendanceMonths = [
    ...new Set(student.attendance.map((row) => monthKey(row.date))),
  ].sort();

  const testRows = student.testResults.filter(
    (row) =>
      (!testSubject || row.subject === testSubject) &&
      (!testMonth || monthKey(row.date) === testMonth) &&
      (!testSource || row.source === testSource) &&
      (!testScore || scoreBucket(Math.round((row.score / row.maxScore) * 100)) === testScore),
  );
  const testMonths = [
    ...new Set(student.testResults.map((row) => monthKey(row.date))),
  ].sort();

  const homeworkRows = student.homework.filter(
    (row) =>
      (!hwSubject || row.subject === hwSubject) &&
      (!hwDue || dueBucket(row.dueDate, today) === hwDue) &&
      (!hwStatus ||
        (hwStatus === "SUBMITTED" ? row.submitted : !row.submitted)) &&
      (!hwScore ||
        (row.score === null ? false : scoreBucket(row.score) === hwScore)),
  );

  const attendedTotal = student.classes.reduce(
    (sum, row) => sum + row.sessionsMarked,
    0,
  );
  const rates = student.classes
    .map((row) => row.attendanceRate)
    .filter((rate): rate is number => rate !== null);
  const overallRate =
    rates.length === 0
      ? null
      : Math.round(rates.reduce((sum, rate) => sum + rate, 0) / rates.length);

  const monthRates = student.attendanceByMonth.map((month) => month.rate);
  const testPercents = student.testResults.map((test) => scorePercent(test.score, test.maxScore));

  const testAverage =
    student.testResults.length === 0
      ? null
      : Math.round(
          (student.testResults.reduce(
            (sum, test) => sum + test.score / test.maxScore,
            0,
          ) /
            student.testResults.length) *
            100,
        );

  const classColumns: Column<ClassRow>[] = [
    {
      key: "subject",
      header: "Subject",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-primary">{row.subject}</p>
          <p className="flex items-center gap-1 text-xs text-secondary">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {DAY_NAMES[row.dayOfWeek]} {formatTimeRange(row.startTime, row.endTime)} ·{" "}
            {row.tutor}
          </p>
        </div>
      ),
    },
    {
      key: "attendance",
      header: "Attendance",
      className: "w-56",
      render: (row) => (
        <ProgressBar
          label=""
          percent={row.attendanceRate}
          detail={
            row.sessionsMarked === 0
              ? "No sessions marked yet"
              : `${row.sessionsMarked} session${row.sessionsMarked === 1 ? "" : "s"} marked`
          }
          tone={percentTone(row.attendanceRate)}
        />
      ),
    },
  ];

  const attendanceColumns: Column<AttendanceRow>[] = [
    {
      key: "date",
      header: "Date",
      render: (row) => <MetaItem icon={Calendar}>{formatDateNumeric(row.date)}</MetaItem>,
    },
    { key: "subject", header: "Subject", render: (row) => row.subject },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={ATTENDANCE_TONE[row.status] ?? "neutral"}>
          {humanise(row.status)}
          {row.status === "LATE" && row.minutesLate ? ` · ${row.minutesLate}m` : ""}
        </Badge>
      ),
    },
  ];

  const testColumns: Column<TestRow>[] = [
    { key: "testName", header: "Test", render: (row) => row.testName },
    { key: "subject", header: "Subject", render: (row) => row.subject },
    {
      key: "source",
      header: "Source",
      render: (row) => (
        <Badge tone="neutral">{row.source === "SCHOOL" ? "School" : "Tuition"}</Badge>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (row) => <MetaItem icon={Calendar}>{formatDateNumeric(row.date)}</MetaItem>,
    },
    {
      key: "score",
      header: "Score",
      className: "w-56",
      render: (row) => (
        <ProgressBar
          label=""
          percent={Math.round((row.score / row.maxScore) * 100)}
          detail={`${row.score}/${row.maxScore}`}
          tone={scoreTone(Math.round((row.score / row.maxScore) * 100))}
        />
      ),
    },
  ];

  const homeworkColumns: Column<HomeworkRow>[] = [
    { key: "title", header: "Homework", render: (row) => row.title },
    { key: "subject", header: "Subject", render: (row) => row.subject },
    {
      key: "due",
      header: "Due",
      render: (row) => <MetaItem icon={Calendar}>{formatDateNumeric(row.dueDate)}</MetaItem>,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={row.submitted ? "success" : "error"}>
          {row.submitted ? "Submitted" : "Not submitted"}
        </Badge>
      ),
    },
    {
      key: "score",
      header: "Score",
      render: (row) => (row.score === null ? "—" : row.score),
    },
  ];

  return (
    <>
      <PageHeader
        back={
          <BackButton label="Back" fallbackHref="/tutor/students" />
        }
        title={student.name}
        description={`${student.gradeLevel}${student.school ? ` · ${student.school}` : ""}`}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Overall Attendance"
          value={overallRate === null ? "—" : `${overallRate}%`}
          insight={`Across ${student.classes.length} class${student.classes.length === 1 ? "" : "es"}, ${attendedTotal} sessions marked`}
          tone={overallRate === null ? "neutral" : percentTone(overallRate)}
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
          label="Test Average"
          value={testAverage === null ? "—" : `${testAverage}%`}
          insight={`${student.testResults.length} result${student.testResults.length === 1 ? "" : "s"} recorded`}
          tone={testAverage === null ? "neutral" : scoreTone(testAverage)}
          trend={testPercents.slice(0, TEST_TREND_SIZE).reverse()}
          changes={[{ change: recentChange(testPercents), unit: " pts", suffix: "vs earlier tests" }]}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader
              title="Classes Enrolled"
              description="Attendance rate per class — low rates here are what drives the overall figure above."
            />
            <CardBody>
              {student.classes.length === 0 ? (
                <EmptyState
                  title="No Active Enrolments"
                  description="This student is not currently enrolled in any class."
                />
              ) : (
                <Table
                  columns={classColumns}
                  rows={student.classes}
                  rowKey={(row) => row.id}
                  caption="Classes enrolled"
                />
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Attendance History"
              description="Most recent attendance marks for this student."
            />
            <FilterBar>
              <SectionFilters
                filters={[
                  ...(showSubjectFilter
                    ? [
                        {
                          key: "attSubject",
                          label: "Subject",
                          placeholder: "All Subjects",
                          options: student.subjects.map((s) => ({ value: s, label: s })),
                        },
                      ]
                    : []),
                  {
                    key: "attMonth",
                    label: "Month",
                    placeholder: "All Months",
                    options: attendanceMonths.map((m) => ({
                      value: m,
                      label: monthNameLabel(m),
                    })),
                  },
                  {
                    key: "attStatus",
                    label: "Status",
                    placeholder: "All Statuses",
                    options: [
                      { value: "PRESENT", label: "Present" },
                      { value: "LATE", label: "Late" },
                      { value: "ABSENT", label: "Absent" },
                      { value: "EXCUSED", label: "Excused" },
                    ],
                  },
                ]}
              />
            </FilterBar>
            <CardBody className="pt-0">
              {attendanceRows.length === 0 ? (
                <FilteredEmptyState
                  filterKeys={["attSubject", "attMonth", "attStatus"]}
                  emptyTitle="Nothing Marked Yet"
                  emptyDescription="Attendance appears here once a tutor marks a session."
                />
              ) : (
                <Table
                  columns={attendanceColumns}
                  rows={attendanceRows}
                  rowKey={(row) => row.id}
                  caption="Attendance history"
                />
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Test Results"
              description="Every recorded score, tuition and school alike."
            />
            <FilterBar>
              <SectionFilters
                filters={[
                  ...(showSubjectFilter
                    ? [
                        {
                          key: "testSubject",
                          label: "Subject",
                          placeholder: "All Subjects",
                          options: student.subjects.map((s) => ({ value: s, label: s })),
                        },
                      ]
                    : []),
                  {
                    key: "testMonth",
                    label: "Month",
                    placeholder: "All Months",
                    options: testMonths.map((m) => ({
                      value: m,
                      label: monthNameLabel(m),
                    })),
                  },
                  {
                    key: "testSource",
                    label: "Source",
                    placeholder: "All Sources",
                    options: [
                      { value: "CENTER", label: "Tuition" },
                      { value: "SCHOOL", label: "School" },
                    ],
                  },
                  {
                    key: "testScore",
                    label: "Score",
                    placeholder: "All Scores",
                    options: SCORE_OPTIONS,
                  },
                ]}
              />
            </FilterBar>
            <CardBody className="pt-0">
              {testRows.length === 0 ? (
                <FilteredEmptyState
                  filterKeys={["testSubject", "testMonth", "testSource", "testScore"]}
                  emptyTitle="No Test Results Yet"
                  emptyDescription="Scores appear here once a tutor records one, or a school result is approved."
                />
              ) : (
                <Table
                  columns={testColumns}
                  rows={testRows}
                  rowKey={(row) => row.id}
                  caption="Test results"
                />
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Homework"
              description="Every homework set for a class this student is enrolled in."
            />
            <FilterBar>
              <SectionFilters
                filters={[
                  ...(showSubjectFilter
                    ? [
                        {
                          key: "hwSubject",
                          label: "Subject",
                          placeholder: "All Subjects",
                          options: student.subjects.map((s) => ({ value: s, label: s })),
                        },
                      ]
                    : []),
                  {
                    key: "hwDue",
                    label: "Due Date",
                    placeholder: "Any Time",
                    options: DUE_OPTIONS,
                  },
                  {
                    key: "hwStatus",
                    label: "Status",
                    placeholder: "All Statuses",
                    options: [
                      { value: "SUBMITTED", label: "Submitted" },
                      { value: "NOT_SUBMITTED", label: "Not submitted" },
                    ],
                  },
                  {
                    key: "hwScore",
                    label: "Score",
                    placeholder: "All Scores",
                    options: SCORE_OPTIONS,
                  },
                ]}
              />
            </FilterBar>
            <CardBody className="pt-0">
              {homeworkRows.length === 0 ? (
                <FilteredEmptyState
                  filterKeys={["hwSubject", "hwDue", "hwStatus", "hwScore"]}
                  emptyTitle="No Homework Yet"
                  emptyDescription="Homework appears here once a tutor sets one."
                />
              ) : (
                <Table
                  columns={homeworkColumns}
                  rows={homeworkRows}
                  rowKey={(row) => row.id}
                  caption="Homework"
                />
              )}
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Who to Contact" />
            <CardBody className="flex flex-col gap-5">
              <div>
                <p className="text-sm font-medium text-primary">{student.name}</p>
                <p className="text-xs text-secondary">Student</p>
                <ContactLines
                  phone={student.phone}
                  email={student.email}
                  icNumber={student.icNumber}
                  address={formatAddress(student)}
                />
              </div>

              {student.guardians.length === 0 ? (
                <p className="text-sm text-secondary">
                  No guardian linked to this student.
                </p>
              ) : (
                student.guardians.map((link) => (
                  <div
                    key={link.parent.user.email}
                    className="border-t border-border pt-4"
                  >
                    <p className="text-sm font-medium text-primary">
                      {link.parent.user.name}
                    </p>
                    <p className="text-xs text-secondary">
                      {link.relationshipType.label}
                    </p>
                    <ContactLines
                      phone={link.parent.user.phone}
                      email={link.parent.user.email}
                      icNumber={link.parent.user.icNumber}
                      address={formatAddress(link.parent.user)}
                    />
                  </div>
                ))
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Notes"
              description="Your own note — visible to the student and their parent respectively. Other tutors of this student keep separate notes of their own."
            />
            <CardBody>
              <StudentNotesForm
                studentId={student.id}
                studentNote={student.myNoteForStudent}
                parentNote={student.myNoteForParent}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Moderation"
              description="Mute this student across your classes — messages to you, your class group chat, your announcement comments, and your homework comments."
            />
            <CardBody>
              <MuteControl
                studentUserId={student.userId}
                variant="tutor"
                myMute={myMute}
                otherMutes={otherMutes}
              />
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
