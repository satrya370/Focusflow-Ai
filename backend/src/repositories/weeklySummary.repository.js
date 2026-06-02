import prisma from "../db/index.js";

/**
 * WeeklySummary Repository — Prisma queries for WeeklySummary model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const WeeklySummaryRepository = {
  /**
   * Upsert a weekly summary for a user by week + year
   * @param {string} userId
   * @param {number} weekNumber
   * @param {number} year
   * @param {Object} data - Fields to upsert
   * @returns {Promise<Object>}
   */
  upsert(userId, weekNumber, year, data) {
    return prisma.weeklySummary.upsert({
      where: { userId_weekNumber_year: { userId, weekNumber, year } },
      create: { userId, weekNumber, year, ...data },
      update: { ...data, generatedAt: new Date() },
    });
  },

  /**
   * Find a weekly summary for a specific user, week, and year
   * @param {string} userId
   * @param {number} weekNumber
   * @param {number} year
   * @returns {Promise<Object|null>}
   */
  findByWeek(userId, weekNumber, year) {
    return prisma.weeklySummary.findUnique({
      where: { userId_weekNumber_year: { userId, weekNumber, year } },
    });
  },

  /**
   * Find all weekly summaries for a user in a given year
   * @param {string} userId
   * @param {number} year
   * @returns {Promise<Array>}
   */
  findByYear(userId, year) {
    return prisma.weeklySummary.findMany({
      where: { userId, year },
      orderBy: { weekNumber: "asc" },
    });
  },

  /**
   * Find weekly summaries within a date range
   * @param {string} userId
   * @param {Date} startDate
   * @param {Date} endDate
   * @returns {Promise<Array>}
   */
  findByDateRange(userId, startDate, endDate) {
    return prisma.weeklySummary.findMany({
      where: {
        userId,
        weekStartDate: { gte: startDate },
        weekEndDate: { lte: endDate },
      },
      orderBy: { weekNumber: "asc" },
    });
  },
};