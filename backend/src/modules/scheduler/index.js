/**
 * Scheduler — Registers and starts all cron jobs.
 *
 * Jobs are registered with node-cron and use SchedulerRun for idempotency.
 *
 * Job cron schedule reference:
 *   - "0 23 * * *"     = 11:00 PM every day
 *   - "0 6 * * 1"      = 6:00 AM every Monday
 *   - "0 1 1 * *"      = 1:00 AM on 1st of every month
 *   - "0 1 * * *"      = 1:00 AM every day
 */

import cron from "node-cron";
import { logger } from "../../core/helpers.js";

import nightlyReportHandler from "./jobs/nightlyReport.job.js";
import weeklyReportHandler from "./jobs/weeklyReport.job.js";
import monthlyReportHandler from "./jobs/monthlyReport.job.js";
import updateBehaviorProfileHandler from "./jobs/updateBehaviorProfile.job.js";
import computeSubtaskPatternsHandler from "./jobs/computeSubtaskPatterns.job.js";
import generateReflexiveQuestionsHandler from "./jobs/generateReflexiveQuestions.job.js";
import nightlyReflectionHandler from "./jobs/nightlyReflection.job.js";
import reflectionTimeoutCleanupHandler from "./jobs/reflectionTimeoutCleanup.job.js";

const JOBS = [
  {
    name: "nightly_report",
    handler: nightlyReportHandler,
    schedule: "0 23 * * *",       // 11:00 PM daily
    description: "Compute DailySummary + AI daily report for each active user",
  },
  {
    name: "weekly_report",
    handler: weeklyReportHandler,
    schedule: "0 6 * * 1",        // Monday 6 AM
    description: "Compute WeeklySummary + AI weekly report for each active user",
  },
  {
    name: "monthly_report",
    handler: monthlyReportHandler,
    schedule: "0 1 1 * *",        // 1st of month 1 AM
    description: "Compute MonthlyReport + AI monthly report for each active user",
  },
  {
    name: "update_behavior_profile",
    handler: updateBehaviorProfileHandler,
    schedule: "0 0 * * *",        // Midnight daily
    description: "Update UserBehaviorProfile for each active user",
  },
  {
    name: "learn_subtask_patterns",
    handler: computeSubtaskPatternsHandler,
    schedule: "0 1 * * *",         // 1 AM daily
    description: "Compute SubtaskPatternSummary for each active user",
  },
  {
    name: "generate_reflexive_questions",
    handler: generateReflexiveQuestionsHandler,
    schedule: "0 */2 * * *",      // Every 2 hours
    description: "Generate reflexive questions based on behavior triggers",
  },
  {
    name: "nightly_reflection",
    handler: nightlyReflectionHandler,
    schedule: "5 21 * * *",       // 9:05 PM daily (before nightly_report)
    description: "Generate nightly reflection queue (Q1-Q5) for each active user",
  },
  {
    name: "reflection_timeout_cleanup",
    handler: reflectionTimeoutCleanupHandler,
    schedule: "*/15 * * * *",     // Every 15 minutes
    description: "Expire timed-out reflection sessions",
  },
];

export const startScheduler = () => {
  logger.info(`[Scheduler] Starting ${JOBS.length} job(s)...`);

  for (const job of JOBS) {
    cron.schedule(job.schedule, async () => {
      logger.info(`[Scheduler] Triggered: ${job.name}`);
      try {
        await job.handler();
        logger.info(`[Scheduler] Completed: ${job.name}`);
      } catch (err) {
        logger.error(`[Scheduler] Job ${job.name} threw: ${err.message}`);
      }
    });

    logger.info(`[Scheduler] Registered: ${job.name} — ${job.schedule} (${job.description})`);
  }

  logger.info("[Scheduler] All jobs started.");
};

export default { startScheduler };
