-- CreateEnum
CREATE TYPE "ProgrammeCategory" AS ENUM ('DRIVING', 'IT', 'MULTIMEDIA', 'UNIVERSITY_CAREER');

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('APPROVED', 'DRAFT', 'PUBLISHED', 'RETIRED', 'REVIEW');

-- CreateEnum
CREATE TYPE "ProgrammeProgressStatus" AS ENUM ('ASSESSMENT', 'COMPLETED', 'IN_PROGRESS', 'NEEDS_REVIEW', 'NOT_STARTED', 'PRACTISING');

-- CreateEnum
CREATE TYPE "ProgrammeActivityKind" AS ENUM ('LESSON', 'PRACTICE', 'PROJECT', 'SCENARIO', 'TRY_BEFORE_CHOOSE');

-- CreateEnum
CREATE TYPE "InterestDimension" AS ENUM ('BUSINESS', 'COMMUNICATION', 'CREATIVITY', 'DESIGN', 'FINANCE', 'HANDS_ON_WORK', 'LEADERSHIP', 'MATHEMATICS', 'PEOPLE', 'PROBLEM_SOLVING', 'RESEARCH', 'SCIENCE', 'SPORTS', 'TECHNOLOGY', 'WRITING');

-- CreateEnum
CREATE TYPE "DrivingScenarioCategory" AS ENUM ('BLIND_SPOT', 'EMERGENCY', 'FOLLOWING_DISTANCE', 'JUNCTION', 'LANE_CHANGE', 'MOTORCYCLE', 'NIGHT', 'OVERTAKING', 'PARKING', 'PEDESTRIAN', 'RAIN', 'ROAD_SIGNS', 'VEHICLE_FAULT');

-- CreateEnum
CREATE TYPE "DrivingSignCategory" AS ENUM ('INFORMATION', 'MARKING', 'REGULATORY', 'SIGNAL', 'WARNING');

-- CreateEnum
CREATE TYPE "AiAgentRole" AS ENUM ('ADMIN_AI', 'STUDENT_AI', 'TUTOR_AI');

-- CreateEnum
CREATE TYPE "AiActionStage" AS ENUM ('CONFIRMED', 'EXECUTED', 'EXPLAINED', 'PREPARED', 'PREVIEWED');

-- AlterEnum
ALTER TYPE "ApprovalKind" ADD VALUE 'AI_HIGH_IMPACT_ACTION';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AttachmentOwner" ADD VALUE 'PROGRAMME_ACTIVITY';
ALTER TYPE "AttachmentOwner" ADD VALUE 'PROGRAMME_MATERIAL';
ALTER TYPE "AttachmentOwner" ADD VALUE 'PROGRAMME_PROJECT';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "CommentOwner" ADD VALUE 'PROGRAMME_ASSESSMENT_SUBMISSION';
ALTER TYPE "CommentOwner" ADD VALUE 'PROGRAMME_PROJECT';

-- AlterTable
ALTER TABLE "approval_request" ADD COLUMN     "reopened_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "audit_log" ADD COLUMN     "approval_request_id" UUID,
ADD COLUMN     "capability" TEXT,
ADD COLUMN     "final_human_decision" TEXT,
ADD COLUMN     "model_version" TEXT,
ADD COLUMN     "skill_version" TEXT;

-- AlterTable
ALTER TABLE "expense_claim_detail" ADD COLUMN     "approved_amount" DECIMAL(65,30);

-- CreateTable
CREATE TABLE "programme" (
    "id" UUID NOT NULL,
    "category" "ProgrammeCategory" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "target_age" TEXT,
    "target_grade" TEXT,
    "prerequisites" TEXT,
    "learning_objectives" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "effective_date" TIMESTAMP(3),
    "retired_at" TIMESTAMP(3),
    "created_by_id" UUID,
    "approved_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_level" (
    "id" UUID NOT NULL,
    "programme_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programme_level_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_module" (
    "id" UUID NOT NULL,
    "level_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programme_module_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_lesson" (
    "id" UUID NOT NULL,
    "module_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "effective_from" TIMESTAMP(3),
    "retired_at" TIMESTAMP(3),
    "approved_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programme_lesson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_activity" (
    "id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "kind" "ProgrammeActivityKind" NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "config" JSONB NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programme_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_rubric" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "criteria" JSONB NOT NULL,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programme_rubric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_assessment" (
    "id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "questions" JSONB NOT NULL,
    "max_score" INTEGER NOT NULL DEFAULT 100,
    "rubric_id" UUID,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programme_assessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_assessment_submission" (
    "id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "answers" JSONB NOT NULL,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'DRAFT',
    "max_score_snapshot" INTEGER NOT NULL,
    "ai_score_recommendation" INTEGER,
    "ai_confidence" DECIMAL(65,30),
    "ai_evidence" JSONB,
    "tutor_final_score" INTEGER,
    "graded_by_id" UUID,
    "submitted_at" TIMESTAMP(3),
    "graded_at" TIMESTAMP(3),

    CONSTRAINT "programme_assessment_submission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_enrolment" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "programme_id" UUID NOT NULL,
    "status" "EnrolmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "enrolled_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dropped_at" TIMESTAMP(3),

    CONSTRAINT "programme_enrolment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_progress" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "programme_id" UUID NOT NULL,
    "lesson_id" UUID,
    "activity_id" UUID,
    "status" "ProgrammeProgressStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "source_event" TEXT NOT NULL,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programme_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_project" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "programme_id" UUID NOT NULL,
    "activity_id" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reflection" TEXT,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "assessed_by_id" UUID,
    "assessment" JSONB,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programme_project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "career_field" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "career_field_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "university_programme" (
    "id" UUID NOT NULL,
    "career_field_id" UUID NOT NULL,
    "course_name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "what_you_learn" TEXT,
    "common_subjects" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "typical_projects" TEXT,
    "assessment_styles" TEXT,
    "skills_developed" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "possible_career_areas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "useful_school_subjects" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "possible_pathways" JSONB,
    "entry_requirements" TEXT,
    "study_duration" TEXT,
    "provider_information" TEXT,
    "source" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "last_verified" TIMESTAMP(3) NOT NULL,
    "verified_by_id" UUID,
    "valid_from" TIMESTAMP(3),
    "valid_until" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "university_programme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "career_exploration_session" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "career_exploration_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interest_question" (
    "id" UUID NOT NULL,
    "dimension" "InterestDimension" NOT NULL,
    "prompt" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "interest_question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interest_response" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "value" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interest_response_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interest_profile" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "strong_interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "moderate_interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "areas_to_explore" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interest_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exploration_activity" (
    "id" UUID NOT NULL,
    "career_field_id" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "task_spec" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "exploration_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exploration_result" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "enjoyment" INTEGER,
    "difficulty" INTEGER,
    "curiosity" INTEGER,
    "would_try_again" BOOLEAN,
    "liked" TEXT,
    "disliked" TEXT,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exploration_result_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driving_topic" (
    "id" UUID NOT NULL,
    "level" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "driving_topic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driving_rule" (
    "id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "source_authority" TEXT NOT NULL,
    "last_verified" TIMESTAMP(3) NOT NULL,
    "effective_from" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driving_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driving_sign" (
    "id" UUID NOT NULL,
    "category" "DrivingSignCategory" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "driving_sign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driving_scenario" (
    "id" UUID NOT NULL,
    "category" "DrivingScenarioCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "questions" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driving_scenario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driving_question_set" (
    "id" UUID NOT NULL,
    "topic_id" UUID,
    "scenario_id" UUID,
    "title" TEXT NOT NULL,
    "questions" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driving_question_set_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driving_question_set_attempt" (
    "id" UUID NOT NULL,
    "question_set_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "answers" JSONB NOT NULL,
    "score" INTEGER,
    "max_score" INTEGER NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driving_question_set_attempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_capability" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "agent_role" "AiAgentRole" NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_capability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_role_grant" (
    "id" UUID NOT NULL,
    "role" "Role" NOT NULL,
    "capability_id" UUID NOT NULL,
    "granted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "granted_by_id" UUID,

    CONSTRAINT "ai_role_grant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_access_block" (
    "user_id" UUID NOT NULL,
    "blocked_by_id" UUID NOT NULL,
    "blocked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_access_block_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "ai_conversation" (
    "id" UUID NOT NULL,
    "agent_role" "AiAgentRole" NOT NULL,
    "user_id" UUID NOT NULL,
    "student_context_id" UUID,
    "assessment_state" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_message_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),

    CONSTRAINT "ai_conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_message" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "sender" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "capability_used" TEXT,
    "refused_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_action_detail" (
    "approval_request_id" UUID NOT NULL,
    "agent_role" "AiAgentRole" NOT NULL,
    "action_type" TEXT NOT NULL,
    "capability_id" UUID,
    "conversation_id" UUID,
    "explanation" TEXT NOT NULL,
    "prepared_payload" JSONB NOT NULL,
    "preview_payload" JSONB,
    "stage" "AiActionStage" NOT NULL DEFAULT 'EXPLAINED',
    "model_version" TEXT,
    "skill_version" TEXT,

    CONSTRAINT "ai_action_detail_pkey" PRIMARY KEY ("approval_request_id")
);

-- CreateIndex
CREATE INDEX "programme_category_status_idx" ON "programme"("category", "status");

-- CreateIndex
CREATE INDEX "programme_created_by_id_idx" ON "programme"("created_by_id");

-- CreateIndex
CREATE INDEX "programme_level_programme_id_sort_order_idx" ON "programme_level"("programme_id", "sort_order");

-- CreateIndex
CREATE INDEX "programme_module_level_id_sort_order_idx" ON "programme_module"("level_id", "sort_order");

-- CreateIndex
CREATE INDEX "programme_lesson_module_id_sort_order_idx" ON "programme_lesson"("module_id", "sort_order");

-- CreateIndex
CREATE INDEX "programme_lesson_approved_by_id_idx" ON "programme_lesson"("approved_by_id");

-- CreateIndex
CREATE INDEX "programme_activity_lesson_id_sort_order_idx" ON "programme_activity"("lesson_id", "sort_order");

-- CreateIndex
CREATE INDEX "programme_assessment_lesson_id_idx" ON "programme_assessment"("lesson_id");

-- CreateIndex
CREATE INDEX "programme_assessment_rubric_id_idx" ON "programme_assessment"("rubric_id");

-- CreateIndex
CREATE INDEX "programme_assessment_submission_student_id_idx" ON "programme_assessment_submission"("student_id");

-- CreateIndex
CREATE INDEX "programme_assessment_submission_graded_by_id_idx" ON "programme_assessment_submission"("graded_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "programme_assessment_submission_assessment_id_student_id_key" ON "programme_assessment_submission"("assessment_id", "student_id");

-- CreateIndex
CREATE INDEX "programme_enrolment_programme_id_idx" ON "programme_enrolment"("programme_id");

-- CreateIndex
CREATE UNIQUE INDEX "programme_enrolment_student_id_programme_id_key" ON "programme_enrolment"("student_id", "programme_id");

-- CreateIndex
CREATE INDEX "programme_progress_programme_id_idx" ON "programme_progress"("programme_id");

-- CreateIndex
CREATE INDEX "programme_progress_lesson_id_idx" ON "programme_progress"("lesson_id");

-- CreateIndex
CREATE INDEX "programme_progress_activity_id_idx" ON "programme_progress"("activity_id");

-- CreateIndex
CREATE UNIQUE INDEX "programme_progress_student_id_programme_id_lesson_id_activi_key" ON "programme_progress"("student_id", "programme_id", "lesson_id", "activity_id");

-- CreateIndex
CREATE INDEX "programme_project_student_id_programme_id_idx" ON "programme_project"("student_id", "programme_id");

-- CreateIndex
CREATE INDEX "programme_project_activity_id_idx" ON "programme_project"("activity_id");

-- CreateIndex
CREATE INDEX "programme_project_assessed_by_id_idx" ON "programme_project"("assessed_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "career_field_code_key" ON "career_field"("code");

-- CreateIndex
CREATE INDEX "university_programme_career_field_id_status_idx" ON "university_programme"("career_field_id", "status");

-- CreateIndex
CREATE INDEX "university_programme_verified_by_id_idx" ON "university_programme"("verified_by_id");

-- CreateIndex
CREATE INDEX "university_programme_valid_until_idx" ON "university_programme"("valid_until");

-- CreateIndex
CREATE INDEX "career_exploration_session_student_id_idx" ON "career_exploration_session"("student_id");

-- CreateIndex
CREATE INDEX "interest_response_question_id_idx" ON "interest_response"("question_id");

-- CreateIndex
CREATE INDEX "interest_response_student_id_idx" ON "interest_response"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "interest_response_session_id_question_id_key" ON "interest_response"("session_id", "question_id");

-- CreateIndex
CREATE UNIQUE INDEX "interest_profile_session_id_key" ON "interest_profile"("session_id");

-- CreateIndex
CREATE INDEX "interest_profile_student_id_idx" ON "interest_profile"("student_id");

-- CreateIndex
CREATE INDEX "exploration_activity_career_field_id_idx" ON "exploration_activity"("career_field_id");

-- CreateIndex
CREATE INDEX "exploration_result_student_id_idx" ON "exploration_result"("student_id");

-- CreateIndex
CREATE INDEX "exploration_result_activity_id_idx" ON "exploration_result"("activity_id");

-- CreateIndex
CREATE INDEX "driving_topic_level_sort_order_idx" ON "driving_topic"("level", "sort_order");

-- CreateIndex
CREATE INDEX "driving_rule_topic_id_idx" ON "driving_rule"("topic_id");

-- CreateIndex
CREATE INDEX "driving_sign_category_idx" ON "driving_sign"("category");

-- CreateIndex
CREATE INDEX "driving_scenario_category_status_idx" ON "driving_scenario"("category", "status");

-- CreateIndex
CREATE INDEX "driving_question_set_topic_id_idx" ON "driving_question_set"("topic_id");

-- CreateIndex
CREATE INDEX "driving_question_set_scenario_id_idx" ON "driving_question_set"("scenario_id");

-- CreateIndex
CREATE INDEX "driving_question_set_attempt_question_set_id_idx" ON "driving_question_set_attempt"("question_set_id");

-- CreateIndex
CREATE INDEX "driving_question_set_attempt_student_id_idx" ON "driving_question_set_attempt"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_capability_code_key" ON "ai_capability"("code");

-- CreateIndex
CREATE INDEX "ai_role_grant_capability_id_idx" ON "ai_role_grant"("capability_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_role_grant_role_capability_id_key" ON "ai_role_grant"("role", "capability_id");

-- CreateIndex
CREATE INDEX "ai_access_block_blocked_by_id_idx" ON "ai_access_block"("blocked_by_id");

-- CreateIndex
CREATE INDEX "ai_conversation_user_id_started_at_idx" ON "ai_conversation"("user_id", "started_at" DESC);

-- CreateIndex
CREATE INDEX "ai_conversation_student_context_id_idx" ON "ai_conversation"("student_context_id");

-- CreateIndex
CREATE INDEX "ai_message_conversation_id_created_at_idx" ON "ai_message"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_action_detail_capability_id_idx" ON "ai_action_detail"("capability_id");

-- CreateIndex
CREATE INDEX "ai_action_detail_conversation_id_idx" ON "ai_action_detail"("conversation_id");

-- CreateIndex
CREATE INDEX "audit_log_approval_request_id_idx" ON "audit_log"("approval_request_id");

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme" ADD CONSTRAINT "programme_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme" ADD CONSTRAINT "programme_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_level" ADD CONSTRAINT "programme_level_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programme"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_module" ADD CONSTRAINT "programme_module_level_id_fkey" FOREIGN KEY ("level_id") REFERENCES "programme_level"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_lesson" ADD CONSTRAINT "programme_lesson_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "programme_module"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_lesson" ADD CONSTRAINT "programme_lesson_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_activity" ADD CONSTRAINT "programme_activity_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "programme_lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_assessment" ADD CONSTRAINT "programme_assessment_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "programme_lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_assessment" ADD CONSTRAINT "programme_assessment_rubric_id_fkey" FOREIGN KEY ("rubric_id") REFERENCES "programme_rubric"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_assessment_submission" ADD CONSTRAINT "programme_assessment_submission_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "programme_assessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_assessment_submission" ADD CONSTRAINT "programme_assessment_submission_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_assessment_submission" ADD CONSTRAINT "programme_assessment_submission_graded_by_id_fkey" FOREIGN KEY ("graded_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_enrolment" ADD CONSTRAINT "programme_enrolment_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_enrolment" ADD CONSTRAINT "programme_enrolment_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programme"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_progress" ADD CONSTRAINT "programme_progress_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_progress" ADD CONSTRAINT "programme_progress_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programme"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_progress" ADD CONSTRAINT "programme_progress_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "programme_lesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_progress" ADD CONSTRAINT "programme_progress_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "programme_activity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_project" ADD CONSTRAINT "programme_project_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_project" ADD CONSTRAINT "programme_project_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programme"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_project" ADD CONSTRAINT "programme_project_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "programme_activity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_project" ADD CONSTRAINT "programme_project_assessed_by_id_fkey" FOREIGN KEY ("assessed_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_programme" ADD CONSTRAINT "university_programme_career_field_id_fkey" FOREIGN KEY ("career_field_id") REFERENCES "career_field"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_programme" ADD CONSTRAINT "university_programme_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "career_exploration_session" ADD CONSTRAINT "career_exploration_session_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interest_response" ADD CONSTRAINT "interest_response_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "career_exploration_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interest_response" ADD CONSTRAINT "interest_response_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "interest_question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interest_response" ADD CONSTRAINT "interest_response_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interest_profile" ADD CONSTRAINT "interest_profile_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "career_exploration_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interest_profile" ADD CONSTRAINT "interest_profile_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exploration_activity" ADD CONSTRAINT "exploration_activity_career_field_id_fkey" FOREIGN KEY ("career_field_id") REFERENCES "career_field"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exploration_result" ADD CONSTRAINT "exploration_result_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exploration_result" ADD CONSTRAINT "exploration_result_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "exploration_activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driving_rule" ADD CONSTRAINT "driving_rule_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "driving_topic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driving_question_set" ADD CONSTRAINT "driving_question_set_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "driving_topic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driving_question_set" ADD CONSTRAINT "driving_question_set_scenario_id_fkey" FOREIGN KEY ("scenario_id") REFERENCES "driving_scenario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driving_question_set_attempt" ADD CONSTRAINT "driving_question_set_attempt_question_set_id_fkey" FOREIGN KEY ("question_set_id") REFERENCES "driving_question_set"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driving_question_set_attempt" ADD CONSTRAINT "driving_question_set_attempt_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_role_grant" ADD CONSTRAINT "ai_role_grant_capability_id_fkey" FOREIGN KEY ("capability_id") REFERENCES "ai_capability"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_role_grant" ADD CONSTRAINT "ai_role_grant_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_access_block" ADD CONSTRAINT "ai_access_block_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_access_block" ADD CONSTRAINT "ai_access_block_blocked_by_id_fkey" FOREIGN KEY ("blocked_by_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversation" ADD CONSTRAINT "ai_conversation_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversation" ADD CONSTRAINT "ai_conversation_student_context_id_fkey" FOREIGN KEY ("student_context_id") REFERENCES "student_profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_message" ADD CONSTRAINT "ai_message_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_action_detail" ADD CONSTRAINT "ai_action_detail_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_action_detail" ADD CONSTRAINT "ai_action_detail_capability_id_fkey" FOREIGN KEY ("capability_id") REFERENCES "ai_capability"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_action_detail" ADD CONSTRAINT "ai_action_detail_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

