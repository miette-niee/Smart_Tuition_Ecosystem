import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { OptionForm } from "./OptionForm";

const TABLES = {
  gender: { label: "Gender Option", delegate: () => prisma.gender },
  gradeLevel: { label: "Grade Level", delegate: () => prisma.gradeLevel },
  relationshipType: {
    label: "Relationship Type",
    delegate: () => prisma.relationshipType,
  },
  paymentMethod: {
    label: "Payment Method",
    delegate: () => prisma.paymentMethod,
  },
  mcCategory: { label: "MC Category", delegate: () => prisma.mCCategory },
} as const;

type TableKey = keyof typeof TABLES;

export default async function OptionPage({
  params,
  searchParams,
}: {
  params: Promise<{ table: string }>;
  searchParams: Promise<{ id?: string }>;
}) {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);

  const { table } = await params;
  const { id } = await searchParams;

  if (!(table in TABLES)) notFound();
  const config = TABLES[table as TableKey];

  const option = id
    ? await (
        config.delegate().findUnique as (args: unknown) => Promise<{
          id: string;
          code: string;
          label: string;
          sortOrder: number;
          isActive: boolean;
        } | null>
      )({ where: { id } })
    : null;

  if (id && !option) notFound();

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/admin/settings"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            System Settings
          </Link>
        }
        title={option ? `Edit ${config.label}` : `New ${config.label}`}
        description="These lists drive the dropdowns across the app."
      />

      <OptionForm table={table} option={option ?? undefined} />
    </>
  );
}
