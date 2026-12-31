## Retention Policy

### Current state

**`scripts/purge-old-data.ts` implements the categories below.** It defaults
to a dry run (prints what it would delete) on the branch named by the
required `--branch <slug>`; pass `--execute` to actually
delete, or `--only=chat,pings,...` to scope a run to specific categories.
`runYearEndRollover` (`src/services/rollover.ts`) is separate — it ends
enrolments, bumps grade levels, soft-deletes graduating students and
auto-rejects stale leave applications, but removes no rows and no files.

### Two corrections to the obvious design

**1. Teaching materials are not the student's — they belong to the centre.**
`course_offering` has no academic-year column. A Form 2 class is not "the
2026 Form 2 class"; it is a standing class that continues next year with a
new cohort. `Attachment` (owner `COURSE_OFFERING`), `Homework` and `Quiz`
hang off that offering, so deleting them when a student moves up would
destroy the tutor's own library for the students still in Form 2 next year.

What actually needs to end is the *student's access*, and that already
happens: rollover sets their enrolment to `DROPPED`, which is what the
queries filter on.

**2. Financial and employment records cannot be auto-deleted.** Under the
Income Tax Act 1967 s.82, business records must be kept **7 years**.
Employment records (payslips, EPF/SOCSO/EIS contributions) are subject to
their own statutory minimums. `invoice`, `invoice_line`, `payment`,
`payslip`, `expense_claim_detail` and `staff_attendance` are `KEEP 7y` and
must be excluded from every purge job — `purge-old-data.ts` never touches
them.

### What the purge job covers

Per-student activity, aged from its own timestamp, not from rollover
(current schema names — the polymorphic `Attachment`/`Comment`/`Reaction`
tables replaced the old per-feature attachment/comment tables):

| Data | Age | Tables |
|---|---|---|
| Chat threads and their attachments | 2 years since last message | `conversation`, `conversation_participant`, `message`, `attachment` (owner `MESSAGE`) |
| Homework/quiz submissions and their files | 2 years since submitted | `homework_submission`, `quiz_submission`, `attachment` (owner `HOMEWORK_SUBMISSION`) |
| Class stream posts, comments, reactions, attachments | 2 years | `class_post`, `comment` (owner `CLASS_POST`), `reaction` (owner `CLASS_POST`), `attachment` (owner `CLASS_POST`) |
| Live quiz run data | 1 year | `live_quiz_session` (`live_quiz_participant`/`live_quiz_answer` cascade with it) |
| Driver GPS pings | 90 days | `driver_location_ping` |
| Pickup logs | 1 year | `pickup_drop_log` |
| Login attempts | already self-pruning (15 min) | `login_attempt` |
| Error log, SQL terminal audit | 1 year — not yet wired into the script | `error_log`, `sql_terminal_query` |
| Problem reports and their screenshots | 1 year after resolution | `app_report` |

A purge deletes the S3 object *before* the row, per category, so a crash
mid-run leaves an orphaned row (harmless, picked up again next run) rather
than an orphaned file nothing can find. `deleteObject` in `src/lib/storage`
is the single call for that; the file-bearing table is `attachment`
(`storage_key` — a `link/<uuid>` key is a pasted URL with nothing in S3 to
delete, and is skipped).

### Why to do it — and why not

Do it for **privacy**, not for cost or speed. Malaysia's PDPA requires that
personal data not be kept longer than necessary for its purpose, and the
smaller the store, the less a breach exposes.

It will **not** meaningfully cut the bill. Rows here are text and numbers;
RDS gp3 storage runs about **USD 0.115/GB-month**, and a centre of a few
hundred students generates on the order of hundreds of megabytes of rows a
year — cents. The files are the bulk, and they are in S3 at about **USD
0.025/GB-month**: 100 GB of accumulated attachments costs roughly **USD
2.50/month**. Deleting a year of them saves a couple of dollars.

It will **not** meaningfully speed anything up either. Postgres index
lookups are logarithmic and every hot query here is already scoped by
student, class or period and indexed. Going from 100,000 rows to 1,000,000
changes a B-tree lookup by roughly one extra level.

**Cheaper than deleting:** an S3 lifecycle rule that transitions objects
older than a year to Glacier Instant Retrieval (about **USD
0.005/GB-month**, a 5x cut) keeps everything recoverable. Configure it on
the bucket — no application code at all.
