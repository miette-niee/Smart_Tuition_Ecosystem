"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/cn";
import {
  STEP_CARD_BODY_CLASSES,
  STEP_CARD_CLASSES,
  STEP_LAYOUT_CLASSES,
  STEP_NAV_CLASSES,
  STEP_PANEL_CLASSES,
} from "@/components/feature/StepRail";
import { computeRequiredFieldErrors } from "@/models/validation/client";
import { fieldErrorsOf, useActionResult } from "@/lib/useActionResult";
import type { ActionResult } from "@/services/actions/result";

export interface FormStep {
  id: string;
  title: string;
  description?: string;
  fields: string[];
  requiredFields?: Record<string, string>;
  valid?: boolean;
  render: (args: {
    fieldErrors: Record<string, string> | undefined;
  }) => React.ReactNode;
}

type Action = (
  prev: ActionResult | null,
  formData: FormData,
) => Promise<ActionResult>;

export function StepForm({
  action,
  steps,
  submitLabel,
  submitVariant = "primary",
  submitIcon,
  title,
  description,
  onCancel,
  onSuccess,
  requireDirty = false,
  hideErrorBanner = false,
}: {
  action: Action;
  steps: FormStep[];
  submitLabel: string;
  submitVariant?: ButtonProps["variant"];
  submitIcon?: ButtonProps["icon"];
  title: string;
  description?: string;
  onCancel?: React.ReactNode;
  onSuccess?: () => void;
  requireDirty?: boolean;
  hideErrorBanner?: boolean;
}) {
  const [current, setCurrent] = useState(0);
  const [visited, setVisited] = useState<Set<number>>(new Set([0]));
  const goTo = (index: number) => {
    setCurrent(index);
    setVisited((prev) => (prev.has(index) ? prev : new Set(prev).add(index)));
  };
  const [dismissed, setDismissed] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const allRequiredFields = useMemo(
    () => Object.assign({}, ...steps.map((step) => step.requiredFields ?? {})),
    [steps],
  ) as Record<string, string>;
  const hasRequiredFields = Object.keys(allRequiredFields).length > 0;

  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const revalidate = () => {
    if (!formRef.current || !hasRequiredFields) return;
    setClientErrors(
      computeRequiredFieldErrors(formRef.current, allRequiredFields),
    );
  };
  useEffect(revalidate, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [touchedFields, setTouchedFields] = useState<Set<string>>(new Set());
  const touch = (name: string | undefined) => {
    if (!name || touchedFields.has(name)) return;
    setTouchedFields((current) => new Set(current).add(name));
  };
  const visibleClientErrors = Object.fromEntries(
    Object.entries(clientErrors).filter(([name]) => touchedFields.has(name)),
  );

  const stepIsValid = (index: number) => {
    const { requiredFields: required, valid } = steps[index];
    if (valid === false) return false;
    if (!required) return true;
    return Object.keys(required).every((name) => !clientErrors[name]);
  };
  const allStepsValid = steps.every((_, index) => stepIsValid(index));

  const snapshot = () => {
    if (!formRef.current) return "";
    return [...new FormData(formRef.current).entries()]
      .map(([key, value]) =>
        value instanceof File
          ? `${key}=${value.name}:${value.size}:${value.lastModified}`
          : `${key}=${value}`,
      )
      .join("&");
  };
  const initialSnapshot = useRef<string | null>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (requireDirty) initialSnapshot.current = snapshot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const checkStepFormDirty = () => {
    if (!requireDirty) return;
    setDirty(snapshot() !== initialSnapshot.current);
  };
  useEffect(() => {
    checkStepFormDirty();
  });

  const stepsHolding = useCallback(
    (names: string[]) =>
      new Set(
        steps
          .map((step, index) =>
            step.fields.some((field) => names.includes(field)) ? index : -1,
          )
          .filter((index) => index >= 0),
      ),
    [steps],
  );

  const [state, formAction, pending] = useActionResult(action, {
    onSuccess: () => {
      setDismissed(false);
      if (requireDirty) {
        initialSnapshot.current = snapshot();
        setDirty(false);
      }
      onSuccess?.();
    },
    onError: (result) => {
      setDismissed(false);
      const failed = stepsHolding(Object.keys(result.fieldErrors ?? {}));
      if (failed.size > 0) goTo(Math.min(...failed));
    },
  });

  const fieldErrors = fieldErrorsOf(state);

  const stepsWithErrors = useMemo(
    () => (fieldErrors ? stepsHolding(Object.keys(fieldErrors)) : new Set<number>()),
    [fieldErrors, stepsHolding],
  );

  const showError = Boolean(state && !state.ok && !dismissed);
  const visibleFieldErrors = { ...(dismissed ? undefined : fieldErrors), ...visibleClientErrors };
  const last = current === steps.length - 1;

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      onChange={(event) => {
        setDismissed(true);
        revalidate();
        touch((event.target as HTMLElement & { name?: string }).name);
      }}
      onBlur={(event) => touch((event.target as HTMLElement & { name?: string }).name)}
      className={STEP_LAYOUT_CLASSES}
    >
      <nav aria-label="Form steps" className={STEP_NAV_CLASSES}>
        <ol className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
          {steps.map((step, index) => {
            const active = index === current;
            const required = step.requiredFields;
            const checked =
              step.valid !== undefined ||
              Boolean(required && Object.keys(required).length > 0);
            const clientValid = checked && stepIsValid(index);
            const serverBroken = stepsWithErrors.has(index) && !dismissed;
            const leftIncomplete =
              checked && !active && visited.has(index) && !stepIsValid(index);
            const broken = serverBroken || leftIncomplete;
            const done = clientValid || (!checked && index < current);
            return (
              <li key={step.id} className="min-w-0 flex-1 lg:flex-none">
                <button
                  type="button"
                  onClick={() => goTo(index)}
                  aria-current={active ? "step" : undefined}
                  className={cn(
                    "flex w-full min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                    active
                      ? "border-secondary bg-surface"
                      : "border-transparent hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                      broken
                        ? "border-error bg-error text-on-fill"
                        : done
                          ? "border-success bg-success text-on-fill"
                          : active
                            ? "border-secondary text-primary"
                            : "border-border text-secondary",
                    )}
                  >
                    {broken ? (
                      <X className="h-3.5 w-3.5" aria-hidden />
                    ) : done ? (
                      <Check className="h-3.5 w-3.5" aria-hidden />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block truncate text-sm",
                        active ? "font-medium text-primary" : "text-secondary",
                      )}
                    >
                      {step.title}
                    </span>
                    {broken && (
                      <span className="block text-xs text-error">
                        Needs attention
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className={STEP_PANEL_CLASSES}>
        <Card className={STEP_CARD_CLASSES}>
          <CardHeader
            title={steps[current].title}
            description={steps[current].description}
          />
          <CardBody className={cn("flex flex-col gap-4", STEP_CARD_BODY_CLASSES)}>
            {showError && !hideErrorBanner && state && !state.ok && (
              <ErrorState title={title} description={state.error} />
            )}

            {steps.map((step, index) => (
              <div
                key={step.id}
                hidden={index !== current}
                className="flex flex-col gap-4"
              >
                {step.render({ fieldErrors: visibleFieldErrors })}
              </div>
            ))}
          </CardBody>
        </Card>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-secondary">
            Step {current + 1} of {steps.length}
          </span>

          <div className="flex items-center gap-2">
            {onCancel}
            {last ? (
              <Button
                type="submit"
                variant={submitVariant}
                icon={submitIcon}
                loading={pending}
                disabled={!allStepsValid || (requireDirty && !dirty)}
              >
                {submitLabel}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={!stepIsValid(current)}
                onClick={(event) => {
                  event.preventDefault();
                  goTo(current + 1);
                }}
              >
                Continue
              </Button>
            )}
          </div>
        </div>

        {description && (
          <p className="mt-3 text-sm text-secondary">{description}</p>
        )}
      </div>
    </form>
  );
}
