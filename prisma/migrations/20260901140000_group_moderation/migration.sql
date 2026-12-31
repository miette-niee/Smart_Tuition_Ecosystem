ALTER TABLE "conversation_participant" ADD COLUMN "silenced_at" TIMESTAMP(3);
ALTER TABLE "conversation" ADD COLUMN "posting_locked_at" TIMESTAMP(3);
