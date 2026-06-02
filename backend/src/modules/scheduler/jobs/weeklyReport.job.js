import { UserRepository } from "../../../repositories/user.repository.js";
import { ReportingService } from "../../../services/reporting.service.js";
import { SchedulerRunRepository } from "../../../repositories/schedulerRun.repository.js";
import { logger } from "../../../core/helpers.js";

const JOB_NAME = "weekly_report";
const BATCH_SIZE = 50;

const getISOWeekNumber = (date) => {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const week1 = new Date(d.getUTCFullYear(), 0, 4);
  return 1 + Math.round(((d - week1) / 86400000 - 3 + ((week1.getUTCDay() + 6) % 7)) / 7);
};

const handler = async () => {
  const existingRun = await SchedulerRunRepository.findRunning(JOB_NAME);
  if (existingRun) {
    logger.info(`[WeeklyReportJob] Already running, skipping.`);
    return;
  }

  const run = await SchedulerRunRepository.create(JOB_NAME);
  const errors = [];
  let processed = 0;

  try {
    const now = new Date();
    const weekNumber = getISOWeekNumber(now);
    const year = now.getUTCFullYear();

    const users = await UserRepository.findAll();
    logger.info(`[WeeklyReportJob] Processing ${users.length} users for W${weekNumber}/${year}`);

    for (let i = 0; i < users.length; i += BATCH_SIZE) {
      const batch = users.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (user) => {
          try {
            await ReportingService.computeWeeklyReport(user.id, weekNumber, year);
          } catch (err) {
            errors.push(`User ${user.id}: ${err.message}`);
            logger.error(`[WeeklyReportJob] Failed ${user.id}: ${err.message}`);
          }
        })
      );
      processed += batch.length;
    }

    await SchedulerRunRepository.complete(run.id, processed, errors);
    logger.info(`[WeeklyReportJob] Done. Processed: ${processed}, Errors: ${errors.length}`);
  } catch (err) {
    logger.error(`[WeeklyReportJob] Fatal: ${err.message}`);
    await SchedulerRunRepository.fail(run.id, [err.message]);
    throw err;
  }
};

export default handler;
