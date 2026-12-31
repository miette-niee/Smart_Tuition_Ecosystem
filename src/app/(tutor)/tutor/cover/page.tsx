import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getTutorId } from "@/services/queries/tutor";
import { getOpenCoverForTutor } from "@/services/queries/cover";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { CoverBoard } from "./CoverBoard";
import { formatDate } from "@/lib/format";

export default async function TutorCoverPage() {
  const user = await requireRole(Role.TUTOR);
  const tutorId = await getTutorId(user.id);
  const slots = await getOpenCoverForTutor(tutorId);

  const free = slots.filter((slot) => !slot.clashes);
  const applied = slots.filter((slot) => slot.myRequest?.status === "PENDING");
  const winning = slots.filter((slot) => slot.myRequest?.status === "APPROVED");

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            items={[{ label: "Application", href: "/tutor/application" }, { label: "Cover Board" }]}
          />
        }
        title="Cover Board"
        description="Classes left without a tutor by approved leave. Offer to take one and an admin confirms before the day."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Open to You"
          value={free.length}
          tone={free.length > 0 ? "success" : "neutral"}
          insight={
            slots.length === free.length
              ? "Nothing clashes with your timetable"
              : `${slots.length - free.length} clash with a class you teach`
          }
        />
        <StatCard
          label="You Have Applied For"
          value={applied.length}
          tone={applied.length > 0 ? "warning" : "neutral"}
          insight={applied[0] ? `Earliest on ${formatDate(applied[0].date)}, waiting on the admin` : "No offers waiting"}
        />
        <StatCard
          label="Confirmed"
          value={winning.length}
          tone={winning.length > 0 ? "success" : "neutral"}
          detail="Also shown on your timetable"
          insight={winning[0] ? `Next on ${formatDate(winning[0].date)}` : "None confirmed yet"}
        />
      </div>

      <Card>
        <CardHeader
          title="Classes Needing Cover"
          description="Anything clashing with a class you already teach is locked — check your own timetable if you think that is wrong."
        />
        <CardBody>
          <CoverBoard slots={slots} />
        </CardBody>
      </Card>
    </>
  );
}
