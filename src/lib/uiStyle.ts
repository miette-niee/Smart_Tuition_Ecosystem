export const UI_STYLES = ["flat", "soft"] as const;

export type UiStyle = (typeof UI_STYLES)[number];

export const DEFAULT_UI_STYLE: UiStyle = "flat";
export const UI_STYLE_COOKIE = "ui-style";

export function isUiStyle(value: unknown): value is UiStyle {
  return typeof value === "string" && (UI_STYLES as readonly string[]).includes(value);
}

export function resolveUiStyle(stored: string | null | undefined): UiStyle {
  return isUiStyle(stored) ? stored : DEFAULT_UI_STYLE;
}
