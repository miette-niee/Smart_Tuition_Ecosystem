"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ICONS, type IconName } from "@/components/ui/icons";
import { ErrorState } from "@/components/ui/EmptyState";
import type { ActionResult } from "@/services/actions/result";
import { cn } from "@/lib/cn";
import { computeRequiredFieldErrors } from "@/models/validation/client";
import { fieldErrorsOf, useActionResult } from "@/lib/useActionResult";

type Action = (
  prev: ActionResult | null,
  formData: FormData,
) => Promise<ActionResult>;

export function ActionForm({
  action,
  children,
  submitLabel,
  submitVariant = "primary",
  submitIcon,
  errorTitle = "Could not save that",
  resetOnSuccess = false,
  onSuccess,
  className,
  footer,
  trailingFooter,
  requiredFields,
  extraValid = true,
  requireDirty = false,
  hideSubmitButton = false,
}: {
  action: Action;
  children:
    | React.ReactNode
    | ((args: {
        fieldErrors: Record<string, string> | undefined;
        pending: boolean;
      }) => React.ReactNode);
  submitLabel: string;
  submitVariant?: ButtonProps["variant"];
  submitIcon?: ButtonProps["icon"];
  errorTitle?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
  className?: string;
  footer?: React.ReactNode;
  trailingFooter?: React.ReactNode;
  requiredFields?: Record<string, string>;
  extraValid?: boolean;
  requireDirty?: boolean;
  hideSubmitButton?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const formId = useId();

  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const revalidate = () => {
    if (!formRef.current || !requiredFields) return;
    setClientErrors(computeRequiredFieldErrors(formRef.current, requiredFields));
  };
  useEffect(revalidate, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [touched, setTouched] = useState(false);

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
  const checkDirty = () => {
    if (!requireDirty) return;
    setDirty(snapshot() !== initialSnapshot.current);
  };
  useEffect(() => {
    checkDirty();
  });

  const [state, formAction, pending] = useActionResult(action, {
    toastError: false,
    onSuccess: () => {
      if (resetOnSuccess) {
        formRef.current?.reset();
        revalidate();
        setTouched(false);
      }
      if (requireDirty) {
        initialSnapshot.current = snapshot();
        setDirty(false);
      }
      onSuccess?.();
    },
  });

  const fieldErrors = {
    ...fieldErrorsOf(state),
    ...(touched ? clientErrors : undefined),
  };
  const canSubmit =
    (!requiredFields || Object.keys(clientErrors).length === 0) &&
    extraValid &&
    (!requireDirty || dirty);

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <form
        ref={formRef}
        id={formId}
        action={formAction}
        noValidate
        onChange={() => {
          setTouched(true);
          revalidate();
          checkDirty();
        }}
        className="contents"
      >
        {state && !state.ok && !(state.fieldErrors && Object.keys(state.fieldErrors).length > 0) && (
          <ErrorState title={errorTitle} description={state.error} />
        )}

        {typeof children === "function"
          ? children({ fieldErrors, pending })
          : children}
      </form>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {footer}
        {!hideSubmitButton && (
          <Button
            type="submit"
            form={formId}
            variant={submitVariant}
            icon={submitIcon}
            loading={pending}
            disabled={!canSubmit}
          >
            {submitLabel}
          </Button>
        )}
        {trailingFooter}
      </div>
    </div>
  );
}

export function ActionButton({
  action,
  fields,
  label,
  icon,
  variant = "secondary",
  size = "sm",
  confirm,
  className,
  disabled,
  onSuccess,
}: {
  action: Action;
  fields: Record<string, string>;
  label: React.ReactNode;
  icon?: IconName;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  confirm?: string;
  className?: string;
  disabled?: boolean;
  onSuccess?: () => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [, formAction, pending] = useActionResult(action, {
    onSuccess: () => {
      setConfirmOpen(false);
      onSuccess?.();
    },
    onError: () => setConfirmOpen(false),
  });

  return (
    <div className="inline-flex">
      <form action={formAction} className="inline-flex">
        {Object.entries(fields).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <Button
          type={confirm ? "button" : "submit"}
          variant={variant}
          size={size}
          icon={icon ? ICONS[icon] : undefined}
          loading={pending}
          disabled={disabled}
          className={className}
          onClick={confirm ? () => setConfirmOpen(true) : undefined}
        >
          {label}
        </Button>

        {confirm && (
          <Modal
            open={confirmOpen}
            onClose={() => setConfirmOpen(false)}
            title="Are You Sure?"
            description={confirm}
            footer={
              <>
                <Button
                  type="button"
                  variant="ghostDanger"
                  onClick={() => setConfirmOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" loading={pending}>
                  Confirm
                </Button>
              </>
            }
          />
        )}
      </form>
    </div>
  );
}
