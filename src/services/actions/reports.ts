"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser, AuthorizationError } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { appReportSchema } from "@/models/validation/schemas";
import { checkReportUpload } from "@/lib/uploads";
import { problemReported } from "@/services/notifications/alerts";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";
import { safeReturnTo } from "./returnTo";
import { AttachmentOwner } from "@prisma/client";
import { attachFile } from "@/services/files/attachments";

export async function submitAppReport(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await guarded(async () => {
    const user = await getSessionUser();
    if (!user) throw new AuthorizationError();

    const parsed = appReportSchema.safeParse({
      category: formData.get("category"),
      description: formData.get("description"),
    });
    if (!parsed.success) {
      return fail("Check the fields below.", firstErrors(parsed.error.flatten().fieldErrors));
    }

    const attachment = formData.get("attachment");
    const hasAttachment = attachment instanceof File && attachment.size > 0;
    if (hasAttachment) {
      const uploadError = await checkReportUpload(attachment as File);
      if (uploadError) {
        return fail("Check the fields below.", { attachment: uploadError });
      }
    }

    const report = await prisma.appReport.create({
      data: {
        userId: user.id,
        role: user.role,
        category: parsed.data.category,
        description: parsed.data.description,
        status: "OPEN",
      },
    });

    if (hasAttachment) {
      await attachFile({
        ownerType: AttachmentOwner.APP_REPORT,
        ownerId: report.id,
        kind: "reports",
        file: attachment as File,
        uploadedById: user.id,
      });
    }

    await problemReported({
      reporterName: user.name,
      kind: parsed.data.category,
      reportId: report.id,
    });

    revalidatePath("/", "layout");
    return ok("Thanks — your report was sent to the team.");
  });

  const returnTo = safeReturnTo(formData.get("returnTo"));
  if (result.ok && returnTo) redirect(returnTo);

  return result;
}
