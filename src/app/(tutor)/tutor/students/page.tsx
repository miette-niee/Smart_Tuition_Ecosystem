import { periodChanges } from "@/components/ui/Trend";
import { getEnrolmentMomentum } from "@/services/queries/trends";
import { plural, shareOf } from "@/lib/statInsights";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId, getTutorStudentsPaged } from "@/services/queries/tutor";
import { listGradeLevels, listSubjects } from "@/services/queries/common";
import {
  pageMeta,
  parseTableParams,
  type RawSearchParams,
} from "@/services/queries/table";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { TestResultDialog } from "./TestResultDialog";
import { percentTone } from "@/components/ui/Chart";
import { StudentsTable } from "./StudentsTable";

export default async function TutorStudentsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);

  const raw = await searchParams;
  const params = parseTableParams(raw, {
    filterKeys: ["grade"],
    defaultSort: "name",
  });

  const [{ rows, total }, subjects, grades, enrolmentMomentum] = await Promise.all([
    getTutorStudentsPaged(tutorId, params),
    listSubjects(),
    listGradeLevels(),
    getEnrolmentMomentum({ tutorId }),
  ]);

  const withAttendance = rows.filter((row) => row.attendanceRate !== null);
  const averageAttendance =
    withAttendance.length === 0
      ? null
      : Math.round(
          withAttendance.reduce((sum, row) => sum + (row.attendanceRate ?? 0), 0) /
            withAttendance.length,
        );
  const needAttention = rows.filter(
    (row) =>
      (row.attendanceRate !== null && row.attendanceRate < 75) ||
      (row.testAverage !== null && row.testAverage < 50),
  ).length;

  return (
    <>
      <PageHeader
        title="Student Performance"
        description="Attendance and scores for every student you teach."
        action={
          <TestResultDialog
            studentOptions={rows.map((row) => ({
              value: row.studentId,
              label: row.name,
            }))}
            subjectOptions={subjects.map((subject) => ({
              value: subject.id,
              label: `${subject.name} · ${subject.gradeLevel.label}`,
            }))}
          />
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Students You Teach"
          value={total}
          tone={total > 0 ? "success" : "warning"}
          insight={total === 0 ? "No enrolments yet" : "Across all your classes"}
          changes={periodChanges(enrolmentMomentum, "week")}
        />
        <StatCard
          label="Average Attendance"
          value={averageAttendance === null ? "—" : `${averageAttendance}%`}
          tone={percentTone(averageAttendance)}
          insight={`Across ${plural(withAttendance.length, "student")} on this page`}
        />
        <StatCard
          label="Need Attention"
          value={needAttention}
          tone={needAttention === 0 ? "success" : needAttention <= 2 ? "warning" : "error"}
          detail="Below 75% attendance or 50% average"
          insight={shareOf(needAttention, rows.length, "students on this page")}
        />
      </div>

      <Card>
        <CardHeader
          title="Students"
          description="Search by name or filter by Standard. Record a test result from the button above."
        />
        <CardBody>
          <StudentsTable
            rows={rows}
            meta={pageMeta(params, total)}
            gradeOptions={grades.map((grade) => ({
              value: grade.code,
              label: grade.label,
            }))}
          />
        </CardBody>
      </Card>
    </>
  );
}
