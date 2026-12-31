-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ApprovalKind" AS ENUM ('CLASS_CHANGE', 'EXPENSE_CLAIM', 'LEAVE', 'MC_COVER_BID', 'REPLACEMENT_CLASS', 'ROUTE_CHANGE', 'SESSION_REPLACEMENT', 'SUBJECT_TEACHING', 'TEST_RESULT_REVIEW');

-- CreateEnum
CREATE TYPE "AttachmentOwner" AS ENUM ('APPROVAL_REQUEST', 'APP_REPORT', 'CLASS_POST', 'COMMENT', 'COURSE_OFFERING', 'HOMEWORK', 'HOMEWORK_SUBMISSION', 'MESSAGE', 'TEST_RESULT');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('ABSENT', 'EXCUSED', 'LATE', 'PRESENT');

-- CreateEnum
CREATE TYPE "CommentOwner" AS ENUM ('CLASS_POST', 'HOMEWORK', 'HOMEWORK_SUBMISSION', 'QUIZ_SUBMISSION', 'TEST_RESULT');

-- CreateEnum
CREATE TYPE "ConversationKind" AS ENUM ('ADMIN_SUPPORT', 'CLASS_GROUP', 'CUSTOM', 'PARENT_TUTOR', 'TUTOR_TUTOR');

-- CreateEnum
CREATE TYPE "ConversationRole" AS ENUM ('ADMIN', 'DRIVER', 'PARENT', 'STUDENT', 'TUTOR');

-- CreateEnum
CREATE TYPE "DayPart" AS ENUM ('AM', 'FULL', 'PM');

-- CreateEnum
CREATE TYPE "EnrolmentStatus" AS ENUM ('ACTIVE', 'DROPPED', 'INVITED');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('CANCELLED', 'OVERDUE', 'PAID', 'PARTIAL', 'UNPAID');

-- CreateEnum
CREATE TYPE "LiveQuizSessionStatus" AS ENUM ('ENDED', 'LEADERBOARD', 'LOBBY', 'QUESTION', 'REVEAL', 'TRANSITION');

-- CreateEnum
CREATE TYPE "MessageRefKind" AS ENUM ('APPROVAL_REQUEST', 'CLASS_SESSION', 'HOMEWORK', 'INVOICE');

-- CreateEnum
CREATE TYPE "NotifyLevel" AS ENUM ('ALL', 'MENTIONS', 'NONE');

-- CreateEnum
CREATE TYPE "PayrollComponentKind" AS ENUM ('DEDUCTION', 'EARNING', 'REIMBURSEMENT', 'STATUTORY');

-- CreateEnum
CREATE TYPE "PayslipStatus" AS ENUM ('PAID', 'UNPAID');

-- CreateEnum
CREATE TYPE "PeriodKind" AS ENUM ('ACADEMIC_YEAR', 'MONTH', 'TERM');

-- CreateEnum
CREATE TYPE "PickupDropType" AS ENUM ('DROP', 'NO_SHOW', 'PICKUP');

-- CreateEnum
CREATE TYPE "PinOwner" AS ENUM ('ANNOUNCEMENT', 'CLASS_POST', 'MESSAGE');

-- CreateEnum
CREATE TYPE "ReactionOwner" AS ENUM ('CLASS_POST', 'COMMENT', 'MESSAGE');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'RESOLVED', 'TRIAGED', 'WONTFIX');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('APPROVED', 'PENDING', 'REJECTED');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('ACTIVE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'DRIVER', 'PARENT', 'STUDENT', 'SYSTEM_ADMIN', 'TUTOR');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('CANCELLED', 'COMPLETED', 'SCHEDULED');

-- CreateEnum
CREATE TYPE "SettingValueType" AS ENUM ('BOOLEAN', 'DECIMAL', 'INT', 'JSON', 'STRING');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('DRAFT', 'SUBMITTED');

-- CreateEnum
CREATE TYPE "TestResultSource" AS ENUM ('CENTER', 'SCHOOL');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'PENDING', 'SUSPENDED');

-- CreateTable
CREATE TABLE "announcement" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3),
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "posted_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "tone_id" UUID,

    CONSTRAINT "announcement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcement_audience_link" (
    "id" UUID NOT NULL,
    "announcement_id" UUID NOT NULL,
    "audience_id" UUID NOT NULL,

    CONSTRAINT "announcement_audience_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcement_read" (
    "id" UUID NOT NULL,
    "announcement_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "read_at" TIMESTAMP(3),

    CONSTRAINT "announcement_read_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_report" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "Role" NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ReportStatus" NOT NULL,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "app_report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_request" (
    "id" UUID NOT NULL,
    "request_kind" "ApprovalKind" NOT NULL,
    "requester_id" UUID NOT NULL,
    "requester_role" "Role" NOT NULL,
    "on_behalf_of_user_id" UUID,
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_by" TIMESTAMP(3),
    "escalated_at" TIMESTAMP(3),
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMP(3),
    "review_note" TEXT,
    "auto_resolved" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "approval_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attachment" (
    "id" UUID NOT NULL,
    "owner_type" "AttachmentOwner" NOT NULL,
    "owner_id" UUID NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "url" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "size_bytes" BIGINT NOT NULL,
    "checksum_sha256" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "uploaded_by_id" UUID NOT NULL,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "purged_at" TIMESTAMP(3),

    CONSTRAINT "attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance" (
    "id" UUID NOT NULL,
    "class_session_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "check_in_at" TIMESTAMP(3),
    "minutes_late" INTEGER,
    "asked_question" BOOLEAN NOT NULL DEFAULT false,
    "answered_question" BOOLEAN NOT NULL DEFAULT false,
    "marked_by_id" UUID,
    "marked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,

    CONSTRAINT "attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audience" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audience_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "request_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claim_category" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "requires_receipt" BOOLEAN NOT NULL DEFAULT true,
    "max_amount" DECIMAL(65,30),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "claim_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claim_category_link" (
    "id" UUID NOT NULL,
    "approval_request_id" UUID NOT NULL,
    "claim_category_id" UUID NOT NULL,

    CONSTRAINT "claim_category_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "class_change_detail" (
    "approval_request_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "from_course_offering_id" UUID NOT NULL,
    "to_course_offering_id" UUID NOT NULL,

    CONSTRAINT "class_change_detail_pkey" PRIMARY KEY ("approval_request_id")
);

-- CreateTable
CREATE TABLE "class_post" (
    "id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "scheduled_at" TIMESTAMP(3),
    "is_draft" BOOLEAN NOT NULL DEFAULT false,
    "archived_at" TIMESTAMP(3),
    "auto_archive_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "edited_at" TIMESTAMP(3),

    CONSTRAINT "class_post_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "class_session" (
    "id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "session_date" TIMESTAMP(3) NOT NULL,
    "start_time" INTEGER NOT NULL,
    "end_time" INTEGER NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "cancellation_reason" TEXT,
    "tutor_checked_in_at" TIMESTAMP(3),
    "attendance_code" TEXT,
    "attendance_code_generated_at" TIMESTAMP(3),
    "replacement_for_session_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "room_id" UUID,
    "syllabus_topic_id" UUID,

    CONSTRAINT "class_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comment" (
    "id" UUID NOT NULL,
    "owner_type" "CommentOwner" NOT NULL,
    "owner_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "student_context_id" UUID,
    "parent_comment_id" UUID,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "edited_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "deleted_by_id" UUID,

    CONSTRAINT "comment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation" (
    "id" UUID NOT NULL,
    "kind" "ConversationKind" NOT NULL,
    "subject" TEXT,
    "student_context_id" UUID,
    "created_by_id" UUID NOT NULL,
    "last_message_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_participant" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "participant_role" "ConversationRole",
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMP(3),
    "muted_at" TIMESTAMP(3),
    "notify_level" "NotifyLevel" NOT NULL DEFAULT 'ALL',
    "last_read_message_id" UUID,
    "last_read_at" TIMESTAMP(3),

    CONSTRAINT "conversation_participant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_offering" (
    "id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "tutor_id" UUID NOT NULL,
    "name" TEXT,
    "day_of_week" INTEGER NOT NULL,
    "start_time" INTEGER NOT NULL,
    "end_time" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 15,
    "allow_self_check_in" BOOLEAN NOT NULL DEFAULT false,
    "show_classmates_to_students" BOOLEAN NOT NULL DEFAULT true,
    "exam_submission_enabled" BOOLEAN NOT NULL DEFAULT false,
    "exam_submission_title" TEXT NOT NULL,
    "fee_per_term" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "starts_on" TIMESTAMP(3),
    "ends_on" TIMESTAMP(3),
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "archived_at" TIMESTAMP(3),
    "archived_visible_to_students" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "room_id" UUID,

    CONSTRAINT "course_offering_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_availability" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "start_time" INTEGER NOT NULL,
    "end_time" INTEGER NOT NULL,

    CONSTRAINT "driver_availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_location_ping" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "accuracy_meters" DOUBLE PRECISION,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_location_ping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_profile" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "license_number" TEXT,
    "license_expiry" TIMESTAMP(3),
    "on_duty" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "driver_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_vehicle_assignment" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "assigned_from" TIMESTAMP(3) NOT NULL,
    "assigned_to" TIMESTAMP(3),
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_vehicle_assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emergency_contact" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address_line_1" TEXT,
    "address_line_2" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postcode" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "relationship_type_id" UUID,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "emergency_contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employment_profile" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "employment_type_id" UUID,
    "job_title" TEXT,
    "department" TEXT,
    "joined_on" TIMESTAMP(3),
    "ended_on" TIMESTAMP(3),
    "monthly_salary" DECIMAL(65,30),
    "hourly_rate" DECIMAL(65,30),
    "bank_beneficiary_name" TEXT,
    "bank_name" TEXT,
    "bank_account_number" TEXT,
    "epf_number" TEXT,
    "socso_number" TEXT,
    "tin_number" TEXT,
    "eis_applicable" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "employment_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employment_type" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "is_salaried" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employment_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enrolment" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "status" "EnrolmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "enrolled_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dropped_at" TIMESTAMP(3),
    "drop_reason" TEXT,
    "pending_drop_at" TIMESTAMP(3),
    "position" INTEGER NOT NULL DEFAULT 0,
    "period_id" UUID,

    CONSTRAINT "enrolment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_claim_detail" (
    "approval_request_id" UUID NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'MYR',
    "applied_period_id" UUID,
    "description" TEXT NOT NULL,

    CONSTRAINT "expense_claim_detail_pkey" PRIMARY KEY ("approval_request_id")
);

-- CreateTable
CREATE TABLE "gender" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gender_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grade_level" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grade_level_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "holiday" (
    "id" UUID NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "label" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "holiday_type_id" UUID NOT NULL,

    CONSTRAINT "holiday_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "holiday_type" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "holiday_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homework" (
    "id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "due_date" TIMESTAMP(3) NOT NULL,
    "allow_resubmit" BOOLEAN NOT NULL DEFAULT true,
    "post_at" TIMESTAMP(3),
    "closes_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "syllabus_topic_id" UUID,
    "max_score" INTEGER DEFAULT 100,

    CONSTRAINT "homework_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homework_submission" (
    "id" UUID NOT NULL,
    "homework_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'DRAFT',
    "submitted_at" TIMESTAMP(3),
    "note" TEXT,
    "score" INTEGER,
    "feedback" TEXT,
    "graded_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "max_score_snapshot" INTEGER NOT NULL,

    CONSTRAINT "homework_submission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homework_unsubmit_log" (
    "id" UUID NOT NULL,
    "homework_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "unsubmitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "homework_unsubmit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice" (
    "id" UUID NOT NULL,
    "invoice_number" TEXT NOT NULL,
    "student_id" UUID NOT NULL,
    "issued_on" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_date" TIMESTAMP(3) NOT NULL,
    "subtotal" DECIMAL(65,30) NOT NULL,
    "discount_amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "tax_rate" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "total" DECIMAL(65,30) NOT NULL,
    "currency" TEXT NOT NULL,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'UNPAID',
    "paid_at" TIMESTAMP(3),
    "auto_billed" BOOLEAN NOT NULL DEFAULT false,
    "last_reminded_at" TIMESTAMP(3),
    "reminder_count" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "charges_snapshot" JSONB,
    "period_id" UUID NOT NULL,

    CONSTRAINT "invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_line" (
    "id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "course_offering_id" UUID,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_amount" DECIMAL(65,30) NOT NULL,
    "line_total" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "invoice_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_reminder_log" (
    "id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "reminded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "logged_by_id" UUID,

    CONSTRAINT "invoice_reminder_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_schedule" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "months_remaining" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_billed_period_id" UUID,

    CONSTRAINT "invoice_schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_schedule_line" (
    "id" UUID NOT NULL,
    "invoice_schedule_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "course_offering_id" UUID,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_amount" DECIMAL(65,30) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "invoice_schedule_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_balance" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "leave_type_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "entitled" DECIMAL(65,30) NOT NULL,
    "used" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_balance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_request_detail" (
    "approval_request_id" UUID NOT NULL,
    "category_id" UUID,
    "leave_type_id" UUID,
    "date_from" TIMESTAMP(3) NOT NULL,
    "date_to" TIMESTAMP(3) NOT NULL,
    "day_part" "DayPart" NOT NULL DEFAULT 'FULL',
    "days_deducted" DECIMAL(65,30),
    "on_behalf_of_student_id" UUID,

    CONSTRAINT "leave_request_detail_pkey" PRIMARY KEY ("approval_request_id")
);

-- CreateTable
CREATE TABLE "leave_type" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "default_days" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "is_paid" BOOLEAN NOT NULL DEFAULT true,
    "allows_backdating" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "leave_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "live_quiz" (
    "id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "questions" JSONB NOT NULL,
    "default_time_limit_seconds" INTEGER NOT NULL DEFAULT 20,
    "default_points" INTEGER NOT NULL DEFAULT 1000,
    "total_marks" INTEGER,
    "quiz_time_limit_minutes" INTEGER,
    "auto_advance" BOOLEAN NOT NULL DEFAULT true,
    "randomize_questions" BOOLEAN NOT NULL DEFAULT false,
    "randomize_options" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "live_quiz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "live_quiz_answer" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "participant_id" UUID NOT NULL,
    "question_index" INTEGER NOT NULL,
    "selected_index" INTEGER,
    "selected_indexes" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "correct" BOOLEAN NOT NULL,
    "points_awarded" INTEGER NOT NULL,
    "answered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "live_quiz_answer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "live_quiz_participant" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "total_score" INTEGER NOT NULL DEFAULT 0,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "live_quiz_participant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "live_quiz_session" (
    "id" UUID NOT NULL,
    "live_quiz_id" UUID NOT NULL,
    "hosted_by_id" UUID NOT NULL,
    "status" "LiveQuizSessionStatus" NOT NULL DEFAULT 'LOBBY',
    "current_question_index" INTEGER NOT NULL DEFAULT 0,
    "question_started_at" TIMESTAMP(3),
    "phase_started_at" TIMESTAMP(3),
    "started_at" TIMESTAMP(3),
    "ended_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "live_quiz_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mc_category" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mc_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mc_cover" (
    "id" UUID NOT NULL,
    "class_session_id" UUID NOT NULL,
    "cover_tutor_id" UUID,
    "assigned_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leave_request_id" UUID NOT NULL,
    "assigned_by_id" UUID,

    CONSTRAINT "mc_cover_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mc_cover_bid_detail" (
    "approval_request_id" UUID NOT NULL,
    "cover_id" UUID NOT NULL,
    "tutor_id" UUID NOT NULL,
    "note" TEXT,

    CONSTRAINT "mc_cover_bid_detail_pkey" PRIMARY KEY ("approval_request_id")
);

-- CreateTable
CREATE TABLE "message" (
    "id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "edited_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "conversation_id" UUID NOT NULL,
    "reply_to_message_id" UUID,
    "deleted_by_id" UUID,

    CONSTRAINT "message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_reference" (
    "id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "ref_kind" "MessageRefKind" NOT NULL,
    "approval_request_id" UUID,
    "invoice_id" UUID,
    "class_session_id" UUID,
    "homework_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_reference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "page" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT,
    "subtitle" TEXT,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "updated_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "page_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "page_block" (
    "id" UUID NOT NULL,
    "page_id" UUID NOT NULL,
    "heading" TEXT,
    "body" TEXT,
    "tone_id" UUID,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "page_block_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parent_profile" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "occupation" TEXT,
    "employer" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "parent_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parent_student_link" (
    "id" UUID NOT NULL,
    "parent_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "relationship_type_id" UUID NOT NULL,
    "is_emergency_contact" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parent_student_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment" (
    "id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "payment_method_id" UUID NOT NULL,
    "reference" TEXT,
    "received_on" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "recorded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_method" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_method_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_component" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" "PayrollComponentKind" NOT NULL,
    "is_employer_contribution" BOOLEAN NOT NULL DEFAULT false,
    "is_taxable" BOOLEAN NOT NULL DEFAULT true,
    "affects_epf" BOOLEAN NOT NULL DEFAULT true,
    "effective_from" TIMESTAMP(3),
    "effective_to" TIMESTAMP(3),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payroll_component_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payslip" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "Role" NOT NULL,
    "net_pay" DECIMAL(65,30) NOT NULL,
    "status" "PayslipStatus" NOT NULL DEFAULT 'UNPAID',
    "paid_at" TIMESTAMP(3),
    "reference" TEXT,
    "generated_at" TIMESTAMP(3),
    "generated_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "period_id" UUID NOT NULL,
    "gross_pay" DECIMAL(65,30) NOT NULL,
    "employer_cost" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "payslip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payslip_line" (
    "id" UUID NOT NULL,
    "payslip_id" UUID NOT NULL,
    "component_id" UUID NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "note" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "payslip_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "period" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "kind" "PeriodKind" NOT NULL,
    "label" TEXT NOT NULL,
    "parent_period_id" UUID,
    "starts_on" TIMESTAMP(3) NOT NULL,
    "ends_on" TIMESTAMP(3) NOT NULL,
    "is_closed" BOOLEAN NOT NULL DEFAULT false,
    "closed_at" TIMESTAMP(3),
    "closed_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "period_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "person_medical_profile" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "medical_notes" TEXT,
    "allergies" TEXT,
    "blood_type" TEXT,
    "insurance_company_name" TEXT,
    "insurance_policy_number" TEXT,
    "hospital_phone" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "person_medical_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pickup_drop_log" (
    "id" UUID NOT NULL,
    "reservation_id" UUID NOT NULL,
    "type" "PickupDropType" NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "marked_by_id" UUID NOT NULL,

    CONSTRAINT "pickup_drop_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pin" (
    "id" UUID NOT NULL,
    "owner_type" "PinOwner" NOT NULL,
    "owner_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "pinned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz" (
    "id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "questions" JSONB NOT NULL,
    "due_date" TIMESTAMP(3),
    "duration_minutes" INTEGER,
    "post_at" TIMESTAMP(3),
    "closes_at" TIMESTAMP(3),
    "show_results_to_student" BOOLEAN NOT NULL DEFAULT true,
    "show_ranking_to_student" BOOLEAN NOT NULL DEFAULT false,
    "allow_retake" BOOLEAN NOT NULL DEFAULT false,
    "randomize_questions" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_submission" (
    "id" UUID NOT NULL,
    "quiz_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "answers" JSONB NOT NULL,
    "question_timings" JSONB,
    "score" INTEGER,
    "max_score" INTEGER NOT NULL,
    "feedback" TEXT,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "graded_at" TIMESTAMP(3),
    "max_score_snapshot" INTEGER NOT NULL,

    CONSTRAINT "quiz_submission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reaction" (
    "id" UUID NOT NULL,
    "owner_type" "ReactionOwner" NOT NULL,
    "owner_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "emoji" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "relationship_type" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "relationship_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "replacement_class_detail" (
    "approval_request_id" UUID NOT NULL,
    "original_session_id" UUID NOT NULL,
    "proposed_date" TIMESTAMP(3) NOT NULL,
    "proposed_start_time" INTEGER NOT NULL,
    "proposed_end_time" INTEGER NOT NULL,
    "proposed_room_id" UUID,

    CONSTRAINT "replacement_class_detail_pkey" PRIMARY KEY ("approval_request_id")
);

-- CreateTable
CREATE TABLE "room" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "code" TEXT,
    "building" TEXT,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "room_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "route_change_detail" (
    "approval_request_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "current_route_id" UUID,
    "requested_route_id" UUID,

    CONSTRAINT "route_change_detail_pkey" PRIMARY KEY ("approval_request_id")
);

-- CreateTable
CREATE TABLE "session_replacement_detail" (
    "approval_request_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "original_session_id" UUID NOT NULL,
    "substitute_session_id" UUID NOT NULL,

    CONSTRAINT "session_replacement_detail_pkey" PRIMARY KEY ("approval_request_id")
);

-- CreateTable
CREATE TABLE "staff_attendance" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "clock_in_at" TIMESTAMP(3),
    "clock_out_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "period_id" UUID,

    CONSTRAINT "staff_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profile" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "grade_level_id" UUID NOT NULL,
    "school" TEXT,
    "previous_school" TEXT,
    "enrolled_on" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "student_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subject" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "grade_level_id" UUID NOT NULL,
    "description" TEXT,
    "fee_per_term" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "subject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subject_teaching_detail" (
    "approval_request_id" UUID NOT NULL,
    "tutor_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,

    CONSTRAINT "subject_teaching_detail_pkey" PRIMARY KEY ("approval_request_id")
);

-- CreateTable
CREATE TABLE "syllabus_topic" (
    "id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "code" TEXT,
    "title" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "syllabus_topic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "label" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "value_type" "SettingValueType" NOT NULL,
    "updated_by_id" UUID,

    CONSTRAINT "system_setting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "system_setting_audit" (
    "id" UUID NOT NULL,
    "setting_key" TEXT NOT NULL,
    "old_value" TEXT,
    "new_value" TEXT,
    "changed_by_id" UUID NOT NULL,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,

    CONSTRAINT "system_setting_audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_result" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "test_name" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "max_score" INTEGER NOT NULL,
    "remarks" TEXT,
    "test_date" TIMESTAMP(3) NOT NULL,
    "source" "TestResultSource" NOT NULL DEFAULT 'CENTER',
    "recorded_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approval_request_id" UUID,

    CONSTRAINT "test_result_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tone" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "css_class" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_reservation" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "route_id" UUID NOT NULL,
    "pickup_address" TEXT NOT NULL,
    "pickup_time" INTEGER NOT NULL,
    "dropoff_address" TEXT,
    "notes" TEXT,
    "status" "ReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transport_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_route" (
    "id" UUID NOT NULL,
    "driver_id" UUID,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "areas_served" TEXT NOT NULL,
    "monthly_fee" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "pickup_window_start" INTEGER,
    "pickup_window_end" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transport_route_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tutor_profile" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "bio" TEXT,
    "specialty" TEXT,
    "qualification" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "tutor_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tutor_student_note" (
    "id" UUID NOT NULL,
    "tutor_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "note_for_student" TEXT,
    "note_for_parent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tutor_student_note_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tutor_subject" (
    "id" UUID NOT NULL,
    "tutor_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tutor_subject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "ic_number" TEXT,
    "date_of_birth" TIMESTAMP(3),
    "gender_id" UUID,
    "address_line1" TEXT,
    "address_line2" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postcode" TEXT,
    "country" TEXT,
    "avatar_url" TEXT,
    "status" "UserStatus" NOT NULL DEFAULT 'PENDING',
    "email_verified_at" TIMESTAMP(3),
    "last_login_at" TIMESTAMP(3),
    "must_change_password" BOOLEAN NOT NULL DEFAULT false,
    "totp_secret" TEXT,
    "totp_enabled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_preference" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "sidebar_order" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "locale" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kuala_Lumpur',
    "theme" TEXT,
    "notification_prefs" JSONB,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_preference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_recovery_code" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "used_at" TIMESTAMP(3),
    "used_ip" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_recovery_code_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle" (
    "id" UUID NOT NULL,
    "plate" TEXT NOT NULL,
    "make" TEXT,
    "model" TEXT,
    "seats" INTEGER NOT NULL DEFAULT 12,
    "year" INTEGER,
    "road_tax_expiry" TIMESTAMP(3),
    "insurance_expiry" TIMESTAMP(3),
    "inspection_due" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_attempt" (
    "id" UUID NOT NULL,
    "identifier" TEXT NOT NULL,
    "attempted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_attempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "error_log" (
    "id" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "path" TEXT,
    "source" TEXT NOT NULL,
    "userId" UUID,
    "user_email" TEXT,
    "user_role" "Role",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "error_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sql_terminal_query" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "user_email" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL,
    "error" TEXT,
    "row_count" INTEGER,
    "duration_ms" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sql_terminal_query_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "announcement_is_pinned_created_at_idx" ON "announcement"("is_pinned", "created_at" DESC);

-- CreateIndex
CREATE INDEX "announcement_posted_by_id_idx" ON "announcement"("posted_by_id");

-- CreateIndex
CREATE INDEX "announcement_tone_id_idx" ON "announcement"("tone_id");

-- CreateIndex
CREATE INDEX "announcement_audience_link_audience_id_idx" ON "announcement_audience_link"("audience_id");

-- CreateIndex
CREATE UNIQUE INDEX "announcement_audience_link_announcement_id_audience_id_key" ON "announcement_audience_link"("announcement_id", "audience_id");

-- CreateIndex
CREATE INDEX "announcement_read_user_id_idx" ON "announcement_read"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "announcement_read_announcement_id_user_id_key" ON "announcement_read"("announcement_id", "user_id");

-- CreateIndex
CREATE INDEX "app_report_status_created_at_idx" ON "app_report"("status", "created_at");

-- CreateIndex
CREATE INDEX "app_report_user_id_idx" ON "app_report"("user_id");

-- CreateIndex
CREATE INDEX "approval_request_status_request_kind_submitted_at_idx" ON "approval_request"("status", "request_kind", "submitted_at");

-- CreateIndex
CREATE INDEX "approval_request_requester_id_status_idx" ON "approval_request"("requester_id", "status");

-- CreateIndex
CREATE INDEX "approval_request_reviewed_by_id_reviewed_at_idx" ON "approval_request"("reviewed_by_id", "reviewed_at");

-- CreateIndex
CREATE INDEX "approval_request_on_behalf_of_user_id_idx" ON "approval_request"("on_behalf_of_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "attachment_storage_key_key" ON "attachment"("storage_key");

-- CreateIndex
CREATE INDEX "attachment_owner_type_owner_id_sort_order_idx" ON "attachment"("owner_type", "owner_id", "sort_order");

-- CreateIndex
CREATE INDEX "attachment_uploaded_at_idx" ON "attachment"("uploaded_at");

-- CreateIndex
CREATE INDEX "attachment_uploaded_by_id_idx" ON "attachment"("uploaded_by_id");

-- CreateIndex
CREATE INDEX "attendance_student_id_marked_at_idx" ON "attendance"("student_id", "marked_at");

-- CreateIndex
CREATE INDEX "attendance_marked_by_id_idx" ON "attendance"("marked_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_class_session_id_student_id_key" ON "attendance"("class_session_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "audience_code_key" ON "audience"("code");

-- CreateIndex
CREATE INDEX "audit_log_entity_type_entity_id_created_at_idx" ON "audit_log"("entity_type", "entity_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_log_actor_id_created_at_idx" ON "audit_log"("actor_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "claim_category_code_key" ON "claim_category"("code");

-- CreateIndex
CREATE INDEX "claim_category_link_claim_category_id_idx" ON "claim_category_link"("claim_category_id");

-- CreateIndex
CREATE UNIQUE INDEX "claim_category_link_approval_request_id_claim_category_id_key" ON "claim_category_link"("approval_request_id", "claim_category_id");

-- CreateIndex
CREATE INDEX "class_change_detail_from_course_offering_id_idx" ON "class_change_detail"("from_course_offering_id");

-- CreateIndex
CREATE INDEX "class_change_detail_student_id_idx" ON "class_change_detail"("student_id");

-- CreateIndex
CREATE INDEX "class_change_detail_to_course_offering_id_idx" ON "class_change_detail"("to_course_offering_id");

-- CreateIndex
CREATE INDEX "class_post_course_offering_id_pinned_created_at_idx" ON "class_post"("course_offering_id", "pinned", "created_at" DESC);

-- CreateIndex
CREATE INDEX "class_post_author_id_idx" ON "class_post"("author_id");

-- CreateIndex
CREATE UNIQUE INDEX "class_session_replacement_for_session_id_key" ON "class_session"("replacement_for_session_id");

-- CreateIndex
CREATE INDEX "class_session_course_offering_id_idx" ON "class_session"("course_offering_id");

-- CreateIndex
CREATE INDEX "class_session_room_id_idx" ON "class_session"("room_id");

-- CreateIndex
CREATE INDEX "class_session_syllabus_topic_id_idx" ON "class_session"("syllabus_topic_id");

-- CreateIndex
CREATE INDEX "comment_owner_type_owner_id_created_at_idx" ON "comment"("owner_type", "owner_id", "created_at");

-- CreateIndex
CREATE INDEX "comment_author_id_idx" ON "comment"("author_id");

-- CreateIndex
CREATE INDEX "comment_parent_comment_id_idx" ON "comment"("parent_comment_id");

-- CreateIndex
CREATE INDEX "comment_deleted_by_id_idx" ON "comment"("deleted_by_id");

-- CreateIndex
CREATE INDEX "comment_student_context_id_idx" ON "comment"("student_context_id");

-- CreateIndex
CREATE INDEX "conversation_kind_last_message_at_idx" ON "conversation"("kind", "last_message_at" DESC);

-- CreateIndex
CREATE INDEX "conversation_student_context_id_idx" ON "conversation"("student_context_id");

-- CreateIndex
CREATE INDEX "conversation_created_by_id_idx" ON "conversation"("created_by_id");

-- CreateIndex
CREATE INDEX "conversation_participant_user_id_conversation_id_idx" ON "conversation_participant"("user_id", "conversation_id");

-- CreateIndex
CREATE INDEX "conversation_participant_last_read_message_id_idx" ON "conversation_participant"("last_read_message_id");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_participant_conversation_id_user_id_key" ON "conversation_participant"("conversation_id", "user_id");

-- CreateIndex
CREATE INDEX "course_offering_subject_id_tutor_id_idx" ON "course_offering"("subject_id", "tutor_id");

-- CreateIndex
CREATE INDEX "course_offering_created_by_id_idx" ON "course_offering"("created_by_id");

-- CreateIndex
CREATE INDEX "course_offering_room_id_idx" ON "course_offering"("room_id");

-- CreateIndex
CREATE INDEX "course_offering_tutor_id_idx" ON "course_offering"("tutor_id");

-- CreateIndex
CREATE UNIQUE INDEX "driver_availability_driver_id_day_of_week_start_time_key" ON "driver_availability"("driver_id", "day_of_week", "start_time");

-- CreateIndex
CREATE INDEX "driver_location_ping_driver_id_recorded_at_idx" ON "driver_location_ping"("driver_id", "recorded_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "driver_profile_user_id_key" ON "driver_profile"("user_id");

-- CreateIndex
CREATE INDEX "driver_vehicle_assignment_driver_id_assigned_from_idx" ON "driver_vehicle_assignment"("driver_id", "assigned_from" DESC);

-- CreateIndex
CREATE INDEX "driver_vehicle_assignment_vehicle_id_idx" ON "driver_vehicle_assignment"("vehicle_id");

-- CreateIndex
CREATE INDEX "emergency_contact_relationship_type_id_idx" ON "emergency_contact"("relationship_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "employment_profile_user_id_key" ON "employment_profile"("user_id");

-- CreateIndex
CREATE INDEX "employment_profile_employment_type_id_idx" ON "employment_profile"("employment_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "employment_type_code_key" ON "employment_type"("code");

-- CreateIndex
CREATE INDEX "enrolment_course_offering_id_idx" ON "enrolment"("course_offering_id");

-- CreateIndex
CREATE INDEX "enrolment_period_id_idx" ON "enrolment"("period_id");

-- CreateIndex
CREATE INDEX "expense_claim_detail_applied_period_id_idx" ON "expense_claim_detail"("applied_period_id");

-- CreateIndex
CREATE UNIQUE INDEX "gender_code_key" ON "gender"("code");

-- CreateIndex
CREATE UNIQUE INDEX "grade_level_code_key" ON "grade_level"("code");

-- CreateIndex
CREATE UNIQUE INDEX "holiday_date_key" ON "holiday"("date");

-- CreateIndex
CREATE INDEX "holiday_holiday_type_id_idx" ON "holiday"("holiday_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "holiday_type_code_key" ON "holiday_type"("code");

-- CreateIndex
CREATE INDEX "homework_course_offering_id_due_date_idx" ON "homework"("course_offering_id", "due_date");

-- CreateIndex
CREATE INDEX "homework_syllabus_topic_id_idx" ON "homework"("syllabus_topic_id");

-- CreateIndex
CREATE INDEX "homework_submission_student_id_idx" ON "homework_submission"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "homework_submission_homework_id_student_id_key" ON "homework_submission"("homework_id", "student_id");

-- CreateIndex
CREATE INDEX "homework_unsubmit_log_homework_id_student_id_idx" ON "homework_unsubmit_log"("homework_id", "student_id");

-- CreateIndex
CREATE INDEX "homework_unsubmit_log_student_id_idx" ON "homework_unsubmit_log"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_invoice_number_key" ON "invoice"("invoice_number");

-- CreateIndex
CREATE INDEX "invoice_student_id_period_id_idx" ON "invoice"("student_id", "period_id");

-- CreateIndex
CREATE INDEX "invoice_created_by_id_idx" ON "invoice"("created_by_id");

-- CreateIndex
CREATE INDEX "invoice_period_id_idx" ON "invoice"("period_id");

-- CreateIndex
CREATE INDEX "invoice_line_invoice_id_idx" ON "invoice_line"("invoice_id");

-- CreateIndex
CREATE INDEX "invoice_line_course_offering_id_idx" ON "invoice_line"("course_offering_id");

-- CreateIndex
CREATE INDEX "invoice_reminder_log_invoice_id_reminded_at_idx" ON "invoice_reminder_log"("invoice_id", "reminded_at");

-- CreateIndex
CREATE INDEX "invoice_reminder_log_logged_by_id_idx" ON "invoice_reminder_log"("logged_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_schedule_student_id_key" ON "invoice_schedule"("student_id");

-- CreateIndex
CREATE INDEX "invoice_schedule_created_by_id_idx" ON "invoice_schedule"("created_by_id");

-- CreateIndex
CREATE INDEX "invoice_schedule_last_billed_period_id_idx" ON "invoice_schedule"("last_billed_period_id");

-- CreateIndex
CREATE INDEX "invoice_schedule_line_invoice_schedule_id_idx" ON "invoice_schedule_line"("invoice_schedule_id");

-- CreateIndex
CREATE INDEX "invoice_schedule_line_course_offering_id_idx" ON "invoice_schedule_line"("course_offering_id");

-- CreateIndex
CREATE INDEX "leave_balance_leave_type_id_idx" ON "leave_balance"("leave_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "leave_balance_user_id_leave_type_id_year_key" ON "leave_balance"("user_id", "leave_type_id", "year");

-- CreateIndex
CREATE INDEX "leave_request_detail_date_from_date_to_idx" ON "leave_request_detail"("date_from", "date_to");

-- CreateIndex
CREATE INDEX "leave_request_detail_category_id_idx" ON "leave_request_detail"("category_id");

-- CreateIndex
CREATE INDEX "leave_request_detail_leave_type_id_idx" ON "leave_request_detail"("leave_type_id");

-- CreateIndex
CREATE INDEX "leave_request_detail_on_behalf_of_student_id_idx" ON "leave_request_detail"("on_behalf_of_student_id");

-- CreateIndex
CREATE UNIQUE INDEX "leave_type_code_key" ON "leave_type"("code");

-- CreateIndex
CREATE INDEX "live_quiz_course_offering_id_idx" ON "live_quiz"("course_offering_id");

-- CreateIndex
CREATE INDEX "live_quiz_answer_session_id_idx" ON "live_quiz_answer"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "live_quiz_answer_participant_id_question_index_key" ON "live_quiz_answer"("participant_id", "question_index");

-- CreateIndex
CREATE INDEX "live_quiz_participant_student_id_idx" ON "live_quiz_participant"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "live_quiz_participant_session_id_student_id_key" ON "live_quiz_participant"("session_id", "student_id");

-- CreateIndex
CREATE INDEX "live_quiz_session_live_quiz_id_status_idx" ON "live_quiz_session"("live_quiz_id", "status");

-- CreateIndex
CREATE INDEX "live_quiz_session_hosted_by_id_idx" ON "live_quiz_session"("hosted_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "mc_category_code_key" ON "mc_category"("code");

-- CreateIndex
CREATE INDEX "mc_cover_assigned_by_id_idx" ON "mc_cover"("assigned_by_id");

-- CreateIndex
CREATE INDEX "mc_cover_class_session_id_idx" ON "mc_cover"("class_session_id");

-- CreateIndex
CREATE INDEX "mc_cover_cover_tutor_id_idx" ON "mc_cover"("cover_tutor_id");

-- CreateIndex
CREATE UNIQUE INDEX "mc_cover_leave_request_id_class_session_id_key" ON "mc_cover"("leave_request_id", "class_session_id");

-- CreateIndex
CREATE INDEX "mc_cover_bid_detail_tutor_id_idx" ON "mc_cover_bid_detail"("tutor_id");

-- CreateIndex
CREATE UNIQUE INDEX "mc_cover_bid_detail_cover_id_tutor_id_key" ON "mc_cover_bid_detail"("cover_id", "tutor_id");

-- CreateIndex
CREATE INDEX "message_conversation_id_created_at_idx" ON "message"("conversation_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "message_deleted_by_id_idx" ON "message"("deleted_by_id");

-- CreateIndex
CREATE INDEX "message_reply_to_message_id_idx" ON "message"("reply_to_message_id");

-- CreateIndex
CREATE INDEX "message_sender_id_idx" ON "message"("sender_id");

-- CreateIndex
CREATE INDEX "message_reference_message_id_idx" ON "message_reference"("message_id");

-- CreateIndex
CREATE INDEX "message_reference_approval_request_id_idx" ON "message_reference"("approval_request_id");

-- CreateIndex
CREATE INDEX "message_reference_class_session_id_idx" ON "message_reference"("class_session_id");

-- CreateIndex
CREATE INDEX "message_reference_homework_id_idx" ON "message_reference"("homework_id");

-- CreateIndex
CREATE INDEX "message_reference_invoice_id_idx" ON "message_reference"("invoice_id");

-- CreateIndex
CREATE UNIQUE INDEX "page_key_key" ON "page"("key");

-- CreateIndex
CREATE INDEX "page_updated_by_id_idx" ON "page"("updated_by_id");

-- CreateIndex
CREATE INDEX "page_block_page_id_sort_order_idx" ON "page_block"("page_id", "sort_order");

-- CreateIndex
CREATE INDEX "page_block_created_by_id_idx" ON "page_block"("created_by_id");

-- CreateIndex
CREATE INDEX "page_block_tone_id_idx" ON "page_block"("tone_id");

-- CreateIndex
CREATE UNIQUE INDEX "parent_profile_user_id_key" ON "parent_profile"("user_id");

-- CreateIndex
CREATE INDEX "parent_student_link_relationship_type_id_idx" ON "parent_student_link"("relationship_type_id");

-- CreateIndex
CREATE INDEX "parent_student_link_student_id_idx" ON "parent_student_link"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "parent_student_link_parent_id_student_id_key" ON "parent_student_link"("parent_id", "student_id");

-- CreateIndex
CREATE INDEX "payment_invoice_id_idx" ON "payment"("invoice_id");

-- CreateIndex
CREATE INDEX "payment_received_on_idx" ON "payment"("received_on");

-- CreateIndex
CREATE INDEX "payment_payment_method_id_idx" ON "payment"("payment_method_id");

-- CreateIndex
CREATE INDEX "payment_recorded_by_id_idx" ON "payment"("recorded_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_method_code_key" ON "payment_method"("code");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_component_code_key" ON "payroll_component"("code");

-- CreateIndex
CREATE UNIQUE INDEX "payslip_reference_key" ON "payslip"("reference");

-- CreateIndex
CREATE INDEX "payslip_generated_by_id_idx" ON "payslip"("generated_by_id");

-- CreateIndex
CREATE INDEX "payslip_period_id_idx" ON "payslip"("period_id");

-- CreateIndex
CREATE UNIQUE INDEX "payslip_user_id_period_id_key" ON "payslip"("user_id", "period_id");

-- CreateIndex
CREATE INDEX "payslip_line_component_id_idx" ON "payslip_line"("component_id");

-- CreateIndex
CREATE UNIQUE INDEX "payslip_line_payslip_id_component_id_key" ON "payslip_line"("payslip_id", "component_id");

-- CreateIndex
CREATE UNIQUE INDEX "period_code_key" ON "period"("code");

-- CreateIndex
CREATE INDEX "period_closed_by_id_idx" ON "period"("closed_by_id");

-- CreateIndex
CREATE INDEX "period_parent_period_id_idx" ON "period"("parent_period_id");

-- CreateIndex
CREATE UNIQUE INDEX "period_kind_starts_on_key" ON "period"("kind", "starts_on");

-- CreateIndex
CREATE UNIQUE INDEX "person_medical_profile_user_id_key" ON "person_medical_profile"("user_id");

-- CreateIndex
CREATE INDEX "pickup_drop_log_reservation_id_occurred_at_idx" ON "pickup_drop_log"("reservation_id", "occurred_at");

-- CreateIndex
CREATE INDEX "pickup_drop_log_marked_by_id_idx" ON "pickup_drop_log"("marked_by_id");

-- CreateIndex
CREATE INDEX "pin_user_id_pinned_at_idx" ON "pin"("user_id", "pinned_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "pin_owner_type_owner_id_user_id_key" ON "pin"("owner_type", "owner_id", "user_id");

-- CreateIndex
CREATE INDEX "quiz_course_offering_id_idx" ON "quiz"("course_offering_id");

-- CreateIndex
CREATE INDEX "quiz_submission_quiz_id_idx" ON "quiz_submission"("quiz_id");

-- CreateIndex
CREATE INDEX "quiz_submission_student_id_idx" ON "quiz_submission"("student_id");

-- CreateIndex
CREATE INDEX "reaction_owner_type_owner_id_idx" ON "reaction"("owner_type", "owner_id");

-- CreateIndex
CREATE INDEX "reaction_user_id_idx" ON "reaction"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "reaction_owner_type_owner_id_user_id_emoji_key" ON "reaction"("owner_type", "owner_id", "user_id", "emoji");

-- CreateIndex
CREATE UNIQUE INDEX "relationship_type_code_key" ON "relationship_type"("code");

-- CreateIndex
CREATE INDEX "replacement_class_detail_original_session_id_idx" ON "replacement_class_detail"("original_session_id");

-- CreateIndex
CREATE INDEX "replacement_class_detail_proposed_room_id_idx" ON "replacement_class_detail"("proposed_room_id");

-- CreateIndex
CREATE UNIQUE INDEX "room_name_key" ON "room"("name");

-- CreateIndex
CREATE UNIQUE INDEX "room_code_key" ON "room"("code");

-- CreateIndex
CREATE INDEX "route_change_detail_current_route_id_idx" ON "route_change_detail"("current_route_id");

-- CreateIndex
CREATE INDEX "route_change_detail_driver_id_idx" ON "route_change_detail"("driver_id");

-- CreateIndex
CREATE INDEX "route_change_detail_requested_route_id_idx" ON "route_change_detail"("requested_route_id");

-- CreateIndex
CREATE INDEX "session_replacement_detail_original_session_id_idx" ON "session_replacement_detail"("original_session_id");

-- CreateIndex
CREATE INDEX "session_replacement_detail_student_id_idx" ON "session_replacement_detail"("student_id");

-- CreateIndex
CREATE INDEX "session_replacement_detail_substitute_session_id_idx" ON "session_replacement_detail"("substitute_session_id");

-- CreateIndex
CREATE INDEX "staff_attendance_period_id_idx" ON "staff_attendance"("period_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_attendance_user_id_date_key" ON "staff_attendance"("user_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "student_profile_user_id_key" ON "student_profile"("user_id");

-- CreateIndex
CREATE INDEX "student_profile_grade_level_id_idx" ON "student_profile"("grade_level_id");

-- CreateIndex
CREATE UNIQUE INDEX "subject_code_key" ON "subject"("code");

-- CreateIndex
CREATE INDEX "subject_grade_level_id_idx" ON "subject"("grade_level_id");

-- CreateIndex
CREATE INDEX "subject_teaching_detail_subject_id_idx" ON "subject_teaching_detail"("subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "subject_teaching_detail_tutor_id_subject_id_key" ON "subject_teaching_detail"("tutor_id", "subject_id");

-- CreateIndex
CREATE INDEX "syllabus_topic_subject_id_sort_order_idx" ON "syllabus_topic"("subject_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "syllabus_topic_subject_id_code_key" ON "syllabus_topic"("subject_id", "code");

-- CreateIndex
CREATE INDEX "system_setting_updated_by_id_idx" ON "system_setting"("updated_by_id");

-- CreateIndex
CREATE INDEX "system_setting_audit_setting_key_changed_at_idx" ON "system_setting_audit"("setting_key", "changed_at" DESC);

-- CreateIndex
CREATE INDEX "system_setting_audit_changed_by_id_idx" ON "system_setting_audit"("changed_by_id");

-- CreateIndex
CREATE INDEX "test_result_student_id_test_date_idx" ON "test_result"("student_id", "test_date");

-- CreateIndex
CREATE INDEX "test_result_approval_request_id_idx" ON "test_result"("approval_request_id");

-- CreateIndex
CREATE INDEX "test_result_recorded_by_id_idx" ON "test_result"("recorded_by_id");

-- CreateIndex
CREATE INDEX "test_result_subject_id_idx" ON "test_result"("subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "tone_code_key" ON "tone"("code");

-- CreateIndex
CREATE INDEX "transport_reservation_route_id_status_idx" ON "transport_reservation"("route_id", "status");

-- CreateIndex
CREATE INDEX "transport_reservation_student_id_idx" ON "transport_reservation"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_name_key" ON "transport_route"("name");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_code_key" ON "transport_route"("code");

-- CreateIndex
CREATE INDEX "transport_route_driver_id_idx" ON "transport_route"("driver_id");

-- CreateIndex
CREATE UNIQUE INDEX "tutor_profile_user_id_key" ON "tutor_profile"("user_id");

-- CreateIndex
CREATE INDEX "tutor_student_note_student_id_idx" ON "tutor_student_note"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "tutor_student_note_tutor_id_student_id_key" ON "tutor_student_note"("tutor_id", "student_id");

-- CreateIndex
CREATE INDEX "tutor_subject_subject_id_idx" ON "tutor_subject"("subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "tutor_subject_tutor_id_subject_id_key" ON "tutor_subject"("tutor_id", "subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "user_ic_number_key" ON "user"("ic_number");

-- CreateIndex
CREATE INDEX "user_gender_id_idx" ON "user"("gender_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_preference_user_id_key" ON "user_preference"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_recovery_code_user_id_code_hash_key" ON "user_recovery_code"("user_id", "code_hash");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_plate_key" ON "vehicle"("plate");

-- CreateIndex
CREATE INDEX "vehicle_road_tax_expiry_idx" ON "vehicle"("road_tax_expiry");

-- CreateIndex
CREATE INDEX "vehicle_insurance_expiry_idx" ON "vehicle"("insurance_expiry");

-- CreateIndex
CREATE INDEX "login_attempt_identifier_attempted_at_idx" ON "login_attempt"("identifier", "attempted_at");

-- CreateIndex
CREATE INDEX "error_log_created_at_idx" ON "error_log"("created_at");

-- CreateIndex
CREATE INDEX "sql_terminal_query_created_at_idx" ON "sql_terminal_query"("created_at");

-- AddForeignKey
ALTER TABLE "announcement" ADD CONSTRAINT "announcement_posted_by_id_fkey" FOREIGN KEY ("posted_by_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement" ADD CONSTRAINT "announcement_tone_id_fkey" FOREIGN KEY ("tone_id") REFERENCES "tone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_audience_link" ADD CONSTRAINT "announcement_audience_link_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "announcement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_audience_link" ADD CONSTRAINT "announcement_audience_link_audience_id_fkey" FOREIGN KEY ("audience_id") REFERENCES "audience"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_read" ADD CONSTRAINT "announcement_read_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "announcement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_read" ADD CONSTRAINT "announcement_read_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_report" ADD CONSTRAINT "app_report_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_request" ADD CONSTRAINT "approval_request_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_request" ADD CONSTRAINT "approval_request_on_behalf_of_user_id_fkey" FOREIGN KEY ("on_behalf_of_user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_request" ADD CONSTRAINT "approval_request_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_class_session_id_fkey" FOREIGN KEY ("class_session_id") REFERENCES "class_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_marked_by_id_fkey" FOREIGN KEY ("marked_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_category_link" ADD CONSTRAINT "claim_category_link_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "expense_claim_detail"("approval_request_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_category_link" ADD CONSTRAINT "claim_category_link_claim_category_id_fkey" FOREIGN KEY ("claim_category_id") REFERENCES "claim_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_change_detail" ADD CONSTRAINT "class_change_detail_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_change_detail" ADD CONSTRAINT "class_change_detail_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_change_detail" ADD CONSTRAINT "class_change_detail_from_course_offering_id_fkey" FOREIGN KEY ("from_course_offering_id") REFERENCES "course_offering"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_change_detail" ADD CONSTRAINT "class_change_detail_to_course_offering_id_fkey" FOREIGN KEY ("to_course_offering_id") REFERENCES "course_offering"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_post" ADD CONSTRAINT "class_post_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offering"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_post" ADD CONSTRAINT "class_post_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_session" ADD CONSTRAINT "class_session_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offering"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_session" ADD CONSTRAINT "class_session_replacement_for_session_id_fkey" FOREIGN KEY ("replacement_for_session_id") REFERENCES "class_session"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_session" ADD CONSTRAINT "class_session_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_session" ADD CONSTRAINT "class_session_syllabus_topic_id_fkey" FOREIGN KEY ("syllabus_topic_id") REFERENCES "syllabus_topic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment" ADD CONSTRAINT "comment_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment" ADD CONSTRAINT "comment_student_context_id_fkey" FOREIGN KEY ("student_context_id") REFERENCES "student_profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment" ADD CONSTRAINT "comment_parent_comment_id_fkey" FOREIGN KEY ("parent_comment_id") REFERENCES "comment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment" ADD CONSTRAINT "comment_deleted_by_id_fkey" FOREIGN KEY ("deleted_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_student_context_id_fkey" FOREIGN KEY ("student_context_id") REFERENCES "student_profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_participant" ADD CONSTRAINT "conversation_participant_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_participant" ADD CONSTRAINT "conversation_participant_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_participant" ADD CONSTRAINT "conversation_participant_last_read_message_id_fkey" FOREIGN KEY ("last_read_message_id") REFERENCES "message"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_offering" ADD CONSTRAINT "course_offering_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_offering" ADD CONSTRAINT "course_offering_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "tutor_profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_offering" ADD CONSTRAINT "course_offering_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_offering" ADD CONSTRAINT "course_offering_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_availability" ADD CONSTRAINT "driver_availability_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_location_ping" ADD CONSTRAINT "driver_location_ping_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_profile" ADD CONSTRAINT "driver_profile_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_vehicle_assignment" ADD CONSTRAINT "driver_vehicle_assignment_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver_profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_vehicle_assignment" ADD CONSTRAINT "driver_vehicle_assignment_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_contact" ADD CONSTRAINT "emergency_contact_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_contact" ADD CONSTRAINT "emergency_contact_relationship_type_id_fkey" FOREIGN KEY ("relationship_type_id") REFERENCES "relationship_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employment_profile" ADD CONSTRAINT "employment_profile_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employment_profile" ADD CONSTRAINT "employment_profile_employment_type_id_fkey" FOREIGN KEY ("employment_type_id") REFERENCES "employment_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrolment" ADD CONSTRAINT "enrolment_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrolment" ADD CONSTRAINT "enrolment_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offering"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrolment" ADD CONSTRAINT "enrolment_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "period"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_claim_detail" ADD CONSTRAINT "expense_claim_detail_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_claim_detail" ADD CONSTRAINT "expense_claim_detail_applied_period_id_fkey" FOREIGN KEY ("applied_period_id") REFERENCES "period"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "holiday" ADD CONSTRAINT "holiday_holiday_type_id_fkey" FOREIGN KEY ("holiday_type_id") REFERENCES "holiday_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "homework_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offering"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "homework_syllabus_topic_id_fkey" FOREIGN KEY ("syllabus_topic_id") REFERENCES "syllabus_topic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submission" ADD CONSTRAINT "homework_submission_homework_id_fkey" FOREIGN KEY ("homework_id") REFERENCES "homework"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submission" ADD CONSTRAINT "homework_submission_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_unsubmit_log" ADD CONSTRAINT "homework_unsubmit_log_homework_id_fkey" FOREIGN KEY ("homework_id") REFERENCES "homework"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_unsubmit_log" ADD CONSTRAINT "homework_unsubmit_log_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "period"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offering"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_reminder_log" ADD CONSTRAINT "invoice_reminder_log_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_reminder_log" ADD CONSTRAINT "invoice_reminder_log_logged_by_id_fkey" FOREIGN KEY ("logged_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_schedule" ADD CONSTRAINT "invoice_schedule_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_schedule" ADD CONSTRAINT "invoice_schedule_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_schedule" ADD CONSTRAINT "invoice_schedule_last_billed_period_id_fkey" FOREIGN KEY ("last_billed_period_id") REFERENCES "period"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_schedule_line" ADD CONSTRAINT "invoice_schedule_line_invoice_schedule_id_fkey" FOREIGN KEY ("invoice_schedule_id") REFERENCES "invoice_schedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_schedule_line" ADD CONSTRAINT "invoice_schedule_line_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offering"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_balance" ADD CONSTRAINT "leave_balance_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_balance" ADD CONSTRAINT "leave_balance_leave_type_id_fkey" FOREIGN KEY ("leave_type_id") REFERENCES "leave_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_request_detail" ADD CONSTRAINT "leave_request_detail_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_request_detail" ADD CONSTRAINT "leave_request_detail_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "mc_category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_request_detail" ADD CONSTRAINT "leave_request_detail_leave_type_id_fkey" FOREIGN KEY ("leave_type_id") REFERENCES "leave_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_request_detail" ADD CONSTRAINT "leave_request_detail_on_behalf_of_student_id_fkey" FOREIGN KEY ("on_behalf_of_student_id") REFERENCES "student_profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_quiz" ADD CONSTRAINT "live_quiz_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offering"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_quiz_answer" ADD CONSTRAINT "live_quiz_answer_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "live_quiz_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_quiz_answer" ADD CONSTRAINT "live_quiz_answer_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "live_quiz_participant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_quiz_participant" ADD CONSTRAINT "live_quiz_participant_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "live_quiz_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_quiz_participant" ADD CONSTRAINT "live_quiz_participant_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_quiz_session" ADD CONSTRAINT "live_quiz_session_live_quiz_id_fkey" FOREIGN KEY ("live_quiz_id") REFERENCES "live_quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_quiz_session" ADD CONSTRAINT "live_quiz_session_hosted_by_id_fkey" FOREIGN KEY ("hosted_by_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_cover" ADD CONSTRAINT "mc_cover_class_session_id_fkey" FOREIGN KEY ("class_session_id") REFERENCES "class_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_cover" ADD CONSTRAINT "mc_cover_cover_tutor_id_fkey" FOREIGN KEY ("cover_tutor_id") REFERENCES "tutor_profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_cover" ADD CONSTRAINT "mc_cover_leave_request_id_fkey" FOREIGN KEY ("leave_request_id") REFERENCES "approval_request"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_cover" ADD CONSTRAINT "mc_cover_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_cover_bid_detail" ADD CONSTRAINT "mc_cover_bid_detail_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_cover_bid_detail" ADD CONSTRAINT "mc_cover_bid_detail_cover_id_fkey" FOREIGN KEY ("cover_id") REFERENCES "mc_cover"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_cover_bid_detail" ADD CONSTRAINT "mc_cover_bid_detail_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "tutor_profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_reply_to_message_id_fkey" FOREIGN KEY ("reply_to_message_id") REFERENCES "message"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_deleted_by_id_fkey" FOREIGN KEY ("deleted_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reference" ADD CONSTRAINT "message_reference_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reference" ADD CONSTRAINT "message_reference_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reference" ADD CONSTRAINT "message_reference_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reference" ADD CONSTRAINT "message_reference_class_session_id_fkey" FOREIGN KEY ("class_session_id") REFERENCES "class_session"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reference" ADD CONSTRAINT "message_reference_homework_id_fkey" FOREIGN KEY ("homework_id") REFERENCES "homework"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page" ADD CONSTRAINT "page_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_block" ADD CONSTRAINT "page_block_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "page"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_block" ADD CONSTRAINT "page_block_tone_id_fkey" FOREIGN KEY ("tone_id") REFERENCES "tone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_block" ADD CONSTRAINT "page_block_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_profile" ADD CONSTRAINT "parent_profile_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_student_link" ADD CONSTRAINT "parent_student_link_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "parent_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_student_link" ADD CONSTRAINT "parent_student_link_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_student_link" ADD CONSTRAINT "parent_student_link_relationship_type_id_fkey" FOREIGN KEY ("relationship_type_id") REFERENCES "relationship_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_payment_method_id_fkey" FOREIGN KEY ("payment_method_id") REFERENCES "payment_method"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslip" ADD CONSTRAINT "payslip_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslip" ADD CONSTRAINT "payslip_generated_by_id_fkey" FOREIGN KEY ("generated_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslip" ADD CONSTRAINT "payslip_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "period"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslip_line" ADD CONSTRAINT "payslip_line_payslip_id_fkey" FOREIGN KEY ("payslip_id") REFERENCES "payslip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslip_line" ADD CONSTRAINT "payslip_line_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "payroll_component"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "period" ADD CONSTRAINT "period_parent_period_id_fkey" FOREIGN KEY ("parent_period_id") REFERENCES "period"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "period" ADD CONSTRAINT "period_closed_by_id_fkey" FOREIGN KEY ("closed_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_medical_profile" ADD CONSTRAINT "person_medical_profile_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_drop_log" ADD CONSTRAINT "pickup_drop_log_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "transport_reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_drop_log" ADD CONSTRAINT "pickup_drop_log_marked_by_id_fkey" FOREIGN KEY ("marked_by_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pin" ADD CONSTRAINT "pin_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz" ADD CONSTRAINT "quiz_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offering"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_submission" ADD CONSTRAINT "quiz_submission_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_submission" ADD CONSTRAINT "quiz_submission_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reaction" ADD CONSTRAINT "reaction_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replacement_class_detail" ADD CONSTRAINT "replacement_class_detail_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replacement_class_detail" ADD CONSTRAINT "replacement_class_detail_original_session_id_fkey" FOREIGN KEY ("original_session_id") REFERENCES "class_session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replacement_class_detail" ADD CONSTRAINT "replacement_class_detail_proposed_room_id_fkey" FOREIGN KEY ("proposed_room_id") REFERENCES "room"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_change_detail" ADD CONSTRAINT "route_change_detail_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_change_detail" ADD CONSTRAINT "route_change_detail_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver_profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_change_detail" ADD CONSTRAINT "route_change_detail_current_route_id_fkey" FOREIGN KEY ("current_route_id") REFERENCES "transport_route"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_change_detail" ADD CONSTRAINT "route_change_detail_requested_route_id_fkey" FOREIGN KEY ("requested_route_id") REFERENCES "transport_route"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_replacement_detail" ADD CONSTRAINT "session_replacement_detail_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_replacement_detail" ADD CONSTRAINT "session_replacement_detail_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_replacement_detail" ADD CONSTRAINT "session_replacement_detail_original_session_id_fkey" FOREIGN KEY ("original_session_id") REFERENCES "class_session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_replacement_detail" ADD CONSTRAINT "session_replacement_detail_substitute_session_id_fkey" FOREIGN KEY ("substitute_session_id") REFERENCES "class_session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "period"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profile" ADD CONSTRAINT "student_profile_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profile" ADD CONSTRAINT "student_profile_grade_level_id_fkey" FOREIGN KEY ("grade_level_id") REFERENCES "grade_level"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject" ADD CONSTRAINT "subject_grade_level_id_fkey" FOREIGN KEY ("grade_level_id") REFERENCES "grade_level"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_teaching_detail" ADD CONSTRAINT "subject_teaching_detail_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_teaching_detail" ADD CONSTRAINT "subject_teaching_detail_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "tutor_profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_teaching_detail" ADD CONSTRAINT "subject_teaching_detail_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_topic" ADD CONSTRAINT "syllabus_topic_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "system_setting" ADD CONSTRAINT "system_setting_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "system_setting_audit" ADD CONSTRAINT "system_setting_audit_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_result" ADD CONSTRAINT "test_result_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_result" ADD CONSTRAINT "test_result_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_result" ADD CONSTRAINT "test_result_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_result" ADD CONSTRAINT "test_result_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_reservation" ADD CONSTRAINT "transport_reservation_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_reservation" ADD CONSTRAINT "transport_reservation_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "transport_route"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_route" ADD CONSTRAINT "transport_route_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver_profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_profile" ADD CONSTRAINT "tutor_profile_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_student_note" ADD CONSTRAINT "tutor_student_note_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "tutor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_student_note" ADD CONSTRAINT "tutor_student_note_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_subject" ADD CONSTRAINT "tutor_subject_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "tutor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_subject" ADD CONSTRAINT "tutor_subject_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user" ADD CONSTRAINT "user_gender_id_fkey" FOREIGN KEY ("gender_id") REFERENCES "gender"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preference" ADD CONSTRAINT "user_preference_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_recovery_code" ADD CONSTRAINT "user_recovery_code_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

