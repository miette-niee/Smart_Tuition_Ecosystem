"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export function TextAnswerDetail({
  correctAnswerLabel,
  commonAnswer,
  responses,
}: {
  correctAnswerLabel: string | null;
  commonAnswer: { label: string; count: number } | null;
  responses: { studentId: string; name: string; answer: string; isCorrect: boolean | null }[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      {correctAnswerLabel !== null && (
        <p className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-secondary">
          <span className="font-medium text-primary">Correct answer:</span> {correctAnswerLabel}
        </p>
      )}

      {commonAnswer && (
        <p className="text-sm text-secondary">
          <span className="font-medium text-primary">Most common answer:</span> &ldquo;
          {commonAnswer.label}&rdquo; ({commonAnswer.count} students)
        </p>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-9 w-fit items-center gap-1.5 rounded-lg px-1 text-sm text-secondary hover:text-primary"
      >
        <ChevronDown
          className={cn("h-4 w-4 transition-transform", open && "rotate-180")}
          aria-hidden
        />
        {responses.length} submitted answer{responses.length === 1 ? "" : "s"}
      </button>

      {open && (
        <ul className="flex flex-col gap-1.5">
          {responses.map((response) => (
            <li
              key={response.studentId}
              className={cn(
                "rounded-lg border p-2 text-sm",
                response.isCorrect === true
                  ? "border-success/40 bg-success-surface"
                  : response.isCorrect === false
                    ? "border-error/40 bg-error-surface"
                    : "border-border bg-bg",
              )}
            >
              <span className="font-medium text-primary">{response.name}:</span>{" "}
              <span
                className={cn(
                  response.isCorrect === true
                    ? "text-success"
                    : response.isCorrect === false
                      ? "text-error"
                      : "text-secondary",
                )}
              >
                {response.answer || "—"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
