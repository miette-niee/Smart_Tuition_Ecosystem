import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listAnnouncementsFor } from "@/services/queries/announcements";
import { PageHeader } from "@/components/ui/PageHeader";
import { NoticeListClient } from "@/components/feature/NoticeListClient";

export default async function AdminNoticesPage() {
  const user = await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const notices = await listAnnouncementsFor(user.role, user.id, 100);

  return (
    <>
      <PageHeader title="Notice Board" description="Every notice posted by the center, latest first." />
      <NoticeListClient notices={notices} />
    </>
  );
}
