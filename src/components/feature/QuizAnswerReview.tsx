import { Check, X } from "lucide-react";
import Image from "next/image";
import type { QuizQuestion } from "@/services/quiz";
import { isAutoGradable } from "@/services/quiz";
import { cn } from "@/lib/cn";

export function QuizAnswerReview({
  questions,
  answers,
}: {
  questions: QuizQuestion[];
  answers: Record<string, number | number[] | string>;
}) {
  return (
    <div className="flex flex-col gap-4">
      {questions.map((question, index) => {
        const given = answers[question.id];
        const gradable = isAutoGradable(question);

        return (
          <div
            key={question.id}
            className={cn("flex flex-col gap-2", index > 0 && "border-t border-border pt-4")}
          >
            <p className="text-sm font-medium text-primary">
              {index + 1}. {question.prompt}
            </p>

            {question.imageUrl && (
              <div className="relative aspect-square w-full max-w-xs overflow-hidden rounded-lg border border-border">
                <Image src={question.imageUrl} alt="" fill sizes="320px" className="object-contain" />
              </div>
            )}

            {(question.type === "SINGLE" || question.type === "MULTISELECT") && (
              <div className="flex flex-col gap-1.5">
                {(question.options ?? []).map((option, optionIndex) => {
                  const selectedIndices =
                    question.type === "MULTISELECT"
                      ? Array.isArray(given)
                        ? given
                        : []
                      : [given];
                  const correctIndices =
                    question.type === "MULTISELECT"
                      ? (question.correctIndices ?? [])
                      : [question.correctIndex];
                  const isSelected = selectedIndices.includes(optionIndex);
                  const isCorrect = correctIndices.includes(optionIndex);
                  return (
                    <div
                      key={optionIndex}
                      className={cn(
                        "flex items-center gap-2 rounded-md border px-3 py-2 text-sm",
                        isCorrect
                          ? "border-success/40 bg-success-surface text-primary"
                          : isSelected
                            ? "border-error/40 bg-error-surface text-primary"
                            : "border-border text-secondary",
                      )}
                    >
                      {isCorrect ? (
                        <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
                      ) : isSelected ? (
                        <X className="h-4 w-4 shrink-0 text-error" aria-hidden />
                      ) : (
                        <span className="h-4 w-4 shrink-0" aria-hidden />
                      )}
                      {option}
                    </div>
                  );
                })}
              </div>
            )}

            {(question.type === "TEXT" ||
              question.type === "TEXTAREA" ||
              question.type === "NUMBER") && (
              <div
                className={cn(
                  "flex items-center gap-2 rounded-md border px-3 py-2 text-sm",
                  !gradable
                    ? "border-border text-secondary"
                    : question.type === "NUMBER"
                      ? given === question.correctValue
                        ? "border-success/40 bg-success-surface text-primary"
                        : "border-error/40 bg-error-surface text-primary"
                      : question.type === "TEXT" &&
                          String(given ?? "").trim().toLowerCase() ===
                            (question.correctAnswer ?? "").trim().toLowerCase()
                        ? "border-success/40 bg-success-surface text-primary"
                        : "border-error/40 bg-error-surface text-primary",
                )}
              >
                {!gradable ? null : question.type === "NUMBER" ? (
                  given === question.correctValue ? (
                    <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
                  ) : (
                    <X className="h-4 w-4 shrink-0 text-error" aria-hidden />
                  )
                ) : String(given ?? "").trim().toLowerCase() ===
                  (question.correctAnswer ?? "").trim().toLowerCase() ? (
                  <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
                ) : (
                  <X className="h-4 w-4 shrink-0 text-error" aria-hidden />
                )}
                <span className="whitespace-pre-wrap">{String(given ?? "—")}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
