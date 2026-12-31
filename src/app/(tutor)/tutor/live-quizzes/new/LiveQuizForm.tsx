"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { InfoHint } from "@/components/ui/InfoHint";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { ActionForm } from "@/components/feature/ActionForm";
import { ClassOfferingChecklist, type ClassOfferingOption } from "@/components/feature/ClassOfferingChecklist";
import { QuizImportButton } from "@/components/feature/QuizImportButton";
import { createLiveQuiz, updateLiveQuiz } from "@/services/actions/liveQuiz";
import {
  distributeTotalMarks,
  formatSpeedTiers,
  parseSpeedTiers,
  sumResolvedPoints,
  MAX_OPTIONS,
  MIN_OPTIONS,
  type LiveQuizQuestion,
} from "@/services/liveQuiz";
import type { ImportedQuestion } from "@/services/quizImport";
import { cn } from "@/lib/cn";

function fromImportedLiveQuiz(imported: ImportedQuestion): LiveQuizQuestion | null {
  if (imported.type === "TEXT") return null;
  const id = crypto.randomUUID();
  if (imported.type === "SINGLE") {
    return { id, prompt: imported.prompt, options: imported.options, correctIndex: imported.correctIndex ?? 0 };
  }
  return {
    id,
    prompt: imported.prompt,
    options: imported.options,
    correctIndex: 0,
    multiSelect: true,
    correctIndexes: imported.correctIndices ?? [],
  };
}

function blankQuestion(id: string = crypto.randomUUID()): LiveQuizQuestion {
  return {
    id,
    prompt: "",
    options: ["", ""],
    correctIndex: 0,
  };
}

export function LiveQuizForm({
  classOptions,
  initialCourseOfferingId,
  returnTo,
  existing,
}: {
  classOptions: ClassOfferingOption[];
  initialCourseOfferingId?: string;
  returnTo: string;
  existing?: {
    id: string;
    title: string;
    instructions: string | null;
    questions: LiveQuizQuestion[];
    defaultTimeLimitSeconds: number;
    defaultPoints: number;
    totalMarks: number | null;
    quizTimeLimitMinutes: number | null;
    autoAdvance: boolean;
    randomizeQuestions: boolean;
    randomizeOptions: boolean;
  };
}) {
  const router = useRouter();
  const [questions, setQuestions] = useState<LiveQuizQuestion[]>(
    existing ? existing.questions : [blankQuestion("question-1")],
  );
  const [totalMarksText, setTotalMarksText] = useState(
    existing?.totalMarks ? String(existing.totalMarks) : "",
  );
  const totalMarks = totalMarksText.trim() ? Number(totalMarksText) : undefined;
  const autoShares = totalMarks ? distributeTotalMarks(totalMarks, questions.length) : null;
  const pointsAssigned = totalMarks ? sumResolvedPoints(questions, 0, totalMarks) : null;
  const overBudget = totalMarks !== undefined && pointsAssigned !== null && pointsAssigned > totalMarks;
  const [quizTimeLimitText, setQuizTimeLimitText] = useState(
    existing?.quizTimeLimitMinutes ? String(existing.quizTimeLimitMinutes) : "",
  );
  const [autoAdvance, setAutoAdvance] = useState(existing?.autoAdvance ?? true);
  const [randomizeQuestions, setRandomizeQuestions] = useState(existing?.randomizeQuestions ?? false);
  const [randomizeOptions, setRandomizeOptions] = useState(existing?.randomizeOptions ?? false);
  const [speedTierTexts, setSpeedTierTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, q.speedTiers ? formatSpeedTiers(q.speedTiers) : ""])),
  );
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(
    existing ? new Set(existing.questions.map((q) => q.id)) : new Set(),
  );
  const lockedClass = classOptions.find((c) => c.value === initialCourseOfferingId);
  const [selectedClasses, setSelectedClasses] = useState<string[]>(
    lockedClass ? [lockedClass.value] : [],
  );
  const toast = useToast();

  function handleImported(imported: ImportedQuestion[]) {
    if (imported.some((q) => q.type === "TEXT")) {
      toast(
        "Live Quiz doesn't support typed-answer questions — remove them from your file, or import into a regular Quiz instead.",
        "error",
      );
      return;
    }
    const mapped = imported.map(fromImportedLiveQuiz).filter((q): q is LiveQuizQuestion => q !== null);
    setQuestions(mapped);
    setCollapsedIds(new Set(mapped.map((q) => q.id)));
  }

  function update(index: number, patch: Partial<LiveQuizQuestion>) {
    setQuestions((current) =>
      current.map((question, i) => (i === index ? { ...question, ...patch } : question)),
    );
  }

  function updateSpeedTierText(index: number, id: string, text: string) {
    setSpeedTierTexts((current) => ({ ...current, [id]: text }));
    if (!text.trim()) {
      update(index, { speedTiers: undefined });
      return;
    }
    const parsed = parseSpeedTiers(text);
    if (parsed) update(index, { speedTiers: parsed });
  }

  function addQuestion() {
    const toCollapse = questions
      .filter((question) => question.prompt.trim().length > 0)
      .map((question) => question.id);
    if (toCollapse.length > 0) {
      setCollapsedIds((current) => new Set([...current, ...toCollapse]));
    }
    setQuestions((current) => [...current, blankQuestion()]);
  }

  function expandQuestion(id: string) {
    setCollapsedIds((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }

  function removeQuestion(id: string) {
    setQuestions((current) => current.filter((question) => question.id !== id));
    setCollapsedIds((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }

  const everyQuestionFilled = questions.every(
    (q) =>
      q.prompt.trim().length >= 3 &&
      q.options.every((o) => o.trim().length > 0) &&
      (!speedTierTexts[q.id]?.trim() || parseSpeedTiers(speedTierTexts[q.id]) !== null) &&
      (!q.challenging || (q.deductPoints ?? 0) > 0) &&
      (!q.multiSelect || (q.correctIndexes?.length ?? 0) > 0),
  );

  return (
    <ActionForm
      action={existing ? updateLiveQuiz : createLiveQuiz}
      submitLabel={existing ? "Save Changes" : "Create Live Quiz"}
      submitIcon={existing ? Save : Plus}
      submitVariant="success"
      errorTitle={existing ? "Could not save those changes" : "Could not create the live quiz"}
      onSuccess={() => router.push(returnTo)}
      requireDirty
      extraValid={everyQuestionFilled && !overBudget}
      footer={
        <Link href={returnTo}>
          <Button type="button" variant="ghostDanger">
            Cancel
          </Button>
        </Link>
      }
    >
      {({ fieldErrors }) => (
        <>
          <input type="hidden" name="questions" value={JSON.stringify(questions)} />
          <input type="hidden" name="totalMarks" value={totalMarksText} />
          <input type="hidden" name="quizTimeLimitMinutes" value={quizTimeLimitText} />
          <input type="hidden" name="autoAdvance" value={String(autoAdvance)} />
          <input type="hidden" name="randomizeQuestions" value={String(randomizeQuestions)} />
          <input type="hidden" name="randomizeOptions" value={String(randomizeOptions)} />
          {existing && <input type="hidden" name="id" value={existing.id} />}

          {existing ? null : (
            <ClassOfferingChecklist
              name="courseOfferingIds"
              options={classOptions}
              selected={selectedClasses}
              onChange={setSelectedClasses}
              error={fieldErrors?.courseOfferingIds}
            />
          )}
          <Input
            label="Title"
            name="title"
            required
            defaultValue={existing?.title}
            error={fieldErrors?.title}
          />
          <Textarea
            label="Instructions"
            name="instructions"
            rows={2}
            hint="Optional — read out before you start hosting."
            defaultValue={existing?.instructions ?? undefined}
            error={fieldErrors?.instructions}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Default Time Per Question (Seconds)"
              name="defaultTimeLimitSeconds"
              type="number"
              min={3}
              max={120}
              required
              defaultValue={existing?.defaultTimeLimitSeconds ?? 20}
              error={fieldErrors?.defaultTimeLimitSeconds}
              hint="Any question can override this below."
            />
            <Input
              label="Default Points for a Question"
              name="defaultPoints"
              type="number"
              min={1}
              max={5000}
              required
              defaultValue={existing?.defaultPoints ?? 1000}
              error={fieldErrors?.defaultPoints}
              hint="Full points for an instant correct answer."
              disabled={totalMarks !== undefined}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Input
              label="Total Marks (Optional)"
              type="number"
              min={1}
              max={100000}
              value={totalMarksText}
              onChange={(event) => setTotalMarksText(event.target.value)}
              error={fieldErrors?.totalMarks}
              hint="Splits evenly across your questions instead of using Default Points — e.g. 100 marks over 5 questions gives 20 each. Any question's Points Override still wins, but the total can't go over this."
            />
            {totalMarks !== undefined && pointsAssigned !== null && (
              <p className={cn("text-xs", overBudget ? "font-medium text-error" : "text-secondary")}>
                {pointsAssigned} / {totalMarks} points assigned
                {overBudget && " — reduce a Points Override below to fit."}
              </p>
            )}
          </div>

          <Input
            label="Quiz Time Limit (Minutes) (Optional)"
            type="number"
            min={1}
            max={180}
            value={quizTimeLimitText}
            onChange={(event) => setQuizTimeLimitText(event.target.value)}
            error={fieldErrors?.quizTimeLimitMinutes}
            hint="A hard cap on the whole hosted session, timed from Start — once it runs out the session ends automatically, wherever it is. Leave blank for no cap."
          />

          <label className="flex items-start gap-3 rounded-md border border-border px-3 py-2.5">
            <Switch checked={autoAdvance} onChange={setAutoAdvance} label="Auto Advance" />
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-primary">
                {autoAdvance ? "Auto Advance is on" : "Auto Advance is off"}
              </span>
              <span className="text-xs text-secondary">
                {autoAdvance
                  ? "The session drives itself — reveals the answer once time's up or everyone's answered, then moves on. No Reveal Answer or Next Question clicks needed."
                  : "You control every step yourself with Reveal Answer and Next Question buttons, same as before."}
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-md border border-border px-3 py-2.5">
            <Switch checked={randomizeQuestions} onChange={setRandomizeQuestions} label="Randomize Question Order" />
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-primary">
                {randomizeQuestions ? "Randomize Question Order is on" : "Randomize Question Order is off"}
              </span>
              <span className="text-xs text-secondary">
                {randomizeQuestions
                  ? "Each student gets their own shuffled order through the deck. Since students may be on different questions at once, your host screen shows round progress only, not question content."
                  : "Every student answers the deck's questions in the same fixed order, round by round."}
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-md border border-border px-3 py-2.5">
            <Switch checked={randomizeOptions} onChange={setRandomizeOptions} label="Randomize Answer Options" />
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-primary">
                {randomizeOptions ? "Randomize Answer Options is on" : "Randomize Answer Options is off"}
              </span>
              <span className="text-xs text-secondary">
                {randomizeOptions
                  ? "Each student sees a question's options in their own shuffled order — you (the host) always see them in the order you wrote them."
                  : "Every student sees a question's options in the same order you wrote them."}
              </span>
            </span>
          </label>

          <div className="mt-2 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
                Questions
                <InfoHint
                  label="How scoring works"
                  text="Same as Kahoot: a correct answer scores between half and full points depending on how fast it came in, right up to the time limit. A wrong answer or running out of time scores zero for that question — nothing ever goes negative."
                />
              </span>
              <QuizImportButton onImported={handleImported} />
            </div>

            {questions.map((question, questionIndex) =>
              collapsedIds.has(question.id) ? (
                <div key={question.id} className="relative">
                  <button
                    type="button"
                    onClick={() => expandQuestion(question.id)}
                    className="flex w-full flex-col gap-2 rounded-lg border border-border p-4 pr-12 text-left transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  >
                    <p className="text-sm font-medium text-primary">
                      {questionIndex + 1}. {question.prompt}
                    </p>
                    <ul className="flex flex-col gap-1 pl-1">
                      {question.options.map((option, optionIndex) => {
                        const isCorrect = question.multiSelect
                          ? (question.correctIndexes ?? []).includes(optionIndex)
                          : optionIndex === question.correctIndex;
                        return (
                          <li key={optionIndex} className="flex items-center gap-2 text-sm text-secondary">
                            <span
                              className={cn(
                                "h-3.5 w-3.5 shrink-0 border",
                                question.multiSelect ? "rounded-sm" : "rounded-full",
                                isCorrect ? "border-success bg-success" : "border-border",
                              )}
                              aria-hidden
                            />
                            {option || `Option ${optionIndex + 1}`}
                          </li>
                        );
                      })}
                    </ul>
                    <p className="text-xs text-secondary">
                      {question.timeLimitSeconds ? `${question.timeLimitSeconds}s` : "Default time"} ·{" "}
                      {question.points
                        ? `${question.points} pts`
                        : autoShares
                          ? `${autoShares[questionIndex]} pts (auto)`
                          : "Default points"}
                      {question.multiSelect && " · Multi-select"} — click to edit.
                    </p>
                  </button>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove question ${questionIndex + 1}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        removeQuestion(question.id);
                      }}
                      className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:text-error"
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </div>
              ) : (
                <div
                  key={question.id}
                  className="relative flex flex-col gap-4 rounded-lg border border-border p-4"
                >
                  {questions.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Delete question ${questionIndex + 1}`}
                      onClick={() => removeQuestion(question.id)}
                      className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:text-error"
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  )}

                  <Textarea
                    label={`Question ${questionIndex + 1}`}
                    required
                    value={question.prompt}
                    onChange={(event) => update(questionIndex, { prompt: event.target.value })}
                    rows={2}
                    className="w-full pr-10"
                  />

                  <label className="flex items-start gap-3 rounded-md border border-border px-3 py-2">
                    <Switch
                      checked={question.multiSelect ?? false}
                      onChange={(checked) =>
                        update(questionIndex, {
                          multiSelect: checked,
                          correctIndexes: checked ? [] : undefined,
                        })
                      }
                      label="Multiple Correct Answers"
                    />
                    <span className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium text-primary">Multiple Correct Answers</span>
                      <span className="text-xs text-secondary">
                        {question.multiSelect
                          ? "Students check every option they think applies — full credit only for checking exactly the right set, none more or fewer."
                          : "Students pick one option, same as usual."}
                      </span>
                    </span>
                  </label>

                  <div className="flex flex-col gap-2 rounded-lg bg-surface p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
                        Options
                        <InfoHint
                          label="How to mark the correct answer"
                          text={
                            question.multiSelect
                              ? "Check every option that's correct."
                              : "Click the circle beside the correct option."
                          }
                        />
                      </span>
                      {question.options.length < MAX_OPTIONS && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          icon={Plus}
                          onClick={() =>
                            update(questionIndex, { options: [...question.options, ""] })
                          }
                        >
                          Add Option
                        </Button>
                      )}
                    </div>
                    {question.options.map((option, optionIndex) => {
                      const isCorrect = question.multiSelect
                        ? (question.correctIndexes ?? []).includes(optionIndex)
                        : optionIndex === question.correctIndex;
                      const toggleCorrect = () => {
                        if (question.multiSelect) {
                          const current = question.correctIndexes ?? [];
                          update(questionIndex, {
                            correctIndexes: current.includes(optionIndex)
                              ? current.filter((i) => i !== optionIndex)
                              : [...current, optionIndex],
                          });
                        } else {
                          update(questionIndex, { correctIndex: optionIndex });
                        }
                      };
                      return (
                        <div
                          key={optionIndex}
                          className={cn(
                            "flex items-center gap-2 rounded-lg border p-2",
                            isCorrect ? "border-success bg-success-surface" : "border-transparent",
                          )}
                        >
                          <label
                            className="flex shrink-0 cursor-pointer items-center"
                            title={question.multiSelect ? "Mark as a correct answer" : "Mark as the correct answer"}
                          >
                            <input
                              type={question.multiSelect ? "checkbox" : "radio"}
                              name={question.multiSelect ? undefined : `correct-${question.id}`}
                              checked={isCorrect}
                              onChange={toggleCorrect}
                              aria-label={`Mark option ${optionIndex + 1} correct`}
                              className="h-4 w-4 shrink-0 accent-[var(--color-success)]"
                            />
                          </label>
                          <input
                            value={option}
                            aria-label={`Option ${optionIndex + 1}`}
                            onChange={(event) =>
                              update(questionIndex, {
                                options: question.options.map((value, i) =>
                                  i === optionIndex ? event.target.value : value,
                                ),
                              })
                            }
                            className="h-11 w-full rounded-lg border border-border bg-field px-3 text-sm text-primary placeholder:text-secondary"
                          />
                          {question.options.length > MIN_OPTIONS && (
                            <button
                              type="button"
                              aria-label={`Remove option ${optionIndex + 1}`}
                              onClick={() =>
                                update(questionIndex, {
                                  options: question.options.filter((_, i) => i !== optionIndex),
                                  correctIndex:
                                    question.correctIndex >= optionIndex
                                      ? Math.max(0, question.correctIndex - 1)
                                      : question.correctIndex,
                                  correctIndexes: (question.correctIndexes ?? [])
                                    .filter((i) => i !== optionIndex)
                                    .map((i) => (i > optionIndex ? i - 1 : i)),
                                })
                              }
                              className="rounded-md p-2 text-secondary hover:bg-surface hover:text-error"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <Textarea
                    label="Answer Explanation (Optional)"
                    rows={2}
                    value={question.explanation ?? ""}
                    onChange={(event) =>
                      update(questionIndex, { explanation: event.target.value || undefined })
                    }
                    hint="Shown once the answer's revealed — always to you, and to a student who got it wrong instead of the generic 'not quite' message."
                  />

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Time Limit Override (Seconds)"
                      type="number"
                      min={3}
                      max={120}
                      value={question.timeLimitSeconds ?? ""}
                      hint="Leave blank to use the default above."
                      onChange={(event) =>
                        update(questionIndex, {
                          timeLimitSeconds:
                            event.target.value === "" ? undefined : Number(event.target.value),
                        })
                      }
                    />
                    <Input
                      label="Points Override"
                      type="number"
                      min={1}
                      max={5000}
                      value={question.points ?? ""}
                      hint={
                        autoShares
                          ? `Leave blank for its automatic share: ${autoShares[questionIndex]}.`
                          : "Leave blank to use the default above."
                      }
                      onChange={(event) =>
                        update(questionIndex, {
                          points: event.target.value === "" ? undefined : Number(event.target.value),
                        })
                      }
                    />
                  </div>

                  <Input
                    label="Speed Bonus Tiers (Optional)"
                    value={speedTierTexts[question.id] ?? ""}
                    onChange={(event) => updateSpeedTierText(questionIndex, question.id, event.target.value)}
                    error={
                      speedTierTexts[question.id]?.trim() && !parseSpeedTiers(speedTierTexts[question.id])
                        ? "Format: 3=5, 5=3, 10=1 — seconds and points must be positive numbers."
                        : undefined
                    }
                    hint="Answer within N seconds, earn that many points — e.g. 3=5, 5=3, 10=1. Replaces the usual Points Override/decay scoring for this question when set."
                  />

                  <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
                    <label className="flex items-start gap-3">
                      <Switch
                        checked={question.challenging ?? false}
                        onChange={(checked) => update(questionIndex, { challenging: checked })}
                        label="Challenging"
                      />
                      <span className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium text-primary">Challenging</span>
                        <span className="text-xs text-secondary">
                          A wrong answer deducts points instead of just scoring zero.
                        </span>
                      </span>
                    </label>
                    {question.challenging && (
                      <Input
                        label="Deduct Marks"
                        type="number"
                        min={1}
                        max={5000}
                        value={question.deductPoints ?? ""}
                        onChange={(event) =>
                          update(questionIndex, {
                            deductPoints: event.target.value === "" ? undefined : Number(event.target.value),
                          })
                        }
                        hint="Points lost for an actual wrong answer on this question — a timeout never deducts."
                      />
                    )}
                  </div>
                </div>
              ),
            )}

            <Button type="button" variant="secondary" icon={Plus} className="w-full" onClick={addQuestion}>
              Add Question
            </Button>
          </div>
        </>
      )}
    </ActionForm>
  );
}
