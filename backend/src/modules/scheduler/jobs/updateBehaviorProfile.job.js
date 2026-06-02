import { UserRepository } from "../../../repositories/user.repository.js";
import { BehaviorProfileService } from "../../../services/behaviorProfile.service.js";
import { SchedulerRunRepository } from "../../../repositories/schedulerRun.repository.js";
import { logger } from "../../../core/helpers.js";

const JOB_NAME = "update_behavior_profile";
const BATCH_SIZE = 50;

/**
 * Update Behavior Profile Job — runs at midnight daily.
 * Updates UserBehaviorProfile for each active user.
 * Idempotent: uses SchedulerRun to prevent duplicate runs.
 */
const handler = async () => {
  const existingRun = await SchedulerRunRepository.findRunning(JOB_NAME);
  if (existingRun) {
    logger.info(`[UpdateBehaviorProfileJob] Already running, skipping. Run ID: ${existingRun.id}`);
    return;
  }

  const run = await SchedulerRunRepository.create(JOB_NAME);
  const errors = [];
  let processed = 0;

  try {
    // Get users with any recent activity in last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30);

    const users = await UserRepository.findActiveSince(thirtyDaysAgo);

    logger.info(`[UpdateBehaviorProfileJob] Processing ${users.length} active users`);

    for (let i = 0; i < users.length; i += BATCH_SIZE) {
      const batch = users.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (user) => {
          try {
            await BehaviorProfileService.updateProfile(user.id);
          } catch (err) {
            errors.push(`User ${user.id}: ${err.message}`);
            logger.error(`[UpdateBehaviorProfileJob] Failed for user ${user.id}: ${err.message}`);
          }
        })
      );
      processed += batch.length;
    }

    await SchedulerRunRepository.complete(run.id, processed, errors);
    logger.info(`[UpdateBehaviorProfileJob] Completed. Processed: ${processed}, Errors: ${errors.length}`);
  } catch (err) {
    logger.error(`[UpdateBehaviorProfileJob] Fatal error: ${err.message}`);
    await SchedulerRunRepository.fail(run.id, [err.message]);
    throw err;
  }
};

export default handler;