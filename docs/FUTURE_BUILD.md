# Future Build List

Deferred work: things identified during development that are real, scoped
requests but were not built because they need infrastructure this app
doesn't have yet, or an explicit decision from the user before starting.
Shown by the `/future-build` command. Add to this list instead of
building silently whenever a request needs infra or a product decision
this file doesn't already cover.

Each entry: what's wanted, why it's not built, what it needs to get built.

---

## 1. Actually schedule the auto-bill cron

**What:** Invoices for the month should raise themselves automatically
(originally: "every 30th of the month").

**Status:** Built. `POST/GET /api/cron/auto-bill` bills every student with
nothing invoiced for the current period (`src/services/billing/create.ts`), refuses
every request unless `CRON_SECRET` matches, and runs monthly on day 28 —
cron has no "last day of month," and day 30 would silently skip every
February. Raising an invoice this way now also marks it `autoBilled`, which
drives an admin bell notification and an "Auto" badge in Fee Management.

**Needed to finish:** Set `CRON_SECRET` as a real environment variable
wherever this deploys, and create the EventBridge Scheduler rule that calls
the route with `Authorization: Bearer $CRON_SECRET` — the schedules and the
exact wiring are in `docs/DEPLOYMENT.md`. This is deployment configuration,
not application code, so it can't be finished from inside the repo.

## 2. Email delivery for family-facing notices

**What:** A family should be able to be *emailed* — a fee reminder, an
auto-billed invoice, an MC decision — not just see it next time they open
the app.

**Status:** Not built, and this is a narrower gap than it first looked.
The admin-facing side is real, not decorative: `getNotifications()` in
`src/services/queries/common.ts` computes each role's bell entries live off actual
data (overdue invoices, pending approvals, auto-billed batches, etc.) —
there was no missing `Notification` model to add for that half. What's
actually missing is outbound email: no `EmailProvider` integration exists
anywhere (Resend, SES, or similar), so "notify the family" still means
"the family sees it next time they open their fee screen," not a push to
their inbox.

**Needed to finish:** A product decision on which events warrant an email
(every invoice? only overdue ones? MC decisions?), then wiring a real
provider and templates. Worth scoping as its own piece of work rather than
attaching to whichever feature asks for it first.

## 3. Real payment gateway (FPX / e-wallet) integration

**What:** Parents should be able to actually pay an invoice from the app
instead of the current honest "not wired to a gateway yet" Pay Now modal
(`src/app/(parent)/parent/payments/PayNowButton.tsx`).

**Status:** Not built. This needs a Malaysian payment service provider
account, not just code — you can't call FPX directly, you go through a PSP
(Billplz, ToyyibPay, iPay88, etc.). Billplz is the recommended starting
point for this use case: flat ~RM1/FPX transaction, no % cut, fast
onboarding, REST API that returns a hosted checkout URL plus a webhook
(`X-Signature`) for payment confirmation. Cards, if wanted later, run
~2.5–3.2%. Recurring billing isn't a Billplz primitive — the existing
auto-bill cron (`/api/cron/auto-bill`, item 1 above) would keep generating
each month's invoice, and each one becomes a fresh "create a bill" API call.

**Needed to finish:** A Billplz (or equivalent) merchant account, API
keys stored as real environment variables, a server action that creates a
bill and redirects to the hosted checkout, a webhook route that verifies
the signature and marks the invoice paid, and a decision on what to do
about partial/failed payments and refunds.

## 4. Self-service onboarding for new tuition centres

**What:** Selling the system to unrelated centres without an engineer adding
each one.

**Status:** The isolation is built: one database per branch, a control plane
that maps hostnames to branches, and `scripts/provision-branch.ts` to create
one. Onboarding is still a command run by hand, and centres are not billed
for the service.

**Needed to finish:** A decision on sign-up and pricing, then a screen that
runs the provisioning steps and records them.

## 5. Database operational hardening (indexes, pooling, migration discipline)

**What:** Keep the Postgres/Prisma database healthy as real customer data
and concurrent traffic grow, as branches are added (item 4).

**Status:** Not built/audited. Schema migrations and backups are already
in reasonable shape (Prisma migrations are version-controlled; any managed
Postgres host gives automated backups + point-in-time recovery for free).
What's not yet done:
- **Indexes** on the columns that will actually get hit hard under load —
  `studentId`, `createdAt`-style columns on the big tables
  (invoices, attendance, messages) — haven't been audited/added.
- **Connection pooling** (PgBouncer, or a host's built-in pooler like
  Neon/Supabase) isn't configured. Serverless deploys open many short-lived
  DB connections; without pooling, concurrent traffic hits Postgres's
  connection ceiling before it hits any app-level limit.
- **Two-phase migrations** for breaking schema changes on a live,
  populated table (add nullable/default → backfill → make required, or
  add-new/dual-write/drop-old for renames) aren't yet a documented team
  practice — fine now while data is thin, needed once there's real
  customer data that can't tolerate a broken deploy mid-migration.

**Needed to finish:** An indexing pass against real query patterns (this
can be done incrementally, doesn't block anything else), a pooler wired
into the production `DATABASE_URL`, and a short internal note on the
two-phase migration pattern for future breaking schema changes.

## 6. Security hardening checklist

**What:** A deliberate security pass, not just "hope nothing's wrong" —
especially important once this is sold to multiple institutions.

**Status:** Partially covered by existing architecture, not yet audited
end-to-end. Already in place: every server action re-validates role and
ownership server-side (`requireRoleForAction`, `assertCanAccessStudent`,
etc.) rather than trusting client state, which is the part that actually
stops one parent from reaching another family's data today. Not yet
done:
- Webhook signature verification for any future payment gateway (item 3)
  — verify `X-Signature`, never trust a redirect alone.
- Secrets handling review (`CRON_SECRET`, future payment API keys,
  `DATABASE_URL`) — confirm none end up logged or exposed client-side.

**Needed to finish:** Time boxed as its own review pass rather than
scattered across feature work — a checklist to run through and close off
deliberately, ideally before onboarding the first paying institution.

## 7. Native/mobile app packaging

**What:** Whether this should also ship as an installable app (iOS/
Android), not just a responsive website.

**Status:** Not built, and current answer stands: the existing Next.js
app is already mobile-responsive and works in any phone browser, which
covers most of what a "mobile app" gives you (access anywhere, works on
any device) without needing app-store review cycles or two codebases.
Wrapping it as a PWA (installable icon, offline shell, push notifications)
is a much smaller step than a native app and reuses the same codebase.

**Needed to finish:** A product decision on whether push notifications
(which need either a PWA + web push, or a true native wrapper) are
important enough to justify the extra build — this isn't needed to
launch, it's a later enhancement once there's a concrete reason (e.g.
parents wanting a push alert the moment an invoice is overdue).

## 8. Real-time driver location for transport tracking

**What:** Parents seeing the pickup driver's live location on a map,
not just a step in the pickup progress stepper.

**Status:** Not built. This needs the driver's phone to continuously
report GPS coordinates (a driver-side app or PWA background location
permission) and a way to push that to the parent's screen (polling or a
websocket). Feasible, but it's a distinct feature from the current
stepper, which only tracks discrete status transitions.

**Needed to finish:** A decision on driver-side implementation (native
app vs. browser geolocation kept alive in a PWA — browser tabs backgrounded
on mobile often throttle or stop geolocation, which is the main technical
risk here) and a live map UI on the parent side.

## 9. IP-based attendance verification

**What:** Confirm a student/tutor is physically at the centre using
network signals, as a supplement or alternative to the existing
geofenced GPS check-in (`src/lib/settings.ts` haversine distance check).

**Status:** Not built — and not recommended as a primary method. IP
address only reliably identifies an ISP/region, not a building; accurate
"is this device on the centre's Wi-Fi" detection needs the centre to
control the network (e.g. a captive portal or checking the device is on a
specific known IP range assigned to the centre's router), which is extra
physical infrastructure, not just code. The existing GPS geofence
check-in is the more reliable option already built.

**Needed to finish:** Only worth revisiting if the centre wants to
invest in dedicated on-site network infrastructure specifically to
support this — otherwise the GPS geofence check-in already covers the
same goal more reliably.

## 10. Sibling discount computation

**What:** Automatically apply a discount on an invoice when a family has
more than one enrolled child, rather than a manual per-invoice discount.

**Status:** Not built. A `sibling_discount_percent` setting exists in
`SystemSetting` (seeded at 10%) but nothing reads it — no invoice logic
checks whether a student has an enrolled sibling or computes a discount
from it. The invoice PDF (`src/lib/pdf/invoice.ts`) shows a "Sibling Discount"
line for readability, but it is currently always RM 0.00 — a display
placeholder, not a real calculation.

**Needed to finish:** Decide the actual policy (discount per additional
sibling? capped at N children? which invoice absorbs it when multiple
siblings are billed separately?), then wire it into
`src/services/billing/create.ts` alongside the existing discount/tax computation so
it's a real amount on the invoice record, not just a PDF label.

## 11. Offline use of already-visited pages

**What:** Students mostly use this on a phone, sometimes without a signal.

**Status:** The app is installable (`public/manifest.webmanifest`, icons) and
shows an offline page through `public/sw.js`. Visited pages are deliberately
not cached, because they hold personal data.

**Needed to finish:** A decision on which screens, if any, are safe to keep on
a shared or lost phone.

---

_Add new entries above this line as they come up. Remove an entry once its
"Needed to finish" is done and the feature is actually wired in — this file
tracks the gap, not the feature itself once it's closed._
