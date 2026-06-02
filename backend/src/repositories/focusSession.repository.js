import prisma from "../db/index.js";

/**
 * FocusSession Repository — Prisma queries for FocusSession model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const FocusSessionRepository = {
  /**
   * Find all sessions for a user
   * @param {string} userId
   * @param {Object} filters - { status, taskId, limit }
   * @returns {Promise<Array>}
   */
  findAll(userId, filters = {}) {
    const { status, taskId, limit = 50 } = filters;
    return prisma.focusSession.findMany({
      where: {
        userId,
        ...(status && { status }),
        ...(taskId && { taskId }),
      },
      include: {
        task: { select: { id: true, title: true } },
      },
      orderBy: { startedAt: "desc" },
      take: limit,
    });
  },

  /**
   * Find a single session by ID
   * @param {string} id
   * @returns {Promise<Object|null>}
   */
  findById(id) {
    return prisma.focusSession.findUnique({
      where: { id },
      include: {
        task: { select: { id: true, title: true, userId: true } },
      },
    });
  },

  /**
   * Find active session for a user (most recent)
   * @param {string} userId
   * @returns {Promise<Object|null>}
   */
  findActive(userId) {
    return prisma.focusSession.findFirst({
      where: { userId, status: "active" },
      orderBy: { startedAt: "desc" },
    });
  },

  /**
   * Create a new focus session (start)
   * @param {string} userId
   * @param {Object} data - { taskId?, plannedMinutes }
   * @returns {Promise<Object>}
   */
  create(userId, data) {
    return prisma.focusSession.create({
      data: {
        userId,
        taskId: data.taskId || null,
        plannedMinutes: data.plannedMinutes,
        startedAt: new Date(),
        status: "active",
      },
    });
  },

  /**
   * Complete a session
   * @param {string} id
   * @param {Object} data - { actualMinutes, rating?, note? }
   * @returns {Promise<Object>}
   */
  complete(id, data) {
    return prisma.focusSession.update({
      where: { id },
      data: {
        status: "completed",
        actualMinutes: data.actualMinutes,
        completedAt: new Date(),
        rating: data.rating || null,
        note: data.note || null,
        isOverfocus: data.isOverfocus || false,
        overfocusReasons: data.overfocusReasons || null,
      },
    });
  },

  /**
   * Cancel a session
   * @param {string} id
   * @param {string} userId
   * @returns {Promise<Object>}
   */
  cancel(id, userId) {
    return prisma.focusSession.updateMany({
      where: { id, userId, status: "active" },
      data: {
        status: "cancelled",
        cancelledAt: new Date(),
      },
    });
  },

  /**
   * Get sessions within a date range
   * @param {string} userId
   * @param {Date} startDate
   * @param {Date} endDate
   * @returns {Promise<Array>}
   */
  findByDateRange(userId, startDate, endDate) {
    return prisma.focusSession.findMany({
      where: {
        userId,
        startedAt: { gte: startDate, lte: endDate },
      },
      orderBy: { startedAt: "desc" },
    });
  },

  /**
   * Get completed sessions within a date range
   * @param {string} userId
   * @param {Date} startDate
   * @param {Date} endDate
   * @returns {Promise<Array>}
   */
  findCompletedByDateRange(userId, startDate, endDate) {
    return prisma.focusSession.findMany({
      where: {
        userId,
        status: "completed",
        startedAt: { gte: startDate, lte: endDate },
      },
      orderBy: { startedAt: "desc" },
    });
  },

  /**
   * Count total focus minutes for a user in a date range
   * @param {string} userId
   * @param {Date} startDate
   * @param {Date} endDate
   * @returns {Promise<number>}
   */
  sumMinutesByDateRange(userId, startDate, endDate) {
    return prisma.focusSession
      .aggregate({
        where: {
          userId,
          status: "completed",
          startedAt: { gte: startDate, lte: endDate },
        },
        _sum: { actualMinutes: true },
      })
      .then((result) => result._sum.actualMinutes || 0);
  },
};