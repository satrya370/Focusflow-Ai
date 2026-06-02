import prisma from "../db/index.js";

/**
 * DailySummary Repository — Prisma queries for DailySummary model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const DailySummaryRepository = {
  /**
   * Upsert a daily summary for a user by date
   * @param {string} userId
   * @param {Date} date - The date being summarized (Date, no time)
   * @param {Object} data - Fields to upsert
   * @returns {Promise<Object>}
   */
  upsert(userId, date, data) {
    return prisma.dailySummary.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, ...data },
      update: { ...data, generatedAt: new Date() },
    });
  },

  /**
   * Find a daily summary for a specific user and date
   * @param {string} userId
   * @param {Date} date
   * @returns {Promise<Object|null>}
   */
  findByDate(userId, date) {
    return prisma.dailySummary.findUnique({
      where: { userId_date: { userId, date } },
    });
  },

  /**
   * Find daily summaries within a date range
   * @param {string} userId
   * @param {Date} startDate
   * @param {Date} endDate
   * @returns {Promise<Array>}
   */
  findByDateRange(userId, startDate, endDate) {
    return prisma.dailySummary.findMany({
      where: { userId, date: { gte: startDate, lte: endDate } },
      orderBy: { date: "asc" },
    });
  },

  /**
   * Delete summaries older than a given date (data retention)
   * @param {Date} beforeDate
   * @returns {Promise<{ count: number }>}
   */
  deleteOld(beforeDate) {
    return prisma.dailySummary.deleteMany({
      where: { date: { lt: beforeDate } },
    });
  },
};