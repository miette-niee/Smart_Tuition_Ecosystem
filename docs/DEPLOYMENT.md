# Deploying to AWS

The app runs as a container on **ECS Fargate** behind an **Application Load
Balancer**, with **RDS for PostgreSQL** for data and **S3** for every uploaded
file. Nothing is written to the container's own filesystem: a Fargate task's
disk is empty on start and gone on stop, and there are several tasks, so a file
saved on one is invisible to the others and lost on the next deploy.

Region below is `ap-southeast-1` (Singapore) — the closest one to Malaysia.
Substitute your own throughout.

---

## 1. Build and push the images

`next.config.ts` sets `output: "standalone"`, so the build emits a
self-contained `server.js` with only the `node_modules` it actually imports.
The `Dockerfile` copies that, not the whole tree.

There are two images from the one `Dockerfile`: `tuition` serves requests, and
`tuition-migrator` (`--target migrator`) carries the Prisma CLI, `tsx` and
`scripts/` for one-off database tasks. The serving image has none of those.

```bash
aws ecr create-repository --repository-name tuition --region ap-southeast-1
aws ecr create-repository --repository-name tuition-migrator --region ap-southeast-1

aws ecr get-login-password --region ap-southeast-1 \
  | docker login --username AWS --password-stdin \
      $ACCOUNT.dkr.ecr.ap-southeast-1.amazonaws.com

REGISTRY=$ACCOUNT.dkr.ecr.ap-southeast-1.amazonaws.com
SHA=$(git rev-parse --short HEAD)
docker build -t $REGISTRY/tuition:$SHA .
docker build --target migrator -t $REGISTRY/tuition-migrator:$SHA .
docker push $REGISTRY/tuition:$SHA
docker push $REGISTRY/tuition-migrator:$SHA
```

Tag with the commit SHA rather than `latest`. A task definition pointing at
`latest` cannot be rolled back — there is nothing to roll back *to*.

---

## 2. Database

> **Multi-tenant:** this app runs one physically separate Postgres database
> per tuition-centre branch, plus one small shared **control plane**
> database that holds only routing metadata. Read "2a. Control plane and
> branch databases" below before creating anything — the single
> `DATABASE_URL` this section used to describe is now only what a
> *provisioning script* hands to one branch, never what the running service
> is configured with.

Create an RDS PostgreSQL (or Aurora PostgreSQL) cluster in **private**
subnets, Multi-AZ, with:

- **Public accessibility: No.** Only the Fargate tasks' security group may
  reach port 5432.
- **Automated backups on**, 7–35 day retention. This is what point-in-time
  recovery uses; `scripts/backup-db.sh` is a convenience dump, not the
  backup of record.
- **Encryption at rest on** (it cannot be turned on later without a restore).

Both `DATABASE_URL` and `DIRECT_URL` need `?sslmode=require`. Without it the
driver will silently accept an unencrypted connection.

**RDS Proxy is not optional here.** One task holds a connection pool *per
branch it has served recently* (`src/models/db/branchClientFactory.ts` caps
this with idle eviction), so connection count scales with tasks × active
branches rather than tasks alone. Point every branch's **pooled** secret at
the proxy endpoint and its **direct** secret at the cluster writer endpoint
— migrations and DDL need a real session, not a multiplexed one.

### 2a. Control plane and branch databases

Two kinds of database:

| | Holds | How many |
|---|---|---|
| **Control plane** | `Centre`, `Branch`, `ControlPlaneUser`, provisioning/migration audit rows. Routing metadata only — never student, staff or financial data. | One |
| **Branch** | The full 90-table application schema, for exactly one branch. | One per branch |

The control plane stores only **Secrets Manager ARNs**, never connection
strings, so compromising it does not hand over any branch's credentials.

The commands in this section and in "Migrations" need the repo's scripts and
the Prisma CLI, so run them as one-off ECS tasks on the **`tuition-migrator`**
image, inside the VPC, by overriding the container's command. Register a
`tuition-migrate` task definition for it: a container named `migrator`, with
the control-plane connection strings, `TENANCY_SECRET_SOURCE=aws` and
`AWS_REGION`, and a task role that can read `tuition/branches/*` secrets.
Provisioning also needs `CLUSTER_ADMIN_DATABASE_URL` and
`secretsmanager:CreateSecret` / `PutSecretValue` on that path, so give it its
own task definition and role rather than widening this one.

Create the control-plane database once and migrate it:

```bash
psql "$CLUSTER_ADMIN_DATABASE_URL" -c 'CREATE DATABASE tuition_control_plane;'
npx prisma migrate deploy --schema=prisma-control-plane/schema.prisma
```

Then onboard each branch. This creates its database, creates a dedicated
Postgres role, `REVOKE`s `CONNECT` from `PUBLIC` and grants it only to that
role (so Postgres itself refuses a cross-branch connection), runs the branch
migrations, seeds reference data, and registers it all in the control plane:

```bash
TENANCY_SECRET_SOURCE=aws npx tsx scripts/provision-branch.ts \
  --centre brightpath --branch brightpath-kl \
  --centre-name "Bright Path Tuition" --branch-name "Bright Path — Kuala Lumpur" \
  --cluster-ref aurora-1 --region ap-southeast-1
```

Every step is written to `BranchProvisioningRun`, so a partial failure is
diagnosable and resumable rather than silent.

The service needs `CONTROL_PLANE_DATABASE_URL` / `CONTROL_PLANE_DIRECT_URL`
and `TENANCY_SECRET_SOURCE=aws`. It is **never** given a branch
`DATABASE_URL` — it resolves one per request from the session's `branchId`
or the request's Host header.

### Migrations

With a database per branch, `prisma migrate deploy` once is not a rollout —
it has to run against every branch database. Run this as a one-off ECS task
on the new `tuition-migrator` image, *before* the new version starts serving.
Migrating every branch is that image's default command:

```bash
aws ecs run-task \
  --cluster tuition \
  --task-definition tuition-migrate \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[$PRIVATE_SUBNETS],securityGroups=[$APP_SG]}"
```

To run anything else, such as a dry run, add an override:

```bash
  --overrides '{"containerOverrides":[{"name":"migrator","command":["npx","tsx","scripts/migrate-all-branches.ts","--dry-run"]}]}'
```

`scripts/migrate-all-branches.ts` fans `migrate deploy` out over every
ACTIVE branch, records each attempt as a `BranchMigrationRun` row, and exits
non-zero if any branch failed — so a partial rollout fails the deploy rather
than shipping code against databases that never got the schema. Use
`--dry-run` to see what is pending without changing anything (it also exits
non-zero if a branch cannot be reached), and
`--only <slug>,<slug>` to retry specific branches.

The control plane has its own migration lineage; apply it from the same image,
before the branches, when it has changed:

```bash
npx prisma migrate deploy --schema=prisma-control-plane/schema.prisma
```

**Keep migrations additive.** A hundred branches cannot be migrated
atomically with the code that needs them, so a migration the *old* code
cannot tolerate breaks every branch not yet reached. Add a nullable column,
deploy, backfill, then tighten it in a later release. This constraint is
inherent to database-per-branch, not to the script.

`migrate deploy` only applies committed migration files — it never generates
or drops anything on its own, which is why it is the only migration command
that belongs near production.

---

## 3. S3 bucket

```bash
aws s3api create-bucket --bucket tuition-uploads \
  --region ap-southeast-1 \
  --create-bucket-configuration LocationConstraint=ap-southeast-1

aws s3api put-public-access-block --bucket tuition-uploads \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

aws s3api put-bucket-encryption --bucket tuition-uploads \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'

aws s3api put-bucket-versioning --bucket tuition-uploads \
  --versioning-configuration Status=Enabled
```

**Block Public Access stays on.** Nothing is ever served straight from the
bucket. Every file goes out through `/api/files/[kind]/[filename]`, which
checks the signed-in user actually owns or administers that record first —
a medical certificate, a claim receipt and a payslip template each have
different rules, and a public bucket URL has none of them.

Versioning is what makes an accidental overwrite or delete recoverable.

**Every key is namespaced by branch.** `src/lib/storage/index.ts` prefixes
`branches/<branchId>/` onto every key before it reaches S3, at the one place
all reads and writes already pass through. That is what makes a per-branch
lifecycle rule, an offboarding delete, per-tenant cost attribution and a
prefix-scoped IAM policy possible at all — and it means file isolation rests
on the same footing as the database wall rather than on no caller ever
leaking a `storageKey`. The `storageKey` on the database row stays the
un-prefixed logical key.

The task role needs exactly this, and nothing wider:

```json
{
  "Effect": "Allow",
  "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
  "Resource": "arn:aws:s3:::tuition-uploads/branches/*"
}
```

Offboarding one centre's files is then a single scoped delete:

```bash
aws s3 rm "s3://tuition-uploads/branches/$BRANCH_ID/" --recursive
```

No access keys anywhere. `src/lib/storage/index.ts` constructs `S3Client` with no
credentials, so the SDK picks up the task role automatically — that is the
whole reason the role exists.

> **Local development** leaves `S3_BUCKET` unset, and the same storage module
> falls back to writing under `./storage`. `npm run dev` needs no AWS account.

---

## 4. ECS service and load balancer

- **ALB**, HTTPS listener, ACM certificate for your domain; redirect :80 → :443.
- **Target group** on the container port, health check path **`/api/health`**.
  That route runs `SELECT 1` against the database, so a task that has lost RDS
  is pulled out of rotation instead of left serving errors.
- **Fargate service**, ≥2 tasks across ≥2 availability zones, in private
  subnets. Rolling deployment with `minimumHealthyPercent: 100`.
- **Stickiness** on the target group once WebSocket chat lands — until then it
  is not needed, since nothing is held in a task's memory.
- **WAF** on the ALB with the managed common rule set and a rate rule.

Set `AUTH_TRUST_HOST="true"`. Behind a load balancer, Auth.js otherwise builds
callback URLs from the container's own hostname and every sign-in redirects
somewhere unreachable.

Put **CloudFront** in front of the ALB for TLS termination at the edge and
caching of `/_next/static/*` (immutable, content-hashed — safe to cache
forever).

> **If you add CloudFront, change `clientIp()` with it.**
> `src/middleware/auth/rateLimit.ts` reads the *rightmost* `x-forwarded-for` entry,
> because with the ALB alone that is the one hop written by our own
> infrastructure rather than by the caller. Adding CloudFront adds a hop:
> the rightmost entry becomes a CloudFront edge address, and every visitor
> would share a single rate-limit bucket — one person tripping the login
> limit would lock out everyone. Count back two hops instead (or read
> `CloudFront-Viewer-Address`). The unit tests in
> `tests/unit/rateLimit.test.ts` encode the current one-hop assumption.

---

## 5. Secrets

`AUTH_SECRET`, `CRON_SECRET`, the control-plane connection strings and any
OAuth client secrets go in **Secrets Manager**, referenced from the task
definition's `secrets` block (not `environment`, which shows the value in
plain text in the console and in `describe-task-definition` output):

```json
"secrets": [
  { "name": "CONTROL_PLANE_DATABASE_URL", "valueFrom": "arn:aws:secretsmanager:...:secret:tuition/control-plane-abc123:url::" },
  { "name": "CONTROL_PLANE_DIRECT_URL",   "valueFrom": "arn:aws:secretsmanager:...:secret:tuition/control-plane-abc123:url::" },
  { "name": "AUTH_SECRET",                "valueFrom": "arn:aws:secretsmanager:...:secret:tuition/auth-def456:secret::" }
]
```

Note there is **no `DATABASE_URL` here.** Branch credentials are not injected
at boot — there is no single branch a task belongs to. They are fetched at
runtime by ARN, per branch, on first use (`branchClientFactory.ts`), so the
task role needs read access to the branch secrets:

```json
{
  "Effect": "Allow",
  "Action": ["secretsmanager:GetSecretValue"],
  "Resource": "arn:aws:secretsmanager:ap-southeast-1:*:secret:tuition/branches/*"
}
```

That is a different IAM shape from the boot-time injection above, and it is
the reason the app can serve a branch onboarded after the task started
without a redeploy.

Non-secret values — `AWS_REGION`, `S3_BUCKET`, `NEXTAUTH_URL`,
`AUTH_TRUST_HOST`, `TENANCY_SECRET_SOURCE=aws` — are plain `environment`
entries. See `.env.example` for the full list.

---

## 6. Scheduled jobs

`vercel.json` is gone; the five cron routes are unchanged and are now driven by
**EventBridge Scheduler**. Each rule targets the public URL with an
`Authorization: Bearer $CRON_SECRET` header — exactly the check each route
already performs. With `CRON_SECRET` unset the routes refuse every request,
which is the safe failure mode.

| Route | Schedule (UTC cron) | What it does |
|---|---|---|
| `/api/cron/auto-bill` | `0 0 28 * *` | Raises the month's invoices. Idempotent — nobody is billed twice. |
| `/api/cron/mark-absent` | `*/5 * * * *` | Marks no-shows absent once a session's grace period has passed. |
| `/api/cron/finalize-drops` | `0 0 * * *` | Finalises pending class drops, and marks unpaid invoices overdue once their due date has passed. |
| `/api/cron/year-end-rollover` | `0 0 31 12 *` | Promotes students a year. Idempotent per year. |
| `/api/cron/notification-sweep` | `*/15 * * * *` | Raises the time-based alerts. On every run it does the time-sensitive checks only (missing arrivals, unmarked registers, class-starting-soon, approaching pickups, system health). The heavier daily checks — fees, attendance rates, absence streaks, holidays, room clashes, capacity, homework deadlines, grading backlogs, transport runs, licence expiry, ageing approvals, drops and staff clocking — run once a day, on the run that lands in the 06:00 hour at the centre. Every alert carries a dedupe key, so re-running it never sends the same notice twice. |

Schedules are UTC. Malaysia is UTC+8, so `0 0 28 * *` fires at 08:00 local on
the 28th — shift the hour field if the local time matters.

**One rule per job, not one per job per branch.** Each route runs itself
against every ACTIVE branch in turn (`src/lib/tenancy/branchRunner.ts`), so
point the rule at the load balancer's own hostname and leave it alone —
onboarding a branch needs no scheduler change. The response reports each
branch separately and returns 500 if any branch failed, so a single bad
centre is visible without stopping the other ninety-nine from being billed:

```json
{ "job": "auto-bill", "branchCount": 2, "succeeded": 2, "failed": 0,
  "branches": [ { "branch": "brightpath-kl", "ok": true, "result": { "billedCount": 12 } } ] }
```

Create them against an **EventBridge API destination** holding the
`Authorization` header in a connection, so the secret is not written into each
rule:

```bash
aws events create-connection --name tuition-cron \
  --authorization-type API_KEY \
  --auth-parameters 'ApiKeyAuthParameters={ApiKeyName=Authorization,ApiKeyValue=Bearer YOUR_CRON_SECRET}'
```

Set `ALERT_WEBHOOK_URL` (posted to when a job throws) and `HEALTHCHECK_URL`
(pinged on success). The second one is what catches a job that stops firing
altogether — an error alert never fires if nothing ran.

### Run duration scales with branch count

The fan-out is deliberately sequential — running every branch at once would
open every branch's connection pool simultaneously against one Aurora
cluster. The consequence is that a run takes roughly `branches x per-branch
time`, and two limits bite as the platform grows:

- **ALB idle timeout** (default **60s**). Once a run exceeds it the load
  balancer returns 504 and EventBridge records a failure even though the job
  is still working. Raise the target group's idle timeout to **300s** and
  keep an eye on the `branchCount x duration` trend in the response; past
  roughly 200s of real runtime, move the job off the request path — a
  scheduled ECS task invoking the same `forEachActiveBranch()` code has no
  HTTP timeout at all.
- **Overlapping runs.** Nothing locks a job against itself, so a
  `*/5 * * * *` job (`mark-absent`) whose run exceeds 5 minutes will overlap
  with its own next firing. This is a load problem, not a correctness one:
  all four jobs are idempotent by construction (each filters on the state it
  is about to change — `status: "ACTIVE"`, an unbilled period, an unclosed
  session), so a doubled run does the same work twice and changes nothing
  twice. Widen the `mark-absent` interval before the run time approaches it.

Both are worth checking at every tenfold growth in branch count, not once.

---

## 7. Backups and recovery

| Layer | Mechanism | Recovery |
|---|---|---|
| Database | RDS automated backups + PITR | Restore to any second in the retention window, as a new instance |
| Database (manual) | `scripts/backup-db.sh` | `scripts/restore-db.sh` |
| Uploads | S3 versioning | Restore a previous object version |
| Code | Git + SHA-tagged images | Redeploy the previous task definition revision |

RDS point-in-time recovery restores to a *new* instance; you then repoint the
control-plane connection strings and each branch's pooled and direct secrets.
It does not overwrite the running database, which is what makes it safe to
reach for.

`scripts/backup-db.sh --branch <slug> [output-dir]` dumps one branch, and
`scripts/restore-db.sh --branch <slug> <dump>` restores into one; both run on
the `tuition-migrator` image, with an output directory such as `/tmp`. If you
want a nightly logical dump on top of PITR, schedule one run per branch
(EventBridge Scheduler, `0 16 * * *` UTC = midnight MYT) and copy each dump to
a separate S3 bucket with a lifecycle rule to Glacier. Neither the schedule nor
the copy exists yet, and the image has no AWS CLI, so a dump left in the task
is lost when it stops.

---

## 8. Logs and monitoring

CloudWatch Logs via the `awslogs` driver, 30-day retention. Alarms worth
having on day one: ALB 5xx rate, target-group unhealthy host count, RDS free
storage and CPU, and ECS running-task count below desired.

---

## Deploy checklist

1. `npx tsc --noEmit && npx vitest run && npm run lint`
2. Build both images, tag with the commit SHA, push to ECR
3. Register a `tuition-migrate` revision on the new `tuition-migrator` image
   and run it with `--dry-run` — confirm what is pending, and that every branch
   is reachable, before changing anything
4. Run the `tuition-migrate` task (first with
   `prisma migrate deploy --schema=prisma-control-plane/schema.prisma` if the
   control-plane schema changed). It exits non-zero if any branch failed —
   stop here if it does, rather than shipping code against a database that
   never got the schema
5. Register the new task definition revision; update the service
6. Watch the target group go healthy on `/api/health`
7. If it goes wrong: update the service back to the previous task definition
   revision. That is the rollback for *code*. It is not a rollback for the
   schema — which is why step 4's migrations must be additive and tolerated
   by the previous image.

## Typing indicators and the ALB idle timeout

The typing bubble is served by `GET /api/conversations/<id>/typing/stream` as
Server-Sent Events. The stream is held open by the Fargate task itself, so it
needs no API Gateway, AppSync or ElastiCache — only the ALB and tasks already
in place.

Two settings matter:

- **ALB idle timeout** must exceed the stream's keep-alive gap. The stream
  polls every 2s and emits a keep-alive comment at least every 30s, so the
  default 60s idle timeout is already safe; raise it to 120s if you shorten
  the keep-alive.
- Each stream closes itself after 10 minutes and the browser's `EventSource`
  reconnects, which bounds how long a task holds an abandoned connection.

Typing state lives in `conversation_participant.typing_at`, so it is shared
through the branch database rather than task memory. A viewer on one task
therefore sees typing from a sender on another task without any cross-task
message bus.
