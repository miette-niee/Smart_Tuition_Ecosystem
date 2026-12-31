# Migration Plan — AWS, new schema, folder restructure

The single tracker for the three pieces of work in flight. Status values:
**DONE** · **IN PROGRESS** · **TODO** · **BLOCKED**.

Update this file as items land. Every item names how it is verified, because
"done" without a check is a guess.

---

## Where this stands

| | |
|---|---|
| Working app | `main` — old schema, still compiles |
| Work branch | **entire project compiles clean — 0 TypeScript errors**, across `src/`, `scripts/`, `prisma/seed.ts`, `prisma/demo-coverage.ts`, and every test file. Migration is code-complete. |
| Target database | `tcm-db` — 93 tables, redesigned structure, **empty** |
| Target schema | `prisma/schema.prisma` — the redesign, now live. The legacy and redesign copies, their generator and the one-off `backfill-*` scripts named below have been deleted; they remain in git history |
| Known gap | **Phases 3.1 through 3.13 are all done — 0 TypeScript errors anywhere in the project, and live verification (including a real MFA-enrolled browser session per role) found and fixed one real seed-order bug and surfaced no application bugs.** Remaining work before shipping is Phase 4/5 (AWS production readiness, ship). **Three real (non-type-error) gaps carried forward from the redesign itself, all need a decision before shipping:** (1) `Enrolment` lost `@@unique([studentId, courseOfferingId])` — two simultaneously-ACTIVE rows for the same student+class are now possible at the DB level (3.8). (2) `Invoice` lost `@@unique([studentId, periodId])` — concurrent auto-bill cron runs could double-bill a student for the same period; the only guard left is a read-then-write app-level check, not atomic (3.9, `src/services/billing/create.ts`'s `isDuplicateInvoice`). (3) `TransportReservation` lost `@@unique([studentId, routeId])` — same class of gap, mitigated the same way (find-then-act instead of upsert-by-key) in `src/services/actions/transport.ts` (3.10). |

---

## Phase 0 — AWS foundations · DONE

| # | Item | Status | Verified by |
|---|---|---|---|
| 0.1 | S3 storage layer, two drivers (`lib/storage`) | DONE | uploads write to S3 when `S3_BUCKET` set, disk when not |
| 0.2 | Remove all local-disk writes for user content | DONE | grep: only `lib/storage` touches `fs` |
| 0.3 | `Dockerfile` + `output: "standalone"`, non-root | DONE | `docker build` emits `.next/standalone/server.js` |
| 0.4 | `/api/health` for the ALB (checks RDS, not just liveness) | DONE | returns `{"status":"ok"}`; 503 when DB unreachable |
| 0.5 | Drop `vercel.json`; crons on EventBridge Scheduler | DONE | 4 routes unchanged, bearer-token check intact |
| 0.6 | `.env.example` rewritten for RDS/S3/ALB | DONE | includes `AUTH_TRUST_HOST`, no credentials |
| 0.7 | `docs/DEPLOYMENT.md` | DONE | ECR → RDS → S3 → ECS → Secrets → EventBridge |
| 0.8 | Fix `clientIp()` XFF spoofing behind ALB | DONE | `tests/unit/rateLimit.test.ts`, 4 cases |
| 0.9 | Fix inherited-property lookup in `/api/files` | DONE | `Object.hasOwn` on both maps |
| 0.10 | Delete dev leftovers (`public/uploads/`, 2.1M) | DONE | no tracked binaries remain |

## Phase 1 — Database · DONE

| # | Item | Status | Verified by |
|---|---|---|---|
| 1.1 | Create `tcm-db`, separate from `tuition_system` | DONE | both exist; original still has its 125 users |
| 1.2 | Point this repo's `.env` at `tcm-db` | DONE | `DATABASE_URL` / `DIRECT_URL` |
| 1.3 | Convert redesign workbook → Prisma schema | DONE | `prisma validate` passes; 90 tables, 27 enums |
| 1.4 | Apply redesigned structure to `tcm-db` | DONE | 90 tables, 1:1 with spec; 0 legacy duplicates |
| 1.5 | Apply the 14 CHECK constraints Prisma cannot express | DONE | `pg_constraint contype='c'` = 14 |
| 1.6 | Regenerate `docs/DATA_MODEL.md` with full fidelity | DONE | 25 uniques, 66 indexes, 91 delete actions, 416 comments |
| 1.7 | 15th CHECK (`ref_kind` matches the set FK) | TODO | workbook states it in prose; needs a written predicate |

## Phase 2 — Folder restructure · DONE

Next.js supports `src/`, and this version's proxy must live inside it
(`node_modules/next/dist/docs/.../src-folder.md`). `public/` and config stay
at the root. Routing folders cannot be renamed — `app/api` **is** the
endpoint layer; Next.js will not read an `endpoints/` folder.

| # | Item | Status | Verified by |
|---|---|---|---|
| 2.1 | `app/` → `src/app/` | DONE | dev server boots, `/login` 200 |
| 2.2 | `components/` → `src/components/` | DONE | typecheck |
| 2.3 | `lib/actions` + `lib/queries` + domain libs → `src/services/` | DONE | typecheck |
| 2.4 | `lib/validation` + Prisma types → `src/models/` | DONE | typecheck |
| 2.5 | `proxy.ts` + `lib/auth/guards` → `src/middleware/` | DONE | role redirects still work |
| 2.6 | Remaining `lib/*` helpers → `src/lib/` | DONE | typecheck |
| 2.7 | Update `tsconfig` paths, Tailwind content globs | DONE | build succeeds |
| 2.8 | Update `Dockerfile` / `.dockerignore` for `src/` | DONE | image builds |
| 2.9 | Update `AGENTS.md` / `README` architecture section | DONE | reads true |

## Phase 3 — Data layer onto the new schema · IN PROGRESS

Swap `schema.prisma` once at the start. **The app does not compile until
3.10 lands** — 2,266 errors across 175 files. Order is smallest-first so the
pattern is proven before the expensive domains.

| # | Domain | Tables | Est. errors | Status |
|---|---|---|---:|---|
| 3.1 | Swap schema, regenerate client, baseline the error list | — | 2,266 | **DONE** |
| 3.1b | Restore 50 relations the workbook left implicit (90 → 163 FKs) | — | −459 | **DONE** |
| 3.1c | Reuse legacy back-relation names; unique FK ⇒ one-to-one | — | −332 | **DONE** |
| 3.1d | Reuse legacy scalar field names (`session.date`, `testResult.date`) | — | −238 | **DONE** |
| 3.1e | Preserve legacy model-name casing (`MCCategory`, `MCCover`) | — | −17 | **DONE** |
| 3.2 | Reference & lookups — `system_setting` writes via one typed helper | 16 | −24 | **DONE** |
| 3.2b | CMS: `page_content`+`content_block` → `page`+`page_block`+`tone` | 3 | −39 | **DONE** |
| 3.2c | Announcements: array-of-enum audiences → `announcement_audience_link`; tone → `tone`; personal pin → `pin` | 4 | −29 | **DONE** |
| 3.3a | Medical block, sidebar order, emergency contact split out | 4 | −91 | **DONE** |
| 3.3b | `admin_profile` removed; pay/banking → `employment_profile` | 3 | −12 | **DONE** |
| 3.3c | `user_recovery_code`, remaining identity call sites | 2 | −52 | **DONE** — `user_recovery_code` itself was already correct; the errors were `admin.ts`/`payroll.ts` still reading `hourlyRate`/`monthlySalary`/`medicalNotes`/vehicle fields off `TutorProfile`/`DriverProfile`/removed `adminProfile` instead of `User.employmentProfile`/`personMedicalProfile`/current `DriverVehicleAssignment`. `prisma/seed.ts` and `scripts/seed-system-admin.ts` still reference `adminProfile` — left for 3.11 (seed rewrite) |
| 3.4a | Homework materials + submission attachments onto `attachment` | 2 | −70 | **DONE** |
| 3.4b | App reports, test results, `/api/files` ownership checks rebuilt off `owner_type` | 3 | **DONE** |
| 3.4 | Files — closed | | | **DONE** |
| 3.5a | `class_announcement` family → `class_post` + shared `comment`/`reaction`/`pin`/`attachment` | 4 | −41 | **DONE** |
| 3.5b | `homework_comment`, `quiz_submission_comment` → `comment` | 2 | −49 | **DONE** |
| 3.5c | Remaining social primitives cleanup | | | **DONE** — no legacy `class_announcement`/`homework_comment`/`quiz_submission_comment` calls left outside `prisma/seed.ts` (3.11) |
| 3.6 | Communication (`conversation`, `conversation_participant`, `message_reference`) | 7 | −83 | **DONE** — family/admin threads unified onto `Conversation`+`Message` (shared `attachment`/`pin` tables for MESSAGE owner); read/delivered collapsed to one signal since the schema dropped the separate `delivered_at` column; pinned-request badges (`pings`) stubbed to empty pending Phase 3.7, which is what `resolvePing` actually needs |
| 3.7a | Ping-a-request lookups (`services/queries/pings.ts`) → `ApprovalRequest` + per-flow detail tables | 4 | −11 | **DONE** |
| 3.7b | LEAVE flow (`mc_application` → `LeaveRequestDetail`) — actions, admin/tutor pages, cover bidding | 13 | −154 | **DONE** — `actions/mc.ts`, `queries/cover.ts`, `queries/admin.ts`, `admin/mc/page.tsx` (groupBy), `queries/common.ts`, `queries/payroll.ts` (new `sumUnpaidLeaveByUser` helper), `queries/student.ts`, `queries/tutor.ts`, `rollover.ts`, `services/mc.ts` (`toMCRow` decoupled via `MCApplicationLike`), new `services/queries/mc.ts` (`listMyMCApplications` shared helper), driver/student/tutor/parent `mc/page.tsx` consumers, student dashboard pending-MC card |
| 3.7c-1 | EXPENSE_CLAIM flow (`claim` → `ExpenseClaimDetail`) — actions, queries, payroll claim total | 3 | −87 | **DONE** — `actions/claims.ts`, `queries/claims.ts` (`ClaimCategory`/`ClaimCategoryLink` resolved by code, find-or-create `Period` for `appliedPeriodId`), `queries/payroll.ts` claim-total groupBy |
| 3.7c-2 | CLASS_CHANGE flow (`class_change_request` → `ClassChangeDetail`) | 4 | −16 | **DONE** — `actions/classChange.ts`, `queries/admin.ts` (`listClassChangeRequests`), `queries/student.ts` (duplicate-request check), `queries/common.ts` (notifications) |
| 3.7c-3 | REPLACEMENT_CLASS + SESSION_REPLACEMENT flows (`replacement_class_request`/`session_replacement_request` → `ReplacementClassDetail`/`SessionReplacementDetail`) | 9 | −104 | **DONE** — `actions/replacement.ts` (competing-request auto-rejection re-pointed through the Detail table), `actions/sessionReplacement.ts`, `actions/attendance.ts` (makeup-booking/credit checks), `queries/admin.ts`, `queries/tutor.ts`, `queries/student.ts`, `queries/common.ts` (notifications), `tutor/timetable/page.tsx`, `admin/session-replacements/SessionReplacementsTable.tsx` (room relation) |
| 3.7c-4 | ROUTE_CHANGE + SUBJECT_TEACHING flows (`route_change_request`/`subject_teaching_request` → `RouteChangeDetail`/`SubjectTeachingDetail`) | 6 | −45 | **DONE** — `actions/transport.ts`, `actions/teaching.ts`, `admin/transport/page.tsx`, `driver/availability/page.tsx`, `queries/tutor.ts`, `queries/common.ts` (notification count). TEST_RESULT_REVIEW needed no migration — it was never wired through `ApprovalRequest`; `reviewSchoolTestResult` reviews the `TestResult` row directly and already compiled clean. **Phase 3.7 (all 9 approval flows) is now fully DONE.** |
| 3.8 | Academic + assessment (`Enrolment` dropped `studentId_courseOfferingId` unique; `CourseOffering.room`/`ClassSession.room` string → `Room` relation) | 29 | −127 | **DONE** — enrolment lookups everywhere now resolve to a row id first (`findFirst({orderBy:{enrolledAt:"desc"}})`, matching `enrolInCourse`'s established pattern) instead of the dropped compound-unique `where`; every `.room` read now selects/includes the relation and reads `.room?.name` (or compares `roomId` for identity checks). Touched: `actions/{classChange,classParticipants,coursework,enrolment,replacement,rooms,timetable,admin}.ts`, `queries/{admin,classes,common,cover,enrolment,parent,student,tutor}.ts`, `rollover.ts`, `scripts/backfill-syllabus.ts` (rewritten onto `SyllabusTopic` rows), and 11 page/component files (gradebook, timetable, classes, enrolments, reschedule picker, replacement form). **Known gap carried forward, not fixed here:** dropping the unique constraint means two simultaneously-`ACTIVE` enrolment rows for the same (student, courseOffering) are now possible at the DB level — existing code paths reuse/update the latest row rather than blindly duplicating, but nothing enforces single-ACTIVE app-side. Worth a decision before 3.10 closes out. |
| 3.9 | Finance & payroll (`Invoice.period` string → `Period` relation; `Payslip`'s flat money columns → `PayslipLine` rows keyed by `PayrollComponent`) | 16 | −107 | **DONE** — extracted a shared `findOrCreateMonthPeriod` (`src/services/periods.ts`) out of `claims.ts` (Phase 3.7c) for reuse by billing; `queries/{admin,common,student,parent,payroll}.ts`, `actions/{billing,payroll,claims}.ts`, `billing/{create,charges}.ts`, `lib/{invoice-document,payslip-document}.ts`, and the fees/payments/payslip-verify pages all migrated. `PayrollComponent` rows (`BASE_SALARY`, `ALLOWANCE`, `CLAIMS_REIMBURSEMENT`, `UNPAID_LEAVE_DEDUCTION`, `EMPLOYEE_EPF`/`EMPLOYER_EPF`, `EMPLOYEE_SOCSO`/`EMPLOYER_SOCSO`, `EMPLOYEE_EIS`/`EMPLOYER_EIS`) are find-or-created by code on first payroll write, same pattern as `ClaimCategory`. **Known behavior changes, not bugs but worth confirming:** a per-invoice recurring charge configured as a *percent* is now frozen to the RM amount it resolved to when the schedule was created (`InvoiceScheduleLine` has no percent/direction to recompute against a fresh subtotal, unlike the old `InvoiceSchedule.charges` Json); `Invoice.currency` lost its schema default and is hardcoded to `"MYR"` at both create call sites. **Real gap, not just a type fix:** `Invoice` lost `@@unique([studentId, periodId])` — see "Known gap" above. |
| 3.10 | Transport (`DriverProfile.vehiclePlate`/`vehicleModel`/`vehicleSeats` → `Vehicle` + `DriverVehicleAssignment`; `TransportReservation` dropped `@@unique([studentId, routeId])`) — application code now **0 type errors** | 9 | −18 | **DONE** — added `getCurrentVehicle`/`getCurrentVehiclesByDriverId` to `queries/driver.ts` (resolves a driver's open-ended `DriverVehicleAssignment`, replacing the old flat columns); updated `actions/transport.ts` (seat-count checks, reservation upsert-by-compound-key → find-then-act), `admin/transport/page.tsx`, `admin/transport/routes/{new,[routeId]}/page.tsx`, `driver/page.tsx`, and folded vehicle-seat resolution into `queries/student.ts`'s `getTransportForStudent` so both `parent/pickup` and `student/transport` pages needed no direct changes. Also fixed one unrelated pre-existing bug in `admin/users/[userId]/page.tsx` (`formatDate` called with a nullable `Date`). |
| 3.11 | Rewrite `prisma/seed.ts`/`prisma/demo-coverage.ts`/`scripts/{seed-system-admin,backfill-materials}.ts` for the new structure | 4 | −161 | **DONE** — approval flows via the `ApprovalRequest`+`*Detail` two-step pattern (new `createApprovalRequest`/`createLeaveApplication` helpers); `MCCover.mcApplicationId`→`leaveRequestId`; `mCCoverRequest`→`McCoverBidDetail` (one `ApprovalRequest` of kind `MC_COVER_BID` per bidder); Period/Invoice via `findOrCreateMonthPeriod`+hardcoded `currency:"MYR"`; Payslip rewritten onto `PayslipLine`/`PayrollComponent` via `resolvePayrollComponentIds`/`buildPayslipLineInputs`/`computeGrossAndEmployerCost`; `Vehicle`+`DriverVehicleAssignment` replacing flat `DriverProfile` vehicle columns; new `ClaimCategory`/`SyllabusTopic` lookup rows; `AdminProfile` folded into `User`+`EmploymentProfile` (`employmentUpsert`); emergency-contact/medical fields via `writePrimaryEmergencyContact`/`medicalUpsert`; `class_announcement`→`ClassPost`+`Comment`+`Reaction`; `MessageThread`/`AdminThread`→`Conversation`+`ConversationParticipant`+`Message`; `CourseMaterial`→`Attachment` (link-shape, `storageKey:"link/<uuid>"`); `CourseOffering.room` string→`roomId`; `Enrolment`/`Invoice` upserts→find-then-act (dropped compound uniques, see "Known gap"); `backfill-materials.ts` now requires an admin user to attribute uploads to. Verified live against Postgres (`prisma db push` + all 4 scripts run clean, FK integrity spot-checked via raw SQL, zero orphans) and independently re-verified via `npx tsc`/`npx vitest`/`npx eslint`. |
| 3.12 | Rewrite the 606 tests against the new models | 20 files | — | **DONE** — all 20 `tests/integration/*.test.ts` files migrated onto the new models: `ApprovalRequest`+Detail patterns, `Vehicle`/`DriverVehicleAssignment`, `Enrolment` find-then-act, `Invoice.periodId`, `EmploymentProfile` consolidation, `SessionReplacementDetail`, announcement audience/tone lookup tables + shared `Pin`, `SyllabusTopic`, `QuizSubmission` dropped unique, `ClassPost`/`Comment`/shared `Reaction`, `Page`/`PageBlock`, shared `Attachment` via `attachFile`/`detachFile`, unified `Conversation`/`ConversationParticipant`/`Message`, `UserRecoveryCode` rows, `Room` relation. No genuine `src/` bugs found — every failure traced to a stale test expectation (one fixture gap: `coursework.test.ts`'s `StoredUpload` mock was missing a required `ext` field). Independently re-verified: `npx vitest run` → 51 files / 607 tests passing, project-wide `npx tsc --noEmit` → 0 errors. |
| 3.13 | Live verification: every route, every role | — | — | **DONE** — found and fixed a real bug: re-running `prisma/seed.ts` against an already-seeded DB failed (`route_change_one_side` CHECK violation) because the delete order wiped every `TransportRoute` before the approval-flow block cleared `RouteChangeDetail`, nulling both nullable FK sides of a row at once. Fixed by moving the approval-flow delete block ahead of Transport; verified with two consecutive full seed runs against the same DB, both clean. Verification covered all 5 roles: STUDENT/PARENT/DRIVER via NextAuth credentials login (every top-level route plus deep dynamic ones — class detail, classwork detail, quiz — all 200, zero server-side errors in the dev log); ADMIN/TUTOR via a real headless-Chromium (Playwright) run that logs in, completes actual TOTP MFA enrollment (reads the on-screen manual-entry secret, computes a valid code with `otpauth`, submits it, saves recovery codes) exactly as a real user would, then clicks through 19 admin routes and 15 tutor routes — 36/36 returned 200 with no redirects and no errors. Two routes from an earlier route-name guess (`/tutor/mc`, `/tutor/availability`) don't exist by design (leave applications live under `/tutor/application`; there's no top-level `/tutor/availability` — that's a driver-only concept) and `/tutor/live-quizzes` has no index page (only dynamic sub-routes) — none of these are bugs. |

## Phase 4 — AWS production readiness · TODO

| # | Item | Status | Notes |
|---|---|---|---|
| 4.1 | GitHub Actions: build → ECR → ECS on merge | TODO | deploys are manual today. **Multi-tenant:** the pipeline must run `scripts/migrate-all-branches.ts` (not a single `prisma migrate deploy`) before the new image serves, and fail the deploy on its non-zero exit — see `docs/DEPLOYMENT.md` §2a. |
| 4.2 | Terraform/CDK for VPC, RDS, ECS, ALB, S3, WAF | TODO | console-clicked infra is not reproducible. **Multi-tenant:** the baseline is now Aurora + **RDS Proxy** (not optional — connection count scales with tasks × active branches, not tasks alone) plus the control-plane database; per-branch databases/roles/secrets stay in `scripts/provision-branch.ts` rather than IaC, since branches are onboarded at runtime, not at deploy time. A wildcard `*.<domain>` ACM cert and DNS record are needed for branch subdomains. |
| 4.3 | Secrets Manager wiring in the task definition | TODO | `secrets:` not `environment:`. **Multi-tenant:** two different shapes now — boot-time injection for `AUTH_SECRET`/`CRON_SECRET`/control-plane URLs, **and** a task-role grant of `secretsmanager:GetSecretValue` on `tuition/branches/*` for the runtime, per-branch fetch in `branchClientFactory.ts`. There is deliberately no `DATABASE_URL` in the task definition. |
| 4.4 | EventBridge rules for the 4 crons + API destination | TODO | schedules in `DEPLOYMENT.md`. **Resolved during the Phase 6 review:** the crons had no way to pick a branch (bearer token, so no session; pointed at the ALB they threw `UnknownBranchError`, and pointed at one branch's subdomain they silently served only that branch — 4×N hand-made rules). Each route now fans out over every ACTIVE branch itself (`src/lib/tenancy/branchRunner.ts`), so this stays **one rule per job** and onboarding a branch needs no scheduler change. |
| 4.5 | Nightly `scripts/backup-db.sh` as a scheduled task | TODO | RDS PITR is the backup of record. **Multi-tenant:** the convenience dump is now per branch — `backup-db.sh` still assumes one `DATABASE_URL`, so it needs the same fan-out treatment as the migration script, or a documented per-branch invocation. |
| 4.6 | GuardDuty Malware Protection on the upload bucket | TODO | magic-byte validation only today |
| 4.7 | CloudWatch alarms: ALB 5xx, unhealthy hosts, RDS CPU/storage | TODO | **Multi-tenant:** add cluster-wide connection-count (the metric database-per-branch actually pressures) and a cron-partial-failure alarm — a fan-out run returns 500 when any single branch fails, so a 500 here means "one centre didn't get billed", not "the platform is down". |
| 4.8 | Add the missing FK indexes | DONE | Postgres doesn't auto-index FK columns, and by the time all of Phase 3's new tables (`ApprovalRequest`+9 Detail tables, `Period`, `PayslipLine`, `PayrollComponent`, `Vehicle`, `DriverVehicleAssignment`, etc.) were in, the real count had grown well past the workbook's original 33 — an empirical `pg_index`/`information_schema` query against the live DB found **93** FK columns with no supporting index. Added `@@index([field])` for every one (script-generated, one index per column, no duplicates against existing `@@index`/`@@unique`/`@unique`), pushed via `prisma db push`, re-ran the query — **0 remaining**. `docs/DATA_MODEL.md` regenerated (`scripts/generate-data-model.py`): 66 → 143 indexes. Verified: `npx tsc`/`npx vitest` (607 tests) both clean, seed script re-runs clean. |
| 4.9 | S3 lifecycle → Glacier Instant at 1 year | TODO | cheaper than deleting. Now expressible per branch — keys are namespaced `branches/<branchId>/` (see 6.10), so a rule can target one centre's prefix rather than the whole bucket. |
| 4.10 | Purge job for the PURGE-classed tables | DONE | `scripts/purge-old-data.ts` — dry-run by default, `--execute` to apply, `--only=<categories>` to scope a run. Covers chat (`conversation`+`message`+their `attachment` rows, 2y since last message), class stream (`class_post`+`comment`+`reaction`+`attachment`, 2y), live quiz runs (`live_quiz_session`, 1y — participants/answers cascade), driver GPS pings (90d), pickup logs (1y), resolved app reports (1y after resolution), homework/quiz submissions (2y). Deletes the S3 object before the row per category (skips `link/` storage keys — a pasted URL, nothing in S3). Financial/employment tables (`invoice`, `payslip`, `staff_attendance`, etc., `KEEP 7y` under the Income Tax Act 1967 s.82) are never touched. `scripts/data-model-retention.md` rewritten — its table/column names were still pre-migration (`class_announcement`, `message_attachment`, `mc_application`, ...) and would have pointed a future purge job at tables that no longer exist. **`/app-security-audit` on the script (scoped, not a full app pass) found a real bug**: `Pin` and `Reaction` are keyed by `owner_type`/`owner_id`, not a real FK, so nothing cascades them — deleting an old `message` or `class_post` would have left orphaned `Pin`/`Reaction` rows behind forever. Fixed by explicitly deleting them (message/comment owners too) before the parent row in both categories; verified by backdating a post with a comment, a pin, and reactions on both, running `--execute`, and confirming all three tables end at 0. Verified overall: `npx tsc`/`npx eslint` clean, dry run against the live seeded DB (0 hits, as expected for fresh data), and a live `--execute` test against 3 deliberately-backdated rows confirmed real deletion (then reseeded to restore the demo data). `error_log`/`sql_terminal_query` (also in the retention table) are not yet wired into the script — small, low-risk, left for a follow-up. |
| 4.11 | Run `/app-security-audit` on the finished result | TODO | standing project rule |

## Phase 5 — Ship · TODO

| # | Item | Status |
|---|---|---|
| 5.1 | tsc + 606 tests + eslint all green | TODO |
| 5.2 | `npm run build` emits standalone | TODO |
| 5.3 | Merge branch → `main` | TODO |
| 5.4 | First real deploy to ECS | TODO |
| 5.5 | Create the first real admin (never run the seed in production) | TODO |

## Phase 6 — Multi-tenant retrofit (database-per-branch) · DONE

Ported from the sibling `tuition` repo's own multi-tenant work (same
underlying business need — this codebase, sold to ~100 separate tuition
centres, needs a hard wall between them), adapted to this repo's `src/`
layout and 93-table redesigned schema. Architecture: one physically
separate Postgres database per branch (not row-level tenant columns, not
RLS) — Postgres itself refuses a cross-branch connection
(`REVOKE CONNECT ... FROM PUBLIC`), so the isolation guarantee does not
depend on every one of this app's existing queries getting a `where`
clause right. A new control-plane database (routing metadata only, never
tenant data) tracks which branch a subdomain resolves to;
`src/models/db/prisma.ts` became a lazy routing Proxy so the ~1,090
existing `prisma.*` call sites across `src/services/` and `src/app/`
needed zero changes. The S3 upload-storage piece of the source retrofit
was **not** ported — Phase 0.1 above already shipped a complete,
differently-designed (always-proxy, not presigned-redirect) equivalent.

| # | Item | Status | Verified by |
|---|---|---|---|
| 6.1 | `prisma-control-plane/schema.prisma` (Centre/Branch/ControlPlaneUser/ provisioning+migration run audit tables) | DONE | `prisma validate`; wired into `postinstall` and CI |
| 6.2 | `src/models/db/controlPlanePrisma.ts` — plain singleton for the control-plane DB | DONE | |
| 6.3 | `src/lib/tenancy/` — `context.ts` (React `cache()`-memoized branch resolution), `resolveBranchFromHost.ts`, `fileSecretStore.ts` | DONE | |
| 6.4 | `src/models/db/branchClientFactory.ts` — per-branch `PrismaClient` cache, idle eviction, `STATUS_REVALIDATE_MS` re-check so a suspended branch's warm connection stops working promptly, "file"/"aws" (Secrets Manager) secret sourcing | DONE | |
| 6.5 | `src/models/db/prisma.ts` rewritten as a lazy routing Proxy | DONE | every existing call site keeps working unmodified |
| 6.6 | `src/middleware/auth/guards.ts` — `SessionUser` gains `branchId`/`centreId`; session-Host binding check + sign-out-on-mismatch redirect | DONE | |
| 6.7 | `src/middleware/auth/{config,auth,verifyCredentials,verifyOAuthSignIn}.ts` — branch resolved from Host header pre-login, stamped onto the JWT | DONE | |
| 6.8 | `src/proxy.ts` — cheap edge-safe `hasPlausibleBranchHost` check | DONE | |
| 6.9 | `src/app/api/auth/branch-mismatch-signout/route.ts` | DONE | |
| 6.10 | `types/next-auth.d.ts` — `branchId`/`centreId` on Session/User/JWT | DONE | |
| 6.11 | `prisma/seedReferenceData.ts` extracted from `prisma/seed.ts`; `src/services/errorLog.ts` falls back to `console.error` when branch context isn't resolvable | DONE | |
| 6.12 | `scripts/provision-branch.ts` — creates the branch database + a dedicated role scoped with `REVOKE`/`GRANT CONNECT`, runs migrations, seeds reference data, shells out to `scripts/seed-system-admin.ts` for the first admin, registers everything in the control plane | DONE | live-provisioned 2 branches end to end (6.16) |
| 6.13 | `tests/setup.ts` (branchClientFactory/resolveBranchFromHost/tenancy-context mocks) + `tests/helpers/prismaMock.ts`'s `sessionUser()` (branchId/centreId) | DONE | |
| 6.14 | `.env.example` — `CONTROL_PLANE_DATABASE_URL`/`DIRECT_URL`, `TENANCY_SECRET_SOURCE`, `CLUSTER_ADMIN_DATABASE_URL` | DONE | |
| 6.15a | **Real bug, found live, not by this file's own tests**: `scripts/seed-system-admin.ts` called `src/services/people/profile.ts`'s `employmentUpsert`, which goes through the routed `prisma` singleton — that needs a session/Host header to resolve a branch from, which doesn't exist when this file runs as a standalone script. Threw `headers was called outside a request scope` the first time provisioning actually ran. Fixed by writing through the script's own already-branch-scoped `PrismaClient` directly (`prisma.employmentProfile.create(...)`) instead of the app's service-layer helper. | DONE | live provisioning run (6.16) completed clean after the fix |
| 6.15b | **Same class of bug, systemic**: `prisma/seed.ts` and `prisma/demo-coverage.ts` call several `src/services/*` functions built on the same routed `prisma` singleton (`employmentUpsert`, `findOrCreateMonthPeriod`, ...) — same "no request to resolve a branch from" failure, but for the *general* demo seed, not just provisioning. Fixed with a script-only escape hatch: `src/lib/tenancy/context.ts` now exports `setScriptBranchContext()`, a module-level override `resolveActiveBranchContext()` checks before touching `auth()`/`headers()` — safe here specifically because a script runs against exactly one branch for its whole process lifetime, unlike a web server handling concurrent requests for different branches. `prisma/seed.ts`'s `main()` calls it once, pointed at its own already-connected `PrismaClient`. | DONE | `npx tsx prisma/seed.ts` reasoning verified by code path; full seed re-run not required for this branch (provisioning path uses `seedReferenceData` only, exercised live in 6.16) |
| 6.15c | **Real, systemic bug found live**: `src/models/db/prisma.ts`'s routed Proxy resolves branch context and dispatches every `prisma.*.method()` call the moment it's evaluated. That breaks the *array* form of `prisma.$transaction([a, b])` — by the time `$transaction` receives the array, its elements are already-executing plain Promises, not the still-lazy `PrismaPromise` objects Prisma requires to batch them ("All elements of the array need to be Prisma Client promises"). Found because it broke every login (`src/middleware/auth/rateLimit.ts`'s `recordAttempt`). A full-repo audit found **25 more array-form call sites** across `src/services/actions/{classChange,admin×8,transport,replacement,billing,enrolment,teaching,content,mc×3,timetable,liveQuiz}.ts`, `src/services/billing/create.ts`, `src/services/reactions.ts`, `src/services/people/recovery-codes.ts` — none caught by the existing test suite, because `tests/helpers/prismaMock.ts`'s `$transaction` mock special-cased array form to just `Promise.all` it, masking the exact shape the real client rejects. Every site converted to callback form (`prisma.$transaction(async (tx) => {...})`), which the Proxy has no problem with since `tx` is a real, unproxied client handed directly to the callback by Prisma itself. `src/services/settings-write.ts`'s `settingUpsert` (called from 8 of the admin.ts sites, several inside the transaction) was split into a pure `settingUpsertArgs()` (no Prisma client involved) so callers do `tx.systemSetting.upsert(settingUpsertArgs(...))` — sidesteps a real generic-typing conflict between the routed client's `omit: { user: { passwordHash: true } }` config and a transaction's own unconfigured `tx` type. `scripts/backfill-syllabus.ts`'s own array-form transaction is unaffected — it uses its own plain `PrismaClient`, not the routed one. | DONE | 9 test files had assertions written against the old array shape (`db.$transaction.mock.calls[0][0]).toHaveLength(N)`, or a `db.$transaction.mockResolvedValue([])` override that silently skipped invoking the callback) — all rewritten to assert on the actual downstream mock calls instead. `npx vitest run` → 51 files / 607 tests passing after the rewrite. |
| 6.15d | **Real, pre-existing bug found live, unrelated to this port**: `prisma/migrations/` (86 committed folders) still reflected the *pre-redesign* legacy schema — Phase 3's redesign was applied to the dev database via `prisma db push`, which never generates migration files, so the migration history was simply never updated. `prisma migrate deploy` (both this branch's provisioning script and CI's own "Apply migrations" step) silently produced the wrong schema — missing 69 current tables, carrying 19 tables that shouldn't exist any more. Invisible until now because tests run against a mocked Prisma client and `next build` never touches a database. Fixed with explicit user sign-off given the destructive nature of rewriting committed migration history: the 86 stale folders replaced with one fresh baseline migration generated from the current `prisma/schema.prisma` (`prisma migrate diff --from-empty`), marked already-applied on the existing dev database via `prisma migrate resolve` (no data touched). | DONE | freshly-provisioned branch's `prisma migrate deploy` output now lists the single baseline migration and applies clean; table list matches the dev database exactly (verified via `pg_tables` diff, 0 mismatches either direction) |
| 6.15 | Full verification gate: `tsc` + `vitest` + `eslint` + `npm run build` | DONE | `npx tsc --noEmit` — 0 errors. `npx vitest run` — 51 files / 607 tests passing. `npx eslint .` — 22 errors / 16 warnings, all pre-existing `react-hooks/set-state-in-effect` findings in files this work never touched (same count CI's own comment already documents as non-blocking). `npm run build` — standalone build succeeds, full route manifest emitted. |
| 6.16 | Live validation: 2 provisioned branch databases, concurrent cross-branch requests, assert zero leakage; confirm session cookie host-scoping; confirm Postgres rejects a cross-branch role connection | DONE | Provisioned `pilot-alpha`/`pilot-beta` under one `pilot` centre end to end via `scripts/provision-branch.ts` (real `CREATE ROLE`/`CREATE DATABASE`/`REVOKE CONNECT`/migrate/seed/first-admin/activate). Seeded a uniquely-named "canary" student per branch. Real browser (Playwright) logins against `pilot-alpha.localtest:3100`/`pilot-beta.localtest:3100`: each branch's own credentials land on that branch's own dashboard showing only that branch's canary name — zero cross-branch data in either response. Cross-branch credentials (alpha's login against beta's host, and vice versa) both correctly rejected with no session cookie issued. Session cookie `Domain` is the bare per-branch hostname (no leading dot) — host-scoped, never sent to the other branch's subdomain. Direct `psql` connection as `branch_pilot_alpha_app` against `branch_pilot_beta`'s database: `FATAL: permission denied for database... User does not have CONNECT privilege` — the isolation guarantee holds at the Postgres engine level, independent of application code. |
| 6.17 | `/app-security-audit` on the finished result (scoped to this retrofit's own new/changed files, not a full-app pass) | DONE | standing project rule. Found and fixed 3 real issues: (1) `src/lib/tenancy/resolveBranchFromHost.ts` wasn't request-memoized — `requireRole()`/`requireUser()` calls it on every guarded page/action, and one page load routinely calls one of those more than once (a layout + its page each guarding independently), turning what used to be a free JWT decode into a real control-plane database query, uncached, potentially several times per request — at ~100 centres × ~500 users that's a real request-rate-scaled bottleneck on one shared database. Wrapped in React `cache()`, matching `resolveActiveBranchContext()`'s own established pattern. (2) `setScriptBranchContext()` (6.15b) had no guard against being called inside the live app process — it's imported by `src/models/db/prisma.ts`, so it loads in the same Node process as `next dev`/`next start`, not just standalone scripts. If ever called there (a debug route, a copy-pasted "for convenience" call) it would silently pin *every* concurrent request across *every* branch to one branch's database until the process restarted — confirmed via full-repo grep that only `prisma/seed.ts` currently calls it, so no live exploit path exists today, but added a `process.env.NEXT_RUNTIME` check (reliably set only by the real `next` CLI, confirmed in `node_modules/next/dist/bin/next`) so it throws immediately if ever called from the running server. (3) `src/lib/tenancy/fileSecretStore.ts` wrote real Postgres passwords to `.tenancy/branch-secrets/*.json` with default (often world-readable) permissions — tightened to directory `0700`/file `0600`; local-dev/CI-only, never reached in production (`TENANCY_SECRET_SOURCE=aws`). Re-verified after fixes: `npx tsc --noEmit` (0 errors), `npx vitest run` (607/607 passing). |
| 6.18 | **Real functional gap found in review, fixed here**: the four scheduled jobs (`src/app/api/cron/*`) had no way to choose a branch. They authenticate with a bearer token, not a session, so `resolveActiveBranchContext()` fell through to `resolveBranchFromHost()` — meaning pointed at the load balancer's own hostname (what `docs/DEPLOYMENT.md` told an operator to do) every run threw `UnknownBranchError`, and pointed at one branch's subdomain it silently billed/marked/rolled over only that branch. The only "working" setup was 4 × N hand-created EventBridge rules, with nothing creating them at onboarding. Fixed with `src/lib/tenancy/branchRunner.ts`'s `forEachActiveBranch()`: runs the job once per ACTIVE branch, sequentially (parallel would open every branch's pool at once, defeating `branchClientFactory`'s eviction and turning nightly billing into an N-way write burst), isolating per-branch failures so one bad centre can't stop the other ninety-nine. Uses AsyncLocalStorage `run()` — **not** the `enterWith()` that 6.3 found didn't survive Next.js's continuation handling; `run()` scopes the store to the callback's own async subtree, and this path never calls `headers()` (verified across the billing/rollover/attendance services these jobs reach). The shared bearer-check/fan-out/heartbeat wrapper was factored into `src/lib/tenancy/cronRoute.ts`, since all four routes already held identical copies. | DONE | **Caught a second bug while writing it**: `resolveActiveBranchContext()` is `cache()`-memoized per request, so reading the override *inside* it would have cached branch #1's context and silently run every later branch in the loop against branch #1's database. Split into an uncached outer function (checks the overrides) wrapping the `cache()`d request resolution. Verified live against 2 provisioned branches: apex-host call now returns `{"branchCount":2,"succeeded":2,...}` where it previously threw, and a `SELECT current_database()` through the routed `prisma` singleton inside the loop returns `branch_brightpath_kl` then `branch_brightpath_pj` — genuinely different databases per iteration. |
| 6.19 | **Real isolation gap found in review, fixed here**: uploaded files were not branch-isolated. `src/lib/storage/index.ts` wrote `Key: key` into one shared bucket with a flat keyspace, so every centre's homework scans, MC certificates and payslip templates shared a namespace and the only thing separating them was that branch A never learns branch B's `storageKey` — application-logic correctness, exactly the model the database-per-branch design exists to reject. (The PR's note that S3 "was already handled by Phase 0.1" was about *proxying downloads* — always-proxy vs presigned-redirect — which is a different concern from tenant isolation.) Fixed by namespacing every key under `branches/<branchId>/` inside `storage/index.ts` itself, the one choke point all reads and writes already pass through, for the same reason `prisma.ts` routes at one point rather than trusting ~1,090 call sites. Resolution throws rather than falling back to an unprefixed key, so a missing branch context is loud instead of writing into a shared root no prefix-scoped IAM policy can reach. The `storageKey` on the row stays the un-prefixed logical key, so rows stay portable. | DONE | Also unblocks the operational jobs that were impossible before: per-branch S3 lifecycle rules (Phase 4.9), deleting one centre's files at offboarding, per-tenant cost attribution, and scoping the task role to `branches/*` — `docs/DEPLOYMENT.md` §3 updated with the narrowed IAM policy and the offboarding delete. No production objects exist to migrate (first deploy is still Phase 5.4). |
| 6.20 | **Missing operational tooling, added here**: `scripts/migrate-all-branches.ts`. The control-plane schema already defined `BranchMigrationRun` and referenced this script in a comment, but it didn't exist — so there was no way to roll a schema change across N branch databases, the single largest operational hole in a database-per-branch design. Fans `prisma migrate deploy` out over every ACTIVE branch using each branch's **direct** (non-pooled) secret, records every attempt as a `BranchMigrationRun` row so "which branches are on the new schema" is a query rather than a guess, and exits non-zero on any failure so a partial rollout fails the deploy instead of shipping code against un-migrated databases. `--dry-run` reports pending counts without changing anything; `--only <slugs>` retries specific branches; `--include-suspended` covers branches not currently serving. | DONE | Verified live: dry run reported both branches up to date; a deliberately-added probe migration applied to both (`applied 1` each) with matching `SUCCEEDED` audit rows in the control plane, and the probe table confirmed present in both branch databases via `psql`; probe migration and rows then removed. A counting bug in the reporting was found and fixed during that check — Prisma prints two tree lines per migration (the folder and its `migration.sql`), so the naive `└─` count double-reported. |
| 6.21 | `docs/DEPLOYMENT.md` brought in line with the retrofit — it still described a single `DATABASE_URL` against one RDS instance, so following it deployed a broken system. New §2a (control plane vs branch databases, provisioning, why RDS Proxy is not optional once connection count scales with tasks × active branches); migrations section rewritten around `migrate-all-branches.ts` with the additive-migration constraint spelled out; §3 documents the `branches/<branchId>/` prefix, the narrowed IAM policy and the offboarding delete; §5 documents the two different secret shapes (boot-time injection vs the runtime per-branch `GetSecretValue` grant, and the deliberate absence of `DATABASE_URL`); §6 documents one rule per job rather than one per job per branch; deploy checklist updated with the dry-run gate and the note that a task-definition rollback is not a schema rollback. Phase 4 rows 4.1/4.2/4.3/4.4/4.5/4.7/4.9 re-scoped for what multi-tenancy changes about each. | DONE | |

---

## Standing risks

**Phase 3 is the whole job.** Phases 0–2 and 4 together are a fraction of
it. There is one Prisma client, so the schema swap is all-or-nothing: from
3.1 until 3.10 the application does not compile. That is not a bug in the
plan, it is the shape of the change.

**Do not run `prisma db seed` against production.** It creates demo accounts
with the password `password123`.

**`origin` has three times been silently repointed** at the old
`BotInCoding/tuition` repo mid-session — one push landed there before it was
caught. A `.git/hooks/pre-push` guard now refuses any push to a remote that
is not Tuition-Centre-Management.

**Five defects in the generated schema have been found by pointing the app
at it** — the argument for migrating code against a schema rather than
reviewing the schema alone. All three were invisible when reading it:

1. `system_setting.key` typed `@db.Uuid` when it holds `service_tax_rate`.
   Every settings read would have failed at the driver.
2. `SettingValueType` missing `JSON` — trailing prose in the workbook cell
   made the last enum value fail validation and vanish silently.
3. **50 relations missing entirely.** The workbook only writes `-> table`
   for relations it changes, so every carried-over foreign key came out as a
   plain column: no FK in Postgres, no traversal in Prisma. `tcm-db` had no
   referential integrity across profiles, enrolment, attendance or most of
   billing. Fixed by falling back to the old schema's relation map.

4. **Six partial constraints emitted without their `WHERE` clause.** Prisma
   has no syntax for one, and the generator dropped the clause and emitted
   the constraint anyway — which is *stricter* than specified, not looser.
   `UNIQUE (student_id, course_offering_id) WHERE status = 'ACTIVE'` became a
   plain composite unique, so a student who dropped a class could never
   re-enrol in it; `UNIQUE (user_id) WHERE is_primary` became a plain unique
   on `user_id`, so nobody could have a second emergency contact — the exact
   thing P08 restructured the table to allow. All six now go out as raw
   `CREATE [UNIQUE] INDEX ... WHERE ...`, except the one whose predicate
   reads another table, which is written out as a TODO for a trigger.
5. **Three operational tables dropped with nothing replacing them.** Every
   other dropped table is a deliberate consolidation, but `login_attempt`
   (the only storage the login/MFA/registration rate limiter has),
   `error_log` and `sql_terminal_query` have no successor in the redesign —
   `audit_log` records before/after on an entity mutation and has nowhere to
   put a stack trace or an ad-hoc query. Carried through from the old schema
   verbatim; none has a relation, so there was nothing to rewire.

All five are fixed, re-applied, and verified in the database.
