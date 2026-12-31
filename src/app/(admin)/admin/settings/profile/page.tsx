import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { readProfileEditorData } from "@/services/people/profile";
import { PageHeader } from "@/components/ui/PageHeader";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ProfileInfoEditor } from "@/components/feature/ProfileInfoEditor";
import { SelfMfaCard } from "@/components/feature/SelfMfaCard";

export default async function AdminProfilePage() {
  const user = await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const { values, genders, emergencyContacts, mfaEnabled } = await readProfileEditorData(
    user.id,
  );

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            items={[
              { label: "Settings", href: "/admin/settings" },
              { label: "Profile Information" },
            ]}
          />
        }
        title="Profile Information"
        description="Keep your own contact and emergency details up to date."
      />

      <ProfileInfoEditor
        role={user.role}
        genders={genders}
        emergencyContacts={emergencyContacts}
        values={values}
      />

      <div className="mt-6">
        <SelfMfaCard enabled={mfaEnabled} />
      </div>
    </>
  );
}
