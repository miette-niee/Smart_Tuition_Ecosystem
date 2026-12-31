-- CreateEnum
CREATE TYPE "centre_status" AS ENUM ('ACTIVE', 'SUSPENDED', 'OFFBOARDING', 'OFFBOARDED');

-- CreateEnum
CREATE TYPE "branch_status" AS ENUM ('PROVISIONING', 'ACTIVE', 'SUSPENDED', 'OFFBOARDING', 'OFFBOARDED');

-- CreateEnum
CREATE TYPE "control_plane_role" AS ENUM ('PLATFORM_ADMIN', 'CENTRE_MANAGER');

-- CreateTable
CREATE TABLE "centre" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "centre_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "centre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch" (
    "id" UUID NOT NULL,
    "centre_id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "branch_status" NOT NULL DEFAULT 'PROVISIONING',
    "db_pooled_secret_arn" TEXT NOT NULL,
    "db_direct_secret_arn" TEXT NOT NULL,
    "db_cluster_ref" TEXT NOT NULL,
    "db_name" TEXT NOT NULL,
    "region" TEXT NOT NULL DEFAULT 'ap-southeast-1',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "branch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "control_plane_user" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "control_plane_role" NOT NULL,
    "centre_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "control_plane_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_provisioning_run" (
    "id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "step" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "branch_provisioning_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_migration_run" (
    "id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "migration_name" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "ran_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "branch_migration_run_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "centre_slug_key" ON "centre"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "branch_slug_key" ON "branch"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "branch_db_name_key" ON "branch"("db_name");

-- CreateIndex
CREATE INDEX "branch_centre_id_idx" ON "branch"("centre_id");

-- CreateIndex
CREATE UNIQUE INDEX "control_plane_user_email_key" ON "control_plane_user"("email");

-- CreateIndex
CREATE INDEX "branch_provisioning_run_branch_id_idx" ON "branch_provisioning_run"("branch_id");

-- CreateIndex
CREATE INDEX "branch_migration_run_branch_id_idx" ON "branch_migration_run"("branch_id");

-- AddForeignKey
ALTER TABLE "branch" ADD CONSTRAINT "branch_centre_id_fkey" FOREIGN KEY ("centre_id") REFERENCES "centre"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "control_plane_user" ADD CONSTRAINT "control_plane_user_centre_id_fkey" FOREIGN KEY ("centre_id") REFERENCES "centre"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_provisioning_run" ADD CONSTRAINT "branch_provisioning_run_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_migration_run" ADD CONSTRAINT "branch_migration_run_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
