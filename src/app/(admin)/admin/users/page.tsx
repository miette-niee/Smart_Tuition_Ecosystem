import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { Button } from "@/components/ui/Button";
import { listUsersPaged } from "@/services/queries/admin";
import { prisma } from "@/models/db/prisma";
import {
  pageMeta,
  parseTableParams,
  type RawSearchParams,
} from "@/services/queries/table";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { UsersTable } from "./UsersTable";
import { startOfWeek } from "@/lib/dateTime";
import { weeklyMomentum } from "@/lib/insights";
import { plural, shareOf, waitingSince } from "@/lib/statInsights";
import { momentumWindowStart } from "@/services/queries/trends";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const admin = await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);

  const raw = await searchParams;
  const params = parseTableParams(raw, { filterKeys: ["role", "status"] });

  const weekStart = startOfWeek();
  const [{ rows, total }, pending, active, suspended, oldestPending, signups, signedInThisWeek] =
    await Promise.all([
      listUsersPaged(params),
      prisma.user.count({ where: { status: "PENDING", deletedAt: null } }),
      prisma.user.count({ where: { status: "ACTIVE", deletedAt: null } }),
      prisma.user.count({ where: { status: "SUSPENDED", deletedAt: null } }),
      prisma.user.aggregate({ where: { status: "PENDING", deletedAt: null }, _min: { createdAt: true } }),
      prisma.user.findMany({
        where: { deletedAt: null, createdAt: { gte: momentumWindowStart(weekStart) } },
        select: { createdAt: true },
      }),
      prisma.user.count({ where: { status: "ACTIVE", deletedAt: null, lastLoginAt: { gte: weekStart } } }),
    ]);
  const signupMomentum = weeklyMomentum(
    signups.map((user) => ({ at: user.createdAt, by: 1 })),
    weekStart,
  );

  return (
    <>
      <PageHeader
        title="User Management"
        description="Approve new accounts, change roles, suspend access."
        action={
          <Link href="/admin/users/new">
            <Button icon={UserPlus}>Create User</Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Awaiting Approval"
          value={pending}
          detail={pending > 0 ? "Cannot sign in until approved" : "Nothing waiting"}
          tone="warning"
          insight={waitingSince(oldestPending._min.createdAt)}
          changes={[
            { change: signupMomentum.current, suffix: "signed up this week", goodWhen: "neither" },
            { change: signupMomentum.previous, suffix: "last week", goodWhen: "neither" },
          ]}
          href="/admin/users?status=PENDING"
        />
        <StatCard
          label="Active"
          value={active}
          detail="Can sign in"
          insight={active > 0 ? `${plural(signedInThisWeek, "person", "people")} signed in this week` : "Nobody active yet"}
          tone="success"
          href="/admin/users?status=ACTIVE"
        />
        <StatCard
          label="Suspended"
          value={suspended}
          detail="Sign-in blocked"
          insight={shareOf(suspended, pending + active + suspended, "accounts")}
          tone="error"
          href="/admin/users?status=SUSPENDED"
        />
      </div>

      <Card>
        <CardHeader
          title="Accounts"
          description="Filter by role and status, then search by name, email or phone."
        />
        <CardBody className="flex flex-col gap-4">
          <UsersTable
            rows={rows}
            meta={pageMeta(params, total)}
            currentUserId={admin.id}
          />
        </CardBody>
      </Card>
    </>
  );
}
