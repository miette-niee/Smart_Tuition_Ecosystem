export const CLAIM_CATEGORY_OPTIONS = [
  { value: "PETROL", label: "Petrol" },
  { value: "TOLL_PARKING", label: "Toll / Parking" },
  { value: "TRANSPORT", label: "Transport" },
  { value: "MEALS", label: "Meals" },
  { value: "STATIONERY", label: "Stationery" },
  { value: "TRAINING_MATERIALS", label: "Training Materials" },
  { value: "OTHER", label: "Other" },
] as const;

export const CLAIM_CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  CLAIM_CATEGORY_OPTIONS.map((option) => [option.value, option.label]),
);

export function resolveApprovedAmount(
  raw: string,
  requestedAmount: number,
): number | "invalid" {
  const trimmed = raw.trim();
  if (!trimmed) return Math.round(requestedAmount * 100) / 100;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0 || value > requestedAmount) return "invalid";
  return Math.round(value * 100) / 100;
}
