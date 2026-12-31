"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { fail, guarded, ok, type ActionResult } from "./result";

export async function updateStudentNotes(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.TUTOR);
    const studentId = String(formData.get("studentId") ?? "");
    const noteForStudent = String(formData.get("tutorNoteForStudent") ?? "").trim();
    const noteForParent = String(formData.get("tutorNoteForParent") ?? "").trim();

    const tutor = await prisma.tutorProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!tutor) return fail("Tutor profile not found.");

    const taught = await prisma.enrolment.findFirst({
      where: { studentId, status: "ACTIVE", courseOffering: { tutorId: tutor.id } },
      select: { id: true },
    });
    if (!taught) return fail("You don't teach that student.");

    await prisma.tutorStudentNote.upsert({
      where: { tutorId_studentId: { tutorId: tutor.id, studentId } },
      create: { tutorId: tutor.id, studentId, noteForStudent: noteForStudent || null, noteForParent: noteForParent || null },
      update: { noteForStudent: noteForStudent || null, noteForParent: noteForParent || null },
    });

    revalidatePath("/", "layout");
    return ok("Notes saved.");
  });
}
