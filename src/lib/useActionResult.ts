"use client";

import { useActionState } from "react";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/services/actions/result";

type SuccessResult = Extract<ActionResult, { ok: true }>;
type FailureResult = Extract<ActionResult, { ok: false }>;

export type ServerAction = (
  previous: ActionResult | null,
  formData: FormData,
) => Promise<ActionResult>;

export interface ActionResultHandlers {
  onSuccess?: (result: SuccessResult) => void;
  onError?: (result: FailureResult) => void;
  toastSuccess?: boolean;
  toastError?: boolean;
}

export function useActionResult(
  action: ServerAction,
  handlers: ActionResultHandlers = {},
): [ActionResult | null, (formData: FormData) => void, boolean] {
  const { onSuccess, onError, toastSuccess = true, toastError = true } = handlers;
  const toast = useToast();

  return useActionState<ActionResult | null, FormData>(async (previous, formData) => {
    const result = await action(previous, formData);
    if (result.ok) {
      if (toastSuccess && result.message) toast(result.message, "success");
      onSuccess?.(result);
    } else {
      if (toastError) toast(result.error, "error");
      onError?.(result);
    }
    return result;
  }, null);
}

export function fieldErrorsOf(state: ActionResult | null) {
  return state && !state.ok ? state.fieldErrors : undefined;
}
