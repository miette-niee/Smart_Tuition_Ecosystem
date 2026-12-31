import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Clock, GraduationCap, Plus } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getClassMaterialsForTutor,
  getClassOverviewForTutor,
  getClassSessionsForTutor,
  getClassworkOverviewForTutor,
  getHomeworkOverviewForTutor,
  getParticipantsForTutor,
  getQuizAnalytics,
  getSessionRoster,
  getTutorId,
  getTutorOfferings,
} from "@/services/queries/tutor";
import { getClassStreamForStudent } from "@/services/queries/student";
import { assertOwnsOffering } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { ClassGroupButton } from "./ClassGroupButton";
import { MetaItem } from "@/components/ui/MetaItem";
import { Button } from "@/components/ui/Button";
import { tabClasses } from "@/components/ui/tab-parts";
import { PageTabBar } from "@/components/ui/PageTabBar";
import { DAY_NAMES, courseOfferingDisplayName, formatTimeRange } from "@/lib/format";
import { ClassStream } from "@/app/(student)/student/classes/[courseOfferingId]/ClassStream";
import { HomeworkOverviewContent } from "@/app/(tutor)/tutor/homework/[homeworkId]/HomeworkOverviewContent";
import { QuizAnalyticsContent } from "@/app/(tutor)/tutor/quizzes/[quizId]/QuizAnalyticsContent";
import { TutorClasswork } from "./TutorClasswork";
import { Participants } from "./Participants";
import { TutorClassAttendance } from "./TutorClassAttendance";
import { ClassMaterials } from "./ClassMaterials";
import { ClassSettings } from "./ClassSettings";

const TABS = ["stream", "classwork", "materials", "participants", "attendance", "settings"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABELS: Record<Tab, string> = {
  stream: "Stream",
  classwork: "Classwork",
  materials: "Materials",
  participants: "Participants",
  attendance: "Attendance",
  settings: "Settings",
};

export default async function TutorClassStreamPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseOfferingId: string }>;
  searchParams: Promise<{
    tab?: string;
    homeworkId?: string;
    quizId?: string;
    status?: string;
    session?: string;
  }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const { courseOfferingId } = await params;
  const { tab: rawTab, homeworkId, quizId, status, session: selectedSessionId } = await searchParams;
  const tab: Tab = TABS.includes(rawTab as Tab) ? (rawTab as Tab) : "stream";

  const overview = await getClassOverviewForTutor(tutorId, courseOfferingId);
  if (!overview) notFound();

  if (tab === "classwork" && homeworkId) {
    const homework = await getHomeworkOverviewForTutor(tutorId, homeworkId);
    if (!homework) notFound();
    return (
      <HomeworkOverviewContent
        homework={homework}
        status={status}
        backHref={`/tutor/classes/${courseOfferingId}?tab=classwork`}
        backLabel="Classwork"
      />
    );
  }
  if (tab === "classwork" && quizId) {
    const quiz = await getQuizAnalytics(quizId, tutorId);
    if (!quiz) notFound();
    return (
      <QuizAnalyticsContent
        quiz={quiz}
        status={status}
        backHref={`/tutor/classes/${courseOfferingId}?tab=classwork`}
        backLabel="Classwork"
      />
    );
  }

  const [posts, classwork, participants, sessions, materials, allOfferings] = await Promise.all([
    tab === "stream" ? getClassStreamForStudent(courseOfferingId, user.id, true) : null,
    tab === "classwork" ? getClassworkOverviewForTutor(tutorId, courseOfferingId) : null,
    tab === "participants" ? getParticipantsForTutor(tutorId, courseOfferingId) : null,
    tab === "attendance" ? getClassSessionsForTutor(tutorId, courseOfferingId) : null,
    tab === "materials" ? getClassMaterialsForTutor(tutorId, courseOfferingId) : null,
    tab === "materials" || tab === "stream" ? getTutorOfferings(tutorId) : null,
  ]);

  const siblingOfferings = (allOfferings ?? [])
    .filter((offering) => offering.id !== courseOfferingId)
    .map((offering) => ({
      value: offering.id,
      name: courseOfferingDisplayName(offering.name, offering.subject.name),
      time: `${DAY_NAMES[offering.dayOfWeek]} ${formatTimeRange(offering.startTime, offering.endTime)}`,
      gradeLevel: offering.subject.gradeLevel.label,
      gradeLevelId: offering.subject.gradeLevel.id,
      subjectName: offering.subject.name,
    }));

  const activeSessionId = selectedSessionId ?? sessions?.[0]?.id;
  let roster = null;
  if (tab === "attendance" && activeSessionId) {
    const loaded = await getSessionRoster(activeSessionId);
    if (loaded) {
      await assertOwnsOffering(user, loaded.session.courseOfferingId);
      roster = loaded;
    }
  }

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/tutor/classes"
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
            <MetaItem icon={Clock}>
              {DAY_NAMES[overview.dayOfWeek]}{" "}
              {formatTimeRange(overview.startTime, overview.endTime)}
            </MetaItem>
            {overview.room && (
              <MetaItem icon={Building2}>{overview.room}</MetaItem>
            )}
          </span>
        }
        action={
          <span className="flex items-center gap-2">
            <ClassGroupButton courseOfferingId={courseOfferingId} />
            {tab === "stream" && posts && (
              <Link href={`/tutor/classes/${courseOfferingId}/stream/new`}>
                <Button icon={Plus}>Create Post</Button>
              </Link>
            )}
          </span>
        }
      />

      <PageTabBar aria-label="Class sections">
        {TABS.map((value) => {
          const active = value === tab;
          return (
            <Link
              key={value}
              href={`/tutor/classes/${courseOfferingId}?tab=${value}`}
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

      {tab === "stream" && posts && (
        <ClassStream posts={posts} isTutor viewerUserId={user.id} />
      )}

      {tab === "classwork" && classwork && (
        <TutorClasswork courseOfferingId={courseOfferingId} data={classwork} />
      )}

      {tab === "participants" && participants && (
        <Participants courseOfferingId={courseOfferingId} data={participants} />
      )}

      {tab === "attendance" && sessions && (
        <TutorClassAttendance
          courseOfferingId={courseOfferingId}
          sessions={sessions}
          activeId={activeSessionId}
          roster={roster}
        />
      )}

      {tab === "materials" && materials && (
        <ClassMaterials
          courseOfferingId={courseOfferingId}
          currentSubjectName={overview.subjectName}
          currentGradeLevelId={overview.gradeLevelId}
          materials={materials}
          siblingOfferings={siblingOfferings}
        />
      )}

      {tab === "settings" && (
        <ClassSettings
          courseOfferingId={courseOfferingId}
          examSubmissionEnabled={overview.examSubmissionEnabled}
          examSubmissionTitle={overview.examSubmissionTitle}
          archivedVisibleToStudents={overview.archivedVisibleToStudents}
        />
      )}

      <div className="h-16 sm:hidden" aria-hidden />
    </>
  );
}
