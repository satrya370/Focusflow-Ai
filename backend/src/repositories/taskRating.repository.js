import prisma from "../db/index.js";

export const TaskRatingRepository = {
  findAll(userId, filters = {}) {
    const { taskId, subtaskId, limit = 50 } = filters;
    return prisma.taskRating.findMany({
      where: {
        userId,
        ...(taskId && { taskId }),
        ...(subtaskId && { subtaskId }),
      },
      include: {
        task: { select: { id: true, title: true } },
        subtask: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  findById(id) {
    return prisma.taskRating.findUnique({ where: { id } });
  },

  create(data) {
    return prisma.taskRating.create({ data });
  },

  // Get average rating for a task
  getAverageForTask(taskId) {
    return prisma.taskRating
      .aggregate({
        where: { taskId },
        _avg: { rating: true },
        _count: { rating: true },
      })
      .then((result) => ({
        average: result._avg.rating || 0,
        count: result._count.rating,
      }));
  },

  // Get ratings by date range
  findByDateRange(userId, startDate, endDate) {
    return prisma.taskRating.findMany({
      where: { userId, createdAt: { gte: startDate, lte: endDate } },
      orderBy: { createdAt: "desc" },
    });
  },

  delete(id) {
    return prisma.taskRating.delete({ where: { id } });
  },
};