-- CHECK constraints from the redesign workbook.
-- Prisma cannot express these, so they are applied as raw SQL after
-- the generated migration. Several are stated in prose in the workbook
-- and are transcribed here as TODO rather than guessed at.

-- class_change_detail: CHECK (from_course_offering_id <> to_course_offering_id)
-- class_session: CHECK (start_time >= 0 AND start_time < 1440 AND end_time > start_time)
-- course_offering: CHECK (start_time >= 0 AND start_time < 1440 AND end_time > start_time)
-- driver_availability: CHECK (start_time >= 0 AND start_time < 1440 AND end_time > start_time)
-- expense_claim_detail: CHECK (amount > 0)
-- invoice: CHECK (total = subtotal - discount_amount + tax_amount)
-- invoice_schedule_line: CHECK (quantity > 0)
-- leave_request_detail: CHECK (date_to >= date_from)
-- message_reference: CHECK (num_nonnulls(approval_request_id, invoice_id, class_session_id, homework_id) = 1)
-- message_reference: CHECK (ref_kind matches whichever FK is set)
-- period: CHECK (ends_on > starts_on)
-- replacement_class_detail: CHECK (proposed_start_time >= 0 AND proposed_start_time < 1440 AND proposed_end_time > proposed_start_time)
-- route_change_detail: CHECK (num_nonnulls(current_route_id, requested_route_id) >= 1)
-- session_replacement_detail: CHECK (original_session_id <> substitute_session_id)
-- transport_route: CHECK (pickup_window_start >= 0 AND pickup_window_start < 1440 AND pickup_window_end > pickup_window_start)

-- Partial UNIQUE and INDEX constraints. Prisma has no syntax for a
-- WHERE clause on either, and emitting them without it would be
-- stricter than specified rather than looser.

CREATE INDEX IF NOT EXISTS user_recovery_code_user_id_index
  ON user_recovery_code (user_id) WHERE used_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS emergency_contact_user_id_unique
  ON emergency_contact (user_id) WHERE is_primary;
CREATE UNIQUE INDEX IF NOT EXISTS enrolment_student_id_course_offering_id_unique
  ON enrolment (student_id, course_offering_id) WHERE status = 'ACTIVE';
-- TODO trigger: quiz_submission (quiz_id, student_id) unique WHERE quiz.allow_retake = false
--   A partial index cannot read another table.
CREATE INDEX IF NOT EXISTS approval_request_status_due_by_index
  ON approval_request (status, due_by) WHERE status = 'PENDING';
CREATE INDEX IF NOT EXISTS attachment_deleted_at_index
  ON attachment (deleted_at) WHERE deleted_at IS NOT NULL AND purged_at IS NULL;
