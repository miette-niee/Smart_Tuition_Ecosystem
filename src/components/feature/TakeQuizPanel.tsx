"use client";

import { useState } from "react";
import { HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ProgrammeQuizForm } from "@/components/feature/ProgrammeQuizForm";
import type { CheckedAnswer, UnansweredQuestion } from "@/services/quiz";

export function TakeQuizPanel({
  assessmentId,
  programmeId,
  questions,
  checkedAnswers,
  randomizeOrder,
  description,
}: {
  assessmentId: string;
  programmeId: string;
  questions: UnansweredQuestion[];
  checkedAnswers: Record<string, CheckedAnswer>;
  randomizeOrder?: boolean;
  description?: string | null;
}) {
  const [started, setStarted] = useState(false);

  if (!started) {
    return (
      <div className="flex flex-col gap-4">
        {description && (
          <div className="whitespace-pre-line text-sm leading-relaxed text-primary">{description}</div>
        )}
        <div className="flex justify-end">
          <Button type="button" variant="success" icon={HelpCircle} onClick={() => setStarted(true)}>
            Take Quiz
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ProgrammeQuizForm
      assessmentId={assessmentId}
      programmeId={programmeId}
      questions={questions}
      checkedAnswers={checkedAnswers}
      randomizeOrder={randomizeOrder}
    />
  );
}
