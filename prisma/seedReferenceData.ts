import { PrismaClient } from "@prisma/client";
import {
  GENDERS,
  GRADE_LEVELS,
  RELATIONSHIP_TYPES,
  PAYMENT_METHODS,
  MC_CATEGORIES,
  LEAVE_TYPES,
} from "./seed-data";

export async function seedReferenceData(prisma: PrismaClient): Promise<void> {
  await prisma.gender.createMany({ data: GENDERS, skipDuplicates: true });
  await prisma.gradeLevel.createMany({ data: GRADE_LEVELS, skipDuplicates: true });
  await prisma.relationshipType.createMany({ data: RELATIONSHIP_TYPES, skipDuplicates: true });
  await prisma.paymentMethod.createMany({ data: PAYMENT_METHODS, skipDuplicates: true });
  await prisma.mCCategory.createMany({ data: MC_CATEGORIES, skipDuplicates: true });
  await prisma.leaveType.createMany({ data: LEAVE_TYPES, skipDuplicates: true });
}
