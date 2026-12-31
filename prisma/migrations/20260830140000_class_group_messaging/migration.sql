-- CreateEnum
CREATE TYPE "MessageKind" AS ENUM ('SYSTEM', 'USER');

-- AlterTable
ALTER TABLE "message" ADD COLUMN "kind" "MessageKind" NOT NULL DEFAULT 'USER';

-- AlterTable
ALTER TABLE "conversation" ADD COLUMN "course_offering_id" UUID;

-- CreateIndex
CREATE INDEX "conversation_course_offering_id_idx" ON "conversation"("course_offering_id");

-- AddForeignKey
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offering"("id") ON DELETE CASCADE ON UPDATE CASCADE;
