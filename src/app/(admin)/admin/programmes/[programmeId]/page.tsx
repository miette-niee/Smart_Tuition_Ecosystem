import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getProgrammeForEditing } from "@/services/queries/programmes";
import { PROGRAMME_CATEGORY_LABEL } from "@/services/programmes";
import type { QuizQuestion } from "@/services/quiz";
import { PageHeader } from "@/components/ui/PageHeader";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Badge } from "@/components/ui/Badge";
import { ProgrammeContentForm, type ProgrammeLessonDraft } from "./ProgrammeContentForm";

export default async function EditProgrammePage({
  params,
}: {
  params: Promise<{ programmeId: string }>;
}) {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const { programmeId } = await params;

  const programme = await getProgrammeForEditing(programmeId);
  if (!programme) notFound();

  const lessons: ProgrammeLessonDraft[] = programme.levels.flatMap((level) =>
    level.modules.flatMap((module) =>
      module.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        body: lesson.body ?? "",
        levelName: level.name,
        moduleName: module.name,
        quizzes: lesson.assessments.map((assessment) => ({
          id: assessment.id,
          title: assessment.title,
          instructions: assessment.instructions ?? "",
          randomizeOrder: assessment.randomizeOrder,
          questions: (assessment.questions as unknown as QuizQuestion[]) ?? [],
        })),
      })),
    ),
  );

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Programmes", href: "/admin/programmes" }, { label: programme.name }]} />
        }
        title={programme.name}
        description="Edit everything students see in this programme: the overview, each lesson, and every quiz question."
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="neutral">
          {PROGRAMME_CATEGORY_LABEL[programme.category] ?? programme.category}
        </Badge>
        <Badge tone={programme.status === "PUBLISHED" ? "success" : "neutral"}>{programme.status}</Badge>
        <span className="text-xs text-secondary">
          {programme.levels.length} level{programme.levels.length === 1 ? "" : "s"} · {lessons.length} lesson
          {lessons.length === 1 ? "" : "s"} · v{programme.version}
        </span>
      </div>

      <ProgrammeContentForm
        programme={{
          id: programme.id,
          name: programme.name,
          description: programme.description,
          targetAge: programme.targetAge ?? "",
          targetGrade: programme.targetGrade ?? "",
          prerequisites: programme.prerequisites ?? "",
          learningObjectives: programme.learningObjectives.join("\n"),
        }}
        lessons={lessons}
      />
    </>
  );
}
