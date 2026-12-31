import { oldestDate, waitingSince } from "@/lib/statInsights";
import Link from "next/link";
import { Calendar, Clock, Eye, X } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getAwaitingClassStreamReplies,
  getAwaitingReplies,
  getPendingSchoolResults,
  getTutorId,
  getTutorOfferings,
  getUngradedHomeworkSubmissions,
  getUngradedSubmissions,
} from "@/services/queries/tutor";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, type Column } from "@/components/ui/Table";
import { MetaItem } from "@/components/ui/MetaItem";
import { GradebookFilters } from "./GradebookFilters";
import { ReviewSchoolResultForm } from "./ReviewSchoolResultForm";
import { formatDateAutoYear, formatDateTime } from "@/lib/format";

type GradingRow = {
  key: string;
  studentId: string;
  studentName: string;
  item: string;
  subject: string;
  submittedAt: Date;
  score: string;
  viewHref: string;
};

type ReplyRow = {
  key: string;
  studentId: string | null;
  studentName: string;
  item: string;
  source: "Private Comment" | "Class Post";
  subject: string;
  message: string;
  createdAt: Date;
  replyHref: string;
};

export default async function GradebookPage({
  searchParams,
}: {
  searchParams: Promise<{ student?: string; subject?: string; standard?: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const [
    allQuizSubmissions,
    allHomeworkSubmissions,
    allSchoolResults,
    allReplies,
    allStreamReplies,
    offerings,
  ] = await Promise.all([
    getUngradedSubmissions(tutorId),
    getUngradedHomeworkSubmissions(tutorId),
    getPendingSchoolResults(tutorId),
    getAwaitingReplies(tutorId),
    getAwaitingClassStreamReplies(tutorId),
    getTutorOfferings(tutorId),
  ]);

  const { student, subject, standard } = await searchParams;

  const subjectOptions = [
    ...new Map(offerings.map((o) => [o.subject.name, { value: o.subject.name, label: o.subject.name }])).values(),
  ];
  const standardOptions = [
    ...new Map(
      offerings.map((o) => [
        o.subject.gradeLevel.id,
        { value: o.subject.gradeLevel.id, label: o.subject.gradeLevel.label, sortOrder: o.subject.gradeLevel.sortOrder },
      ]),
    ).values(),
  ]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ value, label }) => ({ value, label }));

  function matchesFilters(subjectName: string, gradeLevelId: string) {
    if (subject && subjectName !== subject) return false;
    if (standard && gradeLevelId !== standard) return false;
    return true;
  }

  const quizPending = allQuizSubmissions
    .filter((row) => row.gradedAt === null)
    .filter((row) =>
      matchesFilters(row.quiz.courseOffering.subject.name, row.quiz.courseOffering.subject.gradeLevel.id),
    )
    .filter((row) => !student || row.studentId === student);
  const homeworkPending = allHomeworkSubmissions
    .filter((row) =>
      matchesFilters(row.homework.courseOffering.subject.name, row.homework.courseOffering.subject.gradeLevel.id),
    )
    .filter((row) => !student || row.studentId === student);
  const schoolResults = allSchoolResults
    .filter((row) => matchesFilters(row.subject.name, row.student.gradeLevelId))
    .filter((row) => !student || row.student.id === student);
  const replies = allReplies
    .filter((row) =>
      matchesFilters(row.homework.courseOffering.subject.name, row.homework.courseOffering.subject.gradeLevel.id),
    )
    .filter((row) => !student || row.studentId === student);
  const streamReplies = allStreamReplies
    .filter((row) =>
      matchesFilters(
        row.announcement.courseOffering.subject.name,
        row.announcement.courseOffering.subject.gradeLevel.id,
      ),
    )
    .filter((row) => !student || row.author.studentProfile?.id === student);

  const gradingRows: GradingRow[] = [
    ...quizPending.map((submission) => ({
      key: `quiz-${submission.id}`,
      studentId: submission.studentId,
      studentName: submission.student.user.name,
      item: submission.quiz.title,
      subject: submission.quiz.courseOffering.subject.name,
      submittedAt: submission.submittedAt,
      score: `${submission.score ?? 0}/${submission.maxScore} (auto)`,
      viewHref: `/tutor/quizzes/${submission.quizId}/${submission.studentId}`,
    })),
    ...homeworkPending.map((submission) => ({
      key: `homework-${submission.id}`,
      studentId: submission.studentId,
      studentName: submission.student.user.name,
      item: submission.homework.title,
      subject: submission.homework.courseOffering.subject.name,
      submittedAt: submission.submittedAt!,
      score: "—",
      viewHref: `/tutor/homework/${submission.homeworkId}/${submission.studentId}`,
    })),
  ].sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());

  const replyRows: ReplyRow[] = [
    ...replies.map((comment) => ({
      key: `private-${comment.id}`,
      studentId: comment.studentId,
      studentName: comment.student.user.name,
      item: comment.homework.title,
      source: "Private Comment" as const,
      subject: comment.homework.courseOffering.subject.name,
      message: comment.body,
      createdAt: comment.createdAt,
      replyHref: `/tutor/homework/${comment.homeworkId}/${comment.studentId}`,
    })),
    ...streamReplies.map((comment) => ({
      key: `stream-${comment.id}`,
      studentId: comment.author.studentProfile?.id ?? null,
      studentName: comment.author.name,
      item: comment.announcement.body.slice(0, 40) || "Class post",
      source: "Class Post" as const,
      subject: comment.announcement.courseOffering.subject.name,
      message: comment.body,
      createdAt: comment.createdAt,
      replyHref: `/tutor/classes/${comment.announcement.courseOfferingId}?tab=stream&post=${comment.announcementId}&replyName=${encodeURIComponent(comment.author.name)}`,
    })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const studentName = student
    ? (allQuizSubmissions.find((row) => row.studentId === student)?.student.user.name ??
        allHomeworkSubmissions.find((row) => row.studentId === student)?.student.user.name ??
        allSchoolResults.find((row) => row.student.id === student)?.student.user.name ??
        allStreamReplies.find((row) => row.author.studentProfile?.id === student)?.author.name)
    : undefined;

  const gradingColumns: Column<GradingRow>[] = [
    {
      key: "student",
      header: "Student",
      render: (row) => (
        <Link href={`/tutor/students/${row.studentId}`} className="font-medium text-primary hover:underline">
          {row.studentName}
        </Link>
      ),
    },
    { key: "item", header: "Item", render: (row) => row.item },
    { key: "subject", header: "Subject", render: (row) => row.subject },
    {
      key: "submitted",
      header: "Submitted",
      render: (row) => <MetaItem icon={Clock}>{formatDateTime(row.submittedAt)}</MetaItem>,
    },
    { key: "score", header: "Score", render: (row) => row.score },
    {
      key: "action",
      header: "",
      hideLabelOnMobile: true,
      render: (row) => (
        <Link href={row.viewHref}>
          <Button variant="secondary" size="sm" icon={Eye}>
            View
          </Button>
        </Link>
      ),
    },
  ];

  const replyColumns: Column<ReplyRow>[] = [
    {
      key: "student",
      header: "Student",
      render: (row) =>
        row.studentId ? (
          <Link href={`/tutor/students/${row.studentId}`} className="font-medium text-primary hover:underline">
            {row.studentName}
          </Link>
        ) : (
          row.studentName
        ),
    },
    { key: "item", header: "Item", render: (row) => row.item },
    { key: "source", header: "Source", render: (row) => row.source },
    { key: "subject", header: "Subject", render: (row) => row.subject },
    {
      key: "message",
      header: "Last message",
      render: (row) => <span className="line-clamp-1">{row.message}</span>,
    },
    {
      key: "when",
      header: "When",
      render: (row) => <MetaItem icon={Clock}>{formatDateTime(row.createdAt)}</MetaItem>,
    },
    {
      key: "action",
      header: "",
      hideLabelOnMobile: true,
      render: (row) => (
        <Link href={row.replyHref}>
          <Button variant="secondary" size="sm">
            Reply
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Gradebook"
        description={
          student
            ? `Showing ${studentName ?? "this student"} only.`
            : "Quiz submissions carry a provisional auto-score — confirm or override it."
        }
        action={
          student && (
            <Link href="/tutor/gradebook">
              <Button variant="secondary" size="sm" icon={X}>
                Clear Filter
              </Button>
            </Link>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Awaiting Grading"
          value={gradingRows.length}
          tone={gradingRows.length > 0 ? "error" : "neutral"}
          insight={waitingSince(oldestDate(gradingRows.map((row) => row.submittedAt)))}
        />
        <StatCard
          label="School Results to Review"
          value={schoolResults.length}
          tone={schoolResults.length > 0 ? "error" : "neutral"}
          insight={waitingSince(oldestDate(schoolResults.map((row) => row.createdAt)))}
        />
        <StatCard
          label="Awaiting Replies"
          value={replyRows.length}
          tone={replyRows.length > 0 ? "error" : "neutral"}
          insight={waitingSince(oldestDate(replyRows.map((row) => row.createdAt)))}
        />
      </div>

      {(subjectOptions.length > 1 || standardOptions.length > 1) && (
        <GradebookFilters
          subject={subject ?? ""}
          standard={standard ?? ""}
          subjectOptions={subjectOptions}
          standardOptions={standardOptions}
        />
      )}

      {schoolResults.length > 0 && (
        <Card>
          <CardHeader
            title="School Results Awaiting Review"
            description={`${schoolResults.length} submission${schoolResults.length === 1 ? "" : "s"} to check against the report card.`}
          />
          <CardBody>
            <ul className="flex flex-col gap-3">
              {schoolResults.map((result) => (
                <li key={result.id} className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-primary">
                      {result.student.user.name} · {result.subject.name}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1 text-sm text-secondary">
                      {result.testName} · {result.score}/{result.maxScore} ·
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {formatDateAutoYear(result.date)}
                      {result.attachments.map((attachment, index) => (
                        <span key={attachment.id}>
                          {" · "}
                          <a
                            href={attachment.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline"
                          >
                            {result.attachments.length > 1
                              ? `View attachment ${index + 1}`
                              : "View attachment"}
                          </a>
                        </span>
                      ))}
                    </p>
                  </div>
                  <ReviewSchoolResultForm id={result.id} />
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader
          title="Awaiting Grading"
          description={`${gradingRows.length} submission${gradingRows.length === 1 ? "" : "s"}.`}
        />
        <CardBody>
          <Table
            columns={gradingColumns}
            rows={gradingRows}
            rowKey={(row) => row.key}
            caption="Submissions awaiting grading"
            empty={
              <EmptyState
                title="Nothing to Grade"
                description="New submissions appear here as students complete quizzes and homework."
              />
            }
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Awaiting Replies"
          description="Students still waiting on a reply to their last message."
        />
        <CardBody>
          <Table
            columns={replyColumns}
            rows={replyRows}
            rowKey={(row) => row.key}
            caption="Homework threads awaiting a reply"
            empty={
              <EmptyState
                title="Nothing Waiting"
                description="A student's message appears here until you reply."
              />
            }
          />
        </CardBody>
      </Card>
    </>
  );
}
