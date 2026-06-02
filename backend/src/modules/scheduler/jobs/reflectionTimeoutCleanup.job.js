/**
 * Reflection Timeout Cleanup — runs every 15 minutes.
 * Expires sessions where user hasn't responded within 15 minutes.
 */

import { ReflexiveQuestionService } from "../../../services/reflexiveQuestion.service.js";
import { logger } from "../../../core/helpers.js";

const handler = async () => {
  try {
    const expired = await ReflexiveQuestionService.expireTimedOutSessions();
    if (expired > 0) {
      logger.info(`[TimeoutCleanup] Expired ${expired} sessions`);
    }
  } catch (err) {
    logger.error(`[TimeoutCleanup] Failed: ${err.message}`);
  }
};

export default handler;
