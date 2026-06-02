/**
 * Compute Subtask Patterns Job — runs at 1 AM daily.
 * Computes subtask pattern summaries for all active users.
 * Idempotent: uses SchedulerRun to prevent duplicate runs.
 */

import { SubtaskPatternService } from "../../../services/subtaskPattern.service.js";
import { SchedulerRunRepository } from "../../../repositories/schedulerRun.repository.js";
import { logger } from "../../../core/helpers.js";
import prisma from "../../../db/index.js";

const JOB_NAME = "learn_subtask_patterns";
const BATCH_SIZE = 50;
const WINDOW_DAYS = 30;

/**
 * Get all users who have SubtaskPerformanceLogs in the last N days.
 * @param {number} windowDays
 * @returns {Promise<Array<string>>} - Array of unique user IDs
 */
async function getActiveUsers(windowDays) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - windowDays);

  const users = await prisma.subtaskPerformanceLog.findMany({
    where: {
      createdAt: { gte: startDate },
    },
    select: { userId: true },
    distinct: ["userId"],
  });

  return users.map((u) => u.userId);
}

/**
 * Upsert a single pattern summary to the database.
 * @param {string} userId
 * @param {string} groupKey
 * @param {Object} stats
 * @param {Object} avoidance
 * @param {Object} energy
 */
async function upsertPatternSummary(userId, groupKey, stats, avoidance, energy) {
  const groupBy = groupKey.startsWith("position-") ? "position" : "cluster";
  const groupLabel = groupKey.replace(/^(cluster|position)-/, "");

  let avoidScore = 0;
  if (avoidance.position.detected && avoidance.position.details[groupKey]) {
    avoidScore = avoidance.position.details[groupKey].score || 0;
  } else if (avoidance.cluster.detected && avoidance.cluster.scores[groupLabel]) {
    avoidScore = avoidance.cluster.scores[groupLabel] || 0;
  }

  await prisma.subtaskPatternSummary.upsert({
    where: {
      userId_similarityGroup_windowDays: {
        userId,
        similarityGroup: groupKey,
        windowDays: WINDOW_DAYS,
      },
    },
    update: {
      groupLabel,
      subtaskTitles: stats.sampleTitles || [],
      totalCount: stats.totalSessions,
      avgRating: stats.avgRating,
      avgCompletionDelayMinutes: stats.avgDelay,
      skippedCount: stats.skippedCount || 0,
      expiredCount: stats.expiredCount || 0,
      skippedRatio: stats.skippedRatio || 0,
      expiredRatio: stats.expiredRatio || 0,
      trend: stats.trend || "stable",
      computedAt: new Date(),
    },
    create: {
      userId,
      similarityGroup: groupKey,
      groupLabel,
      subtaskTitles: stats.sampleTitles || [],
      totalCount: stats.totalSessions,
      avgRating: stats.avgRating,
      avgCompletionDelayMinutes: stats.avgDelay,
      skippedCount: stats.skippedCount || 0,
      expiredCount: stats.expiredCount || 0,
      skippedRatio: stats.skippedRatio || 0,
      expiredRatio: stats.expiredRatio || 0,
      trend: stats.trend || "stable",
      windowDays: WINDOW_DAYS,
      computedAt: new Date(),
    },
  });
}

/**
 * Compute patterns for a single user.
 * @param {string} userId
 * @returns {Promise<number>} - Number of patterns computed
 */
async function computeUserPatterns(userId) {
  const patterns = await SubtaskPatternService.computeAllPatterns(userId, {
    windowDays: WINDOW_DAYS,
  });

  if (!patterns.groupedPatterns || Object.keys(patterns.groupedPatterns).length === 0) {
    return 0;
  }

  // Upsert each group pattern
  for (const [groupKey, stats] of Object.entries(patterns.groupedPatterns)) {
    await upsertPatternSummary(
      userId,
      groupKey,
      stats,
      patterns.avoidance,
      patterns.energy
    );
  }

  return Object.keys(patterns.groupedPatterns).length;
}

/**
 * Main job handler.
 */
const handler = async () => {
  // Idempotency check
  const existingRun = await SchedulerRunRepository.findRunning(JOB_NAME);
  if (existingRun) {
    logger.info(`[ComputeSubtaskPatternsJob] Already running, skipping. Run ID: ${existingRun.id}`);
    return;
  }

  const run = await SchedulerRunRepository.create(JOB_NAME);
  const errors = [];
  let processed = 0;

  try {
    // Get all users with performance logs in the last 30 days
    const userIds = await getActiveUsers(WINDOW_DAYS);

    logger.info(`[ComputeSubtaskPatternsJob] Processing ${userIds.length} active users`);

    // Process in batches
    for (let i = 0; i < userIds.length; i += BATCH_SIZE) {
      const batch = userIds.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (userId) => {
          try {
            const patternsCount = await computeUserPatterns(userId);
            logger.info(`[ComputeSubtaskPatternsJob] User ${userId}: ${patternsCount} patterns computed`);
          } catch (err) {
            errors.push(`User ${userId}: ${err.message}`);
            logger.error(`[ComputeSubtaskPatternsJob] Failed for user ${userId}: ${err.message}`);
          }
        })
      );
      processed += batch.length;
    }

    await SchedulerRunRepository.complete(run.id, processed, errors);
    logger.info(`[ComputeSubtaskPatternsJob] Completed. Processed: ${processed}, Errors: ${errors.length}`);
  } catch (err) {
    logger.error(`[ComputeSubtaskPatternsJob] Fatal error: ${err.message}`);
    await SchedulerRunRepository.fail(run.id, [err.message]);
    throw err;
  }
};

export default handler;
