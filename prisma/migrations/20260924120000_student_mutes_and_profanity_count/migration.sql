-- CreateEnum
CREATE TYPE "MuteScope" AS ENUM ('GLOBAL', 'TUTOR');

-- AlterTable
ALTER TABLE "student_profile" ADD COLUMN     "profanity_violation_count" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "student_mute" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "muted_by_id" UUID,
    "system_reason" TEXT,
    "scope" "MuteScope" NOT NULL,
    "tutor_id" UUID,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_mute_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "student_mute_student_id_idx" ON "student_mute"("student_id");

-- CreateIndex
CREATE INDEX "student_mute_tutor_id_idx" ON "student_mute"("tutor_id");

-- AddForeignKey
ALTER TABLE "student_mute" ADD CONSTRAINT "student_mute_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_mute" ADD CONSTRAINT "student_mute_muted_by_id_fkey" FOREIGN KEY ("muted_by_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_mute" ADD CONSTRAINT "student_mute_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

