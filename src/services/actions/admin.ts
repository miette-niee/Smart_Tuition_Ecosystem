"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { settingUpsertArgs, writeSetting } from "@/services/settings-write";
import { setBannedWords } from "@/services/moderation/profanity";
import { NAV_BY_ROLE, isLockedNavHref } from "@/components/layout/nav";
import { roleSidebarSettingKey } from "@/services/queries/roleNav";
import { roleSectionSettingKey } from "@/services/queries/roleSections";
import { sectionsForRole } from "@/components/layout/sections";
import { humanise } from "@/lib/format";
import { prisma } from "@/models/db/prisma";
import { requireRoleForAction } from "@/middleware/auth/guards";
import { runYearEndRollover } from "@/services/rollover";
import {
  checkInvoiceTemplate,
  saveInvoiceTemplate,
  deleteInvoiceTemplate,
  checkPayslipTemplate,
  savePayslipTemplate,
  deletePayslipTemplate,
} from "@/lib/uploads";
import type { InvoiceChargeConfig } from "@/lib/invoice-charges";
import { isAiModelId } from "@/lib/ai-models";
import { setDefaultAiModel } from "@/services/ai/access";
import {
  lookupSchema,
  subjectSchema,
  userStatusSchema,
} from "@/models/validation/schemas";
import { accountApproved } from "@/services/notifications/alerts";
import { syncClassGroupMembership } from "@/services/messaging/classGroups";
import { countActiveSeats, lockFreeSeats } from "@/services/enrolmentSeats";
import { fail, firstErrors, guarded, ok, type ActionResult } from "./result";

export async function setUserStatus(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const admin = await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const parsed = userStatusSchema.safeParse({
      userId: formData.get("userId"),
      status: formData.get("status"),
    });
    if (!parsed.success) return fail("That change could not be read.");

    if (parsed.data.userId === admin.id) {
      return fail("You cannot change the status of your own account.");
    }

    await prisma.user.update({
      where: { id: parsed.data.userId },
      data: { status: parsed.data.status },
    });

    if (parsed.data.status === "ACTIVE") {
      await accountApproved(parsed.data.userId);
    }

    revalidatePath("/", "layout");
    return ok(
      parsed.data.status === "ACTIVE"
        ? "Account approved — they can sign in now."
        : parsed.data.status === "SUSPENDED"
          ? "Account suspended."
          : "Account set back to pending.",
    );
  });
}

export async function createSubject(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const gradeLevelIds = [
      ...new Set(formData.getAll("gradeLevelIds").map(String).filter(Boolean)),
    ];

    const parsed = subjectSchema.safeParse({
      baseCode: formData.get("baseCode"),
      name: formData.get("name"),
      gradeLevelIds,
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const levels = await prisma.gradeLevel.findMany({
      where: { id: { in: parsed.data.gradeLevelIds } },
      orderBy: { sortOrder: "asc" },
    });

    const baseCode = parsed.data.baseCode.toUpperCase();
    const created: string[] = [];
    const skipped: string[] = [];

    for (const level of levels) {
      const suffix = level.code.replace(/^FORM_/, "F");
      const code = `${baseCode}-${suffix}`;

      const clash = await prisma.subject.findFirst({
        where: {
          OR: [
            { code },
            { name: parsed.data.name, gradeLevelId: level.id },
          ],
        },
      });
      if (clash) {
        skipped.push(level.label);
        continue;
      }

      const fee = Number(formData.get(`fee_${level.id}`));
      await prisma.subject.create({
        data: {
          code,
          name: parsed.data.name,
          gradeLevelId: level.id,
          feePerTerm: Number.isFinite(fee) && fee > 0 ? fee : 0,
        },
      });
      created.push(level.label);
    }

    if (created.length === 0) {
      return fail(
        `${parsed.data.name} already exists for ${skipped.join(", ")}. Choose a different name, code or level.`,
      );
    }

    revalidatePath("/", "layout");
    return ok(
      `${parsed.data.name} added for ${created.join(", ")}` +
        (skipped.length > 0
          ? `. Already existed for ${skipped.join(", ")}, so those were left as they were.`
          : "."),
    );
  });
}

export async function updateSubject(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const id = String(formData.get("id") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const syllabusRaw = String(formData.get("syllabus") ?? "");

    const subject = await prisma.subject.findUnique({ where: { id } });
    if (!subject) return fail("That subject no longer exists.");

    if (name.length < 2) {
      return fail("Check the fields below.", {
        name: "Give the subject a name.",
      });
    }
    if (description.length > 400) {
      return fail("Check the fields below.", {
        description: "Keep the description under 400 characters.",
      });
    }

    const syllabus = syllabusRaw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (syllabus.length > 40) {
      return fail("Check the fields below.", {
        syllabus: "Forty topics is the most a syllabus can list.",
      });
    }

    const clash = await prisma.subject.findFirst({
      where: { id: { not: id }, name, gradeLevelId: subject.gradeLevelId },
      select: { id: true },
    });
    if (clash) {
      return fail("Check the fields below.", {
        name: "Another subject in that year group already has this name.",
      });
    }

    const existingTopics = await prisma.syllabusTopic.findMany({
      where: { subjectId: id },
      orderBy: { sortOrder: "asc" },
    });

    await prisma.$transaction(async (tx) => {
      await tx.subject.update({
        where: { id },
        data: { name, description: description || null },
      });
      for (const [index, topicTitle] of syllabus.entries()) {
        if (existingTopics[index]) {
          await tx.syllabusTopic.update({
            where: { id: existingTopics[index].id },
            data: { title: topicTitle, sortOrder: index, isActive: true },
          });
        } else {
          await tx.syllabusTopic.create({
            data: { subjectId: id, title: topicTitle, sortOrder: index },
          });
        }
      }
      for (const topic of existingTopics.slice(syllabus.length)) {
        await tx.syllabusTopic.update({ where: { id: topic.id }, data: { isActive: false } });
      }
    });

    revalidatePath("/", "layout");
    return ok(`${name} updated.`);
  });
}

export async function deleteSubject(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);
    const id = String(formData.get("id") ?? "");

    const offerings = await prisma.courseOffering.count({
      where: { subjectId: id },
    });
    if (offerings > 0) {
      return fail(
        `${offerings} class${offerings === 1 ? "" : "es"} still use this subject. Remove them first.`,
      );
    }

    await prisma.subject.delete({ where: { id } });
    revalidatePath("/", "layout");
    return ok("Subject removed.");
  });
}

export async function saveLookupOption(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const parsed = lookupSchema.safeParse({
      table: formData.get("table"),
      id: formData.get("id") || undefined,
      code: formData.get("code"),
      label: formData.get("label"),
      sortOrder: formData.get("sortOrder") ?? 0,
      isActive: formData.get("isActive") === "on" || !formData.has("isActive"),
    });
    if (!parsed.success) {
      return fail(
        "Check the fields below.",
        firstErrors(parsed.error.flatten().fieldErrors),
      );
    }

    const { table, id, ...data } = parsed.data;
    const delegate = {
      gender: prisma.gender,
      gradeLevel: prisma.gradeLevel,
      relationshipType: prisma.relationshipType,
      paymentMethod: prisma.paymentMethod,
      mcCategory: prisma.mCCategory,
    }[table];

    const clash = await (
      delegate.findFirst as (args: unknown) => Promise<{ id: string } | null>
    )({
      where: { code: data.code, ...(id ? { id: { not: id } } : {}) },
    });
    if (clash) {
      return fail("That code is already used by another option.", {
        code: "Codes must be unique.",
      });
    }

    if (id) {
      await (delegate.update as (args: unknown) => Promise<unknown>)({
        where: { id },
        data,
      });
    } else {
      await (delegate.create as (args: unknown) => Promise<unknown>)({ data });
    }

    revalidatePath("/", "layout");
    return ok(id ? "Option updated." : "Option added.");
  });
}

export async function updateCenterSettings(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const entries: { key: string; value: string }[] = [];

    const coordinates = String(formData.get("center_coordinates") ?? "").trim();
    if (coordinates) {
      const match = coordinates.match(
        /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/,
      );
      if (!match) {
        return fail("Check the fields below.", {
          center_coordinates: 'Use "latitude, longitude", e.g. 3.1390, 101.6869.',
        });
      }
      entries.push({ key: "center_lat", value: match[1] });
      entries.push({ key: "center_lng", value: match[2] });
    }

    const wazeLink = String(formData.get("center_waze_link") ?? "").trim();
    if (wazeLink) {
      let parsed: URL | null = null;
      try {
        parsed = new URL(wazeLink);
      } catch {
        parsed = null;
      }
      if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:")) {
        return fail("Check the fields below.", {
          center_waze_link: "Enter a link starting with https://",
        });
      }
    }

    const passthroughKeys = [
      "center_name",
      "center_phone",
      "center_email",
      "center_address",
      "term_start",
      "term_end",
      "checkin_radius_m",
      "leave_days_warning_threshold",
    ];
    for (const key of passthroughKeys) {
      const value = formData.get(key);
      if (value === null) continue;
      entries.push({ key, value: String(value) });
    }
    if (formData.get("center_waze_link") !== null) {
      entries.push({ key: "center_waze_link", value: wazeLink });
    }

    if (entries.length === 0) return fail("Nothing to save.");

    await prisma.$transaction(async (tx) => {
      for (const entry of entries) {
        await tx.systemSetting.upsert(settingUpsertArgs(entry.key, entry.value));
      }
    });

    revalidatePath("/", "layout");
    return ok("Settings saved.");
  });
}

export async function updateInvoiceContentSettings(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const entries: { key: string; value: string }[] = [
      { key: "invoice_payment_terms", value: String(formData.get("invoice_payment_terms") ?? "").trim() },
      { key: "invoice_footer_note", value: String(formData.get("invoice_footer_note") ?? "").trim() },
    ];

    await prisma.$transaction(async (tx) => {
      for (const entry of entries) {
        await tx.systemSetting.upsert(settingUpsertArgs(entry.key, entry.value));
      }
    });

    revalidatePath("/", "layout");
    return ok("Invoice content saved.");
  });
}

export async function updateInvoiceTemplate(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const existing = await prisma.systemSetting.findUnique({
      where: { key: "invoice_template_url" },
      select: { value: true },
    });

    let templateUrl: string | null = existing?.value || null;

    if (formData.get("remove_template") === "true") {
      if (existing?.value) await deleteInvoiceTemplate(existing.value);
      templateUrl = "";
    } else {
      const template = formData.get("template");
      if (template instanceof File && template.size > 0) {
        const error = await checkInvoiceTemplate(template);
        if (error) return fail("Check the template file.", { template: error });
        if (existing?.value) await deleteInvoiceTemplate(existing.value);
        const { url } = await saveInvoiceTemplate(template);
        templateUrl = url;
      }
    }

    await prisma.systemSetting.upsert(settingUpsertArgs("invoice_template_url", templateUrl ?? ""));

    revalidatePath("/", "layout");
    return ok("Invoice template saved.");
  });
}

export async function updatePayslipTemplate(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const existing = await prisma.systemSetting.findUnique({
      where: { key: "payslip_template_url" },
      select: { value: true },
    });

    let templateUrl: string | null = existing?.value || null;

    if (formData.get("remove_template") === "true") {
      if (existing?.value) await deletePayslipTemplate(existing.value);
      templateUrl = "";
    } else {
      const template = formData.get("template");
      if (template instanceof File && template.size > 0) {
        const error = await checkPayslipTemplate(template);
        if (error) return fail("Check the template file.", { template: error });
        if (existing?.value) await deletePayslipTemplate(existing.value);
        const { url } = await savePayslipTemplate(template);
        templateUrl = url;
      }
    }

    await prisma.systemSetting.upsert(settingUpsertArgs("payslip_template_url", templateUrl ?? ""));

    revalidatePath("/", "layout");
    return ok("Payslip template saved.");
  });
}

export async function updateInvoiceBillingSettings(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const entries: { key: string; value: string }[] = [];
    for (const key of ["late_fee_per_day", "chronic_late_threshold"]) {
      const value = formData.get(key);
      if (value === null) continue;
      entries.push({ key, value: String(value) });
    }
    if (entries.length === 0) return fail("Nothing to save.");

    await prisma.$transaction(async (tx) => {
      for (const entry of entries) {
        await tx.systemSetting.upsert(settingUpsertArgs(entry.key, entry.value));
      }
    });

    revalidatePath("/", "layout");
    return ok("Billing rules saved.");
  });
}

export async function updateInvoiceCharges(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const enabled = formData.get("charges_enabled") ? "true" : "false";
    const raw = String(formData.get("charges") ?? "[]");

    let charges: InvoiceChargeConfig[];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error("not an array");
      charges = parsed;
    } catch {
      return fail("Something went wrong saving the charges list. Please try again.");
    }

    for (const charge of charges) {
      if (typeof charge.label !== "string" || charge.label.trim().length === 0) {
        return fail("Every charge needs a name.");
      }
      if (!Number.isFinite(charge.value) || charge.value < 0) {
        return fail(`"${charge.label}" needs a valid, non-negative amount.`);
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.systemSetting.upsert(settingUpsertArgs("invoice_charges_enabled", enabled));
      await tx.systemSetting.upsert(settingUpsertArgs("invoice_charges", JSON.stringify(charges)));
    });

    revalidatePath("/", "layout");
    return ok("Invoice charges saved.");
  });
}

export async function updateMaintenanceBanner(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN);

    const active = formData.get("maintenance_banner_active") === "true" ? "true" : "false";
    const message = String(formData.get("maintenance_banner_message") ?? "").trim();

    await prisma.$transaction(async (tx) => {
      await tx.systemSetting.upsert(settingUpsertArgs("maintenance_banner_active", active));
      await tx.systemSetting.upsert(settingUpsertArgs("maintenance_banner_message", message));
    });

    revalidatePath("/", "layout");
    return ok(active === "true" ? "Maintenance banner is now live." : "Maintenance banner turned off.");
  });
}

export async function updateBannedWords(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const raw = String(formData.get("banned_words") ?? "");
    const words = raw
      .split(/[\n,]/)
      .map((word) => word.trim())
      .filter(Boolean);

    await setBannedWords(words, user.id);

    revalidatePath("/", "layout");
    return ok(`Saved ${words.length} banned word${words.length === 1 ? "" : "s"}.`);
  });
}

export async function updateAiDefaultModel(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const sysAdmin = await requireRoleForAction(Role.SYSTEM_ADMIN);

    const model = String(formData.get("model") ?? "");
    if (!isAiModelId(model)) return fail("Pick a valid model.");

    await setDefaultAiModel(model, sysAdmin.id);

    revalidatePath("/", "layout");
    return ok("Default AI model updated.");
  });
}

export async function setAiAccess(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const sysAdmin = await requireRoleForAction(Role.SYSTEM_ADMIN);

    const userId = String(formData.get("userId") ?? "");
    const blocked = formData.get("blocked") === "true";
    if (!userId) return fail("That change could not be read.");

    if (blocked) {
      await prisma.aiAccessBlock.upsert({
        where: { userId },
        create: { userId, blockedById: sysAdmin.id },
        update: { blockedById: sysAdmin.id, blockedAt: new Date() },
      });
    } else {
      await prisma.aiAccessBlock.deleteMany({ where: { userId } });
    }

    revalidatePath("/", "layout");
    return ok(blocked ? "AI access blocked for this account." : "AI access restored.");
  });
}

export async function addGlobalCharge(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const label = String(formData.get("label") ?? "").trim();
    const mode = String(formData.get("mode") ?? "");
    const value = Number(formData.get("value"));
    const direction = String(formData.get("direction") ?? "");

    if (!label) return fail("That charge has no name.");
    if (mode !== "percent" && mode !== "fixed") return fail("Invalid charge type.");
    if (!Number.isFinite(value) || value < 0) return fail("Invalid charge amount.");
    if (direction !== "add" && direction !== "deduct") return fail("Invalid charge direction.");

    const existing = await prisma.systemSetting.findUnique({ where: { key: "invoice_charges" } });
    const current: InvoiceChargeConfig[] = existing?.value ? JSON.parse(existing.value) : [];
    const next = [
      ...current,
      { id: `charge-${Date.now()}`, label, mode, value, direction, enabled: true } satisfies InvoiceChargeConfig,
    ];

    await prisma.$transaction(async (tx) => {
      await tx.systemSetting.upsert(settingUpsertArgs("invoice_charges_enabled", "true"));
      await tx.systemSetting.upsert(settingUpsertArgs("invoice_charges", JSON.stringify(next)));
    });

    revalidatePath("/", "layout");
    return ok(`"${label}" added to every invoice from now on.`);
  });
}

export async function adminSetEnrolment(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);
    const studentId = String(formData.get("studentId") ?? "");
    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    const action = String(formData.get("action") ?? "");

    if (!studentId || !courseOfferingId) return fail("Choose a student and a class.");

    if (action === "DROP") {
      await prisma.enrolment.updateMany({
        where: { studentId, courseOfferingId },
        data: { status: "DROPPED" },
      });
      await syncClassGroupMembership(courseOfferingId);
      revalidatePath("/", "layout");
      return ok("Student removed from the class.");
    }

    const existing = await prisma.enrolment.findFirst({
      where: { studentId, courseOfferingId },
      orderBy: { enrolledAt: "desc" },
    });
    await prisma.$transaction(async (tx) => {
      await lockFreeSeats(tx, courseOfferingId);
      if (existing) {
        await tx.enrolment.update({ where: { id: existing.id }, data: { status: "ACTIVE" } });
      } else {
        await tx.enrolment.create({ data: { studentId, courseOfferingId } });
      }
    });

    await syncClassGroupMembership(courseOfferingId);

    revalidatePath("/", "layout");
    return ok("Student added to the class.");
  });
}

export async function adminEnrolStudents(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const courseOfferingId = String(formData.get("courseOfferingId") ?? "");
    const studentIds = formData
      .getAll("studentIds")
      .map((value) => String(value))
      .filter(Boolean);

    if (!courseOfferingId) return fail("Choose a class time first.");
    if (studentIds.length === 0) {
      return fail("Tick at least one student.", {
        studentIds: "Nobody selected.",
      });
    }

    const offering = await prisma.courseOffering.findFirst({
      where: { id: courseOfferingId, deletedAt: null },
      select: {
        capacity: true,
        subject: {
          select: { name: true, gradeLevelId: true },
        },
      },
    });
    if (!offering) return fail("That class no longer exists.");

    const eligible = await prisma.studentProfile.findMany({
      where: {
        id: { in: studentIds },
        deletedAt: null,
        gradeLevelId: offering.subject.gradeLevelId,
      },
      select: { id: true },
    });

    if (eligible.length !== studentIds.length) {
      return fail(
        "Some of those students are not in this year group. Reload the page and try again.",
      );
    }

    const existingRows = await prisma.enrolment.findMany({
      where: { studentId: { in: eligible.map((student) => student.id) }, courseOfferingId },
      orderBy: { enrolledAt: "desc" },
    });
    const existingByStudent = new Map(existingRows.map((row) => [row.studentId, row]));

    const after = await prisma.$transaction(async (tx) => {
      await lockFreeSeats(tx, courseOfferingId);
      for (const student of eligible) {
        const existing = existingByStudent.get(student.id);
        if (existing) {
          await tx.enrolment.update({ where: { id: existing.id }, data: { status: "ACTIVE" } });
        } else {
          await tx.enrolment.create({ data: { studentId: student.id, courseOfferingId } });
        }
      }
      return countActiveSeats(tx, courseOfferingId);
    });

    await syncClassGroupMembership(courseOfferingId);

    const over = after - offering.capacity;

    revalidatePath("/", "layout");
    return ok(
      over > 0
        ? `${eligible.length} added to ${offering.subject.name}. The class is now ${over} over its capacity of ${offering.capacity}.`
        : `${eligible.length} student${eligible.length === 1 ? "" : "s"} added to ${offering.subject.name}.`,
    );
  });
}

export async function createHoliday(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const date = String(formData.get("date") ?? "").trim();
    const label = String(formData.get("label") ?? "").trim();
    const type = formData.get("type") === "CENTER_CLOSURE" ? "CENTER_CLOSURE" : "PUBLIC_HOLIDAY";

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return fail("Check the fields below.", { date: "Pick a date." });
    }
    if (label.length < 2) {
      return fail("Check the fields below.", {
        label: "Say what the holiday is, e.g. \"Hari Raya\".",
      });
    }

    const parsedDate = new Date(`${date}T00:00:00.000Z`);
    const existing = await prisma.holiday.findUnique({ where: { date: parsedDate } });
    if (existing) {
      return fail("Check the fields below.", {
        date: `Already marked as ${existing.label}.`,
      });
    }

    const holidayType = await prisma.holidayType.upsert({
      where: { code: type },
      update: {},
      create: {
        code: type,
        label: type === "CENTER_CLOSURE" ? "Center Closure" : "Public Holiday",
      },
      select: { id: true },
    });
    await prisma.holiday.create({
      data: { date: parsedDate, label, holidayTypeId: holidayType.id },
    });

    let cancelledCount = 0;
    if (type === "CENTER_CLOSURE") {
      const result = await prisma.classSession.updateMany({
        where: { date: parsedDate, status: "SCHEDULED" },
        data: { status: "CANCELLED", cancellationReason: `Center closed: ${label}` },
      });
      cancelledCount = result.count;
    }

    revalidatePath("/", "layout");
    return ok(
      cancelledCount > 0
        ? `${label} added. ${cancelledCount} class session${cancelledCount === 1 ? "" : "s"} that day were cancelled — affected tutors can now propose a replacement.`
        : `${label} added to the holiday calendar.`,
    );
  });
}

export async function deleteHoliday(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Pick a holiday.");

    await prisma.holiday.delete({ where: { id } }).catch(() => null);

    revalidatePath("/", "layout");
    return ok("Removed from the holiday calendar.");
  });
}

export async function runYearEndRolloverAction(
  _prev: ActionResult | null,
  _formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireRoleForAction(Role.SYSTEM_ADMIN, Role.ADMIN);

    const result = await runYearEndRollover();
    if (!result.ran) {
      return fail(`${result.year} was already rolled over.`);
    }

    revalidatePath("/", "layout");
    return ok(
      `${result.year} rolled over: ${result.enrolmentsEnded} enrolments ended, ` +
        `${result.studentsBumped} students moved up a Standard, ` +
        `${result.studentsGraduated} graduated, ` +
        `${result.mcApplicationsRejected} pending MC applications rejected.`,
    );
  });
}

export async function updateRoleSidebar(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireRoleForAction(Role.SYSTEM_ADMIN);

    const role = String(formData.get("role") ?? "") as Role;
    if (!Object.values(Role).includes(role)) {
      return fail("Pick a role first.", { role: "Pick a role." });
    }

    const visible = new Set(formData.getAll("visibleHrefs").map(String));
    const hidden = NAV_BY_ROLE[role]
      .filter((item) => !isLockedNavHref(role, item.href) && !visible.has(item.href))
      .map((item) => item.href);

    await writeSetting(roleSidebarSettingKey(role), JSON.stringify(hidden), actor.id);

    const visibleSections = new Set(formData.getAll("visibleSections").map(String));
    const hiddenSections = sectionsForRole(role)
      .filter((section) => !visibleSections.has(section.key))
      .map((section) => section.key);
    await writeSetting(
      roleSectionSettingKey(role),
      JSON.stringify(hiddenSections),
      actor.id,
    );

    revalidatePath("/", "layout");
    return ok(`Sidebar saved for ${humanise(role)}.`);
  });
}

