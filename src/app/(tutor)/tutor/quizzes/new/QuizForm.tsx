"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DateTimePicker } from "@/components/ui/DateTimePicker";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/DatePicker";
import { InfoHint } from "@/components/ui/InfoHint";
import { StepForm, type FormStep } from "@/components/feature/StepForm";
import {
  ClassOfferingChecklist,
  type ClassOfferingOption,
} from "@/components/feature/ClassOfferingChecklist";
import { QuizImportButton } from "@/components/feature/QuizImportButton";
import { createQuiz, updateQuiz } from "@/services/actions/coursework";
import { toDateInputValue, toDatetimeLocalValue } from "@/lib/format";
import {
  QUESTION_TYPE_OPTIONS,
  type QuizQuestion,
  type QuizQuestionType,
} from "@/services/quiz";
import type { ImportedQuestion } from "@/services/quizImport";
import { cn } from "@/lib/cn";

const MAX_OPTIONS = 6;
const MIN_OPTIONS = 2;
const MIN_PROMPT_LENGTH = 3;

function fromImportedQuiz(imported: ImportedQuestion): QuizQuestion {
  const id = crypto.randomUUID();
  switch (imported.type) {
    case "TEXT":
      return { id, type: "TEXT", prompt: imported.prompt, correctAnswer: imported.correctAnswer ?? "" };
    case "SINGLE":
      return { id, type: "SINGLE", prompt: imported.prompt, options: imported.options, correctIndex: imported.correctIndex ?? 0 };
    case "MULTI":
      return {
        id,
        type: "MULTISELECT",
        prompt: imported.prompt,
        options: imported.options,
        correctIndices: imported.correctIndices ?? [],
      };
  }
}

function blankQuestion(): QuizQuestion {
  return {
    id: crypto.randomUUID(),
    type: "SINGLE",
    prompt: "",
    options: ["", ""],
    correctIndex: 0,
  };
}

function withType(question: QuizQuestion, type: QuizQuestionType): QuizQuestion {
  const base = { id: question.id, type, prompt: question.prompt };
  switch (type) {
    case "SINGLE":
      return { ...base, options: ["", ""], correctIndex: 0 };
    case "MULTISELECT":
      return { ...base, options: ["", ""], correctIndices: [] };
    case "TEXT":
      return { ...base, correctAnswer: "" };
    case "TEXTAREA":
      return { ...base };
    case "NUMBER":
      return { ...base, correctValue: undefined };
  }
}

function hasOptions(question: QuizQuestion) {
  return question.type === "SINGLE" || question.type === "MULTISELECT";
}

function RemoveQuestionButton({
  index,
  label,
  onRemove,
}: {
  index: number;
  label: string;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`${label} question ${index + 1}`}
      onClick={onRemove}
      className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:text-error"
    >
      <X className="h-4 w-4" aria-hidden />
    </button>
  );
}

function AnswerPreview({ question }: { question: QuizQuestion }) {
  if (hasOptions(question)) {
    return (
      <ul className="flex flex-col gap-1 pl-1">
        {(question.options ?? []).map((option, optionIndex) => (
          <li key={optionIndex} className="flex items-center gap-2 text-sm text-secondary">
            <span
              className={cn(
                "h-3.5 w-3.5 shrink-0 border border-border",
                question.type === "MULTISELECT" ? "rounded" : "rounded-full",
              )}
              aria-hidden
            />
            {option || `Option ${optionIndex + 1}`}
          </li>
        ))}
      </ul>
    );
  }

  const box = "flex items-center rounded-lg border border-border bg-surface px-3 text-sm text-secondary";
  switch (question.type) {
    case "TEXT":
      return <div className={cn(box, "h-9 w-full")} aria-hidden>{question.correctAnswer}</div>;
    case "TEXTAREA":
      return <div className={cn(box, "h-16 w-full items-start py-2")} aria-hidden>{question.correctAnswer}</div>;
    case "NUMBER":
      return <div className={cn(box, "h-9 w-32")} aria-hidden>{question.correctValue}</div>;
  }
}

function QuestionPreview({
  question,
  index,
  onExpand,
  onRemove,
}: {
  question: QuizQuestion;
  index: number;
  onExpand: () => void;
  onRemove?: () => void;
}) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onExpand}
        className="flex w-full flex-col gap-2 rounded-lg border border-border p-4 pr-12 text-left transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
      >
        <p className="text-sm font-medium text-primary">
          {index + 1}. {question.prompt}
          {question.required !== false && <span className="ml-1 text-error">*</span>}
        </p>
        <AnswerPreview question={question} />
        <p className="text-xs text-secondary">Preview — click to edit.</p>
      </button>
      {onRemove && <RemoveQuestionButton index={index} label="Remove" onRemove={onRemove} />}
    </div>
  );
}

function OptionRow({
  question,
  optionIndex,
  onChange,
  removable,
}: {
  question: QuizQuestion;
  optionIndex: number;
  onChange: (patch: Partial<QuizQuestion>) => void;
  removable: boolean;
}) {
  const options = question.options ?? [];
  const isMulti = question.type === "MULTISELECT";
  const correctIndices = question.correctIndices ?? [];
  const isChecked = isMulti
    ? correctIndices.includes(optionIndex)
    : question.correctIndex === optionIndex;

  function toggleCorrect() {
    if (!isMulti) {
      onChange({ correctIndex: optionIndex });
      return;
    }
    onChange({
      correctIndices: correctIndices.includes(optionIndex)
        ? correctIndices.filter((index) => index !== optionIndex)
        : [...correctIndices, optionIndex],
    });
  }

  function removeOption() {
    onChange({
      options: options.filter((_, index) => index !== optionIndex),
      correctIndex:
        !isMulti && question.correctIndex !== undefined && question.correctIndex >= optionIndex
          ? Math.max(0, question.correctIndex - 1)
          : question.correctIndex,
      correctIndices: isMulti
        ? correctIndices
            .filter((index) => index !== optionIndex)
            .map((index) => (index > optionIndex ? index - 1 : index))
        : question.correctIndices,
    });
  }

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border p-2",
        isChecked ? "border-success bg-success-surface" : "border-transparent",
      )}
    >
      <label
        className="flex shrink-0 cursor-pointer items-center"
        title={isMulti ? "Mark as a correct answer" : "Mark as the correct answer"}
      >
        <input
          type={isMulti ? "checkbox" : "radio"}
          name={`correct-${question.id}`}
          checked={isChecked}
          onChange={toggleCorrect}
          aria-label={`Mark option ${optionIndex + 1} correct`}
          className="h-4 w-4 shrink-0 accent-[var(--color-success)]"
        />
      </label>
      <input
        value={options[optionIndex]}
        placeholder={`Option ${optionIndex + 1}`}
        onChange={(event) =>
          onChange({
            options: options.map((value, index) =>
              index === optionIndex ? event.target.value : value,
            ),
          })
        }
        className="h-11 w-full rounded-lg border border-border bg-field px-3 text-sm text-primary placeholder:text-secondary"
      />
      {removable && (
        <button
          type="button"
          aria-label={`Remove option ${optionIndex + 1}`}
          onClick={removeOption}
          className="rounded-md p-2 text-secondary hover:bg-surface hover:text-error"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

function OptionsEditor({
  question,
  onChange,
}: {
  question: QuizQuestion;
  onChange: (patch: Partial<QuizQuestion>) => void;
}) {
  const options = question.options ?? [];

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-surface p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
          Options
          <InfoHint
            label="How to mark the correct answer"
            text="Click on an option or multiple options as Correct answer"
          />
        </span>
        {options.length < MAX_OPTIONS && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={Plus}
            onClick={() => onChange({ options: [...options, ""] })}
          >
            Add Option
          </Button>
        )}
      </div>
      {options.map((_, optionIndex) => (
        <OptionRow
          key={optionIndex}
          question={question}
          optionIndex={optionIndex}
          onChange={onChange}
          removable={options.length > MIN_OPTIONS}
        />
      ))}
    </div>
  );
}

function WrittenAnswerEditor({
  question,
  onChange,
}: {
  question: QuizQuestion;
  onChange: (patch: Partial<QuizQuestion>) => void;
}) {
  const numeric = (value: string) => (value === "" ? undefined : Number(value));

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-surface p-3">
      {question.type === "TEXT" && (
        <Input
          label="Correct Answer (Optional — Leave Blank for the Tutor to Read and Grade Manually)"
          value={question.correctAnswer ?? ""}
          onChange={(event) => onChange({ correctAnswer: event.target.value })}
        />
      )}

      {question.type === "NUMBER" && (
        <Input
          label="Correct Value (Optional)"
          type="number"
          value={question.correctValue ?? ""}
          onChange={(event) => onChange({ correctValue: numeric(event.target.value) })}
        />
      )}

      {(question.type === "TEXT" || question.type === "TEXTAREA") && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Minimum Characters (Optional)"
            type="number"
            value={question.minLength ?? ""}
            onChange={(event) => onChange({ minLength: numeric(event.target.value) })}
          />
          <Input
            label="Maximum Characters (Optional)"
            type="number"
            value={question.maxLength ?? ""}
            onChange={(event) => onChange({ maxLength: numeric(event.target.value) })}
          />
        </div>
      )}
    </div>
  );
}

function QuizToggle({
  name,
  label,
  defaultChecked,
  hintLabel,
  hintText,
}: {
  name: string;
  label: string;
  defaultChecked?: boolean;
  hintLabel: string;
  hintText: string;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-primary">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
      />
      {label}
      <InfoHint label={hintLabel} text={hintText} />
    </label>
  );
}

function QuestionEditor({
  question,
  index,
  onChange,
  onRemove,
}: {
  question: QuizQuestion;
  index: number;
  onChange: (patch: Partial<QuizQuestion>) => void;
  onRemove?: () => void;
}) {
  const written =
    question.type === "TEXT" || question.type === "TEXTAREA" || question.type === "NUMBER";

  return (
    <div className="relative flex flex-col gap-4 rounded-lg border border-border p-4">
      {onRemove && <RemoveQuestionButton index={index} label="Delete" onRemove={onRemove} />}

      <Textarea
        label={`Question ${index + 1}`}
        required={question.required !== false}
        value={question.prompt}
        onChange={(event) => onChange({ prompt: event.target.value })}
        rows={2}
        className="w-full pr-10"
      />

      <Select
        label="Type"
        value={question.type}
        options={QUESTION_TYPE_OPTIONS}
        onChange={(event) => onChange(withType(question, event.target.value as QuizQuestionType))}
        className="w-56"
      />

      <label className="flex items-center gap-2 text-sm text-primary">
        <input
          type="checkbox"
          checked={question.required !== false}
          onChange={(event) => onChange({ required: event.target.checked })}
          className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
        />
        Required
        <InfoHint
          label="What marking a question required does"
          text="Students must answer this before submitting."
        />
      </label>

      {hasOptions(question) && <OptionsEditor question={question} onChange={onChange} />}
      {written && <WrittenAnswerEditor question={question} onChange={onChange} />}
    </div>
  );
}

export function QuizForm({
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
    questions: QuizQuestion[];
    dueDate: Date | null;
    postAt: Date | null;
    closesAt: Date | null;
    showResultsToStudent: boolean;
    showRankingToStudent: boolean;
    allowRetake: boolean;
    randomizeQuestions: boolean;
  };
}) {
  const router = useRouter();
  const [questions, setQuestions] = useState<QuizQuestion[]>(
    existing ? existing.questions : [blankQuestion()],
  );
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(
    existing ? new Set(existing.questions.map((question) => question.id)) : new Set(),
  );
  const lockedClass = classOptions.find((option) => option.value === initialCourseOfferingId);
  const [selectedClasses, setSelectedClasses] = useState<string[]>(
    lockedClass ? [lockedClass.value] : [],
  );

  function update(index: number, patch: Partial<QuizQuestion>) {
    setQuestions((current) =>
      current.map((question, i) => (i === index ? { ...question, ...patch } : question)),
    );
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

  function handleImported(imported: ImportedQuestion[]) {
    const mapped = imported.map(fromImportedQuiz);
    setQuestions(mapped);
    setCollapsedIds(new Set(mapped.map((question) => question.id)));
  }

  const shareAcrossClasses: FormStep = {
    id: "classes",
    title: "Share Across Classes",
    description: "Pick every class that should get this quiz.",
    fields: ["courseOfferingIds"],
    requiredFields: { courseOfferingIds: "at least one class" },
    render: ({ fieldErrors }) => (
      <ClassOfferingChecklist
        name="courseOfferingIds"
        options={classOptions}
        selected={selectedClasses}
        onChange={setSelectedClasses}
        error={fieldErrors?.courseOfferingIds}
      />
    ),
  };

  const quizDetails: FormStep = {
    id: "details",
    title: "Quiz Details",
    description: "What students see before they start.",
    fields: ["title", "instructions"],
    requiredFields: { title: "a title" },
    render: ({ fieldErrors }) => (
      <>
        {existing && <input type="hidden" name="id" value={existing.id} />}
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
          hint="Optional."
          defaultValue={existing?.instructions ?? undefined}
          error={fieldErrors?.instructions}
        />
      </>
    ),
  };

  const quizSettings: FormStep = {
    id: "settings",
    title: "Quiz Settings",
    description: "When it opens and closes, and what students see afterwards.",
    fields: [
      "dueDate",
      "postAt",
      "closesAt",
      "showResultsToStudent",
      "showRankingToStudent",
      "allowRetake",
      "randomizeQuestions",
    ],
    render: ({ fieldErrors }) => (
      <>
        <DatePicker
          label="Due Date"
          name="dueDate"
          hint="Optional — leave blank if this quiz has no due date."
          defaultValue={existing?.dueDate ? toDateInputValue(existing.dueDate) : undefined}
          error={fieldErrors?.dueDate}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <DateTimePicker
            label="Post at"
            name="postAt"
            defaultValue={existing ? toDatetimeLocalValue(existing.postAt) : undefined}
            hint="Leave blank to make it visible right away."
          />
          <DateTimePicker
            label="Closes at"
            name="closesAt"
            defaultValue={existing ? toDatetimeLocalValue(existing.closesAt) : undefined}
            hint="Leave blank to keep accepting submissions."
          />
        </div>

        <div className="flex flex-col gap-2.5">
          <QuizToggle
            name="showResultsToStudent"
            label="Show results after submitting"
            defaultChecked={existing ? existing.showResultsToStudent : true}
            hintLabel="What showing results does"
            hintText="Each student sees their score and which answers were right or wrong immediately after they submit, instead of waiting for you to release it."
          />
          <QuizToggle
            name="showRankingToStudent"
            label="Show ranking"
            defaultChecked={existing?.showRankingToStudent}
            hintLabel="What showing ranking does"
            hintText="Each student also sees where they placed among their classmates, once results are shown. Has no effect if results aren't shown."
          />
          <QuizToggle
            name="allowRetake"
            label="Allow retakes"
            defaultChecked={existing?.allowRetake}
            hintLabel="What allowing retakes does"
            hintText="A student can attempt this quiz again — their new submission replaces the old one, including its score."
          />
          <QuizToggle
            name="randomizeQuestions"
            label="Randomize question order"
            defaultChecked={existing?.randomizeQuestions}
            hintLabel="What randomizing question order does"
            hintText="Each student sees the questions in their own shuffled order rather than the order you wrote them in — makes it harder to read answers off a classmate's screen."
          />
        </div>
      </>
    ),
  };

  const everyQuestionFilled = questions.every(
    (question) => question.prompt.trim().length >= MIN_PROMPT_LENGTH,
  );

  const createQuestions: FormStep = {
    id: "questions",
    title: `Create Questions (${questions.length})`,
    description: "Write each question, then mark its correct answer.",
    fields: ["questions"],
    valid: everyQuestionFilled,
    render: () => (
      <>
        <input type="hidden" name="questions" value={JSON.stringify(questions)} />

        <div className="flex flex-wrap items-center justify-end gap-3">
          <QuizImportButton onImported={handleImported} />
        </div>

        {questions.map((question, index) => {
          const onRemove = questions.length > 1 ? () => removeQuestion(question.id) : undefined;
          return collapsedIds.has(question.id) ? (
            <QuestionPreview
              key={question.id}
              question={question}
              index={index}
              onExpand={() => expandQuestion(question.id)}
              onRemove={onRemove}
            />
          ) : (
            <QuestionEditor
              key={question.id}
              question={question}
              index={index}
              onChange={(patch) => update(index, patch)}
              onRemove={onRemove}
            />
          );
        })}

        <Button
          type="button"
          variant="secondary"
          icon={Plus}
          className="w-full"
          onClick={addQuestion}
        >
          Add Question
        </Button>
      </>
    ),
  };

  const steps = existing
    ? [quizDetails, quizSettings, createQuestions]
    : [shareAcrossClasses, quizDetails, quizSettings, createQuestions];

  return (
    <StepForm
      action={existing ? updateQuiz : createQuiz}
      steps={steps}
      submitLabel={existing ? "Save Changes" : "Create Quiz"}
      submitIcon={existing ? Save : Plus}
      submitVariant="success"
      title={existing ? "Could not save those changes" : "Could not create the quiz"}
      hideErrorBanner
      onSuccess={() => router.push(returnTo)}
      requireDirty
      onCancel={
        <Link href={returnTo}>
          <Button type="button" variant="ghostDanger">
            Cancel
          </Button>
        </Link>
      }
    />
  );
}
