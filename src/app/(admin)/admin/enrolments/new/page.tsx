import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import {
  getSubjectHeading,
  listLevelsWithSubjects,
  listOfferingsForSubject,
  listStudentsForLevel,
  listSubjectsForLevel,
} from "@/services/queries/enrolment";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import {
  STEP_CARD_BODY_CLASSES,
  STEP_CARD_CLASSES,
  STEP_LAYOUT_CLASSES,
  STEP_PANEL_CLASSES,
  StepRail,
  type RailStep,
} from "@/components/feature/StepRail";
import { SubjectPicker } from "../SubjectPicker";
import { ClassTimes } from "../ClassTimes";
import { StudentChecklist } from "./StudentChecklist";
import { DAY_NAMES, formatTimeRange } from "@/lib/format";
import type { RawSearchParams } from "@/services/queries/table";

const BASE_PATH = "/admin/enrolments/new";

export default async function NewEnrolmentPage({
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
  const offeringId = typeof raw.offering === "string" ? raw.offering : "";

  const [subjects, heading, slots] = await Promise.all([
    level ? listSubjectsForLevel(level) : Promise.resolve([]),
    subjectId ? getSubjectHeading(subjectId) : Promise.resolve(null),
    subjectId ? listOfferingsForSubject(subjectId) : Promise.resolve([]),
  ]);

  const slot = slots.find((row) => row.id === offeringId) ?? null;

  const students =
    slot && level ? await listStudentsForLevel(level, slot.id) : [];

  const tutors = [
    ...new Map(slots.map((row) => [row.tutorId, row.tutorName])).entries(),
  ].map(([id, name]) => ({ id, name }));

  const slotLabel = slot
    ? `${heading?.name ?? "this class"} · ${DAY_NAMES[slot.dayOfWeek]} ${formatTimeRange(slot.startTime, slot.endTime)}`
    : "";

  const step = !subjectId ? 0 : !slot ? 1 : 2;

  function query(params: Record<string, string | undefined>) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) search.set(key, value);
    }
    const qs = search.toString();
    return qs ? `${BASE_PATH}?${qs}` : BASE_PATH;
  }

  const steps: RailStep[] = [
    {
      id: "subject",
      title: "Standard and Subject",
      href: query({ level }),
      status: step === 0 ? "active" : "done",
    },
    {
      id: "time",
      title: "Class Time",
      href: subjectId ? query({ level, subject: subjectId }) : null,
      status: step < 1 ? "locked" : step === 1 ? "active" : "done",
    },
    {
      id: "students",
      title: "Students",
      href: slot
        ? query({ level, subject: subjectId, tutor: tutorId, offering: slot.id })
        : null,
      status: step < 2 ? "locked" : "active",
    },
  ];

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/admin/enrolments"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Enrolment Oversight
          </Link>
        }
        title="Add Enrolment"
        description="Placing students here bypasses the capacity and clash checks they face when enrolling themselves."
      />

      <div className={STEP_LAYOUT_CLASSES}>
        <StepRail steps={steps} label="Add enrolment steps" />

        <div className={STEP_PANEL_CLASSES}>
          {step === 0 && (
            <Card className={STEP_CARD_CLASSES}>
              <CardHeader
                title="Standard and Subject"
                description="Only subjects taught at the chosen Standard appear."
              />
              <CardBody className={STEP_CARD_BODY_CLASSES}>
                <SubjectPicker
                  levels={levels}
                  currentLevel={level}
                  currentSubject={subjectId}
                  subjects={subjects}
                />
              </CardBody>
            </Card>
          )}

          {step === 1 && (
            <Card className={STEP_CARD_CLASSES}>
              <CardHeader
                title="Class Time"
                description="Seats left is counted from the students currently active on that roster."
              />
              <CardBody className={STEP_CARD_BODY_CLASSES}>
                <ClassTimes
                  slots={slots}
                  currentOffering={offeringId}
                  tutors={tutors}
                  currentTutor={tutorId}
                />
              </CardBody>
            </Card>
          )}

          {step === 2 && slot && (
            <Card className={STEP_CARD_CLASSES}>
              <CardHeader
                title="Students"
                description={`Everyone in ${heading?.gradeLevel.label ?? "this Standard"}. Tick as many as you need.`}
              />
              <CardBody className={STEP_CARD_BODY_CLASSES}>
                <StudentChecklist
                  students={students}
                  courseOfferingId={slot.id}
                  seatsLeft={slot.seatsLeft}
                  className={slotLabel}
                />
              </CardBody>
            </Card>
          )}

          <p className="mt-3 text-sm text-secondary">Step {step + 1} of 3</p>
        </div>
      </div>
    </>
  );
}
