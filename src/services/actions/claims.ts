"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApprovalKind, AttachmentOwner, Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { claimSchema, requestReviewSchema } from "@/models/validation/schemas";
import { checkClaimUpload } from "@/lib/uploads";
import { attachFile } from "@/services/files/attachments";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { CLAIM_CATEGORY_LABEL, resolveApprovedAmount } from "@/services/claims";
import { resolveClaimApplicationPeriod } from "@/services/periods";
import { formatMoney } from "@/lib/format";
import { claimDecided, claimSubmitted } from "@/services/notifications/alerts";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";
import { safeReturnTo } from "./returnTo";

async function resolveClaimCategoryIds(codes: string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const code of codes) {
    const category = await prisma.claimCategory.upsert({
      where: { code },
      update: {},
      create: { code, label: CLAIM_CATEGORY_LABEL[code] ?? code },
      select: { id: true },
    });
    ids.push(category.id);
  }
  return ids;
}

export async function submitClaim(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR, Role.DRIVER);

    const parsed = claimSchema.safeParse({
      categories: formData.getAll("categories"),
      amount: formData.get("amount"),
      description: formData.get("description"),
    });
    if (!parsed.success) {
      return fail("Check the fields below.", firstErrors(parsed.error.flatten().fieldErrors));
    }

    const attachments = formData
      .getAll("attachments")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    if (attachments.length > MAX_ATTACHMENTS) {
      return fail(`You can attach up to ${MAX_ATTACHMENTS} files.`, {
        attachments: "Too many files.",
      });
    }
    for (const file of attachments) {
      const uploadError = await checkClaimUpload(file);
      if (uploadError) return fail("Check the fields below.", { attachments: uploadError });
    }

    const categoryIds = await resolveClaimCategoryIds(parsed.data.categories);
    const request = await prisma.$transaction(async (tx) => {
      const created = await tx.approvalRequest.create({
        data: {
          requestKind: ApprovalKind.EXPENSE_CLAIM,
          requesterId: user.id,
          requesterRole: user.role,
          reason: parsed.data.description,
          expenseClaimDetails: {
            create: {
              amount: parsed.data.amount,
              description: parsed.data.description,
            },
          },
        },
      });
      await tx.claimCategoryLink.createMany({
        data: categoryIds.map((claimCategoryId) => ({
          approvalRequestId: created.id,
          claimCategoryId,
        })),
      });
      return created;
    });

    for (const file of attachments) {
      await attachFile({
        ownerType: AttachmentOwner.APPROVAL_REQUEST,
        ownerId: request.id,
        kind: "claims",
        file,
        uploadedById: user.id,
      });
    }

    await claimSubmitted({
      staffName: user.name,
      amount: formatMoney(parsed.data.amount),
      claimId: request.id,
    });

    revalidatePath("/", "layout");
    return ok("Claim submitted. You'll see the decision here once an admin reviews it.");
  });

  const returnTo = safeReturnTo(formData.get("returnTo"));
  if (result.ok && returnTo) redirect(returnTo);

  return result;
}

export async function reviewClaim(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const reviewer = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const parsed = requestReviewSchema.safeParse({
      id: formData.get("id"),
      decision: formData.get("decision"),
      reviewNote: formData.get("reviewNote") || undefined,
    });
    if (!parsed.success) return fail("That decision could not be read.");

    const request = await prisma.approvalRequest.findFirst({
      where: { id: parsed.data.id, requestKind: ApprovalKind.EXPENSE_CLAIM },
    });
    if (!request) return fail("That claim no longer exists.");
    if (request.status !== "PENDING") return fail("That claim was already decided.");

    const detail = await prisma.expenseClaimDetail.findUnique({
      where: { approvalRequestId: request.id },
      select: { amount: true },
    });
    if (!detail) return fail("That claim no longer exists.");

    let approvedAmount: number | null = null;
    if (parsed.data.decision === "APPROVED") {
      const requestedAmount = Number(detail.amount);
      const resolved = resolveApprovedAmount(String(formData.get("approvedAmount") ?? ""), requestedAmount);
      if (resolved === "invalid") {
        return fail(`Enter an approved amount between RM0.01 and RM${requestedAmount.toFixed(2)}.`);
      }
      approvedAmount = resolved;
    }

    const appliedPeriodId =
      parsed.data.decision === "APPROVED"
        ? await resolveClaimApplicationPeriod(request.requesterId)
        : null;

    await prisma.approvalRequest.update({
      where: { id: request.id },
      data: {
        status: parsed.data.decision,
        reviewedById: reviewer.id,
        reviewedAt: new Date(),
        reviewNote: parsed.data.reviewNote ?? null,
      },
    });
    await prisma.expenseClaimDetail.update({
      where: { approvalRequestId: request.id },
      data: { appliedPeriodId, approvedAmount },
    });

    await claimDecided(request.requesterId, {
      approved: parsed.data.decision === "APPROVED",
      amount: formatMoney(approvedAmount ?? detail.amount),
      claimId: request.id,
    });

    revalidatePath("/admin/claims");
    revalidatePath("/", "layout");
    return ok(parsed.data.decision === "APPROVED" ? "Claim approved." : "Claim rejected.");
  });
}
