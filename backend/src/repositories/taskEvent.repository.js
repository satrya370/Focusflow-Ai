import prisma from "../db/index.js";

export const TaskEventRepository = {
  findAll(userId, filters = {}) {
    const { taskId, subtaskId, eventType, limit = 100 } = filters;
    return prisma.taskEvent.findMany({
      where: {
        userId,
        ...(taskId && { taskId }),
        ...(subtaskId && { subtaskId }),
        ...(eventType && { eventType }),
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
    return prisma.taskEvent.findUnique({ where: { id } });
  },

  create(data) {
    return prisma.taskEvent.create({ data });
  },

  // Log a status change event (with metadata)
  logStatusChange(userId, taskId, previousStatus, newStatus, note = null, subtaskId = null) {
    return prisma.taskEvent.create({
      data: {
        userId,
        taskId,
        ...(subtaskId && { subtaskId }),
        eventType: "status_changed",
        note,
        metadata: { previousStatus, newStatus },
      },
    });
  },

  // Count events by type for a user
  countByType(userId, sinceDate) {
    return prisma.taskEvent.groupBy({
      by: ["eventType"],
      where: { userId, createdAt: { gte: sinceDate } },
      _count: { eventType: true },
      orderBy: { _count: { eventType: "desc" } },
    });
  },

  // Find events by date range
  findByDateRange(userId, startDate, endDate) {
    return prisma.taskEvent.findMany({
      where: {
        userId,
        createdAt: { gte: startDate, lte: endDate },
      },
      orderBy: { createdAt: "desc" },
    });
  },
};