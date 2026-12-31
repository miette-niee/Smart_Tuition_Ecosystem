import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { asToneCode } from "@/services/content/resolve";
import { prisma } from "@/models/db/prisma";
import { SLOT_BY_KEY } from "@/services/content/registry";
import { PageHeader } from "@/components/ui/PageHeader";
import { WordingForm } from "./WordingForm";
import { BlockForm } from "./BlockForm";

export default async function ContentSlotPage({
  params,
  searchParams,
}: {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ block?: string }>;
}) {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);

  const { key } = await params;
  const { block: blockParam } = await searchParams;

  const slot = SLOT_BY_KEY.get(decodeURIComponent(key));
  if (!slot) notFound();

  const back = (
    <Link
      href="/admin/content"
      className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden />
      Page Content
    </Link>
  );

  if (blockParam) {
    if (!slot.acceptsBlocks) notFound();

    const block =
      blockParam === "new"
        ? null
        : await prisma.pageBlock
            .findUnique({
              where: { id: blockParam },
              select: {
                id: true,
                heading: true,
                body: true,
                tone: { select: { code: true } },
              },
            })
            .then((row) =>
              row ? { ...row, tone: asToneCode(row.tone?.code ?? "INFO") } : null,
            );
    if (blockParam !== "new" && !block) notFound();

    return (
      <>
        {back}
        <PageHeader
          title={block ? "Edit Box" : "Add A Box"}
          description={slot.where}
        />
        <BlockForm pageKey={slot.key} block={block ?? undefined} />
      </>
    );
  }

  const override = await prisma.page.findUnique({
    where: { key: slot.key },
    select: { title: true, subtitle: true },
  });

  return (
    <>
      {back}
      <PageHeader title="Edit Wording" description={slot.where} />
      <WordingForm
        slotKey={slot.key}
        defaultTitle={slot.title}
        defaultSubtitle={slot.subtitle}
        title={override?.title ?? ""}
        subtitle={override?.subtitle ?? ""}
      />
    </>
  );
}
