import Link from "next/link";
import { FileCheck2, GraduationCap, HandHelping, ParkingSquare, Receipt, Repeat } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

const APPLICATION_TYPES = [
  {
    href: "/tutor/application/mc",
    icon: FileCheck2,
    title: "MC Application",
    description: "Apply for medical or personal leave from your classes.",
  },
  {
    href: "/tutor/application/subject",
    icon: GraduationCap,
    title: "Teaching New Subject",
    description: "Apply to be approved to teach a subject outside your current list.",
  },
  {
    href: "/tutor/cover",
    icon: HandHelping,
    title: "Cover Board",
    description: "Offer to cover a class left without a tutor by approved leave.",
  },
  {
    href: "/tutor/replacements",
    icon: Repeat,
    title: "Replacement Classes",
    description: "Move a class to a new date and time, subject to admin approval.",
  },
  {
    href: "/tutor/claims",
    icon: Receipt,
    title: "Claim",
    description: "Submit an expense claim — petrol, transport, materials — for admin approval.",
  },
  {
    href: null,
    icon: ParkingSquare,
    title: "Parking Slot",
    description: "Coming soon.",
  },
] as const;

export default async function TutorApplicationPage() {
  await requireRole(Role.TUTOR);

  return (
    <>
      <PageHeader
        title="Application"
        description="Everything you can apply for as a tutor, in one place."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {APPLICATION_TYPES.map((type) => {
          const body = (
            <Card
              className={
                type.href
                  ? "h-full transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
                  : "h-full opacity-60"
              }
            >
              <CardBody className="flex h-full flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <type.icon className="h-5 w-5 shrink-0 text-secondary" aria-hidden />
                    <p className="text-sm font-medium text-primary">{type.title}</p>
                  </div>
                  {!type.href && <Badge tone="neutral">Coming soon</Badge>}
                </div>
                <p className="text-sm text-secondary">{type.description}</p>
              </CardBody>
            </Card>
          );
          return type.href ? (
            <Link key={type.title} href={type.href}>
              {body}
            </Link>
          ) : (
            <div key={type.title}>{body}</div>
          );
        })}
      </div>
    </>
  );
}
