import { cn } from "@/lib/cn";

export type PatternTheme =
  | "maths"
  | "science"
  | "language"
  | "humanities"
  | "commerce"
  | "general";

const SUBJECT_HUES: [RegExp, number][] = [
  [/account/, 0],
  [/econom/, 30],
  [/geograf/, 60],
  [/biolog/, 90],
  [/^(science|sains)/, 120],
  [/chemis|kimia/, 150],
  [/physic|fizik/, 180],
  [/add(itional)? ?math/, 240],
  [/math|matemat/, 210],
  [/english/, 270],
  [/bahasa|melayu/, 300],
  [/sejarah|history/, 330],
];

function hashHue(name: string): number {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return 15 + (hash % 12) * 30;
}

export function subjectHue(subjectName: string): number {
  const name = subjectName.trim().toLowerCase();
  return SUBJECT_HUES.find(([pattern]) => pattern.test(name))?.[1] ?? hashHue(name);
}

export function subjectTintStyle(subjectName: string): React.CSSProperties {
  return { "--tint": `hsl(${subjectHue(subjectName)} 78% 58%)` } as React.CSSProperties;
}

export function patternThemeFor(subjectName: string): PatternTheme {
  const name = subjectName.toLowerCase();
  if (/(add(itional)? )?math|matemat|algebra|calculus/.test(name)) return "maths";
  if (/science|physic|chemis|biolog|sains/.test(name)) return "science";
  if (/english|bahasa|language|literature|sastera/.test(name)) return "language";
  if (/sejarah|geograf|history|geograph|civic/.test(name)) return "humanities";
  if (/account|econom|commerce|business|perniagaan/.test(name)) return "commerce";
  return "general";
}

function Glyphs({ theme }: { theme: PatternTheme }) {
  switch (theme) {
    case "maths":
      return (
        <>
          <path d="M8 12h14M12 12v13M19 12v13" />
          <path d="M40 22l4 6 6-15h11" />
          <path d="M12 46v13M6 52.5h12" />
          <path d="M42 52h13" />
          <circle cx="48.5" cy="45" r="1.6" />
          <circle cx="48.5" cy="59" r="1.6" />
        </>
      );
    case "science":
      return (
        <>
          <path d="M12 8v9l-6 12h16l-6-12V8M10 8h8" />
          <circle cx="50" cy="18" r="3.5" />
          <ellipse cx="50" cy="18" rx="10" ry="4.5" />
          <ellipse
            cx="50"
            cy="18"
            rx="10"
            ry="4.5"
            transform="rotate(60 50 18)"
          />
          <path d="M8 60c0-8 6-13 13-13 0 8-5 13-13 13ZM8 60l9-9" />
          <circle cx="44" cy="48" r="2.5" />
          <circle cx="58" cy="44" r="2.5" />
          <circle cx="52" cy="60" r="2.5" />
          <path d="M46 47l10-2M45 50l6 8M56 46l-3 12" />
        </>
      );
    case "language":
      return (
        <>
          <path d="M6 12c5-3 10-3 13 0 3-3 8-3 13 0v16c-5-3-10-3-13 0-3-3-8-3-13 0V12ZM19 12v16" />
          <path d="M44 10h20a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H54l-6 5v-5h-4a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3Z" />
          <path d="M8 46c0 4 3 6 6 6M8 46c0-3 3-5 6-5M20 46c0 4 3 6 6 6M20 46c0-3 3-5 6-5" />
          <path d="M44 62l3-9 13-13 6 6-13 13-9 3ZM57 43l6 6" />
        </>
      );
    case "humanities":
      return (
        <>
          <circle cx="18" cy="20" r="11" />
          <ellipse cx="18" cy="20" rx="4.5" ry="11" />
          <path d="M7 20h22" />
          <path d="M52 8c-4.4 0-8 3.5-8 7.9 0 5.9 8 13.1 8 13.1s8-7.2 8-13.1C60 11.5 56.4 8 52 8Z" />
          <circle cx="52" cy="16" r="2.6" />
          <circle cx="16" cy="52" r="10" />
          <path d="M21 47l-3 8-8 3 3-8 8-3Z" />
          <path d="M42 44h18v18H46a4 4 0 0 1-4-4V44ZM46 50h10M46 55h10" />
        </>
      );
    case "commerce":
      return (
        <>
          <circle cx="18" cy="19" r="10" />
          <path d="M18 13v12M15 16h5a2 2 0 0 1 0 4h-4a2 2 0 0 0 0 4h5" />
          <path d="M42 30V20M50 30V13M58 30V17M40 30h20" />
          <circle cx="12" cy="48" r="3.5" />
          <circle cx="25" cy="60" r="3.5" />
          <path d="M27 45L10 63" />
          <path d="M42 62l7-8 5 4 8-12M56 46h6v6" />
        </>
      );
    default:
      return (
        <>
          <circle cx="18" cy="20" r="9" />
          <path d="M44 12h18v18H44zM12 46h14v14H12z" />
          <path d="M44 62l9-16 9 16Z" />
        </>
      );
  }
}

export function SubjectPattern({
  theme,
  className,
  style,
}: {
  theme: PatternTheme;
  className?: string;
  style?: React.CSSProperties;
}) {
  const id = `subject-pattern-${theme}`;

  return (
    <svg
      aria-hidden
      focusable="false"
      style={style}
      className={cn(
        "pointer-events-none absolute h-full w-full text-secondary opacity-[0.08]",
        className,
      )}
    >
      <defs>
        <pattern
          id={id}
          width="72"
          height="72"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-8) scale(0.85)"
        >
          <g
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Glyphs theme={theme} />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

const BACKDROP_FADE =
  "radial-gradient(ellipse 85% 85% at center, black 50%, transparent 100%)";

export function SubjectBackdrop({ subjectName }: { subjectName: string }) {
  return (
    <SubjectPattern
      theme={patternThemeFor(subjectName)}
      className="ui-subject-backdrop inset-0"
      style={{ maskImage: BACKDROP_FADE, WebkitMaskImage: BACKDROP_FADE }}
    />
  );
}
