/**
 * Nightly Reflection Job — runs at 9 PM daily.
 * Generates a full nightly reflection queue (Q1-Q5) for each active user.
 * Also cleans up timed-out sessions (>15 min inactivity).
 * Idempotent: checks for existing active session before creating.
 */

import { ReflexiveQuestionService } from "../../../services/reflexiveQuestion.service.js";
import { SchedulerRunRepository } from "../../../repositories/schedulerRun.repository.js";
import { UserBehaviorProfileRepository } from "../../../repositories/userBehaviorProfile.repository.js";
import { logger } from "../../../core/helpers.js";

const JOB_NAME = "nightly_reflection";
const BATCH_SIZE = 50;

async function processUser(userId) {
  const result = await ReflexiveQuestionService.generateNightlyReflection(userId);
  if (result) {
    logger.info(`[NightlyReflection] Session ${result.sessionId} for ${userId}`);
  }
  return result ? 1 : 0;
}

const handler = async () => {
  const existingRun = await SchedulerRunRepository.findRunning(JOB_NAME);
  if (existingRun) {
    logger.info(`[NightlyReflection] Already running, skipping.`);
    return;
  }

  const run = await SchedulerRunRepository.create(JOB_NAME);
  const errors = [];
  let processed = 0;

  try {
    // Clean up timed-out sessions first
    const expired = await ReflexiveQuestionService.expireTimedOutSessions();
    if (expired > 0) {
      logger.info(`[NightlyReflection] Expired ${expired} timed-out sessions`);
    }

    // Get all users with a behavior profile (active users)
    const profiles = await UserBehaviorProfileRepository.findAll();
    const userIds = profiles.map((p) => p.userId);
    logger.info(`[NightlyReflection] Processing ${userIds.length} users`);

    for (let i = 0; i < userIds.length; i += BATCH_SIZE) {
      const batch = userIds.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map(async (userId) => {
          try {
            return await processUser(userId);
          } catch (err) {
            errors.push(`User ${userId}: ${err.message}`);
            logger.error(`[NightlyReflection] Failed for ${userId}: ${err.message}`);
            return 0;
          }
        })
      );
      processed += results.reduce((s, r) => s + (r.status === "fulfilled" ? r.value : 0), 0);
    }

    await SchedulerRunRepository.complete(run.id, processed, errors);
    logger.info(`[NightlyReflection] Done. Sessions: ${processed}, Errors: ${errors.length}`);
  } catch (err) {
    logger.error(`[NightlyReflection] Fatal: ${err.message}`);
    await SchedulerRunRepository.fail(run.id, [err.message]);
    throw err;
  }
};

export default handler;
