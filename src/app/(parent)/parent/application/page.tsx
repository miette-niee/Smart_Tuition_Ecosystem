import Link from "next/link";
import { Bus, FileCheck2 } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";

const APPLICATION_TYPES = [
  {
    href: "/parent/mc",
    icon: FileCheck2,
    title: "MC Application",
    description: "Apply for medical or personal leave on behalf of your child.",
  },
  {
    href: "/parent/pickup",
    icon: Bus,
    title: "Pickup & Transport",
    description: "Reserve or update your child's transport pickup.",
  },
] as const;

export default async function ParentApplicationPage() {
  await requireRole(Role.PARENT);

  return (
    <>
      <PageHeader
        title="Application"
        description="Everything you can apply for on behalf of your child, in one place."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {APPLICATION_TYPES.map((type) => (
          <Link key={type.title} href={type.href}>
            <Card className="h-full transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop">
              <CardBody className="flex h-full flex-col gap-2">
                <div className="flex items-center gap-2">
                  <type.icon className="h-5 w-5 shrink-0 text-secondary" aria-hidden />
                  <p className="text-sm font-medium text-primary">{type.title}</p>
                </div>
                <p className="text-sm text-secondary">{type.description}</p>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
