import { setScriptBranchContext } from "../src/lib/tenancy/context";
import { settingValueType } from "../src/services/settings-write";
import {
  audienceIdsForCodes,
  toneIdForCode,
  type AnnounceToneCode,
  type AudienceCode,
} from "../src/services/content/resolve";
import {
  ApprovalKind,
  AttachmentOwner,
  AttendanceStatus,
  CommentOwner,
  ConversationKind,
  ConversationRole,
  DayPart,
  InvoiceStatus,
  PayslipStatus,
  PrismaClient,
  ReactionOwner,
  RequestStatus,
  Role,
  SessionStatus,
  SubmissionStatus,
  UserStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { isAutoGradable, type QuizQuestion } from "../src/services/quiz";
import { computeStatutoryContributions } from "../src/services/payroll/statutory";
import { findOrCreateMonthPeriod } from "../src/services/periods";
import {
  resolvePayrollComponentIds,
  buildPayslipLineInputs,
  computeGrossAndEmployerCost,
} from "../src/services/queries/payroll";
import {
  employmentUpsert,
  medicalUpsert,
  employmentTypeIdForCode,
} from "../src/services/people/profile";
import { CLAIM_CATEGORY_OPTIONS } from "../src/services/claims";
import {
  AREAS,
  CHINESE_FIRST_F,
  CHINESE_FIRST_M,
  CHINESE_LAST,
  GRADE_LEVELS,
  HOMEWORK_TITLES,
  INDIAN_FIRST_F,
  INDIAN_FIRST_M,
  INDIAN_LAST,
  MALAY_FIRST_F,
  MALAY_FIRST_M,
  MALAY_LAST,
  CONVERSATIONS,
  MATERIALS,
  QUIZ_BANK,
  syllabusFor,
  ROOMS,
  SCHOOLS,
  SLOTS,
  TEST_NAMES,
  TUTORS,
  buildSubjects,
  type Stream,
} from "./seed-data";
import { seedReferenceData } from "./seedReferenceData";
import { ensureDemoCoverage } from "./demo-coverage";
import { workingDaysBetween } from "../src/services/leave/rules";

const prisma = new PrismaClient();

const PASSWORD = "password123";
const STUDENT_COUNT = 60;

let rngState = 20260801;
function rnd(): number {
  rngState = (rngState * 1664525 + 1013904223) % 4294967296;
  return rngState / 4294967296;
}
function pick<T>(items: readonly T[]): T {
  return items[Math.floor(rnd() * items.length)];
}
function int(min: number, max: number): number {
  return min + Math.floor(rnd() * (max - min + 1));
}
function chance(probability: number): boolean {
  return rnd() < probability;
}
const PAYROLL_BANKS = [
  "Maybank", "CIMB Bank", "Public Bank", "RHB Bank", "Hong Leong Bank", "AmBank",
];
function bankDetails(name: string, index: number) {
  return {
    bankBeneficiaryName: name,
    bankName: PAYROLL_BANKS[index % PAYROLL_BANKS.length],
    bankAccountNumber: String(int(1000000000, 9999999999)),
  };
}
function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function dateOnly(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}
function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}
const TODAY = dateOnly(new Date());

function dateForWeekday(dayOfWeek: number, weekOffset: number): Date {
  const startOfWeek = addDays(TODAY, -TODAY.getUTCDay());
  return addDays(startOfWeek, dayOfWeek + weekOffset * 7);
}
function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const WEEKS_BACK = 4;
const WEEKS_FORWARD = 2;

type Ethnicity = "malay" | "chinese" | "indian";

function makeName(ethnicity: Ethnicity, male: boolean) {
  if (ethnicity === "malay") {
    const first = male ? pick(MALAY_FIRST_M) : pick(MALAY_FIRST_F);
    return { first, last: pick(MALAY_LAST) };
  }
  if (ethnicity === "chinese") {
    const first = male ? pick(CHINESE_FIRST_M) : pick(CHINESE_FIRST_F);
    return { first: pick(CHINESE_LAST), last: first };
  }
  const first = male ? pick(INDIAN_FIRST_M) : pick(INDIAN_FIRST_F);
  return { first, last: pick(INDIAN_LAST) };
}

function icFor(birthYear: number): string {
  const yy = String(birthYear % 100).padStart(2, "0");
  const mm = String(int(1, 12)).padStart(2, "0");
  const dd = String(int(1, 28)).padStart(2, "0");
  return `${yy}${mm}${dd}${String(int(10, 14))}${String(int(1000, 9999))}`;
}

async function main() {
  setScriptBranchContext({ branchId: "seed-script", centreId: "seed-script", client: prisma });

  console.log("Clearing existing data…");
  await prisma.testResult.deleteMany();
  await prisma.mcCoverBidDetail.deleteMany();
  await prisma.mCCover.deleteMany();
  await prisma.approvalRequest.deleteMany();
  await prisma.holiday.deleteMany();
  await prisma.driverLocationPing.deleteMany();
  await prisma.pickupDropLog.deleteMany();
  await prisma.transportReservation.deleteMany();
  await prisma.transportRoute.deleteMany();
  await prisma.driverAvailability.deleteMany();
  await prisma.driverVehicleAssignment.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.invoiceLine.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.messageReference.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversationParticipant.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.reaction.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.classPost.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.announcementRead.deleteMany();
  await prisma.pin.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.pageBlock.deleteMany();
  await prisma.page.deleteMany();
  await prisma.quizSubmission.deleteMany();
  await prisma.quiz.deleteMany();
  await prisma.homeworkSubmission.deleteMany();
  await prisma.homework.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.classSession.deleteMany();
  await prisma.enrolment.deleteMany();
  await prisma.courseOffering.deleteMany();
  await prisma.tutorSubject.deleteMany();
  await prisma.syllabusTopic.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.room.deleteMany();
  await prisma.parentStudentLink.deleteMany();
  await prisma.studentProfile.deleteMany();
  await prisma.tutorProfile.deleteMany();
  await prisma.parentProfile.deleteMany();
  await prisma.driverProfile.deleteMany();
  await prisma.employmentProfile.deleteMany();
  await prisma.personMedicalProfile.deleteMany();
  await prisma.emergencyContact.deleteMany();
  await prisma.systemSetting.deleteMany();
  await prisma.user.deleteMany();
  await prisma.claimCategory.deleteMany();
  await prisma.payrollComponent.deleteMany();
  await prisma.period.deleteMany();
  await prisma.employmentType.deleteMany();
  await prisma.leaveType.deleteMany();
  await prisma.mCCategory.deleteMany();
  await prisma.paymentMethod.deleteMany();
  await prisma.relationshipType.deleteMany();
  await prisma.gradeLevel.deleteMany();
  await prisma.gender.deleteMany();

  console.log("Seeding lookup tables…");

  await seedReferenceData(prisma);
  await prisma.claimCategory.createMany({
    data: CLAIM_CATEGORY_OPTIONS.map((option) => ({
      code: option.value,
      label: option.label,
    })),
  });
  const fullTimeEmploymentTypeId = await employmentTypeIdForCode("FULL_TIME");

  const genderBy = new Map(
    (await prisma.gender.findMany()).map((row) => [row.code, row.id]),
  );
  const gradeBy = new Map(
    (await prisma.gradeLevel.findMany()).map((row) => [row.code, row.id]),
  );
  const relBy = new Map(
    (await prisma.relationshipType.findMany()).map((row) => [row.code, row.id]),
  );
  const methodBy = new Map(
    (await prisma.paymentMethod.findMany()).map((row) => [row.code, row.id]),
  );
  const mcBy = new Map(
    (await prisma.mCCategory.findMany()).map((row) => [row.code, row.id]),
  );
  const claimCategoryBy = new Map(
    (await prisma.claimCategory.findMany()).map((row) => [row.code, row.id]),
  );
  const leaveTypes = await prisma.leaveType.findMany();

  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  async function createUser(input: {
    email: string;
    name: string;
    role: Role;
    phone: string;
    icNumber?: string;
    birthYear?: number;
    genderCode?: string;
    status?: UserStatus;
  }) {
    const area = pick(AREAS);
    return prisma.user.create({
      data: {
        email: input.email,
        name: input.name,
        role: input.role,
        phone: input.phone,
        icNumber: input.icNumber,
        dateOfBirth: input.birthYear
          ? new Date(Date.UTC(input.birthYear, int(0, 11), int(1, 28)))
          : null,
        genderId: input.genderCode ? genderBy.get(input.genderCode) : undefined,
        addressLine1: `${int(1, 220)} ${area.street}`,
        addressLine2: chance(0.3) ? `Taman ${pick(["Desa", "Indah", "Maju", "Permai"])}` : null,
        city: area.city,
        state: "Wilayah Persekutuan",
        postcode: area.postcode,
        status: input.status ?? UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        lastLoginAt: chance(0.7) ? addDays(TODAY, -int(0, 14)) : null,
        passwordHash,
      },
    });
  }

  async function createApprovalRequest(input: {
    kind: ApprovalKind;
    requesterId: string;
    requesterRole: Role;
    reason: string;
    status?: RequestStatus;
    reviewedById?: string | null;
    reviewedAt?: Date | null;
    reviewNote?: string | null;
    createdAt?: Date;
  }) {
    return prisma.approvalRequest.create({
      data: {
        requestKind: input.kind,
        requesterId: input.requesterId,
        requesterRole: input.requesterRole,
        reason: input.reason,
        status: input.status ?? RequestStatus.PENDING,
        reviewedById: input.reviewedById ?? null,
        reviewedAt: input.reviewedAt ?? null,
        reviewNote: input.reviewNote ?? null,
        submittedAt: input.createdAt ?? new Date(),
        createdAt: input.createdAt ?? new Date(),
      },
    });
  }

  async function createLeaveApplication(input: {
    applicantId: string;
    applicantRole: Role;
    categoryCode: string;
    leaveTypeId?: string | null;
    dayPart?: DayPart;
    dateFrom: Date;
    dateTo: Date;
    reason: string;
    status?: RequestStatus;
    reviewedById?: string | null;
    reviewedAt?: Date | null;
    reviewNote?: string | null;
    daysDeducted?: number | null;
    onBehalfOfStudentId?: string | null;
    createdAt?: Date;
  }) {
    const request = await createApprovalRequest({
      kind: ApprovalKind.LEAVE,
      requesterId: input.applicantId,
      requesterRole: input.applicantRole,
      reason: input.reason,
      status: input.status,
      reviewedById: input.reviewedById,
      reviewedAt: input.reviewedAt,
      reviewNote: input.reviewNote,
      createdAt: input.createdAt,
    });
    await prisma.leaveRequestDetail.create({
      data: {
        approvalRequestId: request.id,
        categoryId: mcBy.get(input.categoryCode)!,
        leaveTypeId: input.leaveTypeId ?? null,
        dayPart: input.dayPart ?? DayPart.FULL,
        dateFrom: input.dateFrom,
        dateTo: input.dateTo,
        daysDeducted: input.daysDeducted ?? null,
        onBehalfOfStudentId: input.onBehalfOfStudentId ?? null,
      },
    });
    return request;
  }

  console.log("Creating staff…");

  const adminUser = await createUser({
    email: "admin@tuition.test",
    name: "Nurul Aziz",
    role: Role.ADMIN,
    phone: "012-3000001",
    icNumber: "850214085566",
    birthYear: 1985,
    genderCode: "FEMALE",
  });
  await employmentUpsert(adminUser.id, {
    jobTitle: "Center Manager",
    department: "Operations",
    monthlySalary: 4500,
    employmentTypeId: fullTimeEmploymentTypeId,
    ...bankDetails("Nurul Aziz", 0),
  });

  const frontDeskUser = await createUser({
    email: "admin.faridah@tuition.test",
    name: "Faridah Salleh",
    role: Role.ADMIN,
    phone: "012-3000002",
    icNumber: "910621085512",
    birthYear: 1991,
    genderCode: "FEMALE",
  });
  await employmentUpsert(frontDeskUser.id, {
    jobTitle: "Front Desk",
    department: "Admissions",
    monthlySalary: 2800,
    employmentTypeId: fullTimeEmploymentTypeId,
    ...bankDetails("Faridah Salleh", 1),
  });

  const systemAdminUser = await createUser({
    email: "sysadmin@tuition.test",
    name: "Wei Jian Lim",
    role: Role.SYSTEM_ADMIN,
    phone: "012-3000003",
    icNumber: "880305085521",
    birthYear: 1988,
    genderCode: "MALE",
  });
  await employmentUpsert(systemAdminUser.id, {
    jobTitle: "System Administrator",
    department: "IT",
    monthlySalary: 5000,
    employmentTypeId: fullTimeEmploymentTypeId,
    ...bankDetails("Wei Jian Lim", 2),
  });

  const tutors: { id: string; userId: string; streams: Stream[]; name: string }[] = [];
  for (const [index, seed] of TUTORS.entries()) {
    const user = await createUser({
      email: seed.email,
      name: seed.name,
      role: Role.TUTOR,
      phone: `012-31${String(index + 10).padStart(4, "0")}`,
      icNumber: seed.ic,
      birthYear: 1985 + (index % 10),
      genderCode: seed.gender,
    });
    const profile = await prisma.tutorProfile.create({
      data: {
        userId: user.id,
        specialty: seed.streams
          .map((s) => s.charAt(0) + s.slice(1).toLowerCase())
          .join(" & "),
        qualification: seed.qualification,
        bio: `${seed.qualification}. Teaches ${seed.streams.join(", ").toLowerCase()} at the center.`,
      },
    });
    await employmentUpsert(user.id, {
      hourlyRate: seed.rate,
      monthlySalary: 2600 + Number(seed.rate) * 12,
      joinedOn: addDays(TODAY, -int(200, 1200)),
      employmentTypeId: fullTimeEmploymentTypeId,
      ...bankDetails(seed.name, index + 3),
    });
    tutors.push({
      id: profile.id,
      userId: user.id,
      streams: seed.streams,
      name: seed.name,
    });
  }

  console.log(`Creating ${STUDENT_COUNT} students…`);

  const gradeCodes = GRADE_LEVELS.map((g) => g.code);
  const students: {
    id: string;
    userId: string;
    name: string;
    grade: string;
    reliability: number;
    engagement: number;
    ability: number;
  }[] = [];

  const usedEmails = new Set<string>();
  for (let index = 0; index < STUDENT_COUNT; index++) {
    const ethnicity: Ethnicity =
      index % 10 < 5 ? "malay" : index % 10 < 8 ? "chinese" : "indian";
    const male = chance(0.5);
    const { first, last } = makeName(ethnicity, male);
    const name = `${first} ${last}`;

    let email = `${first}.${last}`.toLowerCase().replace(/\s+/g, "");
    while (usedEmails.has(email)) email = `${email}${int(1, 99)}`;
    usedEmails.add(email);

    const grade =
      index < 10 ? "FORM_1"
      : index < 20 ? "FORM_2"
      : index < 30 ? "FORM_3"
      : index < 45 ? "FORM_4"
      : "FORM_5";

    const birthYear =
      2026 - (13 + gradeCodes.indexOf(grade));

    const user = await createUser({
      email: `${email}@student.test`,
      name,
      role: Role.STUDENT,
      phone: `01${int(1, 9)}-${int(2000000, 9999999)}`,
      icNumber: icFor(birthYear),
      birthYear,
      genderCode: male ? "MALE" : "FEMALE",
    });

    const profile = await prisma.studentProfile.create({
      data: {
        userId: user.id,
        gradeLevelId: gradeBy.get(grade)!,
        school: pick(SCHOOLS),
        previousSchool: chance(0.25) ? `SK ${pick(["Taman Desa", "Sri Petaling", "Salak South"])}` : null,
        enrolledOn: addDays(TODAY, -int(30, 700)),
      },
    });
    await prisma.emergencyContact.create({
      data: {
        userId: user.id,
        name: `${pick(male ? MALAY_FIRST_F : MALAY_FIRST_M)} ${last}`,
        phone: `01${int(1, 9)}-${int(2000000, 9999999)}`,
        relationshipTypeId: relBy.get(chance(0.5) ? "MOTHER" : "FATHER") ?? null,
        isPrimary: true,
      },
    });
    if (chance(0.12) || chance(0.08)) {
      await medicalUpsert(user.id, {
        allergies: chance(0.12) ? pick(["Peanuts", "Seafood", "Dust"]) : null,
        medicalNotes: chance(0.08)
          ? pick(["Mild asthma — inhaler in bag.", "Wears glasses, seat near front."])
          : null,
      });
    }

    students.push({
      id: profile.id,
      userId: user.id,
      name,
      grade,
      reliability: 0.55 + rnd() * 0.45,
      engagement: rnd(),
      ability: 0.3 + rnd() * 0.7,
    });
  }

  const marcusUser = await createUser({
    email: "marcus@gmail.com",
    name: "Marcus",
    role: Role.STUDENT,
    phone: "0123456789",
    status: UserStatus.PENDING,
  });
  await prisma.studentProfile.create({
    data: { userId: marcusUser.id, gradeLevelId: gradeBy.get("FORM_5")! },
  });

  for (const [index, name] of ["Tan Jia Hui", "Amirul Hakim"].entries()) {
    await createUser({
      email: `pending${index + 1}@student.test`,
      name,
      role: index === 0 ? Role.STUDENT : Role.TUTOR,
      phone: `013-40000${index}`,
      status: UserStatus.PENDING,
    });
  }

  console.log("Creating parents and guardian links…");

  const parents: { id: string; userId: string }[] = [];
  let studentCursor = 0;
  while (studentCursor < students.length) {
    const childCount = chance(0.28) && studentCursor + 1 < students.length ? 2 : 1;
    const children = students.slice(studentCursor, studentCursor + childCount);
    studentCursor += childCount;

    const surname = children[0].name.split(" ").slice(-1)[0];
    const male = chance(0.5);
    const first = male ? pick(MALAY_FIRST_M) : pick(MALAY_FIRST_F);
    const index = parents.length;

    const user = await createUser({
      email: `parent${index + 1}@family.test`,
      name: `${first} ${surname}`,
      role: Role.PARENT,
      phone: `019-${int(2000000, 9999999)}`,
      genderCode: male ? "MALE" : "FEMALE",
    });
    const profile = await prisma.parentProfile.create({
      data: {
        userId: user.id,
        occupation: pick(["Engineer", "Accountant", "Teacher", "Business owner", "Nurse", "Civil servant", "Sales manager"]),
        employer: pick(["Tenaga Nasional", "KPMG", "Self-employed", "Hospital Kuala Lumpur", "Petronas", "Maybank"]),
      },
    });

    for (const [order, child] of children.entries()) {
      await prisma.parentStudentLink.create({
        data: {
          parentId: profile.id,
          studentId: child.id,
          relationshipTypeId: relBy.get(male ? "FATHER" : "MOTHER")!,
          isEmergencyContact: order === 0,
        },
      });
    }
    parents.push({ id: profile.id, userId: user.id });
  }

  const twoChildParent = await prisma.parentStudentLink.groupBy({
    by: ["parentId"],
    _count: { _all: true },
    having: { parentId: { _count: { gt: 1 } } },
  });
  if (twoChildParent.length > 0) {
    await prisma.parentProfile.update({
      where: { id: twoChildParent[0].parentId },
      data: { user: { update: { email: "parent@family.test" } } },
    });
  }

  const driverSeeds = [
    { name: "Kamal Yusof", email: "driver.kamal@tuition.test", plate: "WXY 4412", model: "Toyota Hiace", seats: 14 },
    { name: "Lina Chong", email: "driver.lina@tuition.test", plate: "VBC 8890", model: "Nissan Urvan", seats: 12 },
    { name: "Suresh Pillai", email: "driver.suresh@tuition.test", plate: "WMK 2277", model: "Toyota Hiace", seats: 14 },
  ];
  const drivers: { id: string; userId: string; seats: number }[] = [];
  for (const [index, seed] of driverSeeds.entries()) {
    const user = await createUser({
      email: seed.email,
      name: seed.name,
      role: Role.DRIVER,
      phone: `011-6000${index + 1}`,
      genderCode: index === 1 ? "FEMALE" : "MALE",
      birthYear: 1980 + index,
    });
    const profile = await prisma.driverProfile.create({
      data: {
        userId: user.id,
        licenseNumber: `D${int(1000000, 9999999)}`,
        licenseExpiry: addDays(TODAY, int(120, 900)),
      },
    });
    await employmentUpsert(user.id, {
      monthlySalary: 2200 + index * 200,
      employmentTypeId: fullTimeEmploymentTypeId,
      ...bankDetails(seed.name, index + 20),
    });
    const vehicle = await prisma.vehicle.create({
      data: { plate: seed.plate, model: seed.model, seats: seed.seats },
    });
    await prisma.driverVehicleAssignment.create({
      data: {
        driverId: profile.id,
        vehicleId: vehicle.id,
        assignedFrom: addDays(TODAY, -int(200, 900)),
      },
    });
    drivers.push({ id: profile.id, userId: user.id, seats: seed.seats });
  }

  console.log("Creating rooms…");

  for (const name of ROOMS) {
    await prisma.room.create({
      data: { name, capacity: name.startsWith("Lab") ? 15 : 20 },
    });
  }
  const roomIdByName = new Map(
    (await prisma.room.findMany()).map((row) => [row.name, row.id]),
  );

  console.log("Creating subjects…");

  const subjectSeeds = buildSubjects();
  const subjects: { id: string; stream: Stream; grade: string; name: string; fee: number; slots: number }[] = [];
  for (const seed of subjectSeeds) {
    const created = await prisma.subject.create({
      data: {
        code: seed.code,
        name: seed.name,
        gradeLevelId: gradeBy.get(seed.grade)!,
        description: syllabusFor(seed.name, seed.stream).description,
      },
    });
    await prisma.syllabusTopic.createMany({
      data: syllabusFor(seed.name, seed.stream).topics.map((title, index) => ({
        subjectId: created.id,
        title,
        sortOrder: index,
      })),
    });
    subjects.push({
      id: created.id,
      stream: seed.stream,
      grade: seed.grade,
      name: seed.name,
      fee: seed.fee,
      slots: seed.slots,
    });
  }

  console.log("Assigning tutors to their subjects…");
  for (const tutor of tutors) {
    for (const subject of subjects) {
      if (!tutor.streams.includes(subject.stream)) continue;
      await prisma.tutorSubject.create({
        data: { tutorId: tutor.id, subjectId: subject.id },
      });
    }
  }

  const branchingTutor = tutors[0];
  const outOfStreamSubjects = subjects.filter(
    (subject) => !branchingTutor.streams.includes(subject.stream),
  );
  if (outOfStreamSubjects[0]) {
    const request = await createApprovalRequest({
      kind: ApprovalKind.SUBJECT_TEACHING,
      requesterId: branchingTutor.userId,
      requesterRole: Role.TUTOR,
      reason: "I've been covering this subject informally and would like to take it on properly.",
    });
    await prisma.subjectTeachingDetail.create({
      data: {
        approvalRequestId: request.id,
        tutorId: branchingTutor.id,
        subjectId: outOfStreamSubjects[0].id,
      },
    });
  }
  if (outOfStreamSubjects[1]) {
    const request = await createApprovalRequest({
      kind: ApprovalKind.SUBJECT_TEACHING,
      requesterId: branchingTutor.userId,
      requesterRole: Role.TUTOR,
      reason: "Happy to pick this up if another tutor is short-staffed.",
      status: RequestStatus.REJECTED,
      reviewedById: adminUser.id,
      reviewedAt: addDays(TODAY, -5),
      reviewNote: "No prior experience teaching this subject — reapply once you've shadowed a class.",
      createdAt: addDays(TODAY, -10),
    });
    await prisma.subjectTeachingDetail.create({
      data: {
        approvalRequestId: request.id,
        tutorId: branchingTutor.id,
        subjectId: outOfStreamSubjects[1].id,
      },
    });
  }

  console.log("Allocating class slots (no tutor double-booking)…");

  const tutorBusy = new Set<string>();
  const roomBusy = new Set<string>();
  const slotKey = (owner: string, dayOfWeek: number, startTime: number) =>
    `${owner}:${dayOfWeek}:${startTime}`;

  const offerings: {
    id: string;
    subjectId: string;
    grade: string;
    stream: Stream;
    tutorId: string;
    dayOfWeek: number;
    startTime: number;
    endTime: number;
    capacity: number;
    fee: number;
    name: string;
  }[] = [];

  for (const subject of subjects) {
    const eligible = tutors.filter((tutor) => tutor.streams.includes(subject.stream));
    for (let slotIndex = 0; slotIndex < subject.slots; slotIndex++) {
      let placed = false;

      for (const tutor of shuffle(eligible)) {
        for (const slot of shuffle([...SLOTS])) {
          if (tutorBusy.has(slotKey(tutor.id, slot.dayOfWeek, slot.startTime))) continue;

          const room = ROOMS.find(
            (candidate) =>
              !roomBusy.has(slotKey(candidate, slot.dayOfWeek, slot.startTime)),
          );
          if (!room) continue;

          tutorBusy.add(slotKey(tutor.id, slot.dayOfWeek, slot.startTime));
          roomBusy.add(slotKey(room, slot.dayOfWeek, slot.startTime));

          const capacity = subject.stream === "SCIENCE" ? 12 : int(14, 20);
          const created = await prisma.courseOffering.create({
            data: {
              subjectId: subject.id,
              tutorId: tutor.id,
              dayOfWeek: slot.dayOfWeek,
              startTime: slot.startTime,
              endTime: slot.endTime,
              capacity,
              roomId: roomIdByName.get(room),
              feePerTerm: subject.fee,
              startsOn: addDays(TODAY, -60),
              endsOn: addDays(TODAY, 90),
              createdById: adminUser.id,
              examSubmissionTitle: "Examination Result Submission",
            },
          });

          offerings.push({
            id: created.id,
            subjectId: subject.id,
            grade: subject.grade,
            stream: subject.stream,
            tutorId: tutor.id,
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.startTime,
            endTime: slot.endTime,
            capacity,
            fee: subject.fee,
            name: subject.name,
          });
          placed = true;
          break;
        }
        if (placed) break;
      }
    }
  }
  console.log(`  ${offerings.length} class slots placed`);

  console.log("Enrolling students…");

  const enrolmentRows: { studentId: string; courseOfferingId: string; enrolledAt: Date }[] = [];
  const offeringLoad = new Map<string, number>();
  const studentOfferings = new Map<string, string[]>();

  for (const student of students) {
    const available = shuffle(
      offerings.filter((offering) => offering.grade === student.grade),
    );
    const target = student.grade === "FORM_4" || student.grade === "FORM_5"
      ? int(3, 6)
      : int(2, 4);

    const taken: typeof offerings = [];
    for (const offering of available) {
      if (taken.length >= target) break;
      if ((offeringLoad.get(offering.id) ?? 0) >= offering.capacity) continue;
      if (taken.some((other) => other.name === offering.name)) continue;
      if (
        taken.some(
          (other) =>
            other.dayOfWeek === offering.dayOfWeek &&
            other.startTime < offering.endTime &&
            offering.startTime < other.endTime,
        )
      ) {
        continue;
      }
      taken.push(offering);
      offeringLoad.set(offering.id, (offeringLoad.get(offering.id) ?? 0) + 1);
    }

    studentOfferings.set(student.id, taken.map((offering) => offering.id));
    for (const offering of taken) {
      enrolmentRows.push({
        studentId: student.id,
        courseOfferingId: offering.id,
        enrolledAt: addDays(TODAY, -int(5, 120)),
      });
    }
  }
  await prisma.enrolment.createMany({ data: enrolmentRows });
  console.log(`  ${enrolmentRows.length} enrolments`);

  console.log("Generating class sessions…");

  const sessionRows: {
    courseOfferingId: string;
    date: Date;
    startTime: number;
    endTime: number;
    status: SessionStatus;
  }[] = [];

  for (const offering of offerings) {
    for (let week = -WEEKS_BACK; week <= WEEKS_FORWARD; week++) {
      const date = dateForWeekday(offering.dayOfWeek, week);
      const cancelled = date < TODAY && chance(0.04);
      sessionRows.push({
        courseOfferingId: offering.id,
        date,
        startTime: offering.startTime,
        endTime: offering.endTime,
        status: cancelled
          ? SessionStatus.CANCELLED
          : date < TODAY
            ? SessionStatus.COMPLETED
            : SessionStatus.SCHEDULED,
      });
    }
  }
  await prisma.classSession.createMany({ data: sessionRows });

  const sessions = await prisma.classSession.findMany({
    select: { id: true, courseOfferingId: true, date: true, status: true, startTime: true },
  });
  console.log(`  ${sessions.length} sessions`);

  console.log("Marking attendance and participation…");

  const enrolmentsByOffering = new Map<string, string[]>();
  for (const row of enrolmentRows) {
    const list = enrolmentsByOffering.get(row.courseOfferingId) ?? [];
    list.push(row.studentId);
    enrolmentsByOffering.set(row.courseOfferingId, list);
  }

  const tutorUserByProfile = new Map(tutors.map((t) => [t.id, t.userId]));
  const offeringById = new Map(offerings.map((o) => [o.id, o]));
  const studentById = new Map(students.map((s) => [s.id, s]));

  const attendanceRows: {
    classSessionId: string;
    studentId: string;
    status: AttendanceStatus;
    minutesLate: number | null;
    askedQuestion: boolean;
    answeredQuestion: boolean;
    markedById: string | null;
    markedAt: Date;
  }[] = [];

  for (const session of sessions) {
    if (session.status !== SessionStatus.COMPLETED) continue;
    const roster = enrolmentsByOffering.get(session.courseOfferingId) ?? [];
    const offering = offeringById.get(session.courseOfferingId);
    const markedBy = offering ? tutorUserByProfile.get(offering.tutorId) ?? null : null;

    for (const studentId of roster) {
      const student = studentById.get(studentId);
      if (!student) continue;

      const roll = rnd();
      let status: AttendanceStatus;
      if (roll < student.reliability * 0.88) status = AttendanceStatus.PRESENT;
      else if (roll < student.reliability * 0.96) status = AttendanceStatus.LATE;
      else if (chance(0.25)) status = AttendanceStatus.EXCUSED;
      else status = AttendanceStatus.ABSENT;

      const attended =
        status === AttendanceStatus.PRESENT || status === AttendanceStatus.LATE;

      attendanceRows.push({
        classSessionId: session.id,
        studentId,
        status,
        minutesLate: status === AttendanceStatus.LATE ? int(5, 25) : null,
        askedQuestion: attended && chance(student.engagement * 0.55),
        answeredQuestion: attended && chance(student.engagement * 0.5),
        markedById: markedBy,
        markedAt: new Date(session.date.getTime() + session.startTime * 60000),
      });
    }
  }

  for (let i = 0; i < attendanceRows.length; i += 1000) {
    await prisma.attendance.createMany({ data: attendanceRows.slice(i, i + 1000) });
  }
  console.log(`  ${attendanceRows.length} attendance records`);

  console.log("Creating homework, quizzes and results…");

  const homeworkRows: {
    courseOfferingId: string;
    title: string;
    description: string;
    dueDate: Date;
    maxScore: number;
  }[] = [];

  for (const offering of offerings) {
    const count = int(2, 4);
    for (let i = 0; i < count; i++) {
      homeworkRows.push({
        courseOfferingId: offering.id,
        title: pick(HOMEWORK_TITLES[offering.stream]),
        description: "Complete all questions and bring the worksheet to the next class.",
        dueDate: addDays(TODAY, int(-18, 12)),
        maxScore: pick([10, 20, 25, 30]),
      });
    }
  }
  await prisma.homework.createMany({ data: homeworkRows });

  const homework = await prisma.homework.findMany({
    select: { id: true, courseOfferingId: true, dueDate: true, maxScore: true },
  });

  const submissionRows: {
    homeworkId: string;
    studentId: string;
    status: SubmissionStatus;
    submittedAt: Date;
    score: number | null;
    maxScoreSnapshot: number;
    feedback: string | null;
    gradedAt: Date | null;
  }[] = [];

  for (const item of homework) {
    const roster = enrolmentsByOffering.get(item.courseOfferingId) ?? [];
    for (const studentId of roster) {
      const student = studentById.get(studentId);
      if (!student) continue;
      if (item.dueDate > TODAY) continue;
      if (!chance(0.55 + student.ability * 0.4)) continue;

      const graded = chance(0.7);
      const max = item.maxScore ?? 20;
      submissionRows.push({
        homeworkId: item.id,
        studentId,
        status: SubmissionStatus.SUBMITTED,
        submittedAt: addDays(item.dueDate, -int(0, 2)),
        score: graded ? Math.round(max * (0.45 + student.ability * 0.5)) : null,
        maxScoreSnapshot: max,
        feedback: graded
          ? pick(["Good working shown.", "Check your units.", "Neat and complete.", "Revise the last section."])
          : null,
        gradedAt: graded ? addDays(item.dueDate, int(1, 4)) : null,
      });
    }
  }
  for (let i = 0; i < submissionRows.length; i += 1000) {
    await prisma.homeworkSubmission.createMany({ data: submissionRows.slice(i, i + 1000) });
  }
  console.log(`  ${homework.length} homework, ${submissionRows.length} submissions`);

  const quizRows: {
    courseOfferingId: string;
    title: string;
    instructions: string;
    questions: object;
    dueDate: Date;
    durationMinutes: number;
  }[] = [];

  for (const offering of offerings) {
    if (!chance(0.86)) continue;
    const bank = QUIZ_BANK[offering.stream];
    quizRows.push({
      courseOfferingId: offering.id,
      title: bank.title,
      instructions: "Choose the best answer for each question.",
      questions: bank.questions,
      dueDate: addDays(TODAY, int(-12, 10)),
      durationMinutes: pick([10, 15, 20]),
    });
  }
  await prisma.quiz.createMany({ data: quizRows });

  console.log("Creating course materials…");

  const materialRows: {
    ownerType: typeof AttachmentOwner.COURSE_OFFERING;
    ownerId: string;
    title: string;
    description: string;
    url: string;
    storageKey: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    uploadedById: string;
    uploadedAt: Date;
  }[] = [];

  for (const offering of offerings) {
    if (!chance(0.8)) continue;
    const tutorUserId = tutorUserByProfile.get(offering.tutorId);
    if (!tutorUserId) continue;
    for (const material of MATERIALS[offering.stream].slice(0, int(1, 3))) {
      const fileUrl = `https://files.brightpath.test/${offering.id}/${material.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")}.pdf`;
      materialRows.push({
        ownerType: AttachmentOwner.COURSE_OFFERING,
        ownerId: offering.id,
        title: material.title,
        description: material.description,
        url: fileUrl,
        storageKey: `link/${crypto.randomUUID()}`,
        fileName: material.title,
        contentType: "text/uri-list",
        sizeBytes: 0,
        uploadedById: tutorUserId,
        uploadedAt: addDays(TODAY, -int(3, 70)),
      });
    }
  }
  await prisma.attachment.createMany({ data: materialRows });

  console.log("Posting to class streams…");

  const ANNOUNCEMENT_BODIES = [
    "Reminder: bring a calculator and your formula sheet to the next class.",
    "Great effort in today's session — most of you nailed the harder questions.",
    "The room has changed for next week only — check the timetable before you head over.",
    "I've uploaded a revision set to Classwork. Try it before our next class so we can go through the tricky parts together.",
    "No class next Monday — public holiday. See you the week after.",
    "Please submit last week's homework if you haven't already — I'll be going through common mistakes in class.",
    "Quick reminder that the mid-term assessment is coming up. Let me know if you'd like an extra revision slot.",
  ];
  const STUDENT_REPLIES = [
    "Noted, thank you!",
    "Will do.",
    "Can we go through question 5 again? I'm still not sure about it.",
    "Thanks for the reminder!",
    "Got it, see you then.",
  ];

  const announcementRows: {
    courseOfferingId: string;
    authorId: string;
    body: string;
    createdAt: Date;
  }[] = [];

  for (const offering of offerings) {
    if (!chance(0.85)) continue;
    const tutorUserId = tutorUserByProfile.get(offering.tutorId);
    if (!tutorUserId) continue;

    for (const body of shuffle([...ANNOUNCEMENT_BODIES]).slice(0, int(1, 3))) {
      announcementRows.push({
        courseOfferingId: offering.id,
        authorId: tutorUserId,
        body,
        createdAt: addDays(TODAY, -int(1, 45)),
      });
    }
  }
  await prisma.classPost.createMany({ data: announcementRows });

  const posts = await prisma.classPost.findMany({
    select: { id: true, courseOfferingId: true, createdAt: true },
  });

  const commentRows: {
    ownerType: typeof CommentOwner.CLASS_POST;
    ownerId: string;
    authorId: string;
    body: string;
    createdAt: Date;
  }[] = [];
  const reactionRows: {
    ownerType: typeof ReactionOwner.CLASS_POST;
    ownerId: string;
    userId: string;
    emoji: string;
  }[] = [];
  const REACTION_EMOJI = ["👍", "❤️", "😂", "😮", "😢", "🎉"];

  for (const post of posts) {
    const roster = enrolmentsByOffering.get(post.courseOfferingId) ?? [];
    for (const studentId of roster) {
      const student = studentById.get(studentId);
      if (!student) continue;

      if (chance(0.35 * student.engagement + 0.1)) {
        commentRows.push({
          ownerType: CommentOwner.CLASS_POST,
          ownerId: post.id,
          authorId: student.userId,
          body: pick(STUDENT_REPLIES),
          createdAt: addDays(post.createdAt, int(0, 2)),
        });
      }
      if (chance(0.4 * student.engagement + 0.15)) {
        reactionRows.push({
          ownerType: ReactionOwner.CLASS_POST,
          ownerId: post.id,
          userId: student.userId,
          emoji: pick(REACTION_EMOJI),
        });
      }
    }
  }
  await prisma.comment.createMany({ data: commentRows });
  await prisma.reaction.createMany({ data: reactionRows, skipDuplicates: true });
  console.log(
    `  ${posts.length} posts, ${commentRows.length} comments, ${reactionRows.length} reactions`,
  );

  const quizzes = await prisma.quiz.findMany({
    select: { id: true, courseOfferingId: true, dueDate: true, questions: true },
  });

  const quizSubmissionRows: {
    quizId: string;
    studentId: string;
    answers: object;
    score: number | null;
    maxScore: number;
    maxScoreSnapshot: number;
    feedback: string | null;
    submittedAt: Date;
    gradedAt: Date | null;
  }[] = [];

  for (const quiz of quizzes) {
    const questions = quiz.questions as unknown as QuizQuestion[];
    const roster = enrolmentsByOffering.get(quiz.courseOfferingId) ?? [];
    for (const studentId of roster) {
      const student = studentById.get(studentId);
      if (!student) continue;
      if (quiz.dueDate! > TODAY) continue;
      if (!chance(0.6 + student.ability * 0.3)) continue;

      const answers: Record<string, number | number[] | string> = {};
      let score = 0;
      for (const question of questions) {
        const correct = chance(0.3 + student.ability * 0.6);
        if (question.type === "SINGLE") {
          const options = question.options ?? [];
          const chosen = correct
            ? question.correctIndex!
            : (question.correctIndex! + int(1, options.length - 1)) % options.length;
          answers[question.id] = chosen;
          if (chosen === question.correctIndex) score++;
        } else if (question.type === "MULTISELECT") {
          const chosen = correct
            ? question.correctIndices ?? []
            : [0];
          answers[question.id] = chosen;
          if (isAutoGradable(question) && correct) score++;
        } else if (question.type === "NUMBER") {
          const chosen = correct ? (question.correctValue ?? 0) : (question.correctValue ?? 0) + 1;
          answers[question.id] = chosen;
          if (chosen === question.correctValue) score++;
        } else if (question.type === "TEXT") {
          const chosen = correct && question.correctAnswer ? question.correctAnswer : "My answer";
          answers[question.id] = chosen;
          if (
            question.correctAnswer?.trim() &&
            chosen.toLowerCase() === question.correctAnswer.trim().toLowerCase()
          ) {
            score++;
          }
        } else {
          answers[question.id] = "A written response covering the key points.";
        }
      }

      const graded = chance(0.75);
      quizSubmissionRows.push({
        quizId: quiz.id,
        studentId,
        answers,
        score,
        maxScore: questions.length,
        maxScoreSnapshot: questions.length,
        feedback: graded ? pick(["Well done.", "Review the second topic.", "Close — check question 2."]) : null,
        submittedAt: addDays(quiz.dueDate!, -int(0, 2)),
        gradedAt: graded ? addDays(quiz.dueDate!, int(1, 3)) : null,
      });
    }
  }
  for (let i = 0; i < quizSubmissionRows.length; i += 1000) {
    await prisma.quizSubmission.createMany({ data: quizSubmissionRows.slice(i, i + 1000) });
  }
  console.log(`  ${quizzes.length} quizzes, ${quizSubmissionRows.length} submissions`);

  const testRows: {
    studentId: string;
    subjectId: string;
    testName: string;
    score: number;
    maxScore: number;
    remarks: string;
    date: Date;
    recordedById: string;
  }[] = [];

  for (const student of students) {
    const offeringIds = studentOfferings.get(student.id) ?? [];
    const subjectIds = [
      ...new Set(
        offeringIds
          .map((id) => offeringById.get(id)?.subjectId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    for (const subjectId of subjectIds) {
      for (const testName of TEST_NAMES.slice(0, int(1, 3))) {
        const score = Math.max(
          12,
          Math.min(100, Math.round(student.ability * 100 + int(-14, 14))),
        );
        testRows.push({
          studentId: student.id,
          subjectId,
          testName,
          score,
          maxScore: 100,
          remarks:
            score >= 75
              ? "Strong grasp of the topic."
              : score >= 50
                ? "Steady, needs more practice on application questions."
                : "Falling behind — book a consultation.",
          date: addDays(TODAY, -int(5, 60)),
          recordedById: adminUser.id,
        });
      }
    }
  }
  for (let i = 0; i < testRows.length; i += 1000) {
    await prisma.testResult.createMany({ data: testRows.slice(i, i + 1000) });
  }
  console.log(`  ${testRows.length} test results`);

  console.log("Creating invoices and payments…");

  const period = `${TODAY.getUTCFullYear()}-${String(TODAY.getUTCMonth() + 1).padStart(2, "0")}`;
  const periodId = await findOrCreateMonthPeriod(period);
  let invoiceNumber = 0;

  for (const student of students) {
    const offeringIds = studentOfferings.get(student.id) ?? [];
    if (offeringIds.length === 0) continue;
    if (chance(0.12)) continue;

    const lines = offeringIds
      .map((id) => offeringById.get(id))
      .filter((offering): offering is NonNullable<typeof offering> => Boolean(offering))
      .map((offering) => ({
        description: `${offering.name} — term fee`,
        courseOfferingId: offering.id,
        quantity: 1,
        unitAmount: offering.fee,
        lineTotal: offering.fee,
      }));

    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const discountAmount = chance(0.18) ? 30 : 0;
    const total = subtotal - discountAmount;

    invoiceNumber++;
    const roll = rnd();
    const status =
      roll < 0.5 ? InvoiceStatus.PAID
      : roll < 0.72 ? InvoiceStatus.UNPAID
      : roll < 0.88 ? InvoiceStatus.OVERDUE
      : InvoiceStatus.PARTIAL;

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-${period.replace("-", "")}-${String(invoiceNumber).padStart(4, "0")}`,
        studentId: student.id,
        periodId,
        currency: "MYR",
        issuedOn: addDays(TODAY, -12),
        dueDate: status === InvoiceStatus.OVERDUE ? addDays(TODAY, -int(3, 15)) : addDays(TODAY, int(3, 18)),
        subtotal,
        discountAmount,
        taxRate: 0,
        taxAmount: 0,
        total,
        status,
        paidAt: status === InvoiceStatus.PAID ? addDays(TODAY, -int(1, 10)) : null,
        note: discountAmount > 0 ? "Sibling discount applied." : null,
        createdById: adminUser.id,
        lines: { create: lines },
      },
    });

    if (status === InvoiceStatus.PAID || status === InvoiceStatus.PARTIAL) {
      const method = () =>
        methodBy.get(pick(["CASH", "BANK_TRANSFER", "DUITNOW", "CARD"]))!;
      const recorder = () => (chance(0.5) ? adminUser.id : frontDeskUser.id);

      if (status === InvoiceStatus.PARTIAL) {
        await prisma.payment.create({
          data: {
            invoiceId: invoice.id,
            amount: Math.round(total * (chance(0.5) ? 0.5 : 0.6)),
            paymentMethodId: method(),
            reference: `TRX${int(100000, 999999)}`,
            receivedOn: addDays(TODAY, -int(1, 10)),
            recordedById: recorder(),
            note: "Balance to follow before the end of the month.",
          },
        });
      } else if (chance(0.34)) {
        const first = Math.round(total * 0.5);
        const firstDay = int(6, 14);
        await prisma.payment.create({
          data: {
            invoiceId: invoice.id,
            amount: first,
            paymentMethodId: method(),
            reference: `TRX${int(100000, 999999)}`,
            receivedOn: addDays(TODAY, -firstDay),
            recordedById: recorder(),
            note: "First instalment.",
          },
        });
        await prisma.payment.create({
          data: {
            invoiceId: invoice.id,
            amount: total - first,
            paymentMethodId: method(),
            reference: `TRX${int(100000, 999999)}`,
            receivedOn: addDays(TODAY, -int(1, firstDay - 1)),
            recordedById: recorder(),
            note: "Balance settled.",
          },
        });
      } else {
        await prisma.payment.create({
          data: {
            invoiceId: invoice.id,
            amount: total,
            paymentMethodId: method(),
            reference: `TRX${int(100000, 999999)}`,
            receivedOn: addDays(TODAY, -int(1, 10)),
            recordedById: recorder(),
          },
        });
      }
    }
  }
  console.log(`  ${invoiceNumber} invoices`);

  console.log("Creating class change requests…");

  const offeringsBySubject = new Map<string, string[]>();
  for (const offering of offerings) {
    const list = offeringsBySubject.get(offering.subjectId) ?? [];
    list.push(offering.id);
    offeringsBySubject.set(offering.subjectId, list);
  }

  const CHANGE_REASONS = [
    "Clashes with my tuition at another center on this day.",
    "Prefer a slot that doesn't run this late in the evening.",
    "My usual ride can't make this pickup time anymore.",
    "Would rather be with my friend's group for this subject.",
    "This slot keeps clashing with my co-curricular practice.",
  ];

  let classChangeCount = 0;
  const changeCandidates = shuffle([...studentOfferings.entries()]);
  for (const [studentId, offeringIds] of changeCandidates) {
    if (classChangeCount >= 30) break;
    const fromId = pick(offeringIds);
    const fromOffering = offeringById.get(fromId);
    if (!fromOffering) continue;

    const alternatives = (offeringsBySubject.get(fromOffering.subjectId) ?? [])
      .filter((id) => id !== fromId && !offeringIds.includes(id));
    if (alternatives.length === 0) continue;

    const toId = pick(alternatives);
    const requesterUserId = studentById.get(studentId)?.userId;
    if (!requesterUserId) continue;
    const roll = rnd();
    const status =
      roll < 0.4 ? RequestStatus.PENDING
      : roll < 0.75 ? RequestStatus.APPROVED
      : RequestStatus.REJECTED;
    const decided = status !== RequestStatus.PENDING;

    const request = await createApprovalRequest({
      kind: ApprovalKind.CLASS_CHANGE,
      requesterId: requesterUserId,
      requesterRole: Role.STUDENT,
      reason: pick(CHANGE_REASONS),
      status,
      reviewedById: decided ? adminUser.id : null,
      reviewedAt: decided ? addDays(TODAY, -int(1, 12)) : null,
      reviewNote:
        status === RequestStatus.REJECTED
          ? "The requested slot is already full for this subject."
          : status === RequestStatus.APPROVED
            ? "Moved as requested."
            : null,
      createdAt: addDays(TODAY, -int(1, 20)),
    });
    await prisma.classChangeDetail.create({
      data: {
        approvalRequestId: request.id,
        studentId,
        fromCourseOfferingId: fromId,
        toCourseOfferingId: toId,
      },
    });
    classChangeCount++;
  }
  console.log(`  ${classChangeCount} class change requests`);

  console.log("Creating MC applications and replacements…");

  const MC_REASONS: Record<string, string[]> = {
    ILLNESS: [
      "Fever since Tuesday night, clinic advised two days' rest.",
      "Food poisoning — seen at the clinic, MC attached.",
      "Bad flu, and I don't want to pass it to the class.",
      "Migraine that has not settled since yesterday.",
      "Chickenpox — the doctor says a week away from others.",
    ],
    MEDICAL_APPT: [
      "Dental surgery, booked months ago.",
      "Follow-up at the specialist clinic in Cheras.",
      "Physiotherapy after the knee injury.",
      "Eye test and new glasses fitting.",
    ],
    FAMILY: [
      "Grandmother's funeral in Ipoh.",
      "Family emergency out of state, travelling back Sunday.",
      "Sister's wedding, the whole family is away.",
      "Moving house that weekend.",
    ],
    SCHOOL_EVENT: [
      "School sports carnival — attendance is compulsory.",
      "District debate competition, representing the school.",
      "Three-day school camp.",
      "Prefect induction ceremony at school.",
    ],
    RELIGIOUS: [
      "Umrah with the family, back the following week.",
      "Temple ceremony the family must attend together.",
      "Church confirmation class that clashes with the slot.",
    ],
    OTHER: [
      "Passport appointment at the immigration office.",
      "Cousin visiting from overseas for one week only.",
    ],
  };

  const MC_CATEGORY_CODES = Object.keys(MC_REASONS);

  const mcStudents = shuffle(students).slice(0, 26);
  for (const [index, student] of mcStudents.entries()) {
    const past = index % 3 !== 0;
    const from = past ? addDays(TODAY, -int(3, 26)) : addDays(TODAY, int(1, 12));
    const status = past
      ? pick([RequestStatus.APPROVED, RequestStatus.REJECTED, RequestStatus.APPROVED])
      : RequestStatus.PENDING;

    const code = MC_CATEGORY_CODES[index % MC_CATEGORY_CODES.length];
    const reasons = MC_REASONS[code];
    const to = addDays(from, int(0, 3));

    await createLeaveApplication({
      applicantId: student.userId,
      applicantRole: Role.STUDENT,
      categoryCode: code,
      dateFrom: from,
      dateTo: to,
      reason: reasons[index % reasons.length],
      status,
      reviewedById: status === RequestStatus.PENDING ? null : adminUser.id,
      reviewedAt: status === RequestStatus.PENDING ? null : addDays(from, -1),
      daysDeducted:
        status === RequestStatus.APPROVED
          ? workingDaysBetween(from, to)
          : null,
      reviewNote:
        status === RequestStatus.REJECTED
          ? pick([
              "No supporting document attached.",
              "Submitted after the class had already run.",
            ])
          : null,
      createdAt: new Date(
        Math.min(addDays(from, -int(1, 5)).getTime(), TODAY.getTime()),
      ),
    });
  }

  for (const tutor of tutors.slice(0, 2)) {
    const tutorFrom = addDays(TODAY, int(2, 9));
    await createLeaveApplication({
      applicantId: tutor.userId,
      applicantRole: Role.TUTOR,
      categoryCode: "MEDICAL_APPT",
      leaveTypeId: leaveTypes.find((type) => type.code === "MEDICAL")?.id,
      dateFrom: tutorFrom,
      dateTo: addDays(tutorFrom, int(0, 1)),
      reason: "Medical appointment — will arrange a replacement class.",
      status: RequestStatus.PENDING,
    });
  }

  if (tutors[0]) {
    const rejectedFrom = addDays(TODAY, -int(10, 30));
    await createLeaveApplication({
      applicantId: tutors[0].userId,
      applicantRole: Role.TUTOR,
      categoryCode: "OTHER",
      leaveTypeId: leaveTypes.find((type) => type.code === "ANNUAL")?.id,
      dateFrom: rejectedFrom,
      dateTo: addDays(rejectedFrom, 2),
      reason: "Family trip planned during term time.",
      status: RequestStatus.REJECTED,
      reviewedById: adminUser.id,
      reviewedAt: addDays(rejectedFrom, -1),
      reviewNote: "Three classes in this window have no stand-in available — please pick different dates.",
      createdAt: addDays(rejectedFrom, -4),
    });
  }

  console.log("Adding calendar highlights…");

  const holidayTypes = Object.fromEntries(
    await Promise.all(
      [
        { code: "PUBLIC_HOLIDAY", label: "Public Holiday" },
        { code: "CENTER_CLOSURE", label: "Center Closure" },
      ].map(async (type) => {
        const row = await prisma.holidayType.upsert({
          where: { code: type.code },
          update: {},
          create: type,
        });
        return [type.code, row.id] as const;
      }),
    ),
  );
  await prisma.holiday.createMany({
    data: [
      { date: addDays(TODAY, -6), label: "Public Holiday", holidayTypeId: holidayTypes.PUBLIC_HOLIDAY },
      { date: addDays(TODAY, 5), label: "Public Holiday", holidayTypeId: holidayTypes.PUBLIC_HOLIDAY },
      { date: addDays(TODAY, 12), label: "Staff Training Day", holidayTypeId: holidayTypes.CENTER_CLOSURE },
    ],
  });

  const adminLeaveFrom = addDays(TODAY, 8);
  await createLeaveApplication({
    applicantId: adminUser.id,
    applicantRole: Role.ADMIN,
    categoryCode: "OTHER",
    leaveTypeId: leaveTypes.find((type) => type.code === "ANNUAL")?.id,
    dateFrom: adminLeaveFrom,
    dateTo: addDays(adminLeaveFrom, 1),
    reason: "Family wedding out of town.",
    status: RequestStatus.APPROVED,
    reviewedById: adminUser.id,
    reviewedAt: TODAY,
    daysDeducted: 2,
    createdAt: addDays(TODAY, -3),
  });

  const coverTutor = tutors[2];
  if (coverTutor) {
    const coverFrom = addDays(TODAY, 1);
    const coverTo = addDays(TODAY, 3);
    const application = await createLeaveApplication({
      applicantId: coverTutor.userId,
      applicantRole: Role.TUTOR,
      categoryCode: "ILLNESS",
      leaveTypeId: leaveTypes.find((type) => type.code === "HOSPITALISATION")?.id,
      dateFrom: coverFrom,
      dateTo: coverTo,
      reason: "Admitted for an appendectomy — discharged in three days.",
      status: RequestStatus.APPROVED,
      reviewedById: adminUser.id,
      reviewedAt: TODAY,
      daysDeducted: 3,
      createdAt: TODAY,
    });

    const affected = await prisma.classSession.findMany({
      where: {
        date: { gte: coverFrom, lte: coverTo },
        status: { not: SessionStatus.CANCELLED },
        courseOffering: { tutorId: coverTutor.id },
      },
      select: { id: true },
    });

    if (affected.length > 0) {
      await prisma.mCCover.createMany({
        data: affected.map((session, index) => ({
          leaveRequestId: application.id,
          classSessionId: session.id,
          coverTutorId: index === 0 ? tutors[3]?.id ?? null : null,
          assignedById: index === 0 ? adminUser.id : null,
          assignedAt: index === 0 ? TODAY : null,
        })),
        skipDuplicates: true,
      });
      console.log(`  ${affected.length} cover slots from one approved tutor MC`);

      const openGap = await prisma.mCCover.findFirst({
        where: { leaveRequestId: application.id, coverTutorId: null },
        select: { id: true },
      });
      if (openGap) {
        const bidders = tutors
          .filter((row) => row.id !== coverTutor.id && row.id !== tutors[3]?.id)
          .slice(0, 2);
        for (const [index, bidder] of bidders.entries()) {
          const note =
            index === 0
              ? "Free that afternoon and I have taught this group before."
              : "Can take it if nobody closer is available.";
          const bidRequest = await createApprovalRequest({
            kind: ApprovalKind.MC_COVER_BID,
            requesterId: bidder.userId,
            requesterRole: Role.TUTOR,
            reason: note,
          });
          await prisma.mcCoverBidDetail.create({
            data: {
              approvalRequestId: bidRequest.id,
              coverId: openGap.id,
              tutorId: bidder.id,
              note,
            },
          });
        }
        console.log(`  ${bidders.length} tutors volunteered for cover`);
      }
    }
  }

  const takenLeave: {
    userId: string;
    role: Role;
    code: string;
    days: number;
    reason: string;
  }[] = [];

  for (const [index, tutor] of tutors.entries()) {
    if (index === 0) continue;

    if (index % 3 === 0) {
      takenLeave.push({
        userId: tutor.userId,
        role: Role.TUTOR,
        code: "UNPAID",
        days: index % 2 === 0 ? 1 : 2,
        reason: "Extended a family trip beyond the annual leave left.",
      });
    }
    takenLeave.push({
      userId: tutor.userId,
      role: Role.TUTOR,
      code: index % 2 === 0 ? "ANNUAL" : "MEDICAL",
      days: int(1, 3),
      reason:
        index % 2 === 0
          ? "Away for a family wedding."
          : "Down with dengue, certified by the clinic."
    });
  }

  if (tutors[0]) {
    takenLeave.push({
      userId: tutors[0].userId,
      role: Role.TUTOR,
      code: "MEDICAL",
      days: 17,
      reason: "Extended medical leave after surgery — cleared to return by the specialist.",
    });
  }

  for (const [index, driver] of drivers.entries()) {
    takenLeave.push({
      userId: driver.userId,
      role: Role.DRIVER,
      code: index === 0 ? "UNPAID" : "ANNUAL",
      days: index === 0 ? 1.5 : 2,
      reason:
        index === 0
          ? "Van sent for a major repair, no route to drive."
          : "Balik kampung for Hari Raya.",
    });
  }

  for (const [index, leave] of takenLeave.entries()) {
    const type = leaveTypes.find((row) => row.code === leave.code);
    if (!type) continue;

    const from = addDays(TODAY, -int(20, 180));
    const whole = Math.max(1, Math.ceil(leave.days));

    await createLeaveApplication({
      applicantId: leave.userId,
      applicantRole: leave.role,
      categoryCode: leave.code === "MEDICAL" ? "ILLNESS" : "OTHER",
      leaveTypeId: type.id,
      dayPart: leave.days % 1 === 0.5 ? DayPart.AM : DayPart.FULL,
      dateFrom: from,
      dateTo: addDays(from, leave.days % 1 === 0.5 ? 0 : whole - 1),
      reason: leave.reason,
      status: RequestStatus.APPROVED,
      reviewedById: adminUser.id,
      reviewedAt: addDays(from, -1),
      daysDeducted: leave.days,
      createdAt: addDays(from, -int(3, 10)),
    });

    if (index === 0) console.log(`  ${takenLeave.length} approved staff leave records`);
  }

  if (drivers[0]) {
    const from = addDays(TODAY, 4);
    await createLeaveApplication({
      applicantId: drivers[0].userId,
      applicantRole: Role.DRIVER,
      categoryCode: "FAMILY",
      leaveTypeId: leaveTypes.find((type) => type.code === "EMERGENCY")?.id,
      dateFrom: from,
      dateTo: addDays(from, 1),
      reason: "Father admitted to hospital in Ipoh.",
      status: RequestStatus.APPROVED,
      reviewedById: adminUser.id,
      reviewedAt: TODAY,
      daysDeducted: 2,
      createdAt: TODAY,
    });
  }

  if (tutors[1] && drivers[0]) {
    const pendingClaimRequest = await createApprovalRequest({
      kind: ApprovalKind.EXPENSE_CLAIM,
      requesterId: tutors[1].userId,
      requesterRole: Role.TUTOR,
      reason: "Petrol for a home visit to a student's family.",
      createdAt: addDays(TODAY, -2),
    });
    await prisma.expenseClaimDetail.create({
      data: {
        approvalRequestId: pendingClaimRequest.id,
        amount: 45,
        description: "Petrol for a home visit to a student's family.",
      },
    });
    await prisma.claimCategoryLink.create({
      data: {
        approvalRequestId: pendingClaimRequest.id,
        claimCategoryId: claimCategoryBy.get("PETROL")!,
      },
    });

    const approvedClaimRequest = await createApprovalRequest({
      kind: ApprovalKind.EXPENSE_CLAIM,
      requesterId: drivers[0].userId,
      requesterRole: Role.DRIVER,
      reason: "Toll and parking while running the afternoon route.",
      status: RequestStatus.APPROVED,
      reviewedById: adminUser.id,
      reviewedAt: addDays(TODAY, -3),
      createdAt: addDays(TODAY, -5),
    });
    await prisma.expenseClaimDetail.create({
      data: {
        approvalRequestId: approvedClaimRequest.id,
        amount: 18.5,
        description: "Toll and parking while running the afternoon route.",
        appliedPeriodId: await findOrCreateMonthPeriod(period),
      },
    });
    await prisma.claimCategoryLink.create({
      data: {
        approvalRequestId: approvedClaimRequest.id,
        claimCategoryId: claimCategoryBy.get("TOLL_PARKING")!,
      },
    });
    console.log("  2 expense claims");
  }

  const REPLACEMENT_REASONS = [
    "Medical appointment I could not move.",
    "Public holiday falls on this session.",
    "The room is being used for the trial exam.",
    "Family commitment out of state.",
    "Attending a syllabus briefing at the district office.",
    "Half the class is away on a school trip that day.",
  ];

  const upcoming = shuffle(
    sessions.filter(
      (session) =>
        session.date > TODAY && session.status === SessionStatus.SCHEDULED,
    ),
  ).slice(0, 9);

  const past = shuffle(
    sessions.filter(
      (session) =>
        session.date < TODAY && session.status !== SessionStatus.CANCELLED,
    ),
  ).slice(0, 7);

  for (const [index, session] of [...upcoming, ...past].entries()) {
    const offering = offeringById.get(session.courseOfferingId);
    if (!offering) continue;

    const isPast = session.date < TODAY;
    const status = isPast
      ? pick([
          RequestStatus.APPROVED,
          RequestStatus.APPROVED,
          RequestStatus.REJECTED,
        ])
      : RequestStatus.PENDING;

    const requestedById = tutorUserByProfile.get(offering.tutorId)!;
    const request = await createApprovalRequest({
      kind: ApprovalKind.REPLACEMENT_CLASS,
      requesterId: requestedById,
      requesterRole: Role.TUTOR,
      reason: REPLACEMENT_REASONS[index % REPLACEMENT_REASONS.length],
      status,
      reviewedById: status === RequestStatus.PENDING ? null : adminUser.id,
      reviewedAt:
        status === RequestStatus.PENDING ? null : addDays(session.date, -1),
      createdAt: addDays(session.date, -int(3, 10)),
    });
    await prisma.replacementClassDetail.create({
      data: {
        approvalRequestId: request.id,
        originalSessionId: session.id,
        proposedDate: addDays(session.date, pick([1, 2, 3, 7])),
        proposedStartTime: offering.startTime,
        proposedEndTime: offering.endTime,
      },
    });
  }

  for (const line of await ensureDemoCoverage(prisma)) {
    console.log(`  demo coverage: ${line}`);
  }

  console.log("Creating transport data…");

  const routes = [];
  const routeSeeds = [
    { name: "Route A — Kuchai Lama", code: "RT-A", areas: "Kuchai Lama, Salak South, Sri Petaling", windowStart: 15 * 60, windowEnd: 15 * 60 + 45 },
    { name: "Route B — Bukit Jalil", code: "RT-B", areas: "Bukit Jalil, Awan Besar, Puchong Perdana", windowStart: 15 * 60 + 30, windowEnd: 16 * 60 + 15 },
    { name: "Route C — Desa Petaling", code: "RT-C", areas: "Desa Petaling, Sungai Besi, Taman Desa", windowStart: 16 * 60, windowEnd: 16 * 60 + 45 },
  ];
  for (const [index, seed] of routeSeeds.entries()) {
    routes.push(
      await prisma.transportRoute.create({
        data: {
          driverId: drivers[index]?.id,
          name: seed.name,
          code: seed.code,
          areasServed: seed.areas,
          monthlyFee: 80 + index * 20,
          pickupWindowStart: seed.windowStart,
          pickupWindowEnd: seed.windowEnd,
        },
      }),
    );
  }

  const transportStudents = shuffle(students).slice(0, 26);
  for (const [index, student] of transportStudents.entries()) {
    const route = routes[index % routes.length];
    const area = pick(AREAS);
    await prisma.transportReservation.create({
      data: {
        studentId: student.id,
        routeId: route.id,
        pickupAddress: `${int(1, 200)} ${area.street}, ${area.postcode} ${area.city}`,
        pickupTime: 15 * 60 + int(0, 11) * 5,
        dropoffAddress: "Bright Path Tuition Center, Jalan Kuchai Maju 3",
        notes: chance(0.2) ? "Ring the bell — gate is usually locked." : null,
      },
    });
  }

  const reservations = await prisma.transportReservation.findMany({
    where: { status: "ACTIVE" },
    include: { route: { include: { driver: { include: { user: true } } } } },
  });

  const pickupLogs: {
    reservationId: string;
    type: "PICKUP" | "DROP";
    timestamp: Date;
    markedById: string;
  }[] = [];

  for (const [index, reservation] of reservations.entries()) {
    const driverUserId = reservation.route.driver?.userId;
    if (!driverUserId) continue;

    const at = (day: number, minutes: number) => {
      const date = addDays(TODAY, -day);
      date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
      return date;
    };

    for (let day = 1; day <= 14; day++) {
      if (addDays(TODAY, -day).getDay() === 0) continue;
      if (!chance(0.85)) continue;

      pickupLogs.push({
        reservationId: reservation.id,
        type: "PICKUP",
        timestamp: at(day, reservation.pickupTime + int(-4, 9)),
        markedById: driverUserId,
      });
      pickupLogs.push({
        reservationId: reservation.id,
        type: "DROP",
        timestamp: at(day, reservation.pickupTime + 25 + int(-5, 10)),
        markedById: driverUserId,
      });
    }

    if (index % 3 !== 0) {
      pickupLogs.push({
        reservationId: reservation.id,
        type: "PICKUP",
        timestamp: at(0, reservation.pickupTime + int(-4, 9)),
        markedById: driverUserId,
      });
    }
  }
  for (let i = 0; i < pickupLogs.length; i += 1000) {
    await prisma.pickupDropLog.createMany({ data: pickupLogs.slice(i, i + 1000) });
  }

  console.log("Setting up staff leave balances…");

  const staff = await prisma.user.findMany({
    where: { role: { in: [Role.TUTOR, Role.DRIVER, Role.ADMIN] }, deletedAt: null },
    select: { id: true },
  });

  const year = TODAY.getUTCFullYear();

  const approvedLeaveRows = await prisma.leaveRequestDetail.findMany({
    where: {
      leaveTypeId: { not: null },
      dateFrom: { gte: new Date(Date.UTC(year, 0, 1)) },
      approvalRequest: { status: RequestStatus.APPROVED },
    },
    select: {
      leaveTypeId: true,
      daysDeducted: true,
      approvalRequest: { select: { requesterId: true } },
    },
  });
  const usedBy = new Map<string, number>();
  for (const row of approvedLeaveRows) {
    const key = `${row.approvalRequest.requesterId}:${row.leaveTypeId}`;
    usedBy.set(key, (usedBy.get(key) ?? 0) + Number(row.daysDeducted ?? 0));
  }

  const balanceRows: {
    userId: string;
    leaveTypeId: string;
    year: number;
    entitled: number;
    used: number;
  }[] = [];

  for (const person of staff) {
    for (const type of leaveTypes) {
      const entitled = Number(type.defaultDays);
      if (entitled === 0) continue;
      balanceRows.push({
        userId: person.id,
        leaveTypeId: type.id,
        year,
        entitled,
        used: usedBy.get(`${person.id}:${type.id}`) ?? 0,
      });
    }
  }
  await prisma.leaveBalance.createMany({ data: balanceRows });
  console.log(`  ${balanceRows.length} leave balances`);

  const allRoutes = await prisma.transportRoute.findMany({
    select: { id: true, driverId: true },
    orderBy: { name: "asc" },
  });
  const asker = drivers[1];
  const wanted = allRoutes.find((route) => route.driverId !== asker?.id);
  if (asker && wanted) {
    const request = await createApprovalRequest({
      kind: ApprovalKind.ROUTE_CHANGE,
      requesterId: asker.userId,
      requesterRole: Role.DRIVER,
      reason:
        "I have moved to Cheras. The first pickup on my current route is now an hour each way.",
    });
    await prisma.routeChangeDetail.create({
      data: {
        approvalRequestId: request.id,
        driverId: asker.id,
        currentRouteId:
          allRoutes.find((route) => route.driverId === asker.id)?.id ?? null,
        requestedRouteId: wanted.id,
      },
    });
    console.log("  1 route change request");
  }

  for (const driver of drivers) {
    for (const dayOfWeek of [1, 2, 3, 4, 5, 6]) {
      await prisma.driverAvailability.create({
        data: {
          driverId: driver.id,
          dayOfWeek,
          startTime: dayOfWeek === 6 ? 8 * 60 : 14 * 60,
          endTime: dayOfWeek === 6 ? 18 * 60 : 21 * 60,
        },
      });
    }
  }

  const pingRows: {
    driverId: string;
    lat: number;
    lng: number;
    accuracyMeters: number;
    timestamp: Date;
  }[] = [];

  for (const [index, driver] of drivers.entries()) {
    const minutes = index === 0 ? 32 : 6;
    let lat = 3.0771 + index * 0.006;
    let lng = 101.6802 + index * 0.004;

    for (let step = minutes * 2; step >= 0; step--) {
      lat += 0.00018 + int(-4, 4) / 100000;
      lng += 0.00022 + int(-4, 4) / 100000;
      pingRows.push({
        driverId: driver.id,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        accuracyMeters: int(6, 24),
        timestamp: new Date(Date.now() - step * 30 * 1000),
      });
    }
  }
  await prisma.driverLocationPing.createMany({ data: pingRows });
  console.log(`  ${pingRows.length} location pings`);

  console.log("Creating message threads…");

  const links = await prisma.parentStudentLink.findMany({
    include: {
      parent: { include: { user: true } },
      student: { include: { user: true } },
    },
    take: 26,
  });

  let conversationIndex = 0;
  let messageCount = 0;

  for (const link of links) {
    const offeringIds = studentOfferings.get(link.studentId) ?? [];
    const offering = offeringIds.length > 0 ? offeringById.get(offeringIds[0]) : null;
    if (!offering) continue;

    const tutorUserId = tutorUserByProfile.get(offering.tutorId);
    if (!tutorUserId) continue;

    const conversation = CONVERSATIONS[conversationIndex % CONVERSATIONS.length];
    conversationIndex++;

    const firstName = link.student.user.name.split(" ")[0];
    const fill = (text: string) =>
      text
        .replaceAll("{student}", firstName)
        .replaceAll("{subject}", offering.name)
        .replaceAll("{tutor}", "teacher");

    const thread = await prisma.conversation.create({
      data: {
        kind: ConversationKind.PARENT_TUTOR,
        studentContextId: link.studentId,
        subject: fill(conversation.subject),
        createdById: link.parent.userId,
        conversationParticipants: {
          create: [
            { userId: link.parent.userId, participantRole: ConversationRole.PARENT },
            { userId: tutorUserId, participantRole: ConversationRole.TUTOR },
          ],
        },
      },
    });

    let when = addDays(TODAY, -int(3, 21));
    when.setHours(int(8, 21), int(0, 59), 0, 0);

    for (const turn of conversation.turns) {
      await prisma.message.create({
        data: {
          conversationId: thread.id,
          senderId:
            turn.from === "parent" ? link.parent.userId : tutorUserId,
          body: fill(turn.body),
          createdAt: when,
        },
      });
      messageCount++;
      when = new Date(when.getTime() + int(20, 2100) * 60 * 1000);
    }
    await prisma.conversation.update({
      where: { id: thread.id },
      data: { lastMessageAt: when },
    });
  }
  console.log(`  ${conversationIndex} threads, ${messageCount} messages`);

  const notices: {
    title: string;
    body: string;
    tone: AnnounceToneCode;
    audiences: AudienceCode[];
    isPinned?: boolean;
    expiresAt?: Date;
  }[] = [
    {
      title: "Trial exam week starts 17 August",
      body: "All Form 4 and Form 5 classes run as normal, but expect quieter groups. Tutors, please plan revision rather than new topics.",
      tone: "INFO",
      audiences: ["ALL"],
      isPinned: true,
    },
    {
      title: "No van on the Bangsar route this Thursday",
      body: "Kamal is on approved emergency leave and we have no relief driver. Please arrange your own transport for Thursday only. Normal service resumes Friday.",
      tone: "WARNING",
      audiences: ["STUDENT", "PARENT"],
      expiresAt: addDays(TODAY, 6),
    },
    {
      title: "Mark your rosters before you leave",
      body: "Attendance left unmarked at the end of the day cannot be corrected from the parent side, and we are getting calls about it. Two minutes at the end of each class.",
      tone: "URGENT",
      audiences: ["TUTOR"],
    },
  ];

  for (const notice of notices) {
    await prisma.announcement.create({
      data: {
        title: notice.title,
        body: notice.body,
        toneId: await toneIdForCode(notice.tone),
        isPinned: notice.isPinned ?? false,
        expiresAt: notice.expiresAt ?? null,
        postedById: adminUser.id,
        audiences: {
          create: (await audienceIdsForCodes(notice.audiences)).map(
            (audienceId) => ({ audienceId }),
          ),
        },
      },
    });
  }

  console.log("  3 notices posted");

  await prisma.systemSetting.createMany({
    data: ([
      { key: "center_name", value: "Bright Path Tuition Center", label: "Center name" },
      { key: "center_phone", value: "03-7981 4422", label: "Center phone" },
      { key: "center_email", value: "hello@brightpath.test", label: "Center email" },
      { key: "center_address", value: "12A Jalan Kuchai Maju 3, 58200 Kuala Lumpur", label: "Center address" },
      { key: "term_start", value: toIso(addDays(TODAY, -60)), label: "Term start" },
      { key: "term_end", value: toIso(addDays(TODAY, 90)), label: "Term end" },
      { key: "service_tax_rate", value: "6", label: "Service tax (%)" },
      { key: "late_fee_percent", value: "5", label: "Late fee (%)" },
      { key: "sibling_discount_percent", value: "10", label: "Sibling discount (%)" },
      { key: "last_rollover_year", value: String(TODAY.getUTCFullYear() - 1), label: "Last academic year rolled over" },
      { key: "attendance_alert_threshold", value: "75", label: "Attendance alert below (%)" },
      { key: "office_hours", value: "Mon–Fri 2pm–9pm, Sat 9am–6pm", label: "Office hours" },
      { key: "bank_account", value: "Maybank 5122 3391 0847", label: "Bank account for transfers" },
    ] as { key: string; value: string; label: string }[]).map((row) => ({
      ...row,
      valueType: settingValueType(row.value),
    })),
  });

  {
    const meiLing = tutors.find((tutor) => tutor.name === "Mei Ling Tan");
    const form3Math = subjects.find(
      (subject) => subject.grade === "FORM_3" && subject.name === "Mathematics",
    );
    const alreadyTeachesForm3 = meiLing
      ? offerings.some((offering) => offering.tutorId === meiLing.id && offering.grade === "FORM_3")
      : true;

    if (meiLing && form3Math && !alreadyTeachesForm3) {
      let placedSlot: (typeof SLOTS)[number] | null = null;
      let placedRoom: string | null = null;
      for (const slot of SLOTS) {
        if (tutorBusy.has(slotKey(meiLing.id, slot.dayOfWeek, slot.startTime))) continue;
        const room = ROOMS.find(
          (candidate) => !roomBusy.has(slotKey(candidate, slot.dayOfWeek, slot.startTime)),
        );
        if (!room) continue;
        placedSlot = slot;
        placedRoom = room;
        break;
      }

      if (placedSlot && placedRoom) {
        tutorBusy.add(slotKey(meiLing.id, placedSlot.dayOfWeek, placedSlot.startTime));
        roomBusy.add(slotKey(placedRoom, placedSlot.dayOfWeek, placedSlot.startTime));

        const created = await prisma.courseOffering.create({
          data: {
            subjectId: form3Math.id,
            tutorId: meiLing.id,
            dayOfWeek: placedSlot.dayOfWeek,
            startTime: placedSlot.startTime,
            endTime: placedSlot.endTime,
            capacity: int(14, 20),
            roomId: roomIdByName.get(placedRoom),
            feePerTerm: form3Math.fee,
            startsOn: addDays(TODAY, -60),
            endsOn: addDays(TODAY, 90),
            createdById: adminUser.id,
            examSubmissionEnabled: true,
            examSubmissionTitle: "Examination Result Submission",
          },
        });

        const testStudent =
          students.find((student) => student.name === "Ahmad Abdullah" && student.grade === "FORM_3") ??
          students.find((student) => student.grade === "FORM_3");

        if (testStudent) {
          await prisma.enrolment.create({
            data: {
              studentId: testStudent.id,
              courseOfferingId: created.id,
              enrolledAt: addDays(TODAY, -10),
            },
          });
        }

        console.log(
          `  Added a Form 3 Mathematics class for ${meiLing.name} (exam submission on) — ${testStudent?.name ?? "no Form 3 student available to enrol"}.`,
        );
      } else {
        console.log("  Could not find a free slot to give Mei Ling Tan a Form 3 Mathematics class.");
      }
    }
  }

  {
    const meiLing = tutors.find((tutor) => tutor.name === "Mei Ling Tan");
    const demoParentUser = await prisma.user.findUnique({
      where: { email: "parent@family.test" },
      include: { parentProfile: true },
    });

    if (meiLing && demoParentUser?.parentProfile) {
      const parentProfileId = demoParentUser.parentProfile.id;
      const links = await prisma.parentStudentLink.findMany({
        where: { parentId: parentProfileId },
        include: { student: { include: { user: true } } },
      });

      if (links.length > 0) {
        const child = links[0].student;

        let offering =
          offerings.find(
            (candidate) =>
              candidate.tutorId === meiLing.id &&
              (studentOfferings.get(child.id) ?? []).includes(candidate.id),
          ) ?? null;

        if (!offering) {
          offering = offerings.find((candidate) => candidate.tutorId === meiLing.id) ?? null;
          if (offering) {
            const existingEnrolment = await prisma.enrolment.findFirst({
              where: { studentId: child.id, courseOfferingId: offering.id },
              orderBy: { enrolledAt: "desc" },
            });
            if (!existingEnrolment) {
              await prisma.enrolment.create({
                data: {
                  studentId: child.id,
                  courseOfferingId: offering.id,
                  enrolledAt: addDays(TODAY, -30),
                },
              });
            }
          }
        }

        if (offering) {
          await prisma.conversation.deleteMany({
            where: {
              kind: ConversationKind.PARENT_TUTOR,
              studentContextId: child.id,
              AND: [
                { conversationParticipants: { some: { userId: demoParentUser.id } } },
                { conversationParticipants: { some: { userId: meiLing.userId } } },
              ],
            },
          });
          const thread = await prisma.conversation.create({
            data: {
              kind: ConversationKind.PARENT_TUTOR,
              studentContextId: child.id,
              subject: `Progress in ${offering.name}`,
              createdById: demoParentUser.id,
              conversationParticipants: {
                create: [
                  { userId: demoParentUser.id, participantRole: ConversationRole.PARENT },
                  { userId: meiLing.userId, participantRole: ConversationRole.TUTOR },
                ],
              },
            },
          });

          const conversation = CONVERSATIONS[0];
          const firstName = child.user.name.split(" ")[0];
          const offeringName = offering.name;
          const fill = (text: string) =>
            text
              .replaceAll("{student}", firstName)
              .replaceAll("{subject}", offeringName)
              .replaceAll("{tutor}", "teacher");

          let when = addDays(TODAY, -5);
          when.setHours(9, 0, 0, 0);
          for (const turn of conversation.turns) {
            await prisma.message.create({
              data: {
                conversationId: thread.id,
                senderId: turn.from === "parent" ? demoParentUser.id : meiLing.userId,
                body: fill(turn.body),
                createdAt: when,
              },
            });
            when = new Date(when.getTime() + int(20, 600) * 60 * 1000);
          }
          await prisma.conversation.update({
            where: { id: thread.id },
            data: { lastMessageAt: when },
          });

          console.log(
            `  Guaranteed message thread: ${demoParentUser.email} <-> ${meiLing.name} re ${child.user.name}.`,
          );
        } else {
          console.log("  Could not find a Mei Ling Tan class to attach the demo message thread to.");
        }
      } else {
        console.log("  parent@family.test has no linked children — skipped demo message thread.");
      }
    }
  }

  console.log("Seeding payroll history…");
  {
    const staff = await prisma.user.findMany({
      where: { role: { in: [Role.TUTOR, Role.DRIVER, Role.ADMIN, Role.SYSTEM_ADMIN] }, deletedAt: null },
      select: {
        id: true,
        role: true,
        employmentProfile: { select: { monthlySalary: true } },
      },
    });

    const componentIds = await resolvePayrollComponentIds();

    const PAST_PERIODS = ["2026-06", "2026-07"];
    let payslipsWritten = 0;
    for (const period of PAST_PERIODS) {
      const periodId = await findOrCreateMonthPeriod(period);
      const [year, month] = period.split("-").map(Number);
      const paidAt = new Date(Date.UTC(year, month - 1, 28, 10, 0));
      let sequence = 0;
      for (const [index, person] of staff.entries()) {
        const baseSalary = Number(person.employmentProfile?.monthlySalary ?? 0);
        if (baseSalary <= 0) continue;

        const deduction = index === 0 ? Math.round((baseSalary / 26) * 100) / 100 : 0;
        const allowance = index === 1 ? 150 : 0;
        const statutory = computeStatutoryContributions({
          epfWage: baseSalary,
          socsoEisWage: baseSalary + allowance,
        });
        const lines = buildPayslipLineInputs({
          baseSalary,
          allowance,
          allowanceNote: allowance > 0 ? "Transport allowance" : null,
          overtimeAmount: 0,
          overtimeNote: null,
          claimsTotal: 0,
          deduction,
          ...statutory,
        });
        const { grossPay, employerCost } = computeGrossAndEmployerCost({
          baseSalary,
          allowance,
          overtimeAmount: 0,
          claimsTotal: 0,
          deduction,
          employerEpf: statutory.employerEpf,
          employerSocso: statutory.employerSocso,
          employerEis: statutory.employerEis,
        });
        const netPay =
          Math.round(
            (baseSalary +
              allowance -
              deduction -
              statutory.employeeEpf -
              statutory.employeeSocso -
              statutory.employeeEis) *
              100,
          ) / 100;

        sequence += 1;
        const payslip = await prisma.payslip.create({
          data: {
            userId: person.id,
            role: person.role,
            periodId,
            grossPay,
            employerCost,
            netPay,
            status: PayslipStatus.PAID,
            paidAt,
            reference: `PS-${period}-${String(sequence).padStart(4, "0")}`,
            generatedAt: paidAt,
            generatedById: adminUser.id,
          },
        });
        await prisma.payslipLine.createMany({
          data: lines.map((line, lineIndex) => ({
            payslipId: payslip.id,
            componentId: componentIds[line.code],
            amount: line.amount,
            note: line.note ?? null,
            sortOrder: lineIndex,
          })),
        });
        payslipsWritten++;
      }
    }
    console.log(`  ${payslipsWritten} payslips across ${PAST_PERIODS.length} months`);
  }

  const counts = {
    users: await prisma.user.count(),
    students: await prisma.studentProfile.count(),
    tutors: await prisma.tutorProfile.count(),
    parents: await prisma.parentProfile.count(),
    subjects: await prisma.subject.count(),
    classes: await prisma.courseOffering.count(),
    sessions: await prisma.classSession.count(),
    enrolments: await prisma.enrolment.count(),
    attendance: await prisma.attendance.count(),
    homework: await prisma.homework.count(),
    invoices: await prisma.invoice.count(),
    payslips: await prisma.payslip.count(),
  };

  console.log("\nSeed complete. All accounts use password: " + PASSWORD);
  console.table(counts);
  console.table([
    { role: "Admin", email: "admin@tuition.test" },
    { role: "System Admin", email: "sysadmin@tuition.test" },
    { role: "Tutor", email: "tutor.mei@tuition.test" },
    { role: "Parent", email: "parent@family.test" },
    { role: "Driver", email: "driver.kamal@tuition.test" },
    { role: "Student (pending)", email: "marcus@gmail.com" },
  ]);

  const sampleStudent = await prisma.studentProfile.findFirst({
    include: { user: true },
    orderBy: { user: { name: "asc" } },
  });
  if (sampleStudent) {
    console.log(`Sample student login: ${sampleStudent.user.email}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
