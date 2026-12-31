"use client";

import { Clock, GraduationCap } from "lucide-react";
import { MetaItem } from "@/components/ui/MetaItem";
import { InfoHint } from "@/components/ui/InfoHint";
import { cn } from "@/lib/cn";

export interface ClassOfferingOption {
  value: string;
  name: string;
  time: string;
  gradeLevel: string;
  subjectId: string;
  gradeLevelId: string;
}

export function ClassOfferingChecklist({
  name,
  options,
  selected,
  onChange,
  error,
}: {
  name: string;
  options: ClassOfferingOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  error?: string;
}) {
  const activeOption = options.find((option) => option.value === selected[0]);
  const activeSubjectId = activeOption?.subjectId;
  const activeGradeLevelId = activeOption?.gradeLevelId;

  function toggle(option: ClassOfferingOption) {
    onChange(
      selected.includes(option.value)
        ? selected.filter((value) => value !== option.value)
        : [...selected, option.value],
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
        Share Across<span className="text-error"> *</span>
        <InfoHint
          label="What Share Across does"
          text="Tick more than one of your own classes to post this to all of them at once — limited to classes of the same subject and Standard."
        />
      </span>
      {error && <p className="text-xs text-error">{error}</p>}
      <ul className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const isChecked = selected.includes(option.value);
          const disabled =
            !isChecked &&
            activeSubjectId !== undefined &&
            (option.subjectId !== activeSubjectId || option.gradeLevelId !== activeGradeLevelId);
          return (
            <li key={option.value}>
              <label
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-lg border p-3 text-sm transition",
                  disabled
                    ? "cursor-not-allowed border-border text-secondary opacity-50"
                    : isChecked
                      ? "border-secondary bg-surface text-primary"
                      : "cursor-pointer border-border text-primary hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                )}
              >
                <input
                  type="checkbox"
                  name={name}
                  value={option.value}
                  checked={isChecked}
                  disabled={disabled}
                  onChange={() => toggle(option)}
                  className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
                />
                <span className="flex flex-1 flex-col gap-0.5">
                  <span>{option.name}</span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                    <MetaItem icon={Clock}>{option.time}</MetaItem>
                    <MetaItem icon={GraduationCap}>{option.gradeLevel}</MetaItem>
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
