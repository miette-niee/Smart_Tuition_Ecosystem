import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId, getTutorSubjects } from "@/services/queries/tutor";
import { getRoomBookings, listRooms } from "@/services/queries/common";
import { ClassOfferingForm } from "../ClassOfferingForm";

export default async function NewClassPage() {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const [subjects, rooms, roomBookings] = await Promise.all([
    getTutorSubjects(tutorId),
    listRooms(),
    getRoomBookings(),
  ]);

  return (
    <ClassOfferingForm
      subjects={subjects.map((subject) => ({
        id: subject.id,
        name: subject.name,
        gradeLevelId: subject.gradeLevel.id,
        gradeLevelLabel: subject.gradeLevel.label,
      }))}
      rooms={rooms.map((room) => ({ name: room.name, capacity: room.capacity }))}
      roomBookings={roomBookings}
    />
  );
}
