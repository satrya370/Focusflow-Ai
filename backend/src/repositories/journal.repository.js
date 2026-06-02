import prisma from "../db/index.js";

/**
 * Journal Repository — Prisma queries for Journal model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const JournalRepository = {
  /**
   * Find all journals for a user
   * @param {string} userId
   * @param {Object} filters - { mood, limit, offset }
   * @returns {Promise<Array>}
   */
  findAll(userId, filters = {}) {
    const { mood, limit = 20, offset = 0 } = filters;
    return prisma.journal.findMany({
      where: {
        userId,
        ...(mood && { mood }),
      },
      include: {
        blockerLogs: true,
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    });
  },

  /**
   * Find a single journal by ID
   * @param {string} id
   * @returns {Promise<Object|null>}
   */
  findById(id) {
    return prisma.journal.findUnique({
      where: { id },
      include: {
        blockerLogs: true,
      },
    });
  },

  /**
   * Create a new journal entry
   * @param {string} userId
   * @param {Object} data - { content, mood?, tags? }
   * @returns {Promise<Object>}
   */
  create(userId, data) {
    return prisma.journal.create({
      data: {
        userId,
        content: data.content,
        mood: data.mood || null,
        stress: data.stress || null,
        tags: data.tags || [],
      },
    });
  },

  /**
   * Update a journal (e.g., after AI review)
   * @param {string} id
   * @param {Object} data - { content?, mood?, tags?, reviewedAt? }
   * @returns {Promise<Object>}
   */
  update(id, data) {
    return prisma.journal.update({
      where: { id },
      data: {
        ...data,
        ...(data.reviewedAt && { reviewedAt: new Date() }),
      },
    });
  },

  /**
   * Delete a journal
   * @param {string} id
   * @param {string} userId
   * @returns {Promise<Object>}
   */
  delete(id, userId) {
    return prisma.journal.deleteMany({ where: { id, userId } });
  },

  /**
   * Find journals within a date range
   * @param {string} userId
   * @param {Date} startDate
   * @param {Date} endDate
   * @returns {Promise<Array>}
   */
  findByDateRange(userId, startDate, endDate) {
    return prisma.journal.findMany({
      where: {
        userId,
        createdAt: { gte: startDate, lte: endDate },
      },
      include: { blockerLogs: true },
      orderBy: { createdAt: "desc" },
    });
  },

  /**
   * Count journals by mood for a user
   * @param {string} userId
   * @returns {Promise<Array>}
   */
  countByMood(userId) {
    return prisma.journal.groupBy({
      by: ["mood"],
      where: { userId },
      _count: { mood: true },
    });
  },
};