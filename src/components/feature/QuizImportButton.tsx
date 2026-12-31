"use client";

import { useRef, useState, useTransition } from "react";
import { HelpCircle, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { importQuizQuestions, type QuizImportResult } from "@/services/actions/quizImport";
import type { ImportedQuestion } from "@/services/quizImport";

const MAX_ERRORS_SHOWN = 5;

function errorToastMessage(result: Extract<QuizImportResult, { ok: false }>): string {
  if (!result.rowErrors || result.rowErrors.length === 0) return result.error;
  const shown = result.rowErrors.slice(0, MAX_ERRORS_SHOWN).join(" · ");
  const remaining = result.rowErrors.length - MAX_ERRORS_SHOWN;
  return remaining > 0 ? `${shown} · +${remaining} more` : shown;
}

export function QuizImportButton({ onImported }: { onImported: (questions: ImportedQuestion[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [key, setKey] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);
  const toast = useToast();

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setKey((k) => k + 1);
    if (!file) return;

    const formData = new FormData();
    formData.set("file", file);
    startTransition(async () => {
      const result = await importQuizQuestions(formData);
      if (!result.ok) {
        toast(errorToastMessage(result), "error");
        return;
      }
      onImported(result.questions);
      toast(
        `Imported ${result.questions.length} question${result.questions.length === 1 ? "" : "s"} — review them below before saving.`,
        "success",
      );
    });
  }

  return (
    <div className="flex items-center gap-2">
      <input
        key={key}
        ref={inputRef}
        type="file"
        accept=".xlsx,.csv"
        onChange={handleFileChange}
        className="hidden"
      />
      <Button type="button" variant="secondary" icon={HelpCircle} onClick={() => setGuideOpen(true)}>
        What Format?
      </Button>
      <Button
        type="button"
        variant="secondary"
        icon={Upload}
        loading={isPending}
        onClick={() => inputRef.current?.click()}
      >
        Upload Excel/CSV
      </Button>

      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Excel/CSV Import Format"
        description="One question per block, column A only unless noted. A blank row separates each question."
        className="sm:max-w-lg"
      >
        <div className="flex flex-col gap-5 text-sm">
          <ol className="list-decimal space-y-1 pl-4 text-secondary">
            <li>Row 1 of a block is the question.</li>
            <li>Each option goes on its own row below it — skip this entirely for a typed-answer question.</li>
            <li>
              The next row starting with <span className="font-medium text-primary">Ans</span> (or{" "}
              <span className="font-medium text-primary">Answer</span>, any case) ends the options. Column B on that
              row holds the answer.
            </li>
            <li>Leave one blank row, then the next question starts the same way.</li>
          </ol>

          <div>
            <p className="mb-1.5 font-medium text-primary">Example — single choice</p>
            <SampleTable
              rows={[
                ["What is the capital of France?", ""],
                ["Paris", ""],
                ["London", ""],
                ["Berlin", ""],
                ["Ans", "A2"],
              ]}
            />
            <p className="mt-1 text-xs text-secondary">
              &quot;A2&quot; points at row 2 (Paris) — that option is correct. Several comma-separated references
              (e.g. &quot;A2, A4&quot;) mark more than one option correct instead.
            </p>
          </div>

          <div>
            <p className="mb-1.5 font-medium text-primary">Example — typed answer</p>
            <SampleTable
              rows={[
                ["What does NaCl stand for?", ""],
                ["Ans", "Sodium Chloride"],
              ]}
            />
            <p className="mt-1 text-xs text-secondary">
              No option rows above &quot;Ans&quot; means the student types their own answer, graded against column
              B (case-insensitive, trimmed).
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function SampleTable({ rows }: { rows: [string, string][] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-border bg-surface">
            <th className="w-8 px-2 py-1 text-left font-medium text-secondary"></th>
            <th className="px-2 py-1 text-left font-medium text-secondary">A</th>
            <th className="px-2 py-1 text-left font-medium text-secondary">B</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b], i) => (
            <tr key={i} className="border-b border-border last:border-b-0">
              <td className="px-2 py-1 text-secondary">{i + 1}</td>
              <td className="px-2 py-1 text-primary">{a}</td>
              <td className="px-2 py-1 text-primary">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
