import prisma from "../db/index.js";

export const SchedulerRunRepository = {
  // Find a running job by name (for idempotency check)
  findRunning(jobName) {
    return prisma.schedulerRun.findFirst({
      where: { jobName, status: "running" },
      orderBy: { startedAt: "desc" },
    });
  },

  // Create a new scheduler run record
  create(jobName) {
    return prisma.schedulerRun.create({
      data: { jobName, status: "running" },
    });
  },

  // Mark a run as completed
  complete(id, usersProcessed = 0, errors = []) {
    return prisma.schedulerRun.update({
      where: { id },
      data: {
        status: "completed",
        completedAt: new Date(),
        usersProcessed,
        errors: errors.length > 0 ? errors : undefined,
      },
    });
  },

  // Mark a run as failed
  fail(id, errors = []) {
    return prisma.schedulerRun.update({
      where: { id },
      data: {
        status: "failed",
        completedAt: new Date(),
        errors: errors.length > 0 ? errors : undefined,
      },
    });
  },

  // Get recent runs for monitoring
  findRecent(limit = 20) {
    return prisma.schedulerRun.findMany({
      orderBy: { startedAt: "desc" },
      take: limit,
    });
  },

  // Get runs for a specific job
  findByJob(jobName, limit = 10) {
    return prisma.schedulerRun.findMany({
      where: { jobName },
      orderBy: { startedAt: "desc" },
      take: limit,
    });
  },
};