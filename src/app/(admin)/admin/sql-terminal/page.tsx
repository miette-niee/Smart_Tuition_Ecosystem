import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listRecentSqlQueries } from "@/services/queries/sqlTerminal";
import { PageHeader } from "@/components/ui/PageHeader";
import { SqlTerminalWorkspace } from "./SqlTerminalWorkspace";

export default async function SqlTerminalPage() {
  await requireRole(Role.SYSTEM_ADMIN);
  const recent = await listRecentSqlQueries();

  return (
    <>
      <PageHeader
        title="SQL Terminal"
        description="Read-only — every query runs inside a transaction that's always rolled back, and every attempt below is logged."
      />

      <SqlTerminalWorkspace initialRecent={recent} />
    </>
  );
}
