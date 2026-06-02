import prisma from "../db/index.js";

/**
 * SubtaskPerformanceLog Repository — Prisma queries for SubtaskPerformanceLog model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const SubtaskPerformanceRepository = {
  /**
   * Create a performance log entry for a completed timer session
   * @param {Object} data - performance log data
   * @returns {Promise<Object>}
   */
  create(data) {
    return prisma.subtaskPerformanceLog.create({
      data,
    });
  },

  /**
   * Find all performance logs for a subtask
   * @param {string} subtaskId
   * @returns {Promise<Array>}
   */
  findBySubtaskId(subtaskId) {
    return prisma.subtaskPerformanceLog.findMany({
      where: { subtaskId },
      orderBy: { createdAt: "desc" },
    });
  },

  /**
   * Find all performance logs for a task
   * @param {string} taskId
   * @returns {Promise<Array>}
   */
  findByTaskId(taskId) {
    return prisma.subtaskPerformanceLog.findMany({
      where: { taskId },
      orderBy: { createdAt: "desc" },
    });
  },

  /**
   * Find performance logs for a user within a date range
   * @param {string} userId
   * @param {Date} startDate
   * @param {Date} endDate
   * @returns {Promise<Array>}
   */
  findByDateRange(userId, startDate, endDate) {
    return prisma.subtaskPerformanceLog.findMany({
      where: {
        userId,
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  /**
   * Get recent sessions for escalation detection
   * @param {string} taskId
   * @param {number} limit - number of recent sessions to fetch
   * @returns {Promise<Array>}
   */
  findRecentByTaskId(taskId, limit = 10) {
    return prisma.subtaskPerformanceLog.findMany({
      where: { taskId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  /**
   * Count expired sessions for a user
   * @param {string} userId
   * @param {Object} filters - { startDate?, endDate? }
   * @returns {Promise<number>}
   */
  countExpired(userId, filters = {}) {
    const { startDate, endDate } = filters;
    return prisma.subtaskPerformanceLog.count({
      where: {
        userId,
        wasExpired: true,
        ...(startDate && { createdAt: { gte: startDate } }),
        ...(endDate && { createdAt: { lte: endDate } }),
      },
    });
  },

  /**
   * Get average completion delay for a subtask
   * @param {string} subtaskId
   * @returns {Promise<number>}
   */
  async getAvgCompletionDelay(subtaskId) {
    const result = await prisma.subtaskPerformanceLog.aggregate({
      where: { subtaskId, wasExpired: false },
      _avg: { completionDelayMinutes: true },
    });
    return result._avg.completionDelayMinutes || 0;
  },

  /**
   * Get performance stats for a user
   * @param {string} userId
   * @param {Object} filters - { startDate?, endDate? }
   * @returns {Promise<Object>}
   */
  async getStats(userId, filters = {}) {
    const { startDate, endDate } = filters;
    const where = {
      userId,
      ...(startDate && { createdAt: { gte: startDate } }),
      ...(endDate && { createdAt: { lte: endDate } }),
    };

    const [total, expired, overfocus, avgDelay] = await Promise.all([
      prisma.subtaskPerformanceLog.count({ where }),
      prisma.subtaskPerformanceLog.count({ where: { ...where, wasExpired: true } }),
      prisma.subtaskPerformanceLog.count({ where: { ...where, isOverfocus: true } }),
      prisma.subtaskPerformanceLog.aggregate({
        where: { ...where, wasExpired: false },
        _avg: { completionDelayMinutes: true },
      }),
    ]);

    return {
      totalSessions: total,
      expiredCount: expired,
      overfocusCount: overfocus,
      avgCompletionDelay: avgDelay._avg.completionDelayMinutes || 0,
    };
  },

  /**
   * Update rating for a performance log entry
   * @param {string} timerSessionId
   * @param {number} rating
   * @param {Date} ratedAt
   * @returns {Promise<Object>}
   */
  updateRating(timerSessionId, rating, ratedAt) {
    return prisma.subtaskPerformanceLog.updateMany({
      where: { timerSessionId },
      data: { rating, ratedAt },
    });
  },
};
