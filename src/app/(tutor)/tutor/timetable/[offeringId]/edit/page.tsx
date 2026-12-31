import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole, assertOwnsOffering } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { getTutorId, getTutorSubjects } from "@/services/queries/tutor";
import { getRoomBookings, listRooms } from "@/services/queries/common";
import { minutesToTime } from "@/lib/format";
import { ClassOfferingForm } from "../../ClassOfferingForm";

export default async function EditClassPage({
  params,
}: {
  params: Promise<{ offeringId: string }>;
}) {
  const user = await requireRole(Role.TUTOR);
  const { offeringId } = await params;
  await assertOwnsOffering(user, offeringId);
  const tutorId = await getTutorId(user.id);

  const [offering, subjects, rooms, roomBookings] = await Promise.all([
    prisma.courseOffering.findUnique({
      where: { id: offeringId },
      include: { subject: { include: { gradeLevel: true } }, room: { select: { name: true } } },
    }),
    getTutorSubjects(tutorId),
    listRooms(),
    getRoomBookings(offeringId),
  ]);
  if (!offering) notFound();

  const subjectOptions = subjects.some((subject) => subject.id === offering.subjectId)
    ? subjects
    : [...subjects, offering.subject];

  return (
    <ClassOfferingForm
      subjects={subjectOptions.map((subject) => ({
        id: subject.id,
        name: subject.name,
        gradeLevelId: subject.gradeLevel.id,
        gradeLevelLabel: subject.gradeLevel.label,
      }))}
      rooms={rooms.map((room) => ({ name: room.name, capacity: room.capacity }))}
      roomBookings={roomBookings}
      offering={{
        id: offering.id,
        name: offering.name,
        subjectId: offering.subjectId,
        dayOfWeek: offering.dayOfWeek,
        startTime: minutesToTime(offering.startTime),
        endTime: minutesToTime(offering.endTime),
        capacity: offering.capacity,
        room: offering.room?.name ?? "",
        feePerTerm: Number(offering.feePerTerm),
      }}
    />
  );
}
