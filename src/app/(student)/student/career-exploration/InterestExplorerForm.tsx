"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { submitInterestResponses } from "@/services/actions/programmes";

const SCALE = [
  { value: 1, label: "Not really" },
  { value: 2, label: "A little" },
  { value: 3, label: "Somewhat" },
  { value: 4, label: "Quite a lot" },
  { value: 5, label: "Very much" },
];

export function InterestExplorerForm({
  questions,
}: {
  questions: { id: string; dimension: string; prompt: string }[];
}) {
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const responses = questions
    .filter((q) => answers[q.id])
    .map((q) => ({ questionId: q.id, dimension: q.dimension, value: answers[q.id] }));

  return (
    <ActionForm
      action={submitInterestResponses}
      submitLabel="See My Interest Profile"
      submitIcon={Check}
      errorTitle="Could not submit your answers"
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="responses" value={JSON.stringify(responses)} />
      {questions.map((question) => (
        <fieldset key={question.id} className="rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-medium text-primary">{question.prompt}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {SCALE.map((option) => (
              <label
                key={option.value}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-xs ${
                  answers[question.id] === option.value
                    ? "border-secondary bg-action/10 text-primary"
                    : "border-border text-secondary hover:border-secondary"
                }`}
              >
                <input
                  type="radio"
                  name={`q-${question.id}`}
                  className="sr-only"
                  checked={answers[question.id] === option.value}
                  onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: option.value }))}
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </ActionForm>
  );
}
