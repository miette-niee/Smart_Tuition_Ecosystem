-- DropForeignKey
ALTER TABLE "driving_question_set" DROP CONSTRAINT "driving_question_set_scenario_id_fkey";

-- DropForeignKey
ALTER TABLE "driving_question_set" DROP CONSTRAINT "driving_question_set_topic_id_fkey";

-- DropForeignKey
ALTER TABLE "driving_question_set_attempt" DROP CONSTRAINT "driving_question_set_attempt_question_set_id_fkey";

-- DropForeignKey
ALTER TABLE "driving_question_set_attempt" DROP CONSTRAINT "driving_question_set_attempt_student_id_fkey";

-- DropForeignKey
ALTER TABLE "driving_rule" DROP CONSTRAINT "driving_rule_topic_id_fkey";

-- DropForeignKey
ALTER TABLE "exploration_activity" DROP CONSTRAINT "exploration_activity_career_field_id_fkey";

-- DropForeignKey
ALTER TABLE "exploration_result" DROP CONSTRAINT "exploration_result_activity_id_fkey";

-- DropForeignKey
ALTER TABLE "exploration_result" DROP CONSTRAINT "exploration_result_student_id_fkey";

-- DropForeignKey
ALTER TABLE "programme_assessment" DROP CONSTRAINT "programme_assessment_rubric_id_fkey";

-- DropForeignKey
ALTER TABLE "system_setting_audit" DROP CONSTRAINT "system_setting_audit_changed_by_id_fkey";

-- DropIndex
DROP INDEX "programme_assessment_rubric_id_idx";

-- AlterTable
ALTER TABLE "programme_assessment" DROP COLUMN "rubric_id";

-- DropTable
DROP TABLE "driving_question_set";

-- DropTable
DROP TABLE "driving_question_set_attempt";

-- DropTable
DROP TABLE "driving_rule";

-- DropTable
DROP TABLE "driving_scenario";

-- DropTable
DROP TABLE "driving_sign";

-- DropTable
DROP TABLE "driving_topic";

-- DropTable
DROP TABLE "exploration_activity";

-- DropTable
DROP TABLE "exploration_result";

-- DropTable
DROP TABLE "programme_rubric";

-- DropTable
DROP TABLE "system_setting_audit";

-- DropEnum
DROP TYPE "DrivingScenarioCategory";

-- DropEnum
DROP TYPE "DrivingSignCategory";

