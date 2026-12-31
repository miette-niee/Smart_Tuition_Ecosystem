import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getLookupTables, listStudentOptions } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { CreateUserForm } from "./CreateUserForm";

export default async function NewUserPage() {
  const actor = await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const [lookups, studentOptions] = await Promise.all([
    getLookupTables(),
    listStudentOptions(),
  ]);

  const active = <T extends { isActive: boolean }>(rows: T[]) =>
    rows.filter((row) => row.isActive);

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/admin/users"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            User Management
          </Link>
        }
        title="Create User"
        description="The center creates the account, so it is active immediately."
      />

      <CreateUserForm
        canCreateSystemAdmin={actor.role === Role.SYSTEM_ADMIN}
        gradeLevels={active(lookups.gradeLevels).map((row) => ({
          value: row.id,
          label: row.label,
        }))}
        genders={active(lookups.genders).map((row) => ({
          value: row.id,
          label: row.label,
          code: row.code,
        }))}
        relationships={active(lookups.relationshipTypes).map((row) => ({
          value: row.id,
          label: row.label,
        }))}
        studentOptions={studentOptions}
      />
    </>
  );
}
