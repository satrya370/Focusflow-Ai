import { UserRepository } from "../../../repositories/user.repository.js";
import { ReportingService } from "../../../services/reporting.service.js";
import { SchedulerRunRepository } from "../../../repositories/schedulerRun.repository.js";
import { logger } from "../../../core/helpers.js";

const JOB_NAME = "monthly_report";
const BATCH_SIZE = 50;

const handler = async () => {
  const existingRun = await SchedulerRunRepository.findRunning(JOB_NAME);
  if (existingRun) {
    logger.info(`[MonthlyReportJob] Already running, skipping.`);
    return;
  }

  const run = await SchedulerRunRepository.create(JOB_NAME);
  const errors = [];
  let processed = 0;

  try {
    const now = new Date();
    // Compute for previous month
    const year = now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
    const month = now.getUTCMonth() === 0 ? 12 : now.getUTCMonth();

    const users = await UserRepository.findAll();
    logger.info(`[MonthlyReportJob] Processing ${users.length} users for ${year}-${month}`);

    for (let i = 0; i < users.length; i += BATCH_SIZE) {
      const batch = users.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (user) => {
          try {
            await ReportingService.computeMonthlyReport(user.id, year, month);
          } catch (err) {
            errors.push(`User ${user.id}: ${err.message}`);
            logger.error(`[MonthlyReportJob] Failed ${user.id}: ${err.message}`);
          }
        })
      );
      processed += batch.length;
    }

    await SchedulerRunRepository.complete(run.id, processed, errors);
    logger.info(`[MonthlyReportJob] Done. Processed: ${processed}, Errors: ${errors.length}`);
  } catch (err) {
    logger.error(`[MonthlyReportJob] Fatal: ${err.message}`);
    await SchedulerRunRepository.fail(run.id, [err.message]);
    throw err;
  }
};

export default handler;
