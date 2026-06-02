-- Phase 1: Behavior Tracking Schema Changes
-- Generated: 2026-05-22
-- Description: Adds behavioral signal fields to Subtask and TimerSession models,
--              and introduces SubtaskPerformanceLog for per-session delay tracking.

-- ============================================================================
-- 1. Add userId to Subtask (denormalized for performance)
-- ============================================================================
ALTER TABLE "subtasks" ADD COLUMN "user_id" TEXT;

-- Backfill userId from tasks (one-time migration)
UPDATE "subtasks"
SET "user_id" = (SELECT "user_id" FROM "tasks" WHERE "tasks"."id" = "subtasks"."task_id");

-- Make userId NOT NULL after backfill
ALTER TABLE "subtasks" ALTER COLUMN "user_id" SET NOT NULL;

-- Add foreign key constraint
ALTER TABLE "subtasks" ADD CONSTRAINT "subtasks_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================================
-- 2. Add rating fields to Subtask
-- ============================================================================
ALTER TABLE "subtasks" ADD COLUMN "rating" INTEGER;
ALTER TABLE "subtasks" ADD COLUMN "rated_at" TIMESTAMP(3);
ALTER TABLE "subtasks" ADD COLUMN "rated_after_delay_minutes" INTEGER;

-- ============================================================================
-- 3. Add delay/expiry/break fields to TimerSession
-- ============================================================================
ALTER TABLE "timer_sessions" ADD COLUMN "completion_delay_minutes" INTEGER;
ALTER TABLE "timer_sessions" ADD COLUMN "start_delay_minutes" INTEGER;
ALTER TABLE "timer_sessions" ADD COLUMN "was_expired" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "timer_sessions" ADD COLUMN "expired_at" TIMESTAMP(3);
ALTER TABLE "timer_sessions" ADD COLUMN "break_overrun_minutes" INTEGER;
ALTER TABLE "timer_sessions" ADD COLUMN "skipped_break" BOOLEAN NOT NULL DEFAULT false;

-- ============================================================================
-- 4. Create SubtaskPerformanceLog table
-- ============================================================================
CREATE TABLE "subtask_performance_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "timer_session_id" TEXT NOT NULL,
    "subtask_id" TEXT NOT NULL,
    "task_id" TEXT NOT NULL,
    "completion_delay_minutes" INTEGER NOT NULL,
    "start_delay_minutes" INTEGER,
    "was_expired" BOOLEAN NOT NULL DEFAULT false,
    "expired_at" TIMESTAMP(3),
    "skipped_break" BOOLEAN NOT NULL DEFAULT false,
    "break_overrun_minutes" INTEGER,
    "session_type" "TimerSessionType" NOT NULL DEFAULT 'work',
    "session_status" "TimerSessionStatus" NOT NULL,
    "actual_minutes" INTEGER,
    "buffer_exceeded" BOOLEAN NOT NULL DEFAULT false,
    "is_overfocus" BOOLEAN NOT NULL DEFAULT false,
    "rating" INTEGER,
    "rated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subtask_performance_logs_pkey" PRIMARY KEY ("id")
);

-- ============================================================================
-- 5. Add foreign key constraints for SubtaskPerformanceLog
-- ============================================================================
ALTER TABLE "subtask_performance_logs" ADD CONSTRAINT "subtask_performance_logs_user_id_y"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "subtask_performance_logs" ADD CONSTRAINT "subtask_performance_logs_timer_session_id_fkey"
  FOREIGN KEY ("timer_session_id") REFERENCES "timer_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "subtask_performance_logs" ADD CONSTRAINT "subtask_performance_logs_subtask_id_fkey"
  FOREIGN KEY ("subtask_id") REFERENCES "subtasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================================
-- 6. Crefor new fields
-- ============================================================================

-- Subtask indexes
CREATE INDEX "subtasks_user_id_idx" ON "subtasks"("user_id");
CREATE INDEX "subtasks_rating_idx" ON "subtasks"("rating");
CREATE INDEX "subtasks_rated_at_idx" ON "subtasks"("rated_at");

-- TimerSession indexes
CREATE INDEX "timer_sessions_buffer_exceeded_idx" ON "timer_sessions"("buffer_exceeded");
CREATE INDEX "timer_sessions_was_expired_idx" ON "timer_sessions"("was_expired");
CREATE INDEX "timer_sessions_completion_delay_minutes_idx" ON "timer_sessions"("completion_delay_minutes");

-- SubtaskPerformanceLog indexes
CREATE INDEX "subtask_performance_logs_user_id_idx" ON "subtask_performance_logs"("user_id");
CREATE INDEX "subtask_performance_logs_subtask_id_idx" ON "subtask_performance_logs"("subtask_id");
CREATE INDEX "subtask_performance_logs_task_id_idx" ON "subtask_performance_logs"("task_id");
CREATE INDEX "subtask_performance_logs_user_id_created_at_idx" ON "subtask_performance_logs"("user_id", "created_at");
CREATE INDEX "subtask_performance_logs_timer_session_id_idx" ON "subtask_performance_logs"("timer_session_id");

-- ============================================================================
-- Migration complete
-- ============================================================================
