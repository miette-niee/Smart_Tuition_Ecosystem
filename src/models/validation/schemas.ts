import { z } from "zod";
import { InvoiceStatus, UserStatus } from "@prisma/client";

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");
const timeString = z.string().regex(/^\d{2}:\d{2}$/, "Choose a time.");

export const mcApplicationSchema = z
  .object({
    dateFrom: dateString,
    dateTo: dateString,
    reason: z
      .string()
      .min(10, "Give at least a short reason — the admin needs it to decide."),
    onBehalfOfStudentId: z.string().optional(),
  })
  .refine((data) => data.dateTo >= data.dateFrom, {
    message: "The end date cannot be before the start date.",
    path: ["dateTo"],
  });

export const mcReviewSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().optional(),
});

export const claimSchema = z.object({
  categories: z
    .array(
      z.enum([
        "PETROL",
        "TOLL_PARKING",
        "TRANSPORT",
        "MEALS",
        "STATIONERY",
        "TRAINING_MATERIALS",
        "OTHER",
      ]),
    )
    .min(1, "Pick at least one category."),
  amount: z.coerce.number().positive("Enter how much you spent."),
  description: z
    .string()
    .min(5, "Give a short explanation — what it was for and when."),
});

export const claimReviewSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().optional(),
});

export const REPORT_CATEGORIES = [
  { value: "BUG", label: "Bug — something isn't working" },
  { value: "ERROR_MESSAGE", label: "Error message shown" },
  { value: "CRASH_FREEZE", label: "Page crashed or froze" },
  { value: "SLOW", label: "Slow or unresponsive" },
  { value: "DATA_WRONG", label: "Data incorrect or missing" },
  { value: "LOGIN_ACCESS", label: "Login or access problem" },
  { value: "UPLOAD_FAILED", label: "File upload failed" },
  { value: "PAYMENT_BILLING", label: "Payment or billing issue" },
  { value: "OTHER", label: "Other" },
] as const;

const REPORT_CATEGORY_VALUES = REPORT_CATEGORIES.map((c) => c.value) as [string, ...string[]];

export const appReportSchema = z.object({
  category: z.enum(REPORT_CATEGORY_VALUES),
  description: z
    .string()
    .min(10, "Describe what happened — the more detail, the faster it can be fixed."),
});

export const roomSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Name the room."),
  capacity: z.coerce.number().int().min(1, "Capacity must be at least 1.").max(200),
});

export const teachingRequestSchema = z.object({
  subjectId: z.string().min(1, "Choose a subject."),
  reason: z
    .string()
    .min(10, "Give a short reason — the admin needs it to decide."),
});

export const teachingRequestReviewSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().optional(),
});

export const tutorSubjectRemoveSchema = z.object({
  id: z.string().min(1),
});

export const courseOfferingSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().max(120, "Keep it under 120 characters.").optional(),
    subjectId: z.string().min(1, "Choose a subject."),
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: timeString,
    endTime: timeString,
    capacity: z.coerce.number().int().min(1, "Capacity must be at least 1.").max(100),
    room: z.string().optional(),
    feePerTerm: z.coerce.number().min(0, "Fee cannot be negative."),
  })
  .refine((data) => data.endTime > data.startTime, {
    message: "The class must end after it starts.",
    path: ["endTime"],
  })
  .refine((data) => data.startTime >= "08:00", {
    message: "The center opens at 8:00AM.",
    path: ["startTime"],
  })
  .refine((data) => data.endTime <= "22:00", {
    message: "The center closes at 10:00PM.",
    path: ["endTime"],
  })
  .refine((data) => data.dayOfWeek !== 0, {
    message: "The center is closed on Sundays.",
    path: ["dayOfWeek"],
  });

export const homeworkSchema = z.object({
  courseOfferingIds: z.array(z.string().min(1)).min(1, "Choose at least one class."),
  title: z.string().min(3, "Give the homework a title."),
  description: z.string().optional(),
  dueDate: dateString,
});

const quizQuestionBase = {
  id: z.string().min(1),
  prompt: z.string().min(3, "Every question needs a prompt."),
  required: z.boolean().optional(),
};

const quizQuestionSchema = z.discriminatedUnion("type", [
  z.object({
    ...quizQuestionBase,
    type: z.literal("SINGLE"),
    options: z.array(z.string().min(1, "Options cannot be blank.")).min(2).max(6),
    correctIndex: z.number().int().min(0),
  }),
  z.object({
    ...quizQuestionBase,
    type: z.literal("MULTISELECT"),
    options: z.array(z.string().min(1, "Options cannot be blank.")).min(2).max(6),
    correctIndices: z
      .array(z.number().int().min(0))
      .min(1, "Mark at least one option correct."),
  }),
  z.object({
    ...quizQuestionBase,
    type: z.literal("TEXT"),
    correctAnswer: z.string().optional(),
    minLength: z.number().int().min(0).optional(),
    maxLength: z.number().int().min(1).optional(),
  }),
  z.object({
    ...quizQuestionBase,
    type: z.literal("TEXTAREA"),
    minLength: z.number().int().min(0).optional(),
    maxLength: z.number().int().min(1).optional(),
  }),
  z.object({
    ...quizQuestionBase,
    type: z.literal("NUMBER"),
    correctValue: z.number().optional(),
  }),
]);

export const quizSchema = z.object({
  courseOfferingIds: z.array(z.string().min(1)).min(1, "Choose at least one class."),
  title: z.string().min(3, "Give the quiz a title."),
  instructions: z.string().optional(),
  dueDate: dateString.optional().or(z.literal("")),
  questions: z.array(quizQuestionSchema).min(1, "Add at least one question."),
});

export const gradeSubmissionSchema = z.object({
  submissionId: z.string().min(1),
  score: z.coerce.number().int().min(0),
  feedback: z.string().optional(),
});

const speedTierSchema = z.object({
  seconds: z.number().positive(),
  points: z.number().min(0),
});

const liveQuizQuestionSchema = z
  .object({
    id: z.string().min(1),
    prompt: z.string().min(3, "Every question needs a prompt."),
    options: z.array(z.string().min(1, "Options cannot be blank.")).min(2).max(6),
    correctIndex: z.number().int().min(0),
    multiSelect: z.boolean().optional(),
    correctIndexes: z.array(z.number().int().min(0)).optional(),
    timeLimitSeconds: z.number().int().min(3).max(120).optional(),
    points: z.number().int().min(1).max(5000).optional(),
    speedTiers: z.array(speedTierSchema).min(1).optional(),
    challenging: z.boolean().optional(),
    deductPoints: z.number().int().min(1).max(5000).optional(),
    explanation: z.string().optional(),
  })
  .refine((question) => !question.multiSelect || (question.correctIndexes?.length ?? 0) > 0, {
    message: "A multi-select question needs at least one correct answer checked.",
    path: ["correctIndexes"],
  });

export const liveQuizSchema = z.object({
  courseOfferingIds: z.array(z.string().min(1)).min(1, "Choose at least one class."),
  title: z.string().min(3, "Give the quiz a title."),
  instructions: z.string().optional(),
  defaultTimeLimitSeconds: z.coerce.number().int().min(3).max(120),
  defaultPoints: z.coerce.number().int().min(1).max(5000),
  totalMarks: z.coerce.number().int().min(1).max(100000).optional(),
  quizTimeLimitMinutes: z.coerce.number().int().min(1).max(180).optional(),
  autoAdvance: z.boolean(),
  randomizeQuestions: z.boolean(),
  randomizeOptions: z.boolean(),
  questions: z.array(liveQuizQuestionSchema).min(1, "Add at least one question."),
});

export const testResultSchema = z.object({
  studentId: z.string().min(1, "Choose a student."),
  subjectId: z.string().min(1, "Choose a subject."),
  testName: z.string().min(2, "Name the test."),
  score: z.coerce.number().int().min(0),
  maxScore: z.coerce.number().int().min(1),
  remarks: z.string().optional(),
  date: dateString,
});

export const testResultReviewSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().optional(),
});

export const replacementRequestSchema = z
  .object({
    originalSessionId: z.string().min(1, "Choose the class to replace."),
    proposedDate: dateString,
    proposedStartTime: timeString,
    proposedEndTime: timeString,
    proposedRoom: z.string().optional(),
    reason: z.string().optional(),
  })
  .refine((data) => data.proposedEndTime > data.proposedStartTime, {
    message: "The replacement must end after it starts.",
    path: ["proposedEndTime"],
  });

export const replacementReviewSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
});

export const invoiceUpdateSchema = z.object({
  id: z.string().min(1),
  status: z.nativeEnum(InvoiceStatus),
  amount: z.coerce.number().min(0).optional(),
  note: z.string().optional(),
});

export const reservationSchema = z.object({
  routeId: z.string().min(1, "Choose a route."),
  pickupAddress: z.string().min(6, "Enter the full pickup address."),
  pickupTime: timeString,
  studentId: z.string().optional(),
});

export const pickupTimeSchema = z.object({
  reservationId: z.string().min(1),
  pickupTime: timeString,
  pickupAddress: z.string().min(6, "Enter the full pickup address."),
});

export const routeSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(3, "Name the route."),
  areasServed: z.string().min(3, "List the areas this route covers."),
  driverId: z.string().optional(),
});

export const availabilitySchema = z
  .object({
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: timeString,
    endTime: timeString,
  })
  .refine((data) => data.endTime > data.startTime, {
    message: "The slot must end after it starts.",
    path: ["endTime"],
  });

export const locationPingSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const userStatusSchema = z.object({
  userId: z.string().min(1),
  status: z.nativeEnum(UserStatus),
});

export const profileInfoSchema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  icNumber: z.string().trim().optional(),
  email: z.string().trim().min(1, "Enter an email."),
  phone: z.string().trim().optional(),
  addressLine1: z.string().trim().optional(),
  addressLine2: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  postcode: z.string().trim().optional(),
  country: z.string().trim().optional(),
  school: z.string().trim().optional(),
  previousSchool: z.string().trim().optional(),
  emergencyContactName: z.string().trim().optional(),
  emergencyPhone: z.string().trim().optional(),
  emergencyEmail: z.string().trim().optional(),
  medicalNotes: z.string().trim().optional(),
  allergies: z.string().trim().optional(),
  insuranceCompanyName: z.string().trim().optional(),
  hospitalPhone: z.string().trim().optional(),
  bio: z.string().trim().optional(),
  specialty: z.string().trim().optional(),
  qualification: z.string().trim().optional(),
  bankBeneficiaryName: z.string().trim().optional(),
  bankName: z.string().trim().optional(),
  bankAccountNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{6,20}$/, "Account number is 6 to 20 digits.")
    .or(z.literal(""))
    .optional(),
  epfNumber: z.string().trim().optional(),
  socsoNumber: z.string().trim().optional(),
  tinNumber: z.string().trim().optional(),
  jobTitle: z.string().trim().optional(),
  department: z.string().trim().optional(),
  employmentType: z.string().trim().optional(),
  hourlyRate: z.string().trim().optional(),
  monthlySalary: z.string().trim().optional(),
  licenseNumber: z.string().trim().optional(),
  licenseExpiry: z.string().trim().optional(),
});

export const subjectSchema = z.object({
  baseCode: z
    .string()
    .min(2, "Give the subject a short code, e.g. MATH.")
    .regex(/^[A-Za-z0-9-]+$/, "Letters, numbers and hyphens only."),
  name: z.string().min(2, "Name the subject."),
  gradeLevelIds: z
    .array(z.string().min(1))
    .min(1, "Tick at least one level."),
});

export const lookupSchema = z.object({
  table: z.enum([
    "gender",
    "gradeLevel",
    "relationshipType",
    "paymentMethod",
    "mcCategory",
  ]),
  id: z.string().optional(),
  code: z
    .string()
    .min(2, "Give the option a code.")
    .regex(/^[A-Z0-9_]+$/, "Upper case letters, numbers and underscores only."),
  label: z.string().min(1, "Give the option a label."),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.coerce.boolean().default(true),
});

export const messageSchema = z.object({
  threadId: z.string().optional(),
  studentId: z.string().min(1),
  tutorId: z.string().min(1),
  body: z.string(),
});
