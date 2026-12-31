export const HIGHLIGHT_HUES = ["yellow", "pink", "green", "blue", "purple", "orange"] as const;
export const HIGHLIGHT_SHADES = ["deep", "pastel"] as const;

export type HighlightHue = (typeof HIGHLIGHT_HUES)[number];
export type HighlightShade = (typeof HIGHLIGHT_SHADES)[number];
export type HighlightKey = `${HighlightHue}-${HighlightShade}`;

const SWATCHES: Record<HighlightHue, Record<HighlightShade, string>> = {
  yellow: { deep: "#facc15", pastel: "#fef08a" },
  pink: { deep: "#f472b6", pastel: "#fbcfe8" },
  green: { deep: "#4ade80", pastel: "#bbf7d0" },
  blue: { deep: "#60a5fa", pastel: "#bfdbfe" },
  purple: { deep: "#c084fc", pastel: "#e9d5ff" },
  orange: { deep: "#fb923c", pastel: "#fed7aa" },
};

export const DEFAULT_HIGHLIGHT: HighlightKey = "yellow-deep";

export function isHighlightKey(value: unknown): value is HighlightKey {
  if (typeof value !== "string") return false;
  const [hue, shade] = value.split("-");
  return (
    (HIGHLIGHT_HUES as readonly string[]).includes(hue) &&
    (HIGHLIGHT_SHADES as readonly string[]).includes(shade) &&
    value === `${hue}-${shade}`
  );
}

export function highlightHex(key: HighlightKey): string {
  const [hue, shade] = key.split("-") as [HighlightHue, HighlightShade];
  return SWATCHES[hue][shade];
}

export function resolveHighlight(stored: string | null | undefined): HighlightKey {
  return isHighlightKey(stored) ? stored : DEFAULT_HIGHLIGHT;
}

export const HIGHLIGHT_INK = "#18181b";
