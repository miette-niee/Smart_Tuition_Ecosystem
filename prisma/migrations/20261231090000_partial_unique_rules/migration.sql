CREATE UNIQUE INDEX "enrolment_student_id_course_offering_id_unique"
  ON "enrolment" ("student_id", "course_offering_id") WHERE "status" = 'ACTIVE';

CREATE UNIQUE INDEX "emergency_contact_user_id_unique"
  ON "emergency_contact" ("user_id") WHERE "is_primary";

CREATE INDEX "user_recovery_code_user_id_index"
  ON "user_recovery_code" ("user_id") WHERE "used_at" IS NULL;

CREATE INDEX "approval_request_status_due_by_index"
  ON "approval_request" ("status", "due_by") WHERE "status" = 'PENDING';

CREATE INDEX "attachment_deleted_at_index"
  ON "attachment" ("deleted_at") WHERE "deleted_at" IS NOT NULL AND "purged_at" IS NULL;
