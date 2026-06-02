import prisma from "../db/index.js";

/**
 * DailyInsight Repository — Prisma queries for DailyInsight model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const DailyInsightRepository = {
  /**
   * Upsert a daily insight for a user by date
   * @param {string} userId
   * @param {Date} date - The date being summarized (Date, no time)
   * @param {Object} data - Fields to upsert
   * @returns {Promise<Object>}
   */
  async upsert(userId, date, data) {
    const result = await prisma.dailyInsight.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, ...data },
      update: { ...data, generatedAt: new Date() },
    });
    return JSON.parse(JSON.stringify(result));
  },

  /**
   * Find a daily insight for a specific user and date
   * @param {string} userId
   * @param {Date} date
   * @returns {Promise<Object|null>}
   */
  async findByDate(userId, date) {
    const result = await prisma.dailyInsight.findUnique({
      where: { userId_date: { userId, date } },
    });
    return result ? JSON.parse(JSON.stringify(result)) : null;
  },

  /**
   * Find recent daily insights for a user
   * @param {string} userId
   * @param {number} limit - Number of insights to return
   * @returns {Promise<Array>}
   */
  async findByUser(userId, limit = 7) {
    const results = await prisma.dailyInsight.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: limit,
    });
    return JSON.parse(JSON.stringify(results));
  },

  /**
   * Delete insights older than a given date (data retention)
   * @param {Date} beforeDate
   * @returns {Promise<{ count: number }>}
   */
  deleteOld(beforeDate) {
    return prisma.dailyInsight.deleteMany({
      where: { date: { lt: beforeDate } },
    });
  },
};
