"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import { Check, ChevronRight, Send, X } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { checkQuizAnswer, submitProgrammeAssessment } from "@/services/actions/programmes";
import { seededShuffle, type CheckedAnswer, type UnansweredQuestion } from "@/services/quiz";
import { cn } from "@/lib/cn";

interface RenderOption {
  text: string;
  originalIndex: number;
}

interface RenderQuestion extends UnansweredQuestion {
  renderOptions: RenderOption[];
}

function buildRenderQuestions(questions: UnansweredQuestion[], randomizeOrder: boolean): RenderQuestion[] {
  if (!randomizeOrder) {
    return questions.map((question) => ({
      ...question,
      renderOptions: (question.options ?? []).map((text, originalIndex) => ({ text, originalIndex })),
    }));
  }

  const nonce = Math.random().toString(36);
  const ordered = seededShuffle(questions, nonce);
  return ordered.map((question) => {
    const indexedOptions = (question.options ?? []).map((text, originalIndex) => ({ text, originalIndex }));
    return { ...question, renderOptions: seededShuffle(indexedOptions, nonce + question.id) };
  });
}

export function ProgrammeQuizForm({
  assessmentId,
  programmeId,
  questions,
  checkedAnswers,
  randomizeOrder = false,
}: {
  assessmentId: string;
  programmeId: string;
  questions: UnansweredQuestion[];
  checkedAnswers: Record<string, CheckedAnswer>;
  randomizeOrder?: boolean;
}) {
  const [renderQuestions] = useState(() => buildRenderQuestions(questions, randomizeOrder));
  const containerRef = useRef<HTMLDivElement>(null);
  const [answeredIds, setAnsweredIds] = useState<Set<string>>(() => new Set(Object.keys(checkedAnswers)));
  const [currentIndex, setCurrentIndex] = useState(() => {
    const firstOpen = renderQuestions.findIndex((question) => !checkedAnswers[question.id]);
    return firstOpen === -1 ? renderQuestions.length - 1 : firstOpen;
  });
  const [revealed, setRevealed] = useState(checkedAnswers);
  const [checking, startChecking] = useTransition();
  const toast = useToast();

  const recompute = useCallback(() => {
    const root = containerRef.current;
    if (!root) return;
    const next = new Set<string>();
    for (const question of renderQuestions) {
      if (root.querySelectorAll(`input[name="q-${question.id}"]:checked`).length > 0) {
        next.add(question.id);
      }
    }
    setAnsweredIds(next);
  }, [renderQuestions]);

  const reveal = (question: RenderQuestion) => {
    const root = containerRef.current;
    if (!root) return;
    const selected = [...root.querySelectorAll<HTMLInputElement>(`input[name="q-${question.id}"]:checked`)].map(
      (input) => Number(input.value),
    );
    startChecking(async () => {
      const result = await checkQuizAnswer(programmeId, assessmentId, question.id, selected);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      const { selected: locked, correctIndices } = result;
      setRevealed((prev) => ({ ...prev, [question.id]: { selected: locked, correctIndices } }));
    });
  };

  const advance = () => {
    if (currentIndex < renderQuestions.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      containerRef.current?.closest("form")?.requestSubmit();
    }
  };

  return (
    <ActionForm
      action={submitProgrammeAssessment}
      submitLabel="Submit Quiz"
      submitIcon={Send}
      submitVariant="success"
      errorTitle="Could not submit the quiz"
      hideSubmitButton
    >
      <input type="hidden" name="assessmentId" value={assessmentId} />
      <input type="hidden" name="programmeId" value={programmeId} />
      <div ref={containerRef} onChange={recompute}>
        {renderQuestions.map((question, index) => {
          const checked = revealed[question.id];
          const isRevealed = checked !== undefined;

          return (
            <div key={question.id} className={index === currentIndex ? "flex flex-col gap-3" : "hidden"}>
              <p className="text-sm font-medium text-primary">
                {index + 1}. {question.prompt}
              </p>

              {question.imageUrl && (
                <img src={question.imageUrl} alt="" className="mx-auto block h-56 w-56 object-contain" />
              )}

              {question.type === "MULTISELECT" && (
                <p className="px-1 text-xs italic text-secondary">Select every option that applies.</p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {question.renderOptions.map(({ text, originalIndex }) => {
                  const isCorrect = checked?.correctIndices.includes(originalIndex) ?? false;
                  const isSelected = checked?.selected.includes(originalIndex) ?? false;

                  return (
                    <label
                      key={originalIndex}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm text-primary transition",
                        !isRevealed &&
                          "cursor-pointer border-border bg-bg hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop has-[:checked]:border-primary has-[:checked]:bg-zinc-100 has-[:checked]:hover:bg-zinc-100",
                        isRevealed &&
                          "pointer-events-none " +
                            (isCorrect
                              ? "border-success/40 bg-success-surface"
                              : isSelected
                                ? "border-error/40 bg-error-surface"
                                : "border-border text-secondary"),
                      )}
                    >
                      {isRevealed &&
                        (isCorrect ? (
                          <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
                        ) : isSelected ? (
                          <X className="h-4 w-4 shrink-0 text-error" aria-hidden />
                        ) : (
                          <span className="h-4 w-4 shrink-0" aria-hidden />
                        ))}
                      <input
                        type={question.type === "MULTISELECT" ? "checkbox" : "radio"}
                        name={`q-${question.id}`}
                        value={originalIndex}
                        defaultChecked={checkedAnswers[question.id]?.selected.includes(originalIndex)}
                        className={cn("h-4 w-4 shrink-0 accent-[var(--color-action)]", isRevealed && "hidden")}
                      />
                      {text}
                    </label>
                  );
                })}
              </div>

              <div className="mt-2 flex items-center justify-between">
                <p className="text-sm text-secondary">
                  {answeredIds.size} of {renderQuestions.length} answered
                </p>
                {!isRevealed ? (
                  <Button
                    type="button"
                    variant="success"
                    icon={ChevronRight}
                    loading={checking}
                    disabled={!answeredIds.has(question.id)}
                    onClick={() => reveal(question)}
                  >
                    Continue
                  </Button>
                ) : (
                  <Button type="button" variant="success" icon={ChevronRight} onClick={advance}>
                    {index < renderQuestions.length - 1 ? "Continue" : "Finish"}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ActionForm>
  );
}
