import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getLookupTables } from "@/services/queries/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { LookupTable } from "../LookupTable";

export default async function DropdownsSettingsPage() {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const lookups = await getLookupTables();

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Settings", href: "/admin/settings" }, { label: "Dropdown Options" }]} />
        }
        title="Dropdown Options"
        description="They live in the database, so adding an option here needs no code change. Retiring one hides it from new records without touching existing history."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <LookupTable
          table="gradeLevel"
          title="Standards"
          description="Used by student profiles, subjects and registration."
          rows={lookups.gradeLevels.map((row) => ({
            ...row,
            usage: row._count.students + row._count.subjects,
          }))}
        />
        <LookupTable
          table="relationshipType"
          title="Relationship Types"
          description="How a guardian is related to a student."
          rows={lookups.relationshipTypes}
        />
        <LookupTable
          table="paymentMethod"
          title="Payment Methods"
          description="Recorded against each payment an admin enters."
          rows={lookups.paymentMethods}
        />
        <LookupTable
          table="mcCategory"
          title="MC Categories"
          description="Classifies leave applications for reporting."
          rows={lookups.mcCategories}
        />
        <LookupTable
          table="gender"
          title="Gender"
          description="Optional on every user profile."
          rows={lookups.genders}
        />
      </div>
    </>
  );
}
