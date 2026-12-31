export const AI_MODEL_OPTIONS = [
  { id: "claude-opus-5", label: "Opus 5 — most capable", inputPer1M: 5.0, outputPer1M: 25.0 },
  { id: "claude-sonnet-5", label: "Sonnet 5 — balanced", inputPer1M: 2.0, outputPer1M: 10.0 },
  { id: "claude-haiku-4-5", label: "Haiku 4.5 — fastest, cheapest", inputPer1M: 1.0, outputPer1M: 5.0 },
] as const;

export type AiModelId = (typeof AI_MODEL_OPTIONS)[number]["id"];

export const DEFAULT_AI_MODEL: AiModelId = "claude-opus-5";

export function isAiModelId(value: unknown): value is AiModelId {
  return typeof value === "string" && AI_MODEL_OPTIONS.some((m) => m.id === value);
}

export function aiModelPricing(modelId: AiModelId) {
  return AI_MODEL_OPTIONS.find((m) => m.id === modelId) ?? AI_MODEL_OPTIONS.find((m) => m.id === DEFAULT_AI_MODEL)!;
}
