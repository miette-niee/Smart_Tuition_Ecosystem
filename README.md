# Tuition Management System

A single Next.js app (App Router, TypeScript) covering scheduling, attendance, fees,
homework/quizzes, MC applications and transport for tuition centers, across six
roles: **Student, Tutor, Admin, System Admin, Parent, Driver**. Each branch has its
own database.

Built to `tuition-management-system-spec.md`. Section references in the code and below
point back at that spec.

## Setup (local development)

Needs Node.js 22 and PostgreSQL 16. Every branch of the center has its own
database, and a separate control-plane database records which branch a
hostname belongs to, so local setup creates both.

1. **Environment.** Copy `.env.example` to `.env` (gitignored; the example
   documents every variable) and set, with your own Postgres password:

   ```
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/tuition_system?schema=public"
   DIRECT_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/tuition_system?schema=public"
   CONTROL_PLANE_DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/tuition_control_plane?schema=public"
   CONTROL_PLANE_DIRECT_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/tuition_control_plane?schema=public"
   CLUSTER_ADMIN_DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/postgres"
   ```

   Generate `AUTH_SECRET` with `openssl rand -base64 32`. Leave `S3_BUCKET`
   empty: uploads then fall back to `./storage` on disk
   (`src/lib/storage/index.ts`).

2. **Install, and create the control plane.** Prisma creates the database if it
   does not exist:

   ```bash
   npm ci
   npx prisma migrate deploy --schema=prisma-control-plane/schema.prisma
   ```

3. **Create a branch.** This creates its database and role, runs the
   migrations, and writes its connection string to
   `.tenancy/branch-secrets/main.json` (gitignored):

   ```bash
   npx tsx scripts/provision-branch.ts --centre brightpath --branch main \
     --centre-name "Bright Path Tuition" --branch-name "Main Branch"
   ```

4. **Load the demo data.** `npm run db:seed` seeds whatever `DATABASE_URL` and
   `DIRECT_URL` point at, and **deletes what is already there first**. Set both
   to the `directUrl` in that file for this one command, then add the
   programmes, which find the branch by themselves:

   ```bash
   npm run db:seed
   npm run db:seed:programmes
   ```

5. **Run it.** In development plain `localhost` opens the first active branch:

   ```bash
   npm run dev -- -p 3100
   ```

   A production build (`npm run build`, then `npm run start -- -p 3100`) only
   answers on a branch hostname, so open `http://main.localhost:3100` and set
   `NEXTAUTH_URL` to the same address. It also requires tutors, admins and
   system admins to set up an authenticator app at first sign-in; development
   skips that step.

   `npm run start` warns that it does not support `output: "standalone"`. It
   still works for checking a build locally, where the branch connection
   strings are read from `.tenancy`; a deployment runs the standalone
   `server.js` instead, as the `Dockerfile` does.

## Deployment

Production runs on AWS: a container on **ECS Fargate** behind an **Application
Load Balancer**, with **RDS for PostgreSQL** and **S3** for every uploaded file.
Nothing user-uploaded touches the container filesystem — a Fargate task's disk
is empty on start, gone on stop, and not shared between tasks.

See **[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)** for the full walkthrough:
ECR build and push, migrations as a one-off task, the S3 bucket policy,
EventBridge Scheduler rules for the five cron jobs, Secrets Manager wiring,
and backup/rollback.

```bash
docker build -t tuition .   # output: "standalone", non-root, ~200MB
```

The ALB health check targets `/api/health`, which verifies database
reachability rather than just process liveness.

### Seeded accounts

All use the password `password123`.

| Role | Email |
|---|---|
| Admin | `admin@tuition.test` |
| Tutor | `tutor.mei@tuition.test` |
| System admin | `sysadmin@tuition.test` |
| Student | `aiman.abdullah@student.test` |
| Parent | `parent@family.test` (two children — exercises the child switcher) |
| Driver | `driver.kamal@tuition.test` |

The seed also leaves one PENDING account (`marcus@gmail.com`) so the
admin approval queue is not empty, plus pending MC applications, an overdue invoice
and a recent driver location ping.

## Screens beyond the spec

Three additions worth knowing about, since they are not in the original spec:

**Classes** (`/admin/classes`) — a card grid of every class, filterable by day and
start time, with center-wide analytics: largest class, busiest day, busiest hour,
seat utilisation, and student places by day and by hour. Each card's top strip is
sized and coloured by how full the class is. Opening one shows the roster with
per-student attendance, homework completion, participation and quiz average, plus
attendance per session.

**Participation** — the spec had no data for "does this student ask or answer
questions", so `attendance` gained `asked_question` / `answered_question` and the
tutor's roster gained two one-tap toggles. It rolls up per class as
Quiet → Occasional → Engaged → Very engaged. Anything showing 0% simply has not
been recorded yet; nothing is inferred.

**DataTable** (`src/components/ui/DataTable.tsx`) — one table behind every list screen.
Search, filters, column show/hide, sorting, page size and page number all live in
the URL, so the server does the querying and any view is a shareable link.
Pagination is `skip`/`take` + `count` in Postgres, never fetch-all-then-slice.

## Checks

| Command | What it does |
|---|---|
| `npm run check` | typecheck → unit tests → production build |
| `npm run check:live` | against a running server, after `npm run build`: renders every route as each role, then checks accessibility, access control, layout, personal-data leaks and detail pages |
| `npm test` | Vitest only (mocked Prisma — never touches the database) |
| `npm run lint` | ESLint, including the React Compiler purity and effect rules |
| `npm run smoke` | signs in as each role, asserts every route it owns actually rendered — and that no response body contains a bcrypt hash or a sensitive field name |
| `npm run audit:a11y` | single `<h1>`, heading order, labelled controls, named buttons/links, table captions, plus a 375px mobile pass (44px touch targets, fixed widths wider than the viewport, tables with no scroll container) |
| `npm run rbac` | reads real ids from the database, then tries to open them over HTTP as a *different* account and fails if the data comes back |
| `npm run perf` | warm server response time and HTML size per route, slowest first |
| `npm run census` | row count for every table, smallest first — an empty one means some screen is showing an empty state for lack of data, not because that is correct |
| `npm run empty-states` | signs in as each demo account and lists every EmptyState it renders, by title |

`smoke` and `audit` check the **server HTML** on purpose. An automated browser may
not run React's inline reveal scripts, which makes a perfectly healthy page look
stuck on its skeleton — the server response is the honest source of truth.

The mobile half of `audit` only asserts what static analysis can honestly decide:
Tailwind height classes below `h-11` on a control that is visible at 375px, fixed
pixel widths wider than the viewport, and visible tables with no `overflow-x`
ancestor. It deliberately skips anything needing real layout — computed overflow,
wrapping, actual rendered box sizes — rather than guessing. Elements hidden at
mobile and revealed from `md:` up are excluded, since the `DataTable` renders a
desktop table and a separate mobile card stack and only one is ever a touch target.

Type size is **not** audited above 10px. The bottom tab bar and chart axis labels
sit at 11px deliberately — that is the convention for a label under a 24px icon on
both iOS and Android, and the spec's mobile requirement is about touch targets.

`rbac` complements the unit suite rather than repeating it: the unit tests prove the
guards reject when they are called, and this proves they are actually wired into the
request path. Each case has a positive control — the same account opening its *own*
record must still succeed — so a page that broke for unrelated reasons cannot score as
secure. Verified by deliberately weakening `resolveSelectedChild`, which the probe
caught on both parent routes while leaving every other case passing.

**A denied page returns 200, not 403 or 404.** These routes stream, so the shell and
its headers are already flushed by the time the ownership check throws. React then
emits `$RX` to fault the suspended boundary and the client swaps in `src/app/not-found.tsx`.
No data leaks — the body never contains the other account's record — but the status
code is not the signal, which is why the probe inspects the body. Role-level blocks
differ: `src/proxy.ts` catches those before rendering starts, so they are a clean 307.

`tests/destructive-confirm.test.ts` fails if any `ActionButton` with
`variant="danger"` lacks a `confirm` prop. `ActionButton` fires immediately without
one, and a red button that deletes on a single tap reads fine in review — it is only
noticed by the person who lost the record. It found four: rejecting a replacement
request, removing a subject, removing a driver availability slot, and removing a
course material.

Three guards exist because the mistake they catch has actually happened here:

- `tests/encoding.test.ts` fails on mis-decoded UTF-8 anywhere in the source tree.
  A PowerShell codemod using `Get-Content -Raw` reads UTF-8 as ANSI and rewrites every
  em dash as the three-character sequence `U+00E2 U+20AC U+201D`. It is invisible in a
  diff and very visible on screen. Use `[System.IO.File]::ReadAllText` in PowerShell,
  or write the codemod in Node. (This paragraph deliberately spells the sequence out in
  code points — writing it literally would trip the test.)
- `smoke` rejects any response containing a bcrypt prefix or the field names
  `passwordHash`, `icNumber`, `addressLine1`, `dateOfBirth` — see *What reaches the
  browser* below.

## Architecture

```
src/
  app/             Next.js App Router — routes, pages, and app/api endpoints
    (auth)/        login, register
    (student)/ (tutor)/ (admin)/ (parent)/ (driver)/
    api/           cron, files, health, auth route handlers
  services/        the business layer
    actions/       Server Actions (writes)
    queries/       read models
    billing/ payroll/ leave/ content/   domain logic
  models/
    validation/    zod schemas
    db/            Prisma client singleton
  middleware/
    auth/          session, guards, rate limiting, TOTP
  components/
    ui/            Button, Input, Select, Card, Table, Modal, Tabs, ...
    feature/       composed, feature-specific components
    layout/        shell, nav
  lib/             framework-agnostic helpers (format, storage, pdf, uploads)
  proxy.ts         Next.js proxy (middleware) — role routing and auth gates
prisma/            schema, migrations, seed
public/            static assets (stays at the root, per Next.js)
```

Next.js requires `app/` to own routing, so `app/api` **is** the endpoint
layer — there is no separate `endpoints/` folder, and there cannot be. The
proxy must sit inside `src/` when `src/` is used.



### Database conventions

- **Postgres names are `snake_case`** (`course_offering`, `tutor_id`) via
  `@@map`/`@map`, so raw SQL and pgAdmin need no double quotes. Prisma model and
  field names stay PascalCase/camelCase for TypeScript — the mapping is the only
  place the two differ.
- **Primary keys are UUID v7** in native `uuid` columns: 16 bytes, and
  time-sortable so inserts land at the index tail instead of fragmenting it the
  way v4 does.
- **Soft delete** (`deleted_at`) on user, the five profiles, subject,
  course_offering and invoice. Queries that list records filter on it.
- **Audit columns** — `created_at`/`updated_at` everywhere, plus `created_by_id`
  on invoices and course offerings, `recorded_by_id` on payments and test
  results, `marked_by_id` on attendance and pickup logs.

#### Enums vs lookup tables

Values the **code branches on** stay Postgres enums, so TypeScript checks them:
`Role`, `UserStatus`, `SessionStatus`, `EnrolmentStatus`, `AttendanceStatus`,
`RequestStatus`, `InvoiceStatus`, `ReservationStatus`, `PickupDropType`.

Values an **admin should manage** are lookup tables — `gender`, `grade_level`,
`relationship_type`, `payment_method`, `mc_category`. Each has
`code / label / sort_order / is_active`, and Settings → Dropdown options edits
them live. Retiring an option hides it from dropdowns without breaking the rows
that already reference it. Nothing in the app hardcodes these lists; the
registration form reads grade levels from the table.

#### Billing

`invoice` carries a real document shape: `invoice_number`, `subtotal`,
`discount_amount`, `tax_rate`, `tax_amount`, `total`, `currency`. Line items
live in `invoice_line`, and money received is recorded in `payment` against a
`payment_method` — still no gateway (Section 8), so no card or account numbers
are ever stored, only a bank reference.

### Design system

Tokens live in `src/app/globals.css` under `@theme`. Tailwind v4 is CSS-first, so there is
no `tailwind.config.ts` — that block *is* the token file. No component contains a raw
hex value.

### Authorization

Two layers. `src/proxy.ts` (the Next 16 replacement for `middleware.ts`) keeps a signed-in
user out of another role's URL space — that is a convenience, not the protection. The
real checks are in `src/middleware/auth/guards.ts` and run inside every Server Action and page:

- `requireRole(...)` / `requireRoleForAction(...)` — role check
- `assertCanAccessStudent(user, studentId)` — a parent only reaches linked children, a
  tutor only students enrolled in their own classes
- `assertOwnsOffering` / `assertOwnsRoute` — resource ownership

Parent screens take the child from a `?child=` query param and re-verify it against the
caller's linked set on every request (`resolveSelectedChild`).

**Both ends of a relationship get checked, not just the caller's.** Several actions take
a second party's id from the form, and a guard that only proves the caller's own link
leaves the other end open:

- Starting a message thread verifies the **tutor** actually teaches the child, not only
  that the parent is linked to them. The screen offers just that child's tutors, but
  `tutorId` arrives in the form.
- Recording a test result verifies the **subject** is one the tutor teaches this
  student. Otherwise a Maths tutor could file a grade that appears under Chemistry.
- `recordedById` is stamped on every result. A grade has no correcting entry, so it is
  the one mark that must trace back to a person.

#### What reaches the browser

A Server Component can hold anything, but the moment a row is passed to a Client
Component it is serialised into the RSC payload and sent to the browser. Every list
screen here does exactly that, so **queries feeding a client table `select` the
columns the table renders, never `include` a whole relation.** `include: { user: true }`
on the enrolments query was sending each listed student's IC number, date of birth,
home address, phone and email to render a name; narrowing it took the route from
301kb to 217kb, and `/admin/fees` from 209kb to 171kb.

No screen renders an IC number, address or date of birth, so those field names
appearing in any response body always means a whole row was selected. `npm run smoke`
fails on them — verified by reverting one query to `include`, which failed exactly
one route.

#### Decimals must not cross the boundary

Prisma returns `@db.Decimal` columns as `Decimal` instances, and React cannot
serialise those into the RSC payload — it fails with *"Only plain objects can be
passed to Client Components"*. The fees table received three of them (`subtotal`,
`discountAmount`, `total`), and the only symptom was a browser console error: the
build passed, the tests passed, and the page still rendered.

Money is now converted to `number` inside `listInvoicesPaged`, so every caller is
safe rather than each page remembering. `src/services/queries/client-safe.ts` makes a
regression a **compile error**: it walks each client-facing row type and fails the
build if a `Decimal` appears anywhere in its shape. Verified by removing the
conversion, which produced `Type 'true' does not satisfy the constraint 'false'` on
the invoice line. Add an entry there whenever a new row type is passed to a
`"use client"` component.

#### Password hashes

The Prisma client in `src/models/db/branchClientFactory.ts` is constructed with
`omit: { user: { passwordHash: true, totpSecret: true } }`. About thirty queries do
`include: { user: true }`, and a User object handed to a Client Component is
serialised into the RSC payload sent to the browser — three admin screens were doing
exactly that. Omitting the column globally makes it unreachable by default; the
sign-in query in `src/middleware/auth/verifyCredentials.ts` opts back in with
`omit: { passwordHash: false }`, as do the session check and the authenticator removal. `npm run smoke` fails on any response body
containing a bcrypt hash, so a regression cannot land quietly.

Note the client's type is derived (`ReturnType<typeof createBranchPrismaClient>`) rather
than annotated as `PrismaClient` — a bare annotation discards the `omit` config and
the compiler stops enforcing it.

### Business rules

- **MC → attendance (6.2.1).** Admin approval writes `EXCUSED` attendance for every
  overlapping session the applicant is enrolled in, in one transaction. The rule runs
  both ways: attendance marking refuses to overwrite an auto-excused row, and the
  auto-excuse skips any session a person already marked (`markedById` set). A student
  who applies for three days of leave but turns up on the first keeps the tutor's
  `PRESENT` — overwriting it would edit the register and inflate the excused count.
- **Fees (6.2.2).** Never prorated automatically. Admin adjusts by hand, and the UI
  says so wherever a class is dropped. `total = subtotal − discount + tax`, and editing
  the amount below an existing discount is refused rather than clamped — a negative
  total is a broken invoice, not a refund, and it would be summed into the revenue
  chart and collection rate on `/admin/reports`.
- **Timetable conflicts (6.2.3).** Overlap is integer maths on minutes-from-midnight
  (`startA < endB && endA > startB`, so back-to-back slots do not clash); a clashing
  slot is rejected with the name of the class it collides with.
- **Enrolment.** Blocked by capacity, by an existing active enrolment, and by a clash
  with the student's own timetable. Grade level is *not* enforced — a student catching
  up a year or moving ahead is a real request — but the enrolment screen leads with
  their own form and puts the rest under "Other year groups". With the seeded data a
  Form 3 student has 6 classes of their own and 42 outside it, so a flat list was
  mostly noise.
- **Replacements (6.2.4).** Tutor or student requests → admin approves → original
  session is cancelled and the new one is created in one transaction, linked by
  `replacementForSessionId`.
- **Driver location (6.2.6).** Foreground only. Pings every 30s while the tab is
  visible, pauses on `visibilitychange`, deletes pings older than 24h, and clears them
  entirely when the driver goes off duty. Families see "last known location, updated
  Xm ago" — the UI states the limitation rather than implying live tracking.

### Dates and the center's timezone

Session, invoice and homework dates are `@db.Date` — plain calendar days with no
zone — so "today" must mean the day it is **in Kuala Lumpur**, not in UTC.
`startOfToday()` reads the date through `Intl.DateTimeFormat` in
`CENTER_TIME_ZONE` and returns it as UTC midnight, which is what a `date` column
compares against.

Reading `getUTCDate()` instead, as it originally did, put the whole app a day behind
for the first eight hours of every local day: at 5am on a Sunday the dashboard listed
Saturday's classes, attendance marking targeted Saturday's roster, and the overdue
boundary was a day early. `tests/dates.test.ts` pins the two boundaries that break —
21:38 UTC (already tomorrow at the center) and 23:59 UTC (two days on in the naive
reading). Both fail against the old implementation.

If the center ever moves, `CENTER_TIME_ZONE` is the one thing to change.

### Empty dashboard days

The lead card on the student and tutor dashboards switches from "Today's classes" to
**"Next classes"**, with dates, whenever nothing is scheduled. The center runs Monday
to Saturday, so the old card was dead every Sunday and told the reader to go and look
at the timetable — which is the question they were asking.

### Demo-account coverage

`census` proves a table has rows; it cannot tell you that `tutor.mei` owns none of
them. `empty-states` closes that gap by signing in as each demo account and listing
every EmptyState it renders. It found leave — the flagship rule in 6.2.1 — invisible
on three of the five accounts, because MC applications went to twelve students drawn
at random from sixty-one.

`prisma/demo-coverage.ts` fixes that at the source: it tops up whatever the demo
accounts are missing and is idempotent, so the seed and a backfill against a live
database can both call it. It also gives the parent's child an unpaid invoice — both
family accounts had fallen in the 58% who are fully settled, which left "amount due",
the thing the fees screen exists for, unreachable.

One empty state remains and it is correct: the student's fees card says "Nothing
outstanding" because they have paid, and the payment history below it is populated.
The point of the tool is to make that judgement possible, not to drive the count to
zero.

### Admin-editable content

Two separate things, deliberately kept apart.

**Page copy** lives in `page_content` and `content_block`, edited from
**Admin → Page Content**. Every editable region is declared in
`src/services/content/registry.ts` rather than discovered from the database, so the admin
screen can list what exists before anything has been edited, an unknown key from
a forged form is rejected, and a page always has wording to fall back on.
Clearing a field restores the built-in text — a heading can never end up blank.
Placeholders like `{gradeLevel}` are filled per student, so one line covers all
five year groups. Blocks render as plain text with line breaks preserved, never
HTML, so an admin cannot inject markup into a student's page.

**Subject copy** — name, description and syllabus — is data on the subject
itself, edited from **Admin → Settings**. The syllabus is a textarea, one topic
per line, matching the shape of the scheme of work it is usually pasted from;
the subject page numbers them automatically.

Syllabus defaults are per subject (`SUBJECT_SYLLABUS`), falling back to a
per-stream default. Without that, Bahasa Melayu listed English-language topics,
because both are in the LANGUAGE stream. `npx tsx scripts/backfill-syllabus.ts
--branch main --force` rewrites existing rows when that content changes.

### Bounded lists

No screen renders an unbounded query. List screens (users, invoices, enrolments, MC
queue, class rosters) use the server-paginated `DataTable`. The two screens that are
dashboards rather than tables cap instead, and say so in the UI rather than silently
truncating:

- **Parent → Progress** shows the 20 most recent of each panel. The card header names
  the cap, but only when a list is actually against it.
- **Admin → Reports** flags every student below 75% attendance or a 50% test average —
  with the seeded cohort that is 33 of 61 — then shows the 15 with the lowest
  attendance. The headline stat reports the true total, and the card header explains
  the truncation. This took the route from 414kb to 226kb.

## Troubleshooting

**Every page 500s with "Error creating UUID".** A session cookie issued before
the ids became UUIDs. `getSessionUser` and `src/proxy.ts` now reject non-UUID
session ids and sign you out instead of crashing. If it ever recurs, rotate
`AUTH_SECRET` in `.env` — that invalidates every existing cookie.

**Sign-in fails for every account.** Check the database actually has rows:
a newly provisioned branch has reference data but no accounts. Seed it as in
Setup step 4. An empty `grade_level` table also breaks registration,
because the level dropdown has nothing to select.

**A newly registered account cannot sign in.** That is by design (Section 5.3) —
self-registration creates a PENDING account. An admin approves it at
`/admin/users` before the first sign-in.

## Streaming skeletons

Each role section has a `loading.tsx` rendering `PageSkeleton`, so navigation shows a
skeleton shaped like the destination rather than a spinner (4.6).

A note for anyone testing with an automated browser: an earlier round of this work
concluded these boundaries were broken and removed them. That diagnosis was wrong. The
server response is correct — fetching any route raw shows the real content, the
fallback, the hidden `<div id="S:0">` **and** React's `$RC("B:0","S:0")` reveal script,
with no CSP in the way:

```bash
curl -s http://localhost:3100/some-route | grep -c '\$RC('
```

The symptom (page stuck on the skeleton, content parked in a hidden div) appears only in
automation contexts that do not execute React's inline reveal scripts. Normal browsers
run them and the content swaps in. If you see a stuck skeleton, check the raw HTML for
`$RC(` before suspecting the app.

## Deviations from the spec

Three, all deliberate:

1. **Tailwind v4, no `tailwind.config.ts`.** Section 12 lists that file. v4 moved
   tokens into CSS `@theme`; keeping a config file would have split the source of truth.
2. **Prisma pinned to v6.** Prisma 7 requires `prisma.config.ts` plus a driver adapter
   and drops `url = env(...)`. v6 is the stable, well-documented path. Next.js stays on
   16 — a spell on 15.x was only an experiment while diagnosing the skeletons above, and
   made no difference.
3. **"Pay Now" takes no payment.** Section 8 rules out a payment gateway for v1, so
   the button explains how to pay by bank transfer or at the counter and who confirms
   it. Wiring a gateway there is the P1 change.

Two settings worth knowing about, both found while verifying a production build:

- `trustHost: true` in `src/middleware/auth/config.ts`. Without it Auth.js refuses to set a session
  cookie in a production build and silently bounces every sign-in back to `/login`.
- `turbopack.root` in `next.config.ts`. A stray `package-lock.json` in `C:\Users\USER`
  made Turbopack infer the wrong workspace root.

## Not built (per Section 8)

No background GPS, no payment gateway, no outbound email or SMS. Branches are kept apart
by giving each its own database, so the application schema carries no `branchId`; routing
lives in `prisma-control-plane/schema.prisma`. `ios/` is a Capacitor shell around the
hosted site.
