import Link from "next/link";
import { Role } from "@prisma/client";
import { Calendar } from "lucide-react";
import { requireRole } from "@/middleware/auth/guards";
import {
  getChildProgress,
  PROGRESS_WINDOW,
  resolveSelectedChild,
} from "@/services/queries/parent";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table, type Column } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import { ChildSwitcher } from "@/components/feature/ChildSwitcher";
import { SectionFilters } from "@/components/feature/SectionFilters";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { MetaItem } from "@/components/ui/MetaItem";
import { TestResultsTable } from "./TestResultsTable";
import {
  attendanceStatusLabel,
  attendanceTone,
  formatDate,
  monthNameLabel,
  submissionStatusLabel,
  submissionStatusTone,
} from "@/lib/format";
import { FilterBar } from "@/components/ui/FilterBar";

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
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

function SubjectLink({
  studentId,
  courseOfferingId,
  children,
}: {
  studentId: string;
  courseOfferingId: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={`/parent/progress?child=${studentId}&courseOfferingId=${courseOfferingId}`}
      className="relative z-10 w-fit hover:underline"
    >
      {children}
    </Link>
  );
}

export default async function ParentProgressPage({
  searchParams,
}: {
  searchParams: Promise<{
    child?: string;
    courseOfferingId?: string;
    testSubject?: string;
    testScore?: string;
    hwSubject?: string;
    hwStatus?: string;
    hwMonth?: string;
    qzSubject?: string;
    qzStatus?: string;
    qzMonth?: string;
    attSubject?: string;
    attMonth?: string;
    attStatus?: string;
  }>;
}) {
  const user = await requireRole(Role.PARENT);
  const {
    child,
    courseOfferingId,
    testSubject,
    testScore,
    hwSubject,
    hwStatus,
    hwMonth,
    qzSubject,
    qzStatus,
    qzMonth,
    attSubject,
    attMonth,
    attStatus,
  } = await searchParams;
  const { children, selected } = await resolveSelectedChild(user.id, child);

  if (!selected) {
    return (
      <>
        <PageHeader title="Progress" />
        <EmptyState
          title="No Children Linked to Your Account"
          description="Ask the center to link your child's account to yours."
        />
      </>
    );
  }

  const today = new Date();
  const { attendance, tests, quizzes, homework, tutorNotesForParent } =
    await getChildProgress(selected.studentId, courseOfferingId);

  const attendanceTotalAll = attendance.length;
  const attendancePresentAll = attendance.filter(
    (row) => row.status === "PRESENT" || row.status === "LATE",
  ).length;
  const attendanceRate =
    attendanceTotalAll === 0 ? null : Math.round((attendancePresentAll / attendanceTotalAll) * 100);
  const lastMarked = attendance[0] ?? null;

  const scopedSubjectName = courseOfferingId
    ? attendance[0]?.classSession.courseOffering.subject.name ??
      homework[0]?.courseOffering.subject.name ??
      quizzes[0]?.courseOffering.subject.name
    : undefined;

  const homeworkSubjects = [
    ...new Set(homework.map((item) => item.courseOffering.subject.name)),
  ].sort();
  const homeworkMonths = [
    ...new Set(
      homework
        .map((item) => item.submissions[0]?.submittedAt)
        .filter((date): date is Date => Boolean(date))
        .map(monthKey),
    ),
  ].sort((a, b) => (a < b ? 1 : -1));
  const homeworkRows = homework.filter((item) => {
    const submitted = item.submissions[0]?.status === "SUBMITTED";
    const graded = item.submissions[0]?.gradedAt != null;
    const submittedAt = item.submissions[0]?.submittedAt ?? null;
    return (
      (!hwSubject || item.courseOffering.subject.name === hwSubject) &&
      (!hwStatus ||
        (hwStatus === "GRADED" ? graded : hwStatus === "SUBMITTED" ? submitted : !submitted)) &&
      (!hwMonth || (submittedAt !== null && monthKey(submittedAt) === hwMonth))
    );
  });

  const quizSubjects = [
    ...new Set(quizzes.map((quiz) => quiz.courseOffering.subject.name)),
  ].sort();
  const quizMonths = [
    ...new Set(
      quizzes
        .map((quiz) => quiz.submissions[0]?.submittedAt)
        .filter((date): date is Date => Boolean(date))
        .map(monthKey),
    ),
  ].sort((a, b) => (a < b ? 1 : -1));
  const quizRows = quizzes.filter((quiz) => {
    const submitted = quiz.submissions.length > 0;
    const graded = quiz.submissions[0]?.gradedAt != null;
    const submittedAt = quiz.submissions[0]?.submittedAt ?? null;
    return (
      (!qzSubject || quiz.courseOffering.subject.name === qzSubject) &&
      (!qzStatus ||
        (qzStatus === "GRADED" ? graded : qzStatus === "SUBMITTED" ? submitted : !submitted)) &&
      (!qzMonth || (submittedAt !== null && monthKey(submittedAt) === qzMonth))
    );
  });

  const attendanceSubjects = [
    ...new Set(attendance.map((row) => row.classSession.courseOffering.subject.name)),
  ].sort();
  const attendanceMonths = [
    ...new Set(attendance.map((row) => monthKey(row.classSession.date))),
  ].sort((a, b) => (a < b ? 1 : -1));
  const attendanceRows = attendance.filter(
    (row) =>
      (!attSubject || row.classSession.courseOffering.subject.name === attSubject) &&
      (!attMonth || monthKey(row.classSession.date) === attMonth) &&
      (!attStatus || row.status === attStatus),
  );

  const testSubjects = [...new Set(tests.map((row) => row.subject.name))].sort();
  const testRows = tests.filter(
    (row) =>
      (!testSubject || row.subject.name === testSubject) &&
      (!testScore || scoreBucket(Math.round((row.score / row.maxScore) * 100)) === testScore),
  );

  type AttendanceRow = (typeof attendance)[number];

  const capped = (shown: number, limit: number) =>
    shown < limit
      ? undefined
      : `Showing the ${limit} most recent. Ask the center for the full history.`;

  const attendanceColumns: Column<AttendanceRow>[] = [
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
      render: (row) => (
        <SubjectLink studentId={selected.studentId} courseOfferingId={row.classSession.courseOfferingId}>
          {row.classSession.courseOffering.subject.name}
        </SubjectLink>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={attendanceTone[row.status]}>{attendanceStatusLabel[row.status]}</Badge>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={scopedSubjectName ? `${scopedSubjectName} Progress` : "Progress"}
        description={
          scopedSubjectName
            ? `${selected.name}'s attendance, results and homework for ${scopedSubjectName}.`
            : `Attendance, results and homework for ${selected.name}.`
        }
      />

      <ChildSwitcher options={children} selectedId={selected.studentId} />

      {tutorNotesForParent.length > 0 && (
        <div className="flex flex-col gap-2">
          {tutorNotesForParent.map((entry) => (
            <div
              key={entry.tutorName}
              className="rounded-lg border border-secondary/30 bg-action/5 p-3 text-sm"
            >
              <p className="font-medium text-primary">{`Note from ${entry.tutorName}`}</p>
              <p className="mt-1 whitespace-pre-line text-primary">{entry.note}</p>
            </div>
          ))}
        </div>
      )}

      <Card>
        <CardHeader
          title="Test Results"
          description={
            courseOfferingId
              ? "Tuition results for this class only."
              : capped(tests.length, PROGRESS_WINDOW)
          }
        />
        <FilterBar>
          <SectionFilters
            filters={[
              {
                key: "testSubject",
                label: "Subject",
                placeholder: "All Subjects",
                options: testSubjects.map((s) => ({ value: s, label: s })),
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
          <TestResultsTable
            results={testRows.map((row) => ({
              id: row.id,
              testName: row.testName,
              subjectName: row.subject.name,
              score: row.score,
              maxScore: row.maxScore,
              remarks: row.remarks,
              date: row.date.toISOString(),
              source: row.source,
              status: row.status,
              reviewNote: row.reviewNote,
              attachments: row.attachments.map((attachment) => ({
                id: attachment.id,
                url: attachment.url,
                fileName: attachment.fileName,
              })),
            }))}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Homework"
          description={capped(homework.length, PROGRESS_WINDOW)}
        />
        <FilterBar>
          <SectionFilters
            filters={[
              {
                key: "hwSubject",
                label: "Subject",
                placeholder: "All Subjects",
                options: homeworkSubjects.map((s) => ({ value: s, label: s })),
              },
              {
                key: "hwStatus",
                label: "Status",
                placeholder: "All Statuses",
                options: [
                  { value: "SUBMITTED", label: "Submitted" },
                  { value: "NOT_SUBMITTED", label: "Not submit yet" },
                  { value: "GRADED", label: "Graded" },
                ],
              },
              {
                key: "hwMonth",
                label: "Submission Date",
                placeholder: "Any Time",
                options: homeworkMonths.map((m) => ({ value: m, label: monthNameLabel(m) })),
              },
            ]}
          />
        </FilterBar>
        <CardBody className="pt-0">
          {homeworkRows.length === 0 ? (
            <FilteredEmptyState
              filterKeys={["hwSubject", "hwStatus", "hwMonth"]}
              emptyTitle="No Homework"
              emptyDescription="Anything set by tutors appears here."
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {homeworkRows.map((item) => {
                const submitted = item.submissions[0]?.status === "SUBMITTED";
                const graded = item.submissions[0]?.gradedAt != null;
                return (
                  <li
                    key={item.id}
                    className="relative flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  >
                    <Link
                      href={`/parent/homework/${item.id}?child=${selected.studentId}`}
                      className="absolute inset-0 rounded-lg"
                      aria-label={`Open ${item.title}`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-primary">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-secondary">
                        <SubjectLink
                          studentId={selected.studentId}
                          courseOfferingId={item.courseOfferingId}
                        >
                          {item.courseOffering.subject.name}
                        </SubjectLink>{" "}
                        ·{" "}
                        <span className="inline-flex items-center gap-1 align-middle">
                          <Calendar className="h-3 w-3 shrink-0" aria-hidden />
                          due {formatDate(item.dueDate)}
                        </span>
                      </p>
                    </div>
                    <Badge tone={submissionStatusTone(item.dueDate, submitted, graded, today)}>
                      {submissionStatusLabel(item.dueDate, submitted, graded, today)}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Quizzes"
          description={capped(quizzes.length, PROGRESS_WINDOW)}
        />
        <FilterBar>
          <SectionFilters
            filters={[
              {
                key: "qzSubject",
                label: "Subject",
                placeholder: "All Subjects",
                options: quizSubjects.map((s) => ({ value: s, label: s })),
              },
              {
                key: "qzStatus",
                label: "Status",
                placeholder: "All Statuses",
                options: [
                  { value: "SUBMITTED", label: "Submitted" },
                  { value: "NOT_SUBMITTED", label: "Not submit yet" },
                  { value: "GRADED", label: "Graded" },
                ],
              },
              {
                key: "qzMonth",
                label: "Submission Date",
                placeholder: "Any Time",
                options: quizMonths.map((m) => ({ value: m, label: monthNameLabel(m) })),
              },
            ]}
          />
        </FilterBar>
        <CardBody className="pt-0">
          {quizRows.length === 0 ? (
            <FilteredEmptyState
              filterKeys={["qzSubject", "qzStatus", "qzMonth"]}
              emptyTitle="No Quizzes"
              emptyDescription="Quizzes appear here once tutors set one."
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {quizRows.map((quiz) => {
                const submission = quiz.submissions[0];
                const submitted = Boolean(submission);
                const graded = submission?.gradedAt != null;
                return (
                  <li
                    key={quiz.id}
                    className="relative flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  >
                    {submitted && (
                      <Link
                        href={`/parent/quiz/${quiz.id}?child=${selected.studentId}`}
                        className="absolute inset-0 rounded-lg"
                        aria-label={`Open ${quiz.title}`}
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-primary">
                        {quiz.title}
                      </p>
                      <p className="mt-0.5 text-xs text-secondary">
                        <SubjectLink
                          studentId={selected.studentId}
                          courseOfferingId={quiz.courseOfferingId}
                        >
                          {quiz.courseOffering.subject.name}
                        </SubjectLink>
                      </p>
                    </div>
                    <Badge tone={submissionStatusTone(quiz.dueDate, submitted, graded, today)}>
                      {graded
                        ? `${submission!.score}/${submission!.maxScore}`
                        : submissionStatusLabel(quiz.dueDate, submitted, graded, today)}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card id="attendance">
        <CardHeader
          title="Recent Attendance"
          description={capped(attendance.length, PROGRESS_WINDOW)}
        />
        <FilterBar>
          <SectionFilters
            filters={[
              {
                key: "attSubject",
                label: "Subject",
                placeholder: "All Subjects",
                options: attendanceSubjects.map((s) => ({ value: s, label: s })),
              },
              {
                key: "attMonth",
                label: "Date",
                placeholder: "Any Time",
                options: attendanceMonths.map((m) => ({ value: m, label: monthNameLabel(m) })),
              },
              {
                key: "attStatus",
                label: "Status",
                placeholder: "All Statuses",
                options: [
                  { value: "PRESENT", label: "Present" },
                  { value: "LATE", label: "Late" },
                  { value: "ABSENT", label: "Absent" },
                  { value: "EXCUSED", label: "Leave" },
                ],
              },
            ]}
          />
        </FilterBar>
        <CardBody className="flex flex-col gap-4 pt-0">
          {attendanceTotalAll > 0 && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border border-border bg-surface p-3 text-sm">
              <span className="text-primary">
                <span className="font-semibold">
                  {attendanceRate}%
                </span>{" "}
                overall attendance
              </span>
              {lastMarked && (
                <span className="inline-flex items-center gap-1.5 text-secondary">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Last marked {formatDate(lastMarked.classSession.date)} ·{" "}
                  {attendanceStatusLabel[lastMarked.status]}
                </span>
              )}
            </div>
          )}
          <Table
            columns={attendanceColumns}
            rows={attendanceRows}
            rowKey={(row) => row.id}
            caption="Recent attendance"
            empty={
              <FilteredEmptyState
                filterKeys={["attSubject", "attMonth", "attStatus"]}
                emptyTitle="Nothing Marked Yet"
                emptyDescription="Attendance appears once tutors mark a class."
              />
            }
          />
        </CardBody>
      </Card>
    </>
  );
}
