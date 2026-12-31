"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Input } from "@/components/ui/Input";
import { InfoHint } from "@/components/ui/InfoHint";
import { setOvertimeRates } from "@/services/actions/payroll";
import { SegmentedToggle } from "@/components/ui/SegmentedToggle";

type RateMode = "FIXED" | "FORMULA";

function OvertimeRateField({
  legend,
  rateName,
  rateDefault,
  rateHint,
  rateError,
  multiplierName,
  multiplierDefault,
  multiplierError,
}: {
  legend: string;
  rateName: string;
  rateDefault: number | null;
  rateHint: string;
  rateError?: string;
  multiplierName: string;
  multiplierDefault: number | null;
  multiplierError?: string;
}) {
  const [mode, setMode] = useState<RateMode>(
    rateDefault == null && multiplierDefault != null ? "FORMULA" : "FIXED",
  );

  const multiplierHint =
    "Multiplier — pay is base salary ÷ 26 ÷ 8 × this figure, per employee. E.g. 2 for double time.";

  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5">
        <span className="text-sm font-medium text-primary">{legend}</span>
        <InfoHint label={legend} text={mode === "FIXED" ? rateHint : multiplierHint} />
      </span>
      <div className="flex items-start gap-3">
        <SegmentedToggle
          value={mode}
          onChange={setMode}
          ariaLabel={`${legend} rate type`}
          options={[
            { value: "FIXED", label: "Fixed amount" },
            { value: "FORMULA", label: "Formula" },
          ]}
        />
        <div className="min-w-0 flex-1">
          {mode === "FIXED" ? (
            <Input
              name={rateName}
              type="number"
              min={0}
              step="0.01"
              defaultValue={rateDefault ?? ""}
              error={rateError}
            />
          ) : (
            <Input
              name={multiplierName}
              type="number"
              min={0}
              step="0.01"
              defaultValue={multiplierDefault ?? ""}
              error={multiplierError}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export function OvertimeRatesForm({
  belowThresholdRateRm,
  belowThresholdMultiplier,
  aboveThresholdRateRm,
  aboveThresholdMultiplier,
}: {
  belowThresholdRateRm: number | null;
  belowThresholdMultiplier: number | null;
  aboveThresholdRateRm: number | null;
  aboveThresholdMultiplier: number | null;
}) {
  return (
    <ActionForm
      action={setOvertimeRates}
      submitLabel="Save"
      submitVariant="success"
      submitIcon={Check}
      errorTitle="Could not save overtime rates"
      requireDirty
    >
      {({ fieldErrors }) => (
        <>
          <OvertimeRateField
            legend="Rate under RM4,000/month"
            rateName="belowThresholdRateRm"
            rateDefault={belowThresholdRateRm}
            rateHint="RM per hour. Leave blank to use the statutory formula: base salary ÷ 26 ÷ 8 × 1.5, per employee."
            rateError={fieldErrors?.belowThresholdRateRm}
            multiplierName="belowThresholdMultiplier"
            multiplierDefault={belowThresholdMultiplier}
            multiplierError={fieldErrors?.belowThresholdMultiplier}
          />
          <OvertimeRateField
            legend="Rate at/above RM4,000/month"
            rateName="aboveThresholdRateRm"
            rateDefault={aboveThresholdRateRm}
            rateHint="RM per hour. Not a legal entitlement above this threshold — leave blank to pay no overtime to this group at all."
            rateError={fieldErrors?.aboveThresholdRateRm}
            multiplierName="aboveThresholdMultiplier"
            multiplierDefault={aboveThresholdMultiplier}
            multiplierError={fieldErrors?.aboveThresholdMultiplier}
          />
        </>
      )}
    </ActionForm>
  );
}
