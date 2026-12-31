"use client";

import Image from "next/image";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { programmeContentField } from "@/services/programmes";
import type { QuizQuestion } from "@/services/quiz";

const MIN_OPTIONS = 2;

export interface EditableQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  imageUrl?: string;
}

export function toEditableQuestions(questions: QuizQuestion[]): EditableQuestion[] {
  return questions.map((question) => ({
    id: question.id,
    prompt: question.prompt,
    options: question.options ?? ["", ""],
    correctIndex: question.correctIndex ?? 0,
    imageUrl: question.imageUrl,
  }));
}

export function isQuestionComplete(question: EditableQuestion): boolean {
  return (
    question.prompt.trim().length > 0 &&
    question.options.length >= MIN_OPTIONS &&
    question.options.every((option) => option.trim().length > 0) &&
    question.correctIndex < question.options.length
  );
}

function blankQuestion(): EditableQuestion {
  return { id: crypto.randomUUID(), prompt: "", options: ["", ""], correctIndex: 0 };
}

function QuestionCard({
  question,
  index,
  onChange,
  onRemove,
}: {
  question: EditableQuestion;
  index: number;
  onChange: (next: EditableQuestion) => void;
  onRemove: () => void;
}) {
  const setOption = (optionIndex: number, value: string) =>
    onChange({
      ...question,
      options: question.options.map((option, i) => (i === optionIndex ? value : option)),
    });

  const removeOption = (optionIndex: number) => {
    if (question.options.length <= MIN_OPTIONS) return;
    const options = question.options.filter((_, i) => i !== optionIndex);
    const correctIndex =
      question.correctIndex === optionIndex
        ? 0
        : question.correctIndex > optionIndex
          ? question.correctIndex - 1
          : question.correctIndex;
    onChange({ ...question, options, correctIndex });
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-primary">Question {index + 1}</p>
        <Button type="button" variant="secondary" size="sm" icon={Trash2} onClick={onRemove}>
          Remove
        </Button>
      </div>

      <Textarea
        label="Prompt"
        value={question.prompt}
        onChange={(event) => onChange({ ...question, prompt: event.target.value })}
      />

      {question.imageUrl && (
        <Image
          src={question.imageUrl}
          alt={`Question ${index + 1}`}
          width={160}
          height={160}
          className="h-40 w-auto rounded-lg border border-border object-contain"
          unoptimized
        />
      )}

      <Input
        label={question.imageUrl ? "Replace image" : "Image"}
        type="file"
        accept="image/*"
        name={programmeContentField.questionImage(question.id)}
      />

      <div className="flex flex-col gap-2">
        <p className="text-sm text-secondary">Options, and which one is correct</p>
        {question.options.map((option, optionIndex) => (
          <div key={optionIndex} className="flex items-center gap-2">
            <input
              type="radio"
              name={`correct-${question.id}`}
              checked={question.correctIndex === optionIndex}
              onChange={() => onChange({ ...question, correctIndex: optionIndex })}
              aria-label={`Option ${optionIndex + 1} is the correct answer`}
              className="h-4 w-4 shrink-0"
            />
            <input
              value={option}
              onChange={(event) => setOption(optionIndex, event.target.value)}
              aria-label={`Option ${optionIndex + 1}`}
              className="min-h-11 w-full rounded-lg border border-border bg-field px-3 text-sm text-primary"
            />
            {question.options.length > MIN_OPTIONS && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={Trash2}
                onClick={() => removeOption(optionIndex)}
              >
                Delete
              </Button>
            )}
          </div>
        ))}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={Plus}
          onClick={() => onChange({ ...question, options: [...question.options, ""] })}
        >
          Add Option
        </Button>
      </div>
    </div>
  );
}

export function QuizQuestionsEditor({
  quizId,
  questions,
  onChange,
  error,
}: {
  quizId: string;
  questions: EditableQuestion[];
  onChange: (next: EditableQuestion[]) => void;
  error?: string;
}) {
  const replace = (index: number, next: EditableQuestion) =>
    onChange(questions.map((question, i) => (i === index ? next : question)));

  return (
    <div className="flex flex-col gap-4">
      <input
        type="hidden"
        name={programmeContentField.quizQuestions(quizId)}
        value={JSON.stringify(questions)}
      />

      {error && <p className="text-sm text-error">{error}</p>}

      {questions.map((question, index) => (
        <QuestionCard
          key={question.id}
          question={question}
          index={index}
          onChange={(next) => replace(index, next)}
          onRemove={() => onChange(questions.filter((item) => item.id !== question.id))}
        />
      ))}

      <Button
        type="button"
        variant="secondary"
        icon={Plus}
        onClick={() => onChange([...questions, blankQuestion()])}
      >
        Add Question
      </Button>
    </div>
  );
}
