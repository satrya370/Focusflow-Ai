-- Migration: add_summary_pipeline_models
-- Created: 2026-05-18 12:00:00 UTC
-- Description: Add new enums (QuestionTrigger, QuestionContextType, QuestionSentVia),
--               extend InsightType (monthly) and SchedulerJobName (5 new jobs),
--               add new models (DailySummary, WeeklySummary, UserBehaviorProfile,
--               SubtaskTemplate, QuestionTemplate, GeneratedQuestion), and update Task
--               model with weekNumber, monthNumber, year, tags fields.

-- ─── Enums ─────────────────────────────────────────────────────────────────

-- QuestionTrigger already defined in source but does not exist in DB yet
CREATE TYPE "QuestionTrigger" AS ENUM (
  'bad_task',
  'overfocus',
  'journal_blocker',
  'missed_habit',
  'low_completion_day',
  'high_distraction_day',
  'improving_trend',
  'declining_trend'
);

CREATE TYPE "QuestionContextType" AS ENUM (
  'task',
  'focus',
  'journal',
  'habit'
);

CREATE TYPE "QuestionSentVia" AS ENUM (
  'telegram',
  'in_app'
);

-- Extend existing SchedulerJobName enum (add new values only if not exist)
-- PostgreSQL ALTER TYPE ADD VALUE is safe for appending (not for removing/reordering)
ALTER TYPE "SchedulerJobName" ADD VALUE IF NOT EXISTS 'nightly_summary';
ALTER TYPE "SchedulerJobName" ADD VALUE IF NOT EXISTS 'weekly_summary';
ALTER TYPE "SchedulerJobName" ADD VALUE IF NOT EXISTS 'learn_subtask_patterns';
ALTER TYPE "SchedulerJobName" ADD VALUE IF NOT EXISTS 'update_behavior_profile';
ALTER TYPE "SchedulerJobName" ADD VALUE IF NOT EXISTS 'generate_reflexive_questions';

-- Extend existing InsightType enum
ALTER TYPE "InsightType" ADD VALUE IF NOT EXISTS 'monthly';

-- ─── Task Model Updates ─────────────────────────────────────────────────────

ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "week_number" INTEGER;
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "month_number" INTEGER;
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "year" INTEGER;
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "tags" TEXT[] DEFAULT '{}';

CREATE INDEX IF NOT EXISTS "tasks_user_id_week_number_idx" ON "tasks" ("user_id", "week_number");
CREATE INDEX IF NOT EXISTS "tasks_user_id_month_number_idx" ON "tasks" ("user_id", "month_number");

-- ─── DailySummary ───────────────────────────────────────────────────────────

CREATE TABLE "daily_summaries" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "date" DATE NOT NULL,
  "tasks_created" INTEGER DEFAULT 0,
  "tasks_completed" INTEGER DEFAULT 0,
  "tasks_failed" INTEGER DEFAULT 0,
  "tasks_skipped" INTEGER DEFAULT 0,
  "completion_rate" DOUBLE PRECISION DEFAULT 0,
  "avg_task_rating" DOUBLE PRECISION,
  "subtasks_created" INTEGER DEFAULT 0,
  "subtasks_done" INTEGER DEFAULT 0,
  "subtasks_done_ratio" DOUBLE PRECISION DEFAULT 0,
  "sessions_started" INTEGER DEFAULT 0,
  "sessions_done" INTEGER DEFAULT 0,
  "sessions_cancelled" INTEGER DEFAULT 0,
  "total_focus_minutes" INTEGER DEFAULT 0,
  "overfocus_count" INTEGER DEFAULT 0,
  "journal_written" BOOLEAN DEFAULT false,
  "journal_mood" VARCHAR(20),
  "blocker_count" INTEGER DEFAULT 0,
  "habits_targeted" INTEGER DEFAULT 0,
  "habits_done" INTEGER DEFAULT 0,
  "standout_positive" JSONB,
  "standout_negative" JSONB,
  "ai_reflection" TEXT,
  "generated_at" TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT "daily_summaries_user_id_date_unique" UNIQUE ("user_id", "date")
);

CREATE INDEX "daily_summaries_user_id_date_idx" ON "daily_summaries" ("user_id", "date");

COMMENT ON TABLE "daily_summaries" IS 'Precomputed daily aggregates for weekly and monthly report generation';
COMMENT ON COLUMN "daily_summaries"."ai_reflection" IS 'Short AI reflection note (2-3 sentences)';

-- ─── WeeklySummary ──────────────────────────────────────────────────────────

CREATE TABLE "weekly_summaries" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "week_number" INTEGER NOT NULL,
  "year" INTEGER NOT NULL,
  "week_start_date" DATE NOT NULL,
  "week_end_date" DATE NOT NULL,
  "tasks_created" INTEGER DEFAULT 0,
  "tasks_completed" INTEGER DEFAULT 0,
  "completion_rate" DOUBLE PRECISION DEFAULT 0,
  "avg_task_rating" DOUBLE PRECISION,
  "bad_task_count" INTEGER DEFAULT 0,
  "total_focus_minutes" INTEGER DEFAULT 0,
  "sessions_done" INTEGER DEFAULT 0,
  "overfocus_count" INTEGER DEFAULT 0,
  "avg_session_rating" DOUBLE PRECISION,
  "journals_written" INTEGER DEFAULT 0,
  "dominant_mood" VARCHAR(20),
  "blocker_count" INTEGER DEFAULT 0,
  "habit_completion_rate" DOUBLE PRECISION DEFAULT 0,
  "completion_trend" JSONB,
  "top_blockers" JSONB,
  "best_window" JSONB,
  "worst_window" JSONB,
  "vs_previous_week" JSONB,
  "ai_highlights" JSONB,
  "report_generated" BOOLEAN DEFAULT false,
  "generated_at" TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT "weekly_summaries_user_week_year_unique" UNIQUE ("user_id", "week_number", "year")
);

CREATE INDEX "weekly_summaries_user_id_week_start_date_idx" ON "weekly_summaries" ("user_id", "week_start_date");

COMMENT ON TABLE "weekly_summaries" IS 'Precomputed weekly aggregates built from DailySummary records';

-- ─── UserBehaviorProfile ─────────────────────────────────────────────────────

CREATE TABLE "user_behavior_profiles" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "best_focus_window" VARCHAR(30),
  "worst_failure_window" VARCHAR(30),
  "avg_completion_rate" DOUBLE PRECISION DEFAULT 0,
  "overfocus_tendency" INTEGER DEFAULT 0,
  "recent_bad_tasks" JSONB,
  "recent_overfocus" INTEGER DEFAULT 0,
  "recent_blockers" JSONB,
  "recent_missed_habits" INTEGER DEFAULT 0,
  "dominant_blocker" VARCHAR(30),
  "dominant_focus_issue" VARCHAR(30),
  "journal_mood_trend" JSONB,
  "habit_completion_trend" JSONB,
  "last_updated" TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE "user_behavior_profiles" IS 'Nightly-computed behavior patterns for reflective question generation';

-- ─── SubtaskTemplate ─────────────────────────────────────────────────────────

CREATE TABLE "subtask_templates" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "category" VARCHAR(50),
  "pattern_text" VARCHAR(200) NOT NULL,
  "embedding" JSONB NOT NULL,
  "normalized_embedding" JSONB NOT NULL,
  "dimension" INTEGER DEFAULT 1024,
  "estimated_minutes" INTEGER DEFAULT 5,
  "use_count" INTEGER DEFAULT 0,
  "success_count" INTEGER DEFAULT 0,
  "failure_count" INTEGER DEFAULT 0,
  "success_rate" DOUBLE PRECISION DEFAULT 0.5,
  "last_used_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX "subtask_templates_user_id_category_idx" ON "subtask_templates" ("user_id", "category");

COMMENT ON TABLE "subtask_templates" IS 'Learned subtask patterns from completed tasks for context-aware breakdown';

-- ─── QuestionTemplate ────────────────────────────────────────────────────────

CREATE TABLE "question_templates" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "trigger" VARCHAR(50) NOT NULL,
  "context_type" VARCHAR(30) NOT NULL,
  "base_prompt" TEXT NOT NULL,
  "weight" INTEGER DEFAULT 1,
  "is_active" BOOLEAN DEFAULT true,
  "created_at" TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX "question_templates_trigger_is_active_idx" ON "question_templates" ("trigger", "is_active");

COMMENT ON TABLE "question_templates" IS 'Seed data for reflective question generation (shared across all users)';

-- ─── GeneratedQuestion ──────────────────────────────────────────────────────

CREATE TABLE "generated_questions" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "question" TEXT NOT NULL,
  "trigger_type" VARCHAR(50) NOT NULL,
  "behavior_context" JSONB,
  "task_id" UUID,
  "sent_via" VARCHAR(20) DEFAULT 'telegram',
  "sent_at" TIMESTAMPTZ,
  "was_answered" BOOLEAN DEFAULT false,
  "answered_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX "generated_questions_user_id_created_at_idx" ON "generated_questions" ("user_id", "created_at");
CREATE INDEX "generated_questions_user_id_sent_via_idx" ON "generated_questions" ("user_id", "sent_via");

COMMENT ON TABLE "generated_questions" IS 'History of AI-generated reflective questions sent to user';

-- ─── Backfill Task date fields (week_number, month_number, year) ────────────

UPDATE "tasks"
SET
  "week_number" = EXTRACT(ISOWEEK FROM "created_at")::INTEGER,
  "month_number" = EXTRACT(MONTH FROM "created_at")::INTEGER,
  "year" = EXTRACT(YEAR FROM "created_at")::INTEGER
WHERE "week_number" IS NULL;

-- ─── Add AiInsight extended fields (week_number, month_number, year) ────────
-- These were in the database design but missing from the live schema

ALTER TABLE "ai_insights" ADD COLUMN IF NOT EXISTS "week_number" INTEGER;
ALTER TABLE "ai_insights" ADD COLUMN IF NOT EXISTS "month_number" INTEGER;
ALTER TABLE "ai_insights" ADD COLUMN IF NOT EXISTS "year" INTEGER;

CREATE INDEX IF NOT EXISTS "ai_insights_user_id_week_number_idx" ON "ai_insights" ("user_id", "week_number");
CREATE INDEX IF NOT EXISTS "ai_insights_user_id_month_number_idx" ON "ai_insights" ("user_id", "month_number");