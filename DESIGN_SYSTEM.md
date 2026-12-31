# Design System & UI Rules

This documents the actual conventions in this codebase — every rule below is backed by real code, not aspiration. When adding a new page or component, check here first before inventing a new pattern.

## 1. Design tokens (`src/app/globals.css`)

All colour/radius/font values come from the `@theme` block. **Never write a raw hex value in a component.**

```css
--color-bg: #ffffff;
--color-surface: #f7f7f8;
--color-header: #f4f4f5;     /* card/table/panel header strips (`bg-header`) — one step off the body so headers read as their own band */
--color-field: #fcfcfc;      /* fill for anything the user types into (`bg-field`) — lighter than badges/surface */
--color-border: #e4e4e7;
--color-primary: #18181b;      /* headings, body text */
--color-secondary: #71717a;    /* labels, captions, muted text */
--color-action: #18181b;       /* primary buttons — near-black. NEVER a bright accent, NEVER a chart/dataviz series color */
--color-action (dark): #55554f /* brighter dark grey with #fdfcf9 text, so dark-mode primary buttons are not plain white */
--color-on-fill: #ffffff;      /* text on status or `bg-primary` fills (dark: #1f1e1d); `text-action-text` is only for `bg-action` */
--color-action-text: #ffffff;

--color-success: #16a34a;
--color-warning: #d97706;
--color-error: #dc2626;

--color-success-surface: #f0fdf4;   /* tinted backgrounds, paired with the hue above */
--color-warning-surface: #fffbeb;
--color-error-surface: #fef2f2;

--font-sans: var(--font-inter), system-ui, sans-serif;
--radius-md: 6px;   /* badges */
--radius-lg: 8px;   /* cards, inputs, buttons */
```

Other base rules (`@layer base` in `globals.css`):
- 1px `border-border` is the app's only separator — no drop shadows except `Modal` and `AuthCard` (see below).
- Dark mode only: the page (`--color-page`) sits a step darker than cards (`--color-bg`), every `Card` carries the `--card-elevation` shadow, and the body paints a faint warm/green `--page-glow`. Light mode leaves both tokens unset, so it stays flat.
- Anything boxed inside a `Card` (a nested `Card`, or a `rounded-lg border` box with no `bg-*` class of its own) takes the `--color-subcard` shade, so sub-cards read as a separate layer from their section.
- Secondary buttons use the same `--color-subcard` fill and border as sub-cards, with the sub-card hover (`subcard-hover` fill, `secondary` border).
- Subject cards (any card holding a `SubjectBackdrop`) in a `.grid` cycle through six accent tints (blue, amber, violet, sky, fuchsia, indigo) by position, kept clear of the red and green status colours badges use. Every other card stays plain.
- Calendar class events use one colour everywhere (`tint-blue`), kept apart from the status colours used for holidays, closures and due items.
- Subject cards carry the subject's `SubjectBackdrop` pattern and a `border-secondary/40` footer divider.
- Table headers stick to the top of their table while its rows scroll; a long table scrolls inside its bordered box, capped near the viewport height.
- Raised hover: buttons (except ghost) and clickable cards lift with `hover:-translate-y-0.5 hover:shadow-pop`, a soft shadow cast toward the bottom right. Never `hover:shadow-sm`.
- Every button icon gets its own hover motion through `iconMotion` (`src/components/ui/iconMotion.ts`, shared with the sidebar): `Button` sets `data-motion`, and `globals.css` holds one bespoke animation per icon meaning, disabled under reduced motion. A new button icon needs its own entry.
- Every dropdown uses `Select` (`src/components/ui/Select.tsx`); no native `<select>`.
- Body text is `14px` / `line-height: 1.5`; headings are `font-weight: 600` (600 is reserved for headings only).
- Focus ring is `2px solid var(--color-action)` on every interactive element.
- Number/date/time inputs have their native browser spinner stripped everywhere.
- Scrollbars are hidden globally; scrolling itself still works.

**Status colours (`success`/`warning`/`error`) are for semantic state only** — attendance, payment, MC decisions. Never decorative.

## 2. Component inventory (`src/components/ui/`)

Reuse these before building anything new.

| Component | Purpose | Notes |
|---|---|---|
| `Button` | The one button in the app | `variant`: `primary \| secondary \| ghost \| ghostDanger \| destructive \| success \| danger`. `size: sm \| md` (both meet the 44px touch target). `ghostDanger` = plain text, red on hover (Cancel/Reject beside a neutral action). `danger` = outlined red at rest (Reject beside a solid Approve). Supports `icon`/`loading`. |
| `Card` / `CardHeader` / `CardBody` | The standard content container | `CardHeader({title, description, action})` — action button centers vertically against a single-line title, top-aligns when a description is present. `Card` always has `min-w-0` (a flex/grid child's default `min-width:auto` blocks `overflow-x-auto` from ever kicking in — this broke bar charts at 375px before). |
| `StatCard` | KPI tile | `tone: neutral\|warning\|success\|error` colors only the number. |
| `PageHeader` | Page-level title + one action | One primary action per screen, top-right. |
| `Badge` | Status pill | `tone: neutral\|success\|warning\|error`. Semantic state only. |
| `Breadcrumbs` | `A > B > C` trail | Only for routes that nest **two or more** levels deep (e.g. `Application > Teaching New Subject > {subject}`). Everywhere else, a page one level below its parent list uses a plain `← Back to X` link, not breadcrumbs. |
| `DataTable` | URL-driven table (search/filter/sort/column-visibility/pagination) | Server does skip/take from `useSearchParams`. Filter `<select>` always injects `All` as the first, empty-value option. See §3 for filter option ordering. |
| `Table` | Static sibling of `DataTable` | Same responsive `<table>` (≥`md`) → stacked `<dl>` card (< `md`) pattern, no URL-driven search/filter/sort. |
| `Select` | Custom listbox, not a bare `<select>` | Avoids un-stylable native OS dropdown chrome while still submitting via a hidden `<input>` so plain `FormData(form)` works. Full keyboard support. |
| `Input` / `Textarea` / `DatePicker` | Form fields | Built on `Field`'s shared label/error/hint wrapper and `controlClasses`. `DatePicker` deliberately uses the native `<input type="date"|"time">` for accessibility. |
| `Field` | Shared label+error+hint chrome | `readOnlyClasses` is applied only by `Input`, never baked into the shared `controlClasses` — native `<select>` has no `readonly` and CSS `:read-only` matches it unconditionally, which once greyed out every dropdown app-wide. |
| `Modal` | Dialog | Focus trap, Escape-to-close, scroll lock, restores focus on close. One of the only two places a shadow is allowed (`shadow-[0_1px_3px_rgba(0,0,0,0.06)]`, near-invisible). `centerTitle` centers the title/description and moves the close (X) to absolute top-right for plain confirm dialogs. |
| `AuthCard` (`src/app/(auth)/AuthCard.tsx`) | Card wrapping most `(auth)` route content | The other place the Modal shadow value is allowed — needed to lift register/MFA/change-password content off the animated `AuroraBackground` behind it. Login intentionally floats directly on the background instead. |
| `EmptyState` / `ErrorState` | Nothing-here / something-broke states | Short message + at most one primary action, no decoration. |
| `FullPageStatus` | Full-viewport fallback (404, crash boundary) | Owns the page's one `<main>` landmark. |
| `Skeleton` / `TableSkeleton` / `CardListSkeleton` / `StatGridSkeleton` | Loading placeholders | Shape-matched to the content. **Never a spinner for a list** — skeletons only. |
| `Toast` / `ToastProvider` / `useToast()` | Transient notifications | `tone: neutral\|success\|error`, auto-dismiss 5000ms, `aria-live="polite"`. |
| `Chart` (`BarChart`, `RingChart`, `StackedBar`, `ProgressBar`) | The app's only chart kit — no external chart library | See §5, dataviz colour rule. |
| `InfoHint` | Small `(i)` tooltip | Opens on hover/focus, stays open on click — works for mouse, keyboard, and touch. |
| `MetaItem` | One inline `icon + text` fact | Unstyled beyond alignment (tutor name, room, time range) — drops into any flex/dl row. |
| `tab-parts` (`tabClasses`, `TabCount`) | Tab styling primitives | Split out of `Tabs.tsx` specifically because that file is `"use client"` and can't be imported into Server Components. |

## 3. Filter dropdown ordering

**"All" is always the first, unset option** — this is baked into `DataTable` itself, not something each filter re-implements.

Beyond that, option order is **workflow priority, not alphabetical and not raw Prisma-enum declaration order**. Order options the way someone scanning the list wants to read it — usually "needs attention" / in-progress states first, resolved or terminal states last:

- Attendance status filter: `Present, Late, Absent, Excused` (positive outcome first) — note this differs from both the Prisma enum order and the roster's own hover/button order.
- Invoice status filter: `Unpaid, Partial, Paid, Overdue, Cancelled` (action-needed first, void last).
- User role filter: `Students, Parents, Tutors, Drivers, Staff` (population size, descending; admin/staff last).
- User status filter: `Pending, Active, Suspended` (lifecycle order).
- MC decision filter: `Approved, Rejected`.
- Enrolment status filter: `Active, Dropped`.
- **Standard filter always precedes Subject filter** wherever both appear on the same page (Standard is the coarser grouping).

When adding a new filter: pick the order a tutor/admin scanning the table would want, don't just paste the enum.

## 4. Capitalization

**Every card/section header is Title Case**, app-wide, no exceptions — `CardHeader`/`PageHeader`/`EmptyState` `title` props, table headers, tab labels. E.g. "Private Replies" not "Private replies", "Your Work" not "Your work", "How to Pay" not "How to pay". This was swept across every role's pages; keep new sections consistent with it.

## 5. Data-viz colour rule

Chart/insight fills draw **only** from the four semantic tones — `neutral` (near-black `--color-action`, meaning "no verdict yet"), `success`, `warning`, `error` — assigned by a threshold function or an explicit status→tone map. There is no separate "chart palette" or "brand accent" color, and `--color-action` is never used as a decorative or per-series color, only as the neutral/no-threshold default.

Helpers in `Chart.tsx` to reuse instead of picking colors by hand:
- `percentTone(percent)` — ≥85 success, ≥70 warning, else error.
- `relativeTone(shareOfMax)` — ≥67/≥34 bands ("green is the busy end, red the quiet end").
- `scoreTone(percent)` — ≥75/≥50 pass-line bands.
- `BarChart`'s `band` prop colors each bar by relative height where "bigger is better"; leave it off when the series is a composition and color would wrongly imply a judgement (e.g. a breakdown by category).

## 6. Formatting helpers (`src/lib/format.ts`)

Use these instead of re-deriving date/time/number strings:

- `formatDate` — house date format `d/m/yyyy`. `formatDateAutoYear` drops the year when it's the current year.
- `formatTime12h(date)` — 12-hour local clock, no leading zero, no space, e.g. `4:05PM`.
- `relativeDateLabel(date)` — `Today` / `Yesterday` / `"${n} days ago"` (up to 7 days) / else short date. Compares local calendar-day starts.
- `relativeDateTimeLabel(date)` — `relativeDateLabel + " " + formatTime12h`, e.g. `Today 4:05PM`. Use this for any timestamped thread (private replies, comments) where both age and exact time matter.
- `dueDateLabel(dueDate, today)` / `dueDateTone()` — `Today` / `Soon` (within 3 days) / else date; matching `error|warning|neutral` tone on the same bands.
- `attendanceStatusLabel` — always renders the Prisma `EXCUSED` enum as **"Leave"**, never "Excused", everywhere (filters, badges, roster). Don't call `humanise()` directly on attendance status for this reason.
- `formatMoney` — always `"RM "` prefix, 2 decimals. All number formatting is `en-GB` locale.

## 7. Composable patterns

- **Comment/reply composers** (`CommentComposer`, `HomeworkCommentComposer`, `QuizCommentComposer`) are one template reused per feature: emoji picker + file attach + send button live inside the field itself, no placeholder ghost text, Submit is disabled until there's something to send. When adding a new comment surface, clone the existing composer closest to it rather than redesigning from scratch.
- **Hover states for multi-choice status buttons** (e.g. attendance Present/Absent/Late/Leave) preview their own eventual selected tone on hover — a `Record<Status, string>` map of `hover:border-{tone}/40 hover:bg-{tone}-surface hover:text-{tone}`, not a generic grey hover.
- **`cn()`** (`src/lib/cn.ts`, `clsx` + `tailwind-merge`) — always compose classNames through it so a caller's override wins over a component's own default utility classes, instead of fighting Tailwind specificity.
- **Back navigation**: plain `← Back to X` link one level up; `Breadcrumbs` only past two levels of nesting (see §2).

## 8. Responsive contract

Every tabular list (`Table`, `DataTable`) renders a real `<table>` at `≥md` and a stacked `<dl>` card per row `<md`. No feature should introduce a horizontally-scrolling table as an alternative — this was a deliberate decision applied identically to both table implementations.
