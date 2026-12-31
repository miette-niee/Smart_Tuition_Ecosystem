"use client";

import { Calendar, Route as RouteIcon } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ActionButton, ActionForm } from "@/components/feature/ActionForm";
import {
  requestRouteChange,
  withdrawRouteChange,
} from "@/services/actions/transport";
import { formatDate, humanise } from "@/lib/format";

export interface RouteOption {
  value: string;
  label: string;
}

export interface MyRouteRequest {
  id: string;
  status: string;
  reason: string;
  reviewNote: string | null;
  requestedRouteName: string | null;
  createdAt: Date;
}

export function RouteChange({
  routes,
  currentRoute,
  pending,
  history,
}: {
  routes: RouteOption[];
  currentRoute: string | null;
  pending: MyRouteRequest | null;
  history: MyRouteRequest[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-secondary">
        {currentRoute ? (
          <>
            You currently drive{" "}
            <span className="font-medium text-primary">{currentRoute}</span>.
          </>
        ) : (
          "You are not assigned to a route at the moment."
        )}
      </p>

      {pending ? (
        <div className="rounded-lg border border-warning/30 bg-warning-surface p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-medium text-warning">
                <RouteIcon className="h-4 w-4 shrink-0" aria-hidden />
                Waiting on the center
              </p>
              <p className="mt-1 text-sm text-primary">
                {pending.requestedRouteName
                  ? `You asked to move to ${pending.requestedRouteName}.`
                  : "You asked to come off your current route."}
              </p>
              <p className="mt-1 text-sm text-secondary">{pending.reason}</p>
              <p className="mt-1 flex items-center gap-1 text-xs text-secondary">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Sent {formatDate(pending.createdAt)}
              </p>
            </div>

            <ActionButton
              action={withdrawRouteChange}
              fields={{ id: pending.id }}
              label="Withdraw"
              icon="undo"
              variant="ghostDanger"
            />
          </div>
        </div>
      ) : (
        <ActionForm
          action={requestRouteChange}
          submitLabel="Send Request"
          submitIcon={RouteIcon}
          submitVariant="success"
          errorTitle="Could not send the request"
          resetOnSuccess
        >
          {({ fieldErrors }) => (
            <>
              <Select
                label="Route You Would Prefer"
                name="requestedRouteId"
                options={routes}
                placeholder="Take me off my current route"
                hint="Leave it on the first option if you would rather not drive a route at all for now."
              />
              <Textarea
                label="Why"
                name="reason"
                rows={3}
                required
                error={fieldErrors?.reason}
              />
            </>
          )}
        </ActionForm>
      )}

      {history.length > 0 && (
        <div className="border-t border-border pt-4">
          <p className="text-sm font-medium text-primary">Earlier Requests</p>
          <ul className="mt-2 flex flex-col gap-2">
            {history.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm text-primary">
                    {request.requestedRouteName ?? "Come off my route"}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-secondary">
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {formatDate(request.createdAt)}
                    {request.reviewNote ? ` · ${request.reviewNote}` : ""}
                  </p>
                </div>
                <Badge
                  tone={request.status === "APPROVED" ? "success" : "error"}
                >
                  {humanise(request.status)}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
