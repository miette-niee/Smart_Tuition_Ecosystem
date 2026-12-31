import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getFamiliesWithOutstanding } from "@/services/queries/admin";
import { prisma } from "@/models/db/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { FamilyPaymentForm } from "./FamilyPaymentForm";

export default async function FamilyPaymentPage() {
  await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);

  const [families, paymentMethods] = await Promise.all([
    getFamiliesWithOutstanding(),
    prisma.paymentMethod.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/admin/fees"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Fee Management
          </Link>
        }
        title="Record Family Payment"
        description="Settle two or more of one family's children with the single payment they actually made — each invoice still gets its own record, sharing the same reference."
      />

      <FamilyPaymentForm
        families={families.map((family) => ({
          parentId: family.parentId,
          parentName: family.parentName,
          children: family.children.map((child) => ({
            studentId: child.studentId,
            name: child.name,
            invoices: child.invoices.map((invoice) => ({
              id: invoice.id,
              invoiceNumber: invoice.invoiceNumber,
              period: invoice.period,
              total: invoice.total,
              dueDate: invoice.dueDate,
            })),
          })),
        }))}
        paymentMethods={paymentMethods.map((method) => ({
          value: method.id,
          label: method.label,
        }))}
      />
    </>
  );
}
