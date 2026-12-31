import Link from "next/link";
import { ArrowLeft, Calendar, Clock, DoorOpen, GraduationCap, User } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getClassAttendanceForStudent,
  getClassmatesForStudent,
  getClassMaterialsForStudent,
  getClassOverviewForStudent,
  getClassStreamForStudent,
  getClassworkForStudent,
  getStudentId,
  getTodaysCheckInSession,
} from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetaItem } from "@/components/ui/MetaItem";
import { tabClasses } from "@/components/ui/tab-parts";
import { PageTabBar } from "@/components/ui/PageTabBar";
import {
  attendanceTone,
  DAY_NAMES,
  courseOfferingDisplayName,
  formatDateMonth,
  formatTime12h,
  formatTimeRange,
  attendanceStatusLabel,
  monthLabel,
  monthNameLabel,
} from "@/lib/format";
import { notFound } from "next/navigation";
import { AttendanceStatus } from "@prisma/client";
import { ClassStream } from "./ClassStream";
import { Classwork } from "./Classwork";
import { AttendanceFilters } from "./AttendanceFilters";
import { ClassMaterials } from "./ClassMaterials";
import { ExamSubmission } from "./ExamSubmission";
import { CheckInButton } from "@/components/feature/CheckInButton";
import { checkInAttendance } from "@/services/actions/attendance";

const TABS = ["stream", "classwork", "materials", "classmates", "attendance", "exam"] as const;
type Tab = (typeof TABS)[number];

export default async function StudentClassPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseOfferingId: string }>;
  searchParams: Promise<{ tab?: string; month?: string; status?: string }>;
}) {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);
  const { courseOfferingId } = await params;
  const { tab: rawTab, month: rawMonth, status: rawStatus } = await searchParams;
  const tab: Tab = TABS.includes(rawTab as Tab) ? (rawTab as Tab) : "stream";

  const overview = await getClassOverviewForStudent(studentId, courseOfferingId);
  if (!overview) notFound();

  const showClassmates = overview.showClassmatesToStudents;
  const showExamSubmission = overview.examSubmissionEnabled;
  const effectiveTab: Tab =
    (tab === "classmates" && !showClassmates) || (tab === "exam" && !showExamSubmission)
      ? "stream"
      : tab;

  const [stream, classwork, classmates, attendance, checkInSession, materials] = await Promise.all([
    effectiveTab === "stream" ? getClassStreamForStudent(courseOfferingId, user.id) : null,
    effectiveTab === "classwork" ? getClassworkForStudent(courseOfferingId, studentId) : null,
    effectiveTab === "classmates" && showClassmates
      ? getClassmatesForStudent(courseOfferingId, studentId)
      : null,
    effectiveTab === "attendance" ? getClassAttendanceForStudent(courseOfferingId, studentId) : null,
    effectiveTab === "attendance" ? getTodaysCheckInSession(courseOfferingId, studentId) : null,
    effectiveTab === "materials" ? getClassMaterialsForStudent(courseOfferingId) : null,
  ]);

  const TAB_LABELS: Record<Tab, string> = {
    stream: "Stream",
    classwork: "Classwork",
    classmates: "Classmates",
    attendance: "Attendance",
    materials: "Materials",
    exam: "Exam Submission",
  };

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/student/classes"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Classes
          </Link>
        }
        title={courseOfferingDisplayName(overview.name, overview.subjectName)}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <MetaItem icon={GraduationCap}>{overview.gradeLevel}</MetaItem>
            <MetaItem icon={User}>{overview.tutorName}</MetaItem>
            <MetaItem icon={Clock}>
              {DAY_NAMES[overview.dayOfWeek]}{" "}
              {formatTimeRange(overview.startTime, overview.endTime)}
            </MetaItem>
            {overview.room && (
              <MetaItem icon={DoorOpen}>{overview.room}</MetaItem>
            )}
          </span>
        }
      />

      <PageTabBar aria-label="Class sections">
        {TABS.filter(
          (value) =>
            (value !== "classmates" || showClassmates) &&
            (value !== "exam" || showExamSubmission),
        ).map((value) => {
          const active = value === effectiveTab;
          return (
            <Link
              key={value}
              href={`/student/classes/${courseOfferingId}?tab=${value}`}
              role="tab"
              aria-selected={active}
              className={tabClasses(active)}
              scroll={false}
            >
              {TAB_LABELS[value]}
            </Link>
          );
        })}
      </PageTabBar>

      {effectiveTab === "stream" && stream && (
        <ClassStream posts={stream} isTutor={false} viewerUserId={user.id} />
      )}

      {effectiveTab === "classwork" && classwork && (
        <Classwork data={classwork} courseOfferingId={courseOfferingId} />
      )}

      {effectiveTab === "classmates" && classmates && (
        <Card>
          <CardHeader
            title="Classmates"
            description={`${classmates.length} other student${classmates.length === 1 ? "" : "s"} in this class.`}
          />
          <CardBody>
            {classmates.length === 0 ? (
              <EmptyState
                title="Nobody Else Yet"
                description="You're the only one enrolled in this class so far."
              />
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {classmates.map((name) => (
                  <li
                    key={name}
                    className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm text-primary"
                  >
                    <User className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
                    {name}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      )}

      {effectiveTab === "attendance" && attendance && (
        <AttendancePanel
          courseOfferingId={courseOfferingId}
          attendance={attendance}
          month={rawMonth ?? ""}
          status={rawStatus ?? ""}
          checkInSessionId={checkInSession?.id ?? null}
        />
      )}

      {effectiveTab === "materials" && materials && <ClassMaterials materials={materials} />}

      {effectiveTab === "exam" && showExamSubmission && (
        <ExamSubmission
          courseOfferingId={courseOfferingId}
          title={overview.examSubmissionTitle}
        />
      )}

      <div className="h-16 sm:hidden" aria-hidden />
    </>
  );
}

type AttendanceRow = Awaited<ReturnType<typeof getClassAttendanceForStudent>>[number];

function monthKey(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function AttendancePanel({
  courseOfferingId,
  attendance,
  month,
  status,
  checkInSessionId,
}: {
  courseOfferingId: string;
  attendance: AttendanceRow[];
  month: string;
  status: string;
  checkInSessionId: string | null;
}) {
  const months = [
    ...new Set(attendance.map((row) => monthKey(row.classSession.date))),
  ].sort((a, b) => (a < b ? 1 : -1));

  const activeMonth = months.includes(month) ? month : "";
  const activeStatus = (
    Object.values(AttendanceStatus) as string[]
  ).includes(status)
    ? (status as AttendanceStatus)
    : "";

  const rows = attendance.filter(
    (row) =>
      (!activeMonth || monthKey(row.classSession.date) === activeMonth) &&
      (!activeStatus || row.status === activeStatus),
  );

  return (
    <Card>
      <CardHeader
        title="Your Attendance"
        description={`${rows.length} session${rows.length === 1 ? "" : "s"} marked${activeMonth ? ` in ${monthLabel(activeMonth)}` : " for this class"}.`}
      />
      <CardBody className="flex flex-col gap-4">
        {checkInSessionId && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-secondary/30 bg-action/5 p-3">
            <div>
              <p className="text-sm font-medium text-primary">
                Today&rsquo;s class is open for check-in
              </p>
              <p className="text-xs text-secondary">
                You must be at the center to check in.
              </p>
            </div>
            <CheckInButton
              action={checkInAttendance}
              fields={{ classSessionId: checkInSessionId }}
            />
          </div>
        )}

        <AttendanceFilters
          courseOfferingId={courseOfferingId}
          status={activeStatus}
          month={activeMonth}
          monthOptions={months.map((value) => ({
            value,
            label: monthNameLabel(value),
          }))}
        />

        {rows.length === 0 ? (
          <EmptyState
            title="Nothing Marked Yet"
            description="Attendance appears here once your tutor marks a session."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {rows.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div>
                  <span className="inline-flex items-center gap-1 text-sm text-primary">
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {formatDateMonth(row.classSession.date)}
                  </span>
                  <span className="ml-2 inline-flex items-center gap-1 text-xs text-secondary">
                    <Clock className="h-3 w-3 shrink-0" aria-hidden />
                    Marked {formatTime12h(row.markedAt)}
                  </span>
                </div>
                <Badge tone={attendanceTone[row.status]}>
                  {attendanceStatusLabel[row.status]}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
