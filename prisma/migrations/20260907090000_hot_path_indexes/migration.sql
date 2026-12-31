-- CreateIndex
CREATE INDEX "class_session_session_date_status_idx" ON "class_session"("session_date", "status");

-- CreateIndex
CREATE INDEX "emergency_contact_user_id_idx" ON "emergency_contact"("user_id");

-- CreateIndex
CREATE INDEX "enrolment_student_id_status_idx" ON "enrolment"("student_id", "status");

-- CreateIndex
CREATE INDEX "enrolment_status_pending_drop_at_idx" ON "enrolment"("status", "pending_drop_at");

-- CreateIndex
CREATE INDEX "homework_due_date_idx" ON "homework"("due_date");

-- CreateIndex
CREATE INDEX "invoice_status_due_date_idx" ON "invoice"("status", "due_date");

-- CreateIndex
CREATE INDEX "staff_attendance_date_idx" ON "staff_attendance"("date");

-- CreateIndex
CREATE INDEX "user_role_status_idx" ON "user"("role", "status");

