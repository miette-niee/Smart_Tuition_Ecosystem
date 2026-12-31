import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { listRooms } from "@/services/queries/common";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { RoomsCard } from "../RoomsCard";
import { AddRoomButton } from "../AddRoomButton";

export default async function RoomsSettingsPage() {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const rooms = await listRooms();

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Settings", href: "/admin/settings" }, { label: "Rooms" }]} />
        }
        title="Rooms"
        description="What a tutor's Edit Class Room dropdown picks from, and each one's seat count."
      />

      <Card>
        <CardHeader title="Rooms" action={<AddRoomButton />} />
        <CardBody>
          <RoomsCard rooms={rooms} />
        </CardBody>
      </Card>
    </>
  );
}
