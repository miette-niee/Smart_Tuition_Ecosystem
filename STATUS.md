# Bright Path Tuition — Full Project Handoff

**Purpose of this file:** a new Claude session (or a new developer) should be
able to read this document alone and understand the entire system — what it
is, how it's built, every route and data model, every convention and gotcha
already discovered, and what's left to do — without reading the codebase
first or having access to prior chat history.

Verified against the actual codebase at the time of writing (not aspirational):
build clean, **301 Vitest tests passing across 27 files**, production build
succeeds, `check:live` (smoke + a11y + RBAC + responsive) all green.

---

## 1. What this is

A single Next.js 16 (App Router) app running one tuition center end-to-end,
for five roles: **Admin, Tutor, Student, Parent, Driver**. One tenant, no
`branchId` in the schema — this is not a multi-tenant SaaS product.

Built against a spec document (`tuition-management-system-spec.md`, referenced
throughout the code as "Section X.Y" but not present in this checkout — code
comments are the authoritative record of what each rule means).

### Scale (current)
| Metric | Count |
|---|---|
| Prisma models | 45 |
| Prisma enums | 13 |
| Migrations | 8 |
| Page routes (`page.tsx`) | 63 |
| Server action modules (`lib/actions/*.ts`) | 16 |
| Read-query modules (`lib/queries/*.ts`) | 16 |
| UI primitive components (`components/ui/*.tsx`) | 18 |
| Feature components (`components/feature/*.tsx`) | 15 |
| Test files / total tests | 27 / 301 |
| Verification scripts (`scripts/`) | 12 |

### Tech stack
- **Next.js 16.2.12** (App Router, Turbopack, Server Actions, `proxy.ts` — the
  Next 16 replacement for `middleware.ts`)
- **React 19.2.4**
- **Prisma 6.19.3** ORM over **PostgreSQL** (pinned to v6 deliberately — v7
  needs `prisma.config.ts` + a driver adapter; v6 is the stable path)
- **NextAuth v5 (beta)**, credentials provider only — no OAuth
- **Tailwind CSS v4** — CSS-first, tokens live in `app/globals.css` under
  `@theme`, there is **no `tailwind.config.ts`**
- **Zod** for all server-side validation
- **Vitest 4** for the test suite; **Playwright** (`chromium`) powers the
  verification scripts — see §8. **Not** used as a `*.spec.ts` E2E suite (see
  §10 gaps).
- **bcryptjs** for password hashing, **date-fns** for date math

---

## 2. Setup — getting it running

1. **Database URL.** Open `.env`, replace `CHANGEME` with your local Postgres
   password:
   ```
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5433/tuition_system?schema=public"
   ```
   `.env` is gitignored; `.env.example` is the template. `AUTH_SECRET` is
   already generated in `.env` — rotating it invalidates every session cookie
   (useful if old sessions ever reference stale ids).

2. **Schema + seed.**
   ```bash
   npx prisma migrate reset --force --skip-seed && npx prisma migrate dev --name init
   ```
   (The reset is only needed the first time, or after a schema rewrite.
   `npm run db:seed` reseeds without touching the schema.)

3. **Run it.**
   ```bash
   npm run dev -- -p 3100
   ```
   A `.claude/launch.json` config named `"tuition-system"` already points at
   port 3100 for browser-tool `preview_start` usage.

### Seeded demo accounts
All use password `password123`.

| Role | Email |
|---|---|
| Admin | `admin@tuition.test` |
| Tutor | `tutor.mei@tuition.test` |
| Student | `student.aisyah@tuition.test` (also `ahmad.abdullah@student.test` used in scripts) |
| Parent | `parent.rahman@tuition.test` / `parent@family.test` (two children — exercises the child switcher) |
| Driver | `driver.kamal@tuition.test` |

The seed also leaves: one `PENDING` account so the admin-approval queue isn't
empty, pending MC applications, an overdue invoice, and a recent driver
location ping — so no screen looks artificially empty on first login.

A **dev-only demo account switcher** lives in the user-menu (top bar): jump
between the five seeded accounts in one click without logging out. Hard-gated
to `NODE_ENV=development` and to exactly those seeded emails
(`lib/actions/demo.ts`, `lib/demo-accounts.ts`) — cannot reach production.

---

## 3. Directory structure

```
app/
  (auth)/            login, register (self-service, creates a PENDING account)
  (admin)/admin/     22 routes — see §5
  (tutor)/tutor/     12 routes
  (student)/student/ 11 routes
  (parent)/parent/   8 routes
  (driver)/driver/   6 routes
  api/auth/          NextAuth catch-all route handler
  page.tsx           role-based redirect ("/" -> role home or /login)
  layout.tsx         root layout: font, global CSS, ToastProvider
  error.tsx          global error boundary
  not-found.tsx      global 404 (explains stale link / not-yours record)
components/
  ui/                Button, Input, Select, DatePicker, Table, DataTable,
                     Card, Badge, EmptyState, Skeleton, Toast, Modal, Tabs,
                     PageHeader, Chart, InfoHint, Field, tab-parts
  layout/            AppShell, Sidebar, TopBar, BottomTabBar, nav config
  feature/           ActionForm/ActionButton/StepForm, MCPanel, ChildSwitcher,
                     DriverLocationMap, WeekNav, NoticeBoard, PageSkeleton,
                     InvoiceBreakdown, InvoiceAmountFields, SubjectPattern,
                     AvailableClasses, ContentBlocks
lib/
  actions/           16 modules, one per domain — see §6
  auth/              NextAuth config (auth.ts, config.ts) + RBAC guards.ts
  billing/           charges.ts (pricing), money.ts (tax/discount math),
                     periods.ts (billing-month logic)
  queries/           16 modules, one per role/domain — see §6
  validation/        zod schemas (schemas.ts, auth.ts)
  content/           registry.ts — declared editable page-content slots
  leave/             rules.ts — leave entitlement/date-math helpers
  db/                prisma.ts — the Prisma client singleton
  format.ts          date/money/text formatting helpers used everywhere
  nric.ts            Malaysian IC number parsing (see §7)
  demo-accounts.ts   the 5 seeded demo emails for the dev switcher
  cn.ts              className merge helper (clsx + tailwind-merge)
prisma/
  schema.prisma      45 models, 13 enums — see §4
  seed.ts / seed-data.ts / demo-coverage.ts
  migrations/        8 migrations
scripts/              12 files — see §8
tests/                27 files, 301 tests — see §9
proxy.ts              Next 16's middleware.ts equivalent — role/URL-space gate
```

---

## 4. Data model (all 45 models, grouped by domain)

Primary keys are all `String @id @default(uuid(7)) @db.Uuid` — time-sortable
UUIDv7, so inserts land at the index tail rather than fragmenting it the way
v4 would. Postgres column/table names are `snake_case` via `@map`/`@@map`;
Prisma model/field names stay PascalCase/camelCase — the mapping is the only
place the two differ, so raw SQL and pgAdmin need no double-quoting.

**Soft delete** (`deletedAt`) on: `User`, `StudentProfile`, `TutorProfile`,
`ParentProfile`, `DriverProfile` (not `AdminProfile`), `Subject`,
`CourseOffering`, `Invoice`, `Announcement`. List queries filter on it.

### Enums (13)
- `Role`: STUDENT | TUTOR | ADMIN | PARENT | DRIVER
- `UserStatus`: PENDING | ACTIVE | SUSPENDED
- `SessionStatus`: SCHEDULED | COMPLETED | CANCELLED
- `EnrolmentStatus`: ACTIVE | DROPPED
- `AttendanceStatus`: PRESENT | ABSENT | LATE | EXCUSED
- `RequestStatus`: PENDING | APPROVED | REJECTED
- `InvoiceStatus`: UNPAID | PARTIAL | PAID | OVERDUE | CANCELLED
- `ReservationStatus`: ACTIVE | CANCELLED
- `PickupDropType`: PICKUP | DROP
- `ContentBlockTone`: INFO | WARNING | SUCCESS
- `DayPart`: FULL | AM | PM
- `AnnounceAudience`: ALL | STUDENT | PARENT | TUTOR | DRIVER | ADMIN
- `AnnounceTone`: INFO | WARNING | URGENT

### Lookup tables (admin-editable, never hardcoded)
All share the shape `id / code (unique) / label / sortOrder / isActive /
createdAt`. Retiring an option hides it from dropdowns without breaking rows
that already reference it. **Standing rule in this codebase: never hardcode
an option list when a lookup table exists.**
- **Gender** — `User.genderId` (optional)
- **GradeLevel** — `StudentProfile.gradeLevelId`, `Subject.gradeLevelId`
- **RelationshipType** — `ParentStudentLink.relationshipTypeId` and
  `StudentProfile.emergencyRelationshipId`
- **PaymentMethod** — `Payment.paymentMethodId`
- **MCCategory** — `MCApplication.categoryId` (optional)

### Users & Profiles (identity)
- **User** — core identity for every person, any role. Soft delete; unique
  `email` and unique optional `icNumber`; enum `role`+`status`; the Prisma
  client globally **omits `passwordHash`** (see §7) except in the sign-in
  query. Referenced as creator/reviewer/marker/sender across nearly every
  other domain (MC, attendance, pickup logs, replacements, messages, test
  results, invoices, payments, offerings, page content, announcements).
- **StudentProfile / TutorProfile / ParentProfile / DriverProfile /
  AdminProfile** — one-to-one role extensions of `User` (cascade delete).
  Tutor carries `hourlyRate`/`monthlySalary` as `Decimal(10,2)`. Driver
  carries the `onDuty` flag (foreground-only, see §7).
- **ParentStudentLink** — join table, parent↔student guardianship, with
  relationship type and an emergency-contact flag. Unique `[parentId,
  studentId]`.

### Academic / Classes
- **Subject** — a subject at a grade level, with `feePerTerm` (the price of
  record that offerings inherit) and a `syllabus: String[]`. Unique `code`;
  unique `[name, gradeLevelId]` — i.e. the *same* subject name can exist at
  multiple levels as separate rows (this is what the Settings redesign this
  session builds on — see §11).
- **CourseOffering** — a recurring weekly class slot (subject + tutor +
  day/time), parent of dated sessions. `dayOfWeek` int (0=Sun), `startTime`/
  `endTime` as integer minutes-from-midnight (this convention repeats across
  the schema — see Cross-cutting notes below). `allowSelfCheckIn` flag exists
  but is off by default (a documented P1 feature, not wired up).
- **ClassSession** — a dated instance of an offering. **Self-referential**
  `replacementFor`/`replacedBy` 1:1 relation for reschedules. Unique
  `[courseOfferingId, date]`.
- **Enrolment** — student↔offering, `EnrolmentStatus`. Unique
  `[studentId, courseOfferingId]`.
- **Attendance** — per-session per-student record, `AttendanceStatus`, plus
  `askedQuestion`/`answeredQuestion` booleans (participation — not in the
  original spec, added because there was no field for "did they engage").
  Marker (`markedById`) is nullable — null means auto-marked by the MC
  auto-excuse rule (see §7).

### Coursework
- **Homework** / **HomeworkSubmission** — assignment + per-student
  submission.
- **Quiz** / **QuizSubmission** — `questions`/`answers` are `Json` fields
  (documented shapes: `[{id, prompt, options[], correctIndex}]` and
  `{[questionId]: selectedIndex}`).
- **CourseMaterial** — a titled file/link attached to an offering, no
  submission counterpart.
- **TestResult** — a recorded score; `recordedById` traces every grade back
  to a person (no correcting entry exists, so this is the one field that
  must be right — see §7's ownership-guard note).

### MC & Leave (requests)
- **MCApplication** — leave/medical application; `applicantRole`, `dayPart`,
  `status` enums; `onBehalfOfStudentId` is a **plain UUID string with no
  declared FK** (parent filing for a child); `autoRejected` flag for
  stale-request cleanup; `daysDeducted` computed once at approval and not
  recalculated later.
- **LeaveType** — admin-configurable leave category (Annual/Medical/
  Emergency/Hospitalisation/Maternity in seed data), `defaultDays` as
  `Decimal(4,1)` (0 = unlimited-but-unpaid), `isPaid`/`allowsBackdating`.
- **LeaveBalance** — one person's entitlement/usage of one leave type for one
  year. Unique `[userId, leaveTypeId, year]`.
- **MCCover** — tracks who covers a session while its tutor is on leave.
  Unique `[mcApplicationId, classSessionId]`.
- **MCCoverRequest** — a tutor's bid to cover an `MCCover` gap. Unique
  `[coverId, tutorId]`.
- **ReplacementClassRequest** — reschedule request tied to a `ClassSession`;
  requester/reviewer are `User` relations.

### Billing (no payment gateway — see §10)
- **Invoice** — soft delete; unique `invoiceNumber`; unique
  `[studentId, period]`; `InvoiceStatus`; monetary fields `Decimal(10,2)`/
  `Decimal(5,2)`; reminder tracking (`lastRemindedAt`, `reminderCount`).
- **InvoiceLine** — one priced line item per invoice.
- **Payment** — a manually recorded payment; `reference` is documented as
  **never** holding card/account numbers.

### Transport
- **TransportRoute** — named route, optional driver, own monthly fee.
- **TransportReservation** — student's booking; `pickupTime` as
  minutes-from-midnight; unique `[studentId, routeId]`.
- **DriverAvailability** — weekly recurring availability window.
- **DriverLocationPing** — foreground-GPS cache; **rows older than 24h are
  purged on write** (not a history log); `lat`/`lng`/`accuracyMeters` floats.
- **PickupDropLog** — a pickup/drop event marker.
- **RouteChangeRequest** — driver's request to move routes; **dual relation
  to the same model** (`RequestedRoute`/`CurrentRoute` both point at
  `TransportRoute`) — `requestedRouteId` null means "take me off this route".

### Messaging
- **MessageThread** — one thread per `(parentId, studentId, tutorId)` triple
  (unique composite) — enforces exactly one conversation per combination.
- **Message** — belongs to a thread; `readAt` nullable for read receipts.
  **Backend supports two-way messaging (tutor is a valid sender), but there
  is no tutor-facing UI today** — see §10.

### Content & Announcements (two deliberately separate systems — see §11)
- **PageContent** — admin override for one named page-copy slot (title/
  subtitle); unique `key` (e.g. `"student.enrolment"`); falls back to the
  code default in `lib/content/registry.ts` if no row exists.
- **ContentBlock** — an extra admin-added box attached to a page key, beyond
  the base `PageContent`. Renders as plain text with line breaks — **never**
  HTML, so an admin can't inject markup into a student's page.
- **Announcement** — a center-wide notice; soft delete; `audiences:
  AnnounceAudience[]` (array field, defaults `[ALL]`); `expiresAt` nullable
  (null = stays until manually retired); `isPinned`.
- **AnnouncementRead** — per-user read tracking, unique
  `[announcementId, userId]` — this is a genuinely persisted read-state
  system, distinct from the top-bar notification bell (see §11).

### System
- **SystemSetting** — generic key/value store. Unusual: `key` (a `String`)
  is itself the `@id`, not a UUID.

### Cross-cutting schema notes
- **Time-of-day is always an integer, minutes-from-midnight** — never a
  `Time` column. Applies to `CourseOffering`, `ClassSession`,
  `TransportReservation.pickupTime`, `DriverAvailability`,
  `ReplacementClassRequest.proposed{Start,End}Time`. Overlap checks are plain
  integer comparisons (`startA < endB && endA > startB`).
- Several `reviewedById`/`assignedById`/`onBehalfOfStudentId` fields are
  **plain UUID columns with no declared Prisma relation** — intentional in
  some cases (avoids over-constraining), but means no cascade/referential
  integrity from the ORM side on those specific fields.

---

## 5. Every route (all 63 pages)

### Auth
| Route | What it does |
|---|---|
| `/login` | Sign-in for any role. |
| `/register` | Self-service sign-up (Student/Tutor/Parent/Driver only — Admin cannot self-register). Creates a `PENDING` account; needs admin approval at `/admin/users` before first login. |

### Admin (22 routes)
| Route | What it does |
|---|---|
| `/admin` | Dashboard — action queue (pending approvals, MC, replacements, overdue invoices), notices, center-wide stats. |
| `/admin/users` | Role-tabbed, paginated user management. |
| `/admin/users/new` | Create a user directly (active immediately, no approval step); NRIC auto-derives DOB/gender. |
| `/admin/classes` | Class grid — Level tabs → Day sidebar → Start-time chips → cards, with center-wide stats. |
| `/admin/classes/[id]` | Class detail: roster, attendance pattern, per-student homework/participation/quiz analytics. |
| `/admin/enrolments` | Filterable enrolments table. |
| `/admin/enrolments/new` | Wizard: year group → subject → class time → students. |
| `/admin/reports` | Revenue, attendance trend, at-risk students. |
| `/admin/fees` | Invoice list, status/period filters, revenue stats. |
| `/admin/fees/new` | Batch-create invoices (auto-priced), Billing Month restricted to current + 2 prior months. |
| `/admin/fees/[invoiceId]` | Invoice detail/edit, line-item breakdown, reminder button. |
| `/admin/mc` | MC queue (Pending/Approved/Rejected); auto-closes stale pending requests on load. |
| `/admin/mc/leave` | Leave Entitlement & Payroll ledger. |
| `/admin/mc/cover` | Cover-gap board; matches free tutors against leave-created gaps; shows volunteer offers. |
| `/admin/replacements` | Replacement request queue; Standard/level sidebar + Pending/Approved/Rejected tabs. |
| `/admin/transport` | Routes, active reservations, driver leave gaps, route-change requests (table). |
| `/admin/transport/routes/new` | Create a route + assign a driver. |
| `/admin/transport/routes/[routeId]` | Edit a route. |
| `/admin/content` | Notices / Page Wording tabs (see §11). |
| `/admin/content/[key]` | Edit one content slot's wording, or add/edit a content block. |
| `/admin/settings` | Center settings, Subjects (level-checkbox batch create — see §11), lookup tables. |
| `/admin/settings/subjects/[subjectId]` | Edit one subject's name/description/syllabus (single subject, single level). |
| `/admin/settings/options/[table]` | Edit one lookup-table row. |

### Tutor (12 routes)
`/tutor` (dashboard) · `/tutor/attendance` · `/tutor/gradebook` (confirm/
override auto-scored quizzes) · `/tutor/homework` · `/tutor/materials` ·
`/tutor/quizzes` · `/tutor/replacements` · `/tutor/students` (performance
table + test-result dialog) · `/tutor/timetable` · `/tutor/cover` ·
`/tutor/mc` · `/tutor/mc/new`.

### Student (11 routes)
`/student` (dashboard) · `/student/timetable` (+ reschedule button) ·
`/student/enrolment` · `/student/enrolment/[subjectId]` (syllabus + slot
picker) · `/student/results` · `/student/transport` (booking + driver's last
location) · `/student/homework` (homework + quiz runner) ·
`/student/attendance` · `/student/fees` · `/student/application/mc` · `/student/application/mc/new`.

### Parent (8 routes)
`/parent` (dashboard + child switcher) · `/parent/enrolment` (add/drop a
child's classes) · `/parent/messages` (composer, per-tutor threads) ·
`/parent/pickup` · `/parent/progress` · `/parent/payments` · `/parent/mc` ·
`/parent/mc/new`.

### Driver (6 routes)
`/driver` (dashboard) · `/driver/duty` (on/off toggle, shares live location)
· `/driver/students` (route-grouped pickup order, one-tap mark) ·
`/driver/availability` (+ route-change requests) · `/driver/mc` ·
`/driver/mc/new`.

### Framework plumbing
`app/page.tsx` (role redirect), `layout.tsx`, `error.tsx`, `not-found.tsx`,
`app/api/auth/[...nextauth]/route.ts`.

---

## 6. Server actions & queries (every exported function)

### `lib/actions/` (16 files)

**result.ts** — `ok`, `fail`, `firstErrors`, `guarded` (the shared
`ActionResult` plumbing every action uses).

**enrolment.ts** — `enrolInCourse` (capacity/duplicate/clash checks),
`dropCourse`.

**timetable.ts** — `saveCourseOffering` (create/update, tutor-clash check),
`deleteCourseOffering` (refuses if enrolled students exist),
`generateSessionsForWeek` (idempotent session materialisation).

**auth.ts** — `signInAction`, `signOutAction`, `registerAction`
(self-service, blocks Admin self-registration).

**attendance.ts** — `markAttendance` (preserves MC-auto-excused rows),
`cancelSession`.

**messages.ts** — `sendMessage` (creates thread on first contact; verifies
the named tutor actually teaches the named student).

**coursework.ts** — `createHomework`, `deleteHomework`, `submitHomework`,
`createQuiz`, `deleteQuiz`, `submitQuiz` (provisional auto-score),
`gradeSubmission` (tutor confirm/override), `createTestResult` (verifies
tutor teaches that subject to that student), `addCourseMaterial`,
`deleteCourseMaterial`.

**demo.ts** — `switchDemoAccount` (dev-only).

**content.ts** — `savePageContent`, `saveContentBlock`, `deleteContentBlock`,
`toggleContentBlock`, `moveContentBlock`.

**user-admin.ts** — `createUser` (NRIC-derived DOB/gender, role profile
creation).

**announcements.ts** — `postAnnouncement`, `retireAnnouncement`,
`markAnnouncementRead` (upsert — idempotent).

**mc.ts** — `submitMCApplication`, `reviewMCApplication` (approval deducts
balance + auto-excuses attendance + creates cover slots), `assignCover`,
`reopenMCApplication` (refunds balance, removes auto-excused rows),
`autoRejectStaleRequests`, `withdrawMCApplication`, `setLeaveEntitlement`
(refuses below days-already-used), `applyToCover`, `withdrawCoverRequest`,
`reviewCoverRequest` (auto-rejects other bids for the same slot on
approval). Internal (unexported) helpers: `countUnarrangedSessions`,
`createCoverForTutor`, `excuseOverlappingSessions`.

**transport.ts** — `createReservation`, `cancelReservation`,
`updatePickupTime`, `saveRoute`, `setDriverAvailability` (overlap check),
`removeDriverAvailability`, `pingDriverLocation` (prunes >24h pings),
`setDutyStatus` (clears location on going off duty), `markPickupDrop`,
`requestRouteChange`, `withdrawRouteChange`, `reviewRouteChange`.

**replacement.ts** — `requestReplacement` (ownership/enrolment + duplicate
check), `reviewReplacementRequest` (approval cancels original + creates
replacement in a transaction; **checks for tutor-double-booked and
room-double-booked at the proposed time** — added this session, see §11).

**billing.ts** — `updateInvoice`, `createInvoice` (batch, auto-priced,
skips already-billed/nothing-to-bill students; **period restricted to
current + 2 prior months, both client and server-side** — see §11),
`sendPaymentReminder` (logs only — no email/SMS),
`refreshOverdueInvoices`. Internal: `nextInvoiceNumber`.

**admin.ts** — `setUserStatus`, `assignRole`, `createSubject` (**batch,
one row per ticked grade level with its own fee — rewritten this session,
see §11**), `updateSubject`, `deleteSubject`, `saveLookupOption`,
`updateSetting`, `adminSetEnrolment`, `adminEnrolStudents`, `setSubjectFee`.

### `lib/queries/` (16 files)
Every file's functions are listed in full detail in the codebase itself
(each file is short and single-purpose); at a glance, one query module per
domain: `driver.ts`, `table.ts` (pagination helpers), `classes.ts`,
`parent.ts`, `tutor.ts`, `content.ts`, `leave.ts`, `client-safe.ts`
(compile-time Decimal guard, no runtime exports — see §7), `payroll.ts`,
`enrolment.ts`, `settings.ts`, `common.ts` (date helpers + dropdown lists +
`getNotifications`), `announcements.ts`, `cover.ts`, `student.ts`,
`admin.ts` (the largest — every admin list/dashboard/report query).

---

## 7. Cross-cutting conventions & gotchas (read before changing shared code)

These are things that broke once, were fixed, and now have a guard or a
documented reason — don't re-introduce them.

### Authorization — two layers, both ends checked
1. `proxy.ts` (Next 16's `middleware.ts`) keeps a signed-in user out of
   another role's URL space — **convenience, not the real protection.**
2. `lib/auth/guards.ts` — `requireRole`/`requireRoleForAction` (role check),
   `assertCanAccessStudent` (parent→own children, tutor→own enrolled
   students only), `assertOwnsOffering`/`assertOwnsRoute` (resource
   ownership). Parent screens re-verify the `?child=` query param against
   the caller's linked set on **every** request (`resolveSelectedChild`).

   **Both ends of a relationship must be checked, not just the caller's.**
   Starting a message thread verifies the *tutor* actually teaches the
   child, not only that the parent is linked to them (`tutorId` arrives from
   the form, so a forged value must still fail). Recording a test result
   verifies the *subject* is one the tutor actually teaches that student.
   `recordedById` is stamped on every result since a grade has no correcting
   entry.

   A denied page returns HTTP 200, not 403/404 — these routes stream, so
   headers are already flushed by the time an ownership check throws; React
   swaps in `not-found.tsx` client-side. The RBAC probe script checks
   **response bodies**, not status codes, because of this.

### What reaches the browser (RSC serialization)
Any row passed from a Server Component to a Client Component is serialized
into the RSC payload and sent to the browser, **even if nothing visibly
renders it.** Every query feeding a client table must `select` only the
columns the table renders — never `include` a whole relation. A past
`include: { user: true }` sent every listed student's IC number, DOB,
address, phone and email to render just a name; narrowing it cut one route's
payload from 301kb to 217kb. `npm run smoke` fails if any response body
contains an IC/DOB/address field name or a bcrypt hash prefix.

### Prisma `Decimal` cannot cross the client boundary
React cannot serialize a Prisma `Decimal` instance into a Client Component —
it fails with "Only plain objects can be passed to Client Components," and
the **build and tests still pass**; only the browser console shows it. Money
is converted to `number` inside the query (e.g. `listInvoicesPaged`), and
`lib/queries/client-safe.ts` makes a regression a **compile error** by
walking each client-facing row type and failing the build if a `Decimal`
shape appears anywhere in it. Add an entry there for any new row type handed
to a `"use client"` component.

### Password hashes never leave the database
`lib/db/prisma.ts` constructs the client with `omit: { user: { passwordHash:
true } }` globally. The sign-in query in `lib/auth/auth.ts` is the **one**
place that opts back in (`omit: { passwordHash: false }`). The client's type
must be `ReturnType<typeof createPrismaClient>` (inferred), never annotated
as bare `PrismaClient` — a bare annotation silently discards the `omit`
config.

### Timezone — "today" means Kuala Lumpur, not UTC
Session/invoice/homework dates are `@db.Date` (no zone). `startOfToday()`
reads through `Intl.DateTimeFormat` in `CENTER_TIME_ZONE` and returns UTC
midnight for that calendar day. Using `getUTCDate()` instead put the whole
app a day behind for the first 8 hours of every local day.
`tests/dates.test.ts` pins the two boundary times that break under the naive
approach. If the center ever relocates, `CENTER_TIME_ZONE` is the one thing
to change.

### MC/leave auto-excuses attendance, and that lock is real
Approving an MC application auto-marks every overlapping session's
attendance `EXCUSED` for that person, in the same transaction as the
approval. `markAttendance` explicitly **refuses to let a tutor overwrite**
that specific auto-excused row by hand (matched by its exact note text). If
a student shows up despite an approved leave, the tutor's `PRESENT` mark
from that day is preserved — the auto-excuse only ever fills a gap, never
overwrites a human's mark.

### Encoding
`tests/encoding.test.ts` scans the whole source tree for mojibake (UTF-8
read as ANSI, e.g. an em dash becoming `Â€"`) — this happened once via a
PowerShell codemod using `Get-Content -Raw`. Use
`[System.IO.File]::ReadAllText` in PowerShell, or write codemods in Node.

### Every destructive control needs a confirm prompt
`tests/destructive-confirm.test.ts` scans every `.tsx` file and fails if any
`<ActionButton variant="danger">` lacks a `confirm=` prop — `ActionButton`
fires **immediately** without one.

### `"use server"` files may only export async functions
`tests/use-server-exports.test.ts` enforces this Next.js bundler rule (not
caught by `tsc`), plus a specific regression guard that `tab-parts.tsx`
(plain functions, no hooks) stays out of the client boundary so the
server-rendered tab bars (`RoleTabs`, `MCTabs`) can still import it.

### NRIC (Malaysian IC) handling
`lib/nric.ts`: `normaliseNric()` strips non-digits; `readNric()` parses a
12-digit NRIC (`YYMMDD-PB-###G`), infers the century from today's date,
rejects invalid calendar dates (e.g. 31 Feb), and derives `dateOfBirth` +
`genderCode` (odd last digit = male). Used live in Create User — typing the
NRIC **locks** Date of Birth and Gender so they can't disagree with the IC.

### Driver location is real GPS, foreground-only, not a live tracker
While on duty, the driver's own browser tab pushes a location ping roughly
every 30s (`navigator.geolocation.getCurrentPosition`), pausing on
`visibilitychange`. Students/parents see "last known location, updated Xm
ago" on a static OpenStreetMap `<iframe>` embed — **not** a continuously
updating map, and the UI says so. All pings are deleted the instant the
driver goes off duty; nothing older than 24h survives regardless.

### Two notification systems — don't conflate them
- **Top-bar bell** (`getNotifications` in `lib/queries/common.ts`) —
  computed fresh from live state every page load (overdue invoices, homework
  due soon, etc.). No persistence, no per-user read/unread state.
- **Announcements / Notice board** — a genuinely persisted system
  (`Announcement` + `AnnouncementRead`), with a real per-user `readAt`
  timestamp.

### Admin-editable content — two separate systems, on purpose
- **Page copy** (`PageContent`/`ContentBlock`, edited at Admin → Page
  Content) — every editable slot is *declared* in `lib/content/registry.ts`
  rather than discovered from the DB, so an unknown key from a forged form
  is rejected and a page always has fallback wording. Clearing a field
  restores the built-in text. Placeholders like `{gradeLevel}` fill per
  student. Blocks render as plain text, never HTML.
- **Subject copy** (name/description/syllabus) — plain data on the `Subject`
  row, edited at Admin → Settings.

### Bounded lists — nothing renders an unbounded query
List screens use the server-paginated `DataTable` (URL-driven search/
filter/sort/page — the server queries `skip`/`take` + `count`, never
fetch-all-then-slice). The two dashboard-style screens that aren't tables
cap explicitly and say so in the UI: Parent → Progress (20 most recent per
panel), Admin → Reports (flags every at-risk student, but only *displays*
the worst 15 — the headline stat still reports the true total). This one
change took the Reports route from 414kb to 226kb.

### This session's additional gotchas (new — not yet in any test)
- **React 19 Strict Mode double-invokes a client-dispatched Server Action in
  development** (not production). If a form's submitted value is read from
  live DOM state (e.g. a checkbox's `checked`/`disabled` attributes, which a
  server-driven re-render can flip mid-flight after the *first* invocation
  succeeds), the *second*, phantom invocation can read different data than
  the first and produce a confusing "failed" result even though the real
  submission already succeeded. Fixed in `CreateInvoiceForm.tsx` by backing
  the submission with hidden inputs sourced from component state
  (`picked`), not from the live checkbox DOM — so both invocations submit
  identical data and the second one degrades gracefully (server-side "already
  billed" skip) instead of erroring. **Any other multi-select form that ties
  submission directly to a checkbox's live `checked`/`disabled` state is at
  risk of the same bug.**
- **`flex-shrink: 0` combined with `flex-wrap` on the same element is
  self-defeating.** `shrink-0` pins the element to its unwrapped max-content
  width, so it never gets squeezed enough to trigger its *own* wrap — the
  row overflows the viewport instead of wrapping its children onto a second
  line. (Found on `/admin/settings`'s Subjects row at 375px.)
- **`items-end` on a flex row where one sibling is a multi-line label+input+
  hint block and the other is a single button aligns the button to the
  bottom of the whole block — level with the hint text, not the input.**
  Any "Save button beside an Input with a hint" pattern needs the hint
  rendered *outside* the aligned flex row (see `SettingRow.tsx`,
  `EntitlementRow.tsx`).
- **`<input type="date">` / `<input type="time">` ship their own webkit
  spin-button pseudo-element, separate from `<input type="number">`'s.**
  Suppressing the number spinner does not suppress this one — needs its own
  `input[type="date"]::-webkit-inner-spin-button` rule (now in
  `app/globals.css`).

---

## 8. Testing & verification tooling

### Vitest (301 tests / 27 files)
Integration tests hit server actions **directly** against a proxy-backed
Prisma mock (`tests/helpers/prismaMock.ts`) — any `prisma.model.method(...)`
touched is auto-created as a `vi.fn()`; no real database in the suite.
**Convention in this codebase: every new guard is mutation-tested** —
temporarily break the guard in the source, confirm the new test fails,
restore it, confirm it passes again. Read-through alone is not treated as
sufficient verification here.

Three files are meta/regression guards rather than business-logic tests:
`destructive-confirm.test.ts`, `encoding.test.ts`, `use-server-exports.test.ts`
(all described in §7).

### Live verification scripts (`scripts/`, Playwright-driven, hit a real
running dev server — **not** a declared `package.json` dependency, see §10)

| Script | npm command | What it does |
|---|---|---|
| `smoke.mjs` | `npm run smoke` | Signs in as each role, fetches every route that role owns, asserts it rendered (h1 present, streaming reveal script present) — **and** fails if any response body contains a bcrypt hash or a sensitive field name (IC, DOB, address). Checks server HTML, not a rendered browser, since automation doesn't always run React's inline reveal script. |
| `audit.mjs` | `npm run audit:a11y` | Static a11y audit: single `<h1>`, heading order, labelled controls, named buttons/links, table captions, plus a 375px mobile pass (44px touch targets, fixed widths wider than viewport, tables with no scroll container). |
| `rbac-probe.mjs` | `npm run rbac` | Reads real ids from the DB, then tries to open them as a *different* account over HTTP and asserts it fails — with a positive control (the same account opening its own record must still succeed). |
| `responsive.mjs` | `npm run responsive` | Real-browser layout check at 375/768/1280px; flags anything wider than its viewport that isn't inside an intentional `overflow-x` scroller. |
| `census.ts` | `npm run census` | Row count per table, smallest first — flags empty tables (missing seed data vs. a real bug). |
| `perf.mjs` | `npm run perf` | Warm response time + HTML size per route per role, slowest first. |
| `empty-states.mjs` | `npm run empty-states` | Signs in as each seeded demo account and lists every `EmptyState` it actually renders — catches a screen that's empty *for the account that owns it specifically*, which `census.ts` (table-wide) can't see. |

`npm run check` = `tsc --noEmit && vitest run && next build`.
`npm run check:live` = `smoke && audit:a11y && rbac && responsive` (the four
above that are wired together) — **not** `census`/`perf`/`empty-states`,
which are standalone diagnostics run manually.

---

## 9. Design system conventions

- **Tokens** live in `app/globals.css` under `@theme` (Tailwind v4 CSS-first
  config) — no component contains a raw hex value.
- **`ActionForm` / `ActionButton` / `StepForm`** (`components/feature/
  ActionForm.tsx`, `StepForm.tsx`) wrap every server-action form/button in
  the app: consistent error banner, toast on success, pending-state
  disabling, and (for `StepForm`) a multi-step wizard where every step stays
  mounted (`hidden`, not unmounted) so one native `<form>` submits the whole
  thing and nothing typed on an earlier step is lost.
- **`DataTable`** (`components/ui/DataTable.tsx`) — the one table behind
  every list screen. Search/filter/sort/column-visibility/page-size/page-
  number all live in the URL (shareable links), server does the querying.
- **`Field`/`controlClasses`** (`components/ui/Field.tsx`) — shared
  label+error+hint wrapper and base input styling used by `Input`,
  `Select`, `DatePicker`, and any hand-composed control (like the new
  Subjects level-checkbox fee inputs).
- Buttons: `primary`/`secondary`/`ghost`/`ghostDanger`/`destructive`/
  `success`/`danger` variants, `sm`/`md` sizes (44px minimum touch target;
  `sm` only shrinks from `md:` up). `ghostDanger` (plain at rest, red on
  hover) exists specifically for Cancel/Reject/Withdraw actions sitting
  beside a primary action — `danger` (red at rest) is reserved for
  standalone destructive buttons.

---

## 10. What's not built / what to build next

Roughly in priority order.

1. **Playwright isn't a declared dependency.** `scripts/{smoke,audit,
   rbac-probe,responsive}.mjs` all `import { chromium } from "playwright"`,
   but `package.json` has no `playwright` entry anywhere. A fresh
   `npm install` on another machine leaves those scripts (and `check:live`)
   broken until someone notices. Add it as a devDependency; note that
   `npx playwright install` (browser binaries) is a one-time separate step.

2. **No true end-to-end test suite.** The Playwright usage above is
   diagnostic scripts, not a `*.spec.ts` suite with `test()`/`expect()`
   assertions covering real user journeys (sign in → enrol → pay an invoice
   → approve a replacement, etc.) that would run in CI. The smoke/RBAC/
   responsive scripts are a solid foundation to build one on top of.

3. **Payments are manual; there is no email/SMS.** By design for v1 (an
   admin marks invoices paid by hand; reminders are logged, not sent) — a
   real next step only if this needs to scale past internal use.

4. **No CI pipeline.** `check` and `check:live` exist and are fast enough
   for every push, but nothing runs them automatically yet.

5. **Messaging has no tutor inbox.** The server action already validates a
   tutor as a legitimate sender/recipient and creates a proper thread, but
   there is no `app/(tutor)/tutor/messages/` route or any UI for a tutor to
   see or reply — today it only works from the parent side. The backend
   groundwork is there; the tutor-facing screen isn't.

6. **Subjects redesign only covers creation.** The new level-checkbox
   batch-create flow (this session) handles adding subjects across levels
   in one submit; the single-subject *edit* screen still edits one
   subject/one level at a time — fine as-is, but worth knowing if a future
   ask is "bulk-edit fees across levels."

7. **Cosmetic/UX polish is fairly exhausted** for the screens covered across
   this project's sessions (Users, Fees, MC, Classes, Replacements,
   Transport, Page Content, Settings). Only worth another pass against new
   screens or a fresh batch of real user screenshots.

8. **Production readiness housekeeping**: `AUTH_SECRET`/`DATABASE_URL` are
   still local-machine-only — generate real ones before this leaves a
   single machine (`openssl rand -base64 32` for `AUTH_SECRET`).

   Backup/restore now has a real procedure: `scripts/backup-db.sh` (a
   `pg_dump`, custom format) and `scripts/restore-db.sh` (with a
   confirmation prompt, meant for a scratch database). Run the restore
   drill below and record the date here — an untested restore is an
   unverified assumption, not a backup plan:

   ```bash
   npm run db:backup                                    # writes ./backups/tuition-system-<timestamp>.dump
   DATABASE_URL=<a scratch db url> npm run db:restore -- backups/tuition-system-<timestamp>.dump
   ```

   Last restore drill: 19 August 2026 — row counts (`invoice`, `mc_application`,
   `user`) matched the source exactly after restore. Schedule this quarterly
   and update the date each time. RPO/RTO still needs a number from whichever
   hosting provider ends up running production — if it offers point-in-time
   recovery (Neon/Supabase/RDS all do), that PITR window *is* the RPO; this
   script's own cadence (e.g. nightly, via cron or a scheduled CI job) is the
   RPO if self-managing Postgres instead. RTO is "however long a restore
   drill actually takes," measured, not guessed.

   IC numbers (`User.icNumber`) are stored as plain text, relying entirely on
   whatever at-rest disk encryption the hosting Postgres provider applies by
   default. Confirm that's actually enabled in the provider's dashboard
   before go-live (most managed providers — RDS, Neon, Supabase — default
   this on, but it should be a verified setting, not an assumption). If this
   field ever needs encryption beyond that, `pgcrypto`'s
   `pgp_sym_encrypt`/`pgp_sym_decrypt` (keyed by a secret outside the
   database) is the option — not attempted here, since it changes how the
   column can be queried/looked-up and needs a real deployment to test
   against, not a code change made speculatively.

### Deviations from the spec (deliberate, documented in code)
1. Tailwind v4, no `tailwind.config.ts` (tokens moved into CSS `@theme`).
2. Prisma pinned to v6 (v7 needs `prisma.config.ts` + a driver adapter).
   Next.js stays on 16 — a Next 15 pin was only an experiment while
   diagnosing a suspected streaming-skeleton bug that turned out not to be a
   real bug (see below); it made no difference either way.
3. No "Pay Now" button (spec lists one; no payment gateway in v1 by
   design) — the fees screen explains how to pay and who confirms it
   instead.

Two production-build settings worth knowing, found while verifying a real
build: `trustHost: true` in `lib/auth/config.ts` (without it, Auth.js
silently bounces every sign-in back to `/login` in production), and
`turbopack.root` in `next.config.ts` (a stray `package-lock.json` in a
parent directory made Turbopack infer the wrong workspace root).

### Streaming skeletons — not actually broken
Every role section has a `loading.tsx` rendering a shaped `PageSkeleton`.
An earlier diagnosis concluded these boundaries were broken and (briefly)
removed them — that diagnosis was wrong. The server response is correct;
the symptom (page stuck on skeleton, content parked in a hidden `<div
id="S:0">`) only appears in automation that doesn't execute React's inline
`$RC(...)` reveal script. Verify with:
```bash
curl -s http://localhost:3100/some-route | grep -c '\$RC('
```
If you see a stuck skeleton in a real browser, that's a new bug — if only
in automation, check for `$RC(` in the raw HTML before suspecting the app.

### Not built at all (per spec §8, confirmed intentional)
No native app, no background (non-foreground) GPS, no multi-tenancy, no
payment gateway, no dark mode, no decorative visuals. No `branchId` in the
schema.

---

## 11. This session's changes (most recent work, in order)

This is the tail end of a long project history (37 prior tracked milestones
covering the initial build, schema rewrite, every role's screens, the
reusable `DataTable`, realistic seed data, the full test suite, and repeated
UI/accessibility/responsive passes). This session's batch, most recent
first:

- **Subjects redesign** (`Settings → Subjects`): replaced the single Level
  dropdown with **Form-level checkboxes** — tick multiple levels, get one
  Subject row created per level in one submit, each with its own
  auto-generated code (base code + level suffix, e.g. `ACC-F4`/`ACC-F5`) and
  its own fee input. Server-side (`createSubject` in `admin.ts`) processes
  levels sequentially (not `Promise.all`) so each iteration's uniqueness
  check sees the previous iteration's insert; a clash on one level skips
  just that level rather than failing the whole batch. Mutation-tested.
- **Replacement Approval**: added a Standard/level sidebar filter, mirroring
  the Classes page's Day sidebar pattern (level → count pills, URL-driven).
- **Page Content**: split into **Notices** / **Page Wording** tabs — was one
  long page mixing two unrelated jobs (posting announcements vs. rewording
  page copy).
- **Classes roster table**: removed the redundant per-row "Form 5" label
  under each student's name — the page header already states the level once.
- **Replacement clash detection**: `reviewReplacementRequest` now blocks a
  replacement that would double-book the *same tutor* or the *same room* at
  the proposed time (previously only checked the class's own date clash),
  including a regression test for the case where both the current and a
  competing class have no room assigned (`room: null` must not be treated as
  "the same room").
- **Fees — invoice creation double-error bug** (real bug, reproduced and
  fixed): described in §7's "React 19 Strict Mode double-invoke" gotcha.
- **Fees — Billing Month window**: restricted to current month + 2 prior,
  both in the UI dropdown and re-validated server-side
  (`isCreatablePeriod`), so a hand-built request can't reach a month the
  picker never offered.
- **MC Approvals / Settings alignment**: fixed the "Save button not beside
  input" bug described in §7 (hint text was pulling `items-end` alignment
  down past the input).
- **Native date/time input spinner**: suppressed via CSS (separate
  pseudo-element from the number-input spinner already handled).
- **`ReviewMCForm.tsx`**: swapped the single-line rejection-reason `Input`
  for the multi-line `Textarea`, matching the convention used everywhere
  else in the app for free-text reason fields.
- **Button color pass**: added a `ghostDanger` variant (plain at rest, red
  on hover) for Cancel/Reject/Withdraw actions that were previously either
  colorless or too visually loud (`danger`, red at rest) for how often
  they're clicked.
- **Native scrollbar-button suppression**: the stray "^ v" nubs some Windows
  browsers draw on classic scrollbars were CSS chrome, not app markup.
- Earlier in this session: date format consistency (`d/m/yyyy` everywhere),
  a `StepForm` React crash fix (calling a foreign component's `toast()`
  during render instead of in `useEffect` — "Cannot update a component
  while rendering a different component"), and the tutor/room clash
  detection above.

All of the above were verified via the full `check` + `check:live` pass
(build clean, 301/301 tests, 53/53 smoke routes, 0 a11y issues, RBAC clean,
81/81 responsive views — two routes, `/admin/replacements` and
`/admin/content`, were added to `responsive.mjs`'s route list this session
since they predated it) plus targeted Playwright screenshots read back for
visual confirmation (the in-app Browser pane could not composite frames
this session, so verification used headless Playwright + screenshot files
read via the file-reading tool instead of live browser interaction).
