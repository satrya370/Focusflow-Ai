import prisma from "../db/index.js";

export const HabitRepository = {
  findAll(userId, filters = {}) {
    const { isActive } = filters;
    return prisma.habit.findMany({
      where: { userId, ...(isActive !== undefined && { isActive }) },
      include: { logs: { take: 7, orderBy: { completedAt: "desc" } } },
      orderBy: { createdAt: "asc" },
    });
  },

  findById(id) {
    return prisma.habit.findUnique({
      where: { id },
      include: { logs: { orderBy: { completedAt: "desc" } } },
    });
  },

  create(userId, data) {
    return prisma.habit.create({ data: { ...data, userId } });
  },

  update(id, data) {
    return prisma.habit.update({ where: { id }, data });
  },

  delete(id) {
    return prisma.habit.delete({ where: { id } });
  },

  // HabitLog methods
  logCompletion(habitId, userId, date) {
    return prisma.habitLog.create({
      data: { habitId, userId, completedAt: date || new Date() },
    });
  },

  removeLog(habitId, date) {
    return prisma.habitLog.deleteMany({
      where: { habitId, completedAt: date },
    });
  },

  getLogs(habitId, sinceDate) {
    return prisma.habitLog.findMany({
      where: { habitId, completedAt: { gte: sinceDate } },
      orderBy: { completedAt: "desc" },
    });
  },

  /**
   * Find all habit logs for a user within a date range
   * @param {string} userId
   * @param {Date} startDate
   * @param {Date} endDate
   * @returns {Promise<Array>}
   */
  findByUserAndDateRange(userId, startDate, endDate) {
    return prisma.habitLog.findMany({
      where: { userId, completedAt: { gte: startDate, lte: endDate } },
      orderBy: { completedAt: "desc" },
    });
  },

  /**
   * Find all active habits for a user (convenience method)
   * @param {string} userId
   * @returns {Promise<Array>}
   */
  findActiveByUser(userId) {
    return prisma.habit.findMany({
      where: { userId, isActive: true },
      include: { logs: { take: 7, orderBy: { completedAt: "desc" } } },
      orderBy: { createdAt: "asc" },
    });
  },
};