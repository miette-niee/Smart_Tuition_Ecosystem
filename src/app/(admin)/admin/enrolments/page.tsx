import Link from "next/link";
import { Plus } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  listEnrolmentsPaged,
  listStudentsWithEnrolments,
} from "@/services/queries/admin";
import {
  getSubjectHeading,
  listLevelsWithSubjects,
  listOfferingsForSubject,
  listSubjectsForLevel,
} from "@/services/queries/enrolment";
import {
  pageMeta,
  parseTableParams,
  type RawSearchParams,
} from "@/services/queries/table";
import { getEnrolmentMomentum } from "@/services/queries/trends";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { EnrolmentsTable } from "./EnrolmentsTable";
import { SubjectPicker } from "./SubjectPicker";
import { ClassTimes } from "./ClassTimes";
import { periodChanges } from "@/components/ui/Trend";
import { startOfToday, startOfWeek } from "@/lib/dateTime";
import { startOfMonth, weeklyMomentum } from "@/lib/insights";
import { plural, shareOf } from "@/lib/statInsights";

export default async function AdminEnrolmentsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const raw = await searchParams;
  const levels = await listLevelsWithSubjects();

  const level =
    typeof raw.level === "string" && levels.some((l) => l.code === raw.level)
      ? raw.level
      : (levels[0]?.code ?? "");

  const subjectId = typeof raw.subject === "string" ? raw.subject : "";
  const tutorId = typeof raw.tutor === "string" ? raw.tutor : "";

  const params = parseTableParams(
    { ...raw, grade: level, subject: subjectId, tutor: tutorId },
    { filterKeys: ["grade", "subject", "tutor", "offering", "status"] },
  );

  const [subjects, heading, slots, { rows, total }, students, enrolmentMomentum] =
    await Promise.all([
      level ? listSubjectsForLevel(level) : Promise.resolve([]),
      subjectId ? getSubjectHeading(subjectId) : Promise.resolve(null),
      subjectId ? listOfferingsForSubject(subjectId) : Promise.resolve([]),
      listEnrolmentsPaged(params),
      listStudentsWithEnrolments(),
      getEnrolmentMomentum({ subject: { deletedAt: null, gradeLevel: { code: level } } }),
    ]);
  const joinMomentum = weeklyMomentum(
    students.map((student) => ({ at: student.enrolledOn, by: 1 })),
    startOfWeek(),
  );

  const monthStart = startOfMonth(startOfToday());
  const joinedThisMonth = students.filter((student) => student.enrolledOn >= monthStart).length;

  const seats = subjects.reduce((sum, subject) => sum + subject.seats, 0);
  const taken = subjects.reduce((sum, subject) => sum + subject.taken, 0);
  const free = seats - taken;

  const tutors = [
    ...new Map(slots.map((slot) => [slot.tutorId, slot.tutorName])).entries(),
  ].map(([id, name]) => ({ id, name }));

  const levelLabel = levels.find((l) => l.code === level)?.label ?? "this Standard";

  return (
    <>
      <PageHeader
        title="Enrolment Oversight"
        description="Pick a Standard, then a subject, then the class time you want to look at."
        action={
          <Link href="/admin/enrolments/new">
            <Button icon={Plus}>Add Enrolment</Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Active Enrolments"
          value={taken}
          tone={taken > 0 ? "success" : "warning"}
          detail={`Across ${levelLabel}`}
          insight={shareOf(taken, seats, "seats filled")}
          changes={periodChanges(enrolmentMomentum, "week")}
        />
        <StatCard
          label="Students"
          value={students.length}
          tone={students.length > 0 ? "success" : "error"}
          detail="On the roll, every Standard"
          insight={`${plural(joinedThisMonth, "new student")} this month`}
          changes={periodChanges(joinMomentum, "week")}
        />
        <StatCard
          label="Seats Free"
          value={free}
          tone={free === 0 ? "error" : free < 20 ? "warning" : "success"}
          insight={`Of ${plural(seats, "seat")} across ${plural(subjects.length, "subject")}`}
          changes={periodChanges(
            { current: -enrolmentMomentum.current, previous: -enrolmentMomentum.previous },
            "week",
          )}
        />
      </div>

      <Card>
        <CardHeader
          title="Subjects"
          description="The bar and the badge show how full each subject's classes are together."
        />
        <CardBody>
          <SubjectPicker
            levels={levels}
            currentLevel={level}
            currentSubject={subjectId}
            subjects={subjects}
          />
        </CardBody>
      </Card>

      {subjectId && heading && (
        <Card>
          <CardHeader
            title={`${heading.name} · Class Times`}
            description="Choose a time to narrow the list below to that group only."
          />
          <CardBody>
            <ClassTimes
              slots={slots}
              currentOffering={
                typeof raw.offering === "string" ? raw.offering : ""
              }
              tutors={tutors}
              currentTutor={tutorId}
            />
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader
          title="Enrolled Students"
          description={
            subjectId && heading
              ? `${heading.name} at ${heading.gradeLevel.label}.`
              : `Everyone enrolled at ${levelLabel}. Pick a subject above to narrow it.`
          }
        />
        <CardBody>
          {subjects.length === 0 ? (
            <EmptyState
              title="Nothing to Show at This Standard"
              description="Add a subject from System Settings first."
            />
          ) : (
            <EnrolmentsTable rows={rows} meta={pageMeta(params, total)} />
          )}
        </CardBody>
      </Card>
    </>
  );
}
