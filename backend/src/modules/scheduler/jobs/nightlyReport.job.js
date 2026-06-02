import { UserRepository } from "../../../repositories/user.repository.js";
import { ReportingService } from "../../../services/reporting.service.js";
import { SchedulerRunRepository } from "../../../repositories/schedulerRun.repository.js";
import { logger } from "../../../core/helpers.js";

const JOB_NAME = "nightly_report";
const BATCH_SIZE = 50;

const handler = async () => {
  const existingRun = await SchedulerRunRepository.findRunning(JOB_NAME);
  if (existingRun) {
    logger.info(`[NightlyReportJob] Already running, skipping.`);
    return;
  }

  const run = await SchedulerRunRepository.create(JOB_NAME);
  const errors = [];
  let processed = 0;

  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 7);
    const users = await UserRepository.findActiveSince(sevenDaysAgo);

    const yesterday = new Date();
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    yesterday.setUTCHours(0, 0, 0, 0);

    logger.info(`[NightlyReportJob] Processing ${users.length} active users`);

    for (let i = 0; i < users.length; i += BATCH_SIZE) {
      const batch = users.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (user) => {
          try {
            await ReportingService.computeDailyReport(user.id, yesterday);
          } catch (err) {
            errors.push(`User ${user.id}: ${err.message}`);
            logger.error(`[NightlyReportJob] Failed ${user.id}: ${err.message}`);
          }
        })
      );
      processed += batch.length;
    }

    await SchedulerRunRepository.complete(run.id, processed, errors);
    logger.info(`[NightlyReportJob] Done. Processed: ${processed}, Errors: ${errors.length}`);
  } catch (err) {
    logger.error(`[NightlyReportJob] Fatal: ${err.message}`);
    await SchedulerRunRepository.fail(run.id, [err.message]);
    throw err;
  }
};

export default handler;
