"use client";

import { useEffect, useState } from "react";
import { Check, MessageCircle, X } from "lucide-react";
import { Card, CardBody } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

interface QuestionStat {
  questionIndex: number;
  prompt: string | null;
  explanation: string | null;
  correctCount: number;
  wrongCount: number;
  timedOutCount: number;
  missedCount: number;
}

function CorrectWrongBar({
  correctCount,
  notCorrectCount,
  barHeight,
}: {
  correctCount: number;
  notCorrectCount: number;
  barHeight: string;
}) {
  const total = correctCount + notCorrectCount;
  if (total === 0) {
    return <p className="py-1 text-center text-xs text-secondary">Nobody answered this one.</p>;
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div className={cn("flex overflow-hidden rounded-full border border-border bg-border", barHeight)} aria-hidden>
        {correctCount > 0 && (
          <div className="border-r border-success/40 bg-success-surface" style={{ width: `${(correctCount / total) * 100}%` }} />
        )}
        {notCorrectCount > 0 && (
          <div className="bg-error-surface" style={{ width: `${(notCorrectCount / total) * 100}%` }} />
        )}
      </div>
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="flex items-center gap-1 text-success">
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {correctCount} correct
        </span>
        <span className="flex items-center gap-1 text-error">
          <X className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {notCorrectCount} wrong
        </span>
      </div>
    </div>
  );
}

export function DiscussQuiz({ stats }: { stats: QuestionStat[] }) {
  const [slideIndex, setSlideIndex] = useState<number | null>(null);

  useEffect(() => {
    if (slideIndex === null) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        setSlideIndex((current) => {
          if (current === null) return current;
          if (current >= stats.length - 1) return current;
          return current + 1;
        });
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        setSlideIndex((current) => (current === null ? current : Math.max(0, current - 1)));
      } else if (event.key === "Escape") {
        event.preventDefault();
        setSlideIndex(null);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [slideIndex, stats.length]);

  if (slideIndex !== null) {
    const stat = stats[slideIndex];
    const notCorrectCount = stat.wrongCount + stat.timedOutCount;
    const isLast = slideIndex === stats.length - 1;
    return (
      <Card>
        <CardBody className="flex flex-col items-center gap-6 py-14 text-center">
          <p className="text-xs font-medium tracking-wide text-secondary uppercase">
            Question {slideIndex + 1} of {stats.length}
          </p>
          <p className="max-w-2xl text-2xl font-bold text-primary">
            {stat.prompt ?? `Round ${stat.questionIndex + 1}`}
          </p>
          {stat.explanation && (
            <p className="max-w-xl rounded-lg border border-border bg-surface p-3 text-sm text-primary">
              {stat.explanation}
            </p>
          )}
          <div className="w-full max-w-md pt-4">
            <CorrectWrongBar correctCount={stat.correctCount} notCorrectCount={notCorrectCount} barHeight="h-5" />
          </div>
          {isLast && (
            <Button type="button" variant="success" onClick={() => setSlideIndex(null)}>
              Done
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" className="mt-6" onClick={() => setSlideIndex(null)}>
            Back to List
          </Button>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardBody className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
            <MessageCircle className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
            Most Missed First
          </p>
          <Button type="button" variant="success" onClick={() => setSlideIndex(0)}>
            Start Discussing
          </Button>
        </div>
        <ol className="flex flex-col gap-5">
          {stats.map((stat, index) => {
            const notCorrectCount = stat.wrongCount + stat.timedOutCount;
            return (
              <li key={stat.questionIndex}>
                <button
                  type="button"
                  onClick={() => setSlideIndex(index)}
                  className="flex w-full flex-col gap-2 rounded-lg border border-border p-3 text-left transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                >
                  <span className="flex items-center gap-2 text-sm text-primary">
                    <span className="w-4 shrink-0 text-center text-secondary">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {stat.prompt ?? `Round ${stat.questionIndex + 1}`}
                    </span>
                  </span>
                  <CorrectWrongBar correctCount={stat.correctCount} notCorrectCount={notCorrectCount} barHeight="h-11" />
                </button>
              </li>
            );
          })}
        </ol>
      </CardBody>
    </Card>
  );
}
