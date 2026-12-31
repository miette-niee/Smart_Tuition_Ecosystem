"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { submitQuiz } from "@/services/actions/coursework";
import { isRequired, type QuizQuestion } from "@/services/quiz";

export function QuizTakeForm({
  quizId,
  questions,
}: {
  quizId: string;
  questions: QuizQuestion[];
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [answeredIds, setAnsweredIds] = useState<Set<string>>(new Set());
  const [timings, setTimings] = useState<Record<string, number>>({});

  const checkpointRef = useRef<number | null>(null);
  useEffect(() => {
    checkpointRef.current = Date.now();
  }, []);

  const recompute = useCallback(() => {
    const root = containerRef.current;
    if (!root) return;
    const next = new Set<string>();
    for (const question of questions) {
      const name = `q-${question.id}`;
      if (question.type === "SINGLE" || question.type === "MULTISELECT") {
        if (root.querySelectorAll(`input[name="${name}"]:checked`).length > 0) {
          next.add(question.id);
        }
        continue;
      }
      const field = root.querySelector<HTMLInputElement | HTMLTextAreaElement>(
        `[name="${name}"]`,
      );
      if (field && field.value.trim() !== "") next.add(question.id);
    }
    setAnsweredIds(next);

    setTimings((prev) => {
      let changed: Record<string, number> | null = null;
      for (const id of next) {
        if (id in prev) continue;
        const now = Date.now();
        const elapsed = Math.max(0, (now - (checkpointRef.current ?? now)) / 1000);
        checkpointRef.current = now;
        changed = { ...(changed ?? prev), [id]: elapsed };
      }
      return changed ?? prev;
    });
  }, [questions]);

  const requiredIds = useMemo(
    () => new Set(questions.filter(isRequired).map((q) => q.id)),
    [questions],
  );

  return (
    <ActionForm
      action={submitQuiz}
      submitLabel="Submit Quiz"
      submitIcon={Send}
      submitVariant="success"
      errorTitle="Could not submit the quiz"
      onSuccess={() => router.refresh()}
      footer={
        <p className="mr-auto text-sm text-secondary">
          {answeredIds.size} of {questions.length} answered
        </p>
      }
    >
      <input type="hidden" name="quizId" value={quizId} />
      <input type="hidden" name="questionTimings" value={JSON.stringify(timings)} />
      <div
        ref={containerRef}
        className="flex flex-col gap-5"
        onChange={recompute}
        onInput={recompute}
      >
        {questions.map((question, index) => {
          const required = requiredIds.has(question.id);

          return (
            <div
              key={question.id}
              className={
                index > 0 ? "flex flex-col gap-2 border-t border-border pt-5" : "flex flex-col gap-2"
              }
            >
              <p className="text-sm font-medium text-primary">
                {index + 1}. {question.prompt}
                {required && <span className="ml-1 text-error">*</span>}
              </p>

              {question.type === "SINGLE" &&
                (question.options ?? []).map((option, optionIndex) => (
                  <label
                    key={optionIndex}
                    className="flex min-h-9 cursor-pointer items-center gap-3 px-1 text-sm text-primary"
                  >
                    <input
                      type="radio"
                      name={`q-${question.id}`}
                      value={optionIndex}
                      className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
                    />
                    {option}
                  </label>
                ))}

              {question.type === "MULTISELECT" && (
                <>
                  <p className="px-1 text-xs italic text-secondary">
                    This is a multiple answers question — select every option that applies.
                  </p>
                  {(question.options ?? []).map((option, optionIndex) => (
                    <label
                      key={optionIndex}
                      className="flex min-h-9 cursor-pointer items-center gap-2 px-1 text-sm text-primary"
                    >
                      <input
                        type="checkbox"
                        name={`q-${question.id}`}
                        value={optionIndex}
                        className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
                      />
                      {option}
                    </label>
                  ))}
                </>
              )}

              {question.type === "TEXT" && (
                <input
                  type="text"
                  name={`q-${question.id}`}
                  minLength={question.minLength}
                  maxLength={question.maxLength}
                  className="h-11 w-full rounded-lg border border-border bg-field px-3 text-sm text-primary"
                />
              )}

              {question.type === "TEXTAREA" && (
                <textarea
                  name={`q-${question.id}`}
                  minLength={question.minLength}
                  maxLength={question.maxLength}
                  rows={4}
                  className="w-full resize-none rounded-lg border border-border bg-field px-3 py-2 text-sm text-primary"
                />
              )}

              {question.type === "NUMBER" && (
                <input
                  type="number"
                  name={`q-${question.id}`}
                  className="h-11 w-full rounded-lg border border-border bg-field px-3 text-sm text-primary"
                />
              )}

              {(question.type === "TEXT" || question.type === "TEXTAREA") &&
                (question.minLength !== undefined || question.maxLength !== undefined) && (
                  <p className="px-1 text-xs text-secondary">
                    {question.minLength !== undefined && `At least ${question.minLength} characters. `}
                    {question.maxLength !== undefined && `At most ${question.maxLength} characters.`}
                  </p>
                )}
            </div>
          );
        })}
      </div>
    </ActionForm>
  );
}
