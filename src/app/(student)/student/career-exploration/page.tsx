import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getInterestQuestions,
  getLatestInterestProfile,
  listCareerFields,
  listUniversityProgrammes,
} from "@/services/queries/programmes";
import { getStudentId } from "@/services/queries/student";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { InterestExplorerForm } from "./InterestExplorerForm";

const DIMENSION_LABEL: Record<string, string> = {
  TECHNOLOGY: "Technology",
  MATHEMATICS: "Mathematics",
  SCIENCE: "Science",
  CREATIVITY: "Creativity",
  DESIGN: "Design",
  BUSINESS: "Business",
  FINANCE: "Finance",
  COMMUNICATION: "Communication",
  PEOPLE: "People",
  SPORTS: "Sports",
  HANDS_ON_WORK: "Hands-on work",
  PROBLEM_SOLVING: "Problem solving",
  WRITING: "Writing",
  RESEARCH: "Research",
  LEADERSHIP: "Leadership",
};

export default async function CareerExplorationPage() {
  const user = await requireRole(Role.STUDENT);
  const studentId = await getStudentId(user.id);

  const [questions, profile, careerFields, universityProgrammes] = await Promise.all([
    getInterestQuestions(),
    getLatestInterestProfile(studentId),
    listCareerFields(),
    listUniversityProgrammes(),
  ]);

  return (
    <>
      <PageHeader
        title="Career Exploration"
        description="Explore fields of study and future pathways — this is informed exploration, not a decision made for you."
      />

      {profile && (
        <Card>
          <CardHeader
            title="Your Interest Profile"
            description={`From your answers on ${profile.generatedAt.toLocaleDateString()}.`}
          />
          <CardBody className="flex flex-col gap-3">
            <div>
              <p className="text-xs font-medium text-secondary">Strong interests</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {profile.strongInterests.length === 0 && <span className="text-sm text-secondary">None yet</span>}
                {profile.strongInterests.map((d) => (
                  <Badge key={d} tone="success">
                    {DIMENSION_LABEL[d] ?? d}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-secondary">Moderate interests</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {profile.moderateInterests.map((d) => (
                  <Badge key={d} tone="warning">
                    {DIMENSION_LABEL[d] ?? d}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-secondary">Worth exploring further</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {profile.areasToExplore.map((d) => (
                  <Badge key={d} tone="neutral">
                    {DIMENSION_LABEL[d] ?? d}
                  </Badge>
                ))}
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader
          title={profile ? "Retake the Interest Explorer" : "Interest Explorer"}
          description="Rate each statement — there are no right or wrong answers."
        />
        <CardBody>
          {questions.length === 0 ? (
            <EmptyState title="Nothing Set Up Yet" description="Check back once the center adds questions." />
          ) : (
            <InterestExplorerForm questions={questions} />
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Fields to Explore" description="Browse what different fields of study actually involve." />
        <CardBody className="flex flex-col gap-2">
          {careerFields.length === 0 ? (
            <EmptyState title="Nothing Published Yet" />
          ) : (
            careerFields.map((field) => {
              const programmes = universityProgrammes.filter((p) => p.careerField.label === field.label);
              return (
                <div key={field.id} className="rounded-lg border border-border p-3">
                  <p className="font-medium text-primary">{field.label}</p>
                  {field.description && <p className="mt-0.5 text-sm text-secondary">{field.description}</p>}
                  {programmes.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-2">
                      {programmes.map((programme) => (
                        <li key={programme.id} className="rounded-lg bg-surface p-2 text-sm">
                          <p className="font-medium text-primary">{programme.courseName}</p>
                          <p className="text-secondary">{programme.description}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })
          )}
        </CardBody>
      </Card>
    </>
  );
}
