/**
 * Generate Reflexive Questions Job — runs every 2 hours.
 * Generates AI-powered reflexive questions based on user behavior triggers.
 * Idempotent: uses SchedulerRun to prevent duplicate runs.
 */

import { ReflexiveQuestionService } from "../../../services/reflexiveQuestion.service.js";
import { BehaviorProfileService } from "../../../services/behaviorProfile.service.js";
import { SchedulerRunRepository } from "../../../repositories/schedulerRun.repository.js";
import { UserBehaviorProfileRepository } from "../../../repositories/userBehaviorProfile.repository.js";
import { logger } from "../../../core/helpers.js";

const JOB_NAME = "generate_reflexive_questions";
const BATCH_SIZE = 50;

async function generateForUser(userId) {
  // Ensure profile is up-to-date first
  await BehaviorProfileService.updateProfile(userId);
  const questions = await ReflexiveQuestionService.generateQuestions(userId);
  logger.info(`[GenerateReflexiveQuestionsJob] Generated ${questions.length} questions for ${userId}`);
  return questions.length;
}

const handler = async () => {
  const existingRun = await SchedulerRunRepository.findRunning(JOB_NAME);
  if (existingRun) {
    logger.info(`[GenerateReflexiveQuestionsJob] Already running, skipping.`);
    return;
  }

  const run = await SchedulerRunRepository.create(JOB_NAME);
  const errors = [];

  try {
    // Get all users with a behavior profile (active users)
    const profiles = await UserBehaviorProfileRepository.findAll();
    const userIds = profiles.map((p) => p.userId);
    logger.info(`[GenerateReflexiveQuestionsJob] Processing ${userIds.length} users`);

    for (let i = 0; i < userIds.length; i += BATCH_SIZE) {
      const batch = userIds.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (userId) => {
          try {
            await generateForUser(userId);
          } catch (err) {
            errors.push(`User ${userId}: ${err.message}`);
            logger.error(`[GenerateReflexiveQuestionsJob] Failed for ${userId}: ${err.message}`);
          }
        })
      );
    }

    await SchedulerRunRepository.complete(run.id, userIds.length, errors);
    logger.info(`[GenerateReflexiveQuestionsJob] Done. Processed: ${userIds.length}, Errors: ${errors.length}`);
  } catch (err) {
    logger.error(`[GenerateReflexiveQuestionsJob] Fatal: ${err.message}`);
    await SchedulerRunRepository.fail(run.id, [err.message]);
    throw err;
  }
};

export default handler;
