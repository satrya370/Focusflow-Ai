import prisma from "../db/index.js";

/** Strip Prisma proxy wrapper, return a plain JS object */
function _toPlainObj(obj) {
  if (obj == null) return obj;
  return JSON.parse(JSON.stringify(obj));
}

/**
 * SubtaskPatternSummary Repository — Prisma queries for SubtaskPatternSummary model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const SubtaskPatternSummaryRepository = {
  /**
   * Upsert a pattern summary for a user + similarityGroup + computedAt date.
   * Overwrites existing metrics on the same day; creates a new row otherwise.
   * @param {string} userId
   * @param {Object} data - Fields to upsert (excludes userId, similarityGroup, computedAt)
   * @returns {Promise<Object>}
   */
  upsert(userId, data) {
    const { similarityGroup, windowDays, computedAt, ...rest } = data;
    return prisma.subtaskPatternSummary
      .upsert({
        where: {
          userId_similarityGroup_windowDays: {
            userId,
            similarityGroup,
            windowDays,
          },
        },
        create: { userId, similarityGroup, windowDays, computedAt: computedAt || new Date(), ...rest },
        update: { computedAt: computedAt || new Date(), ...rest },
      })
      .then(_toPlainObj);
  },

  /**
   * Find all pattern summaries for a user, ordered newest first.
   * @param {string} userId
   * @returns {Promise<Array>}
   */
  findByUserId(userId) {
    return prisma.subtaskPatternSummary
      .findMany({
        where: { userId },
        orderBy: { computedAt: "desc" },
      })
      .then((rows) => rows.map(_toPlainObj));
  },

  /**
   * Find pattern summaries for a specific similarity group.
   * @param {string} userId
   * @param {string} groupKey - similarityGroup value
   * @returns {Promise<Array>}
   */
  findByGroup(userId, groupKey) {
    return prisma.subtaskPatternSummary
      .findMany({
        where: { userId, similarityGroup: groupKey },
        orderBy: { computedAt: "desc" },
      })
      .then((rows) => rows.map(_toPlainObj));
  },

  /**
   * Find patterns with high avoidance (skipped or expired ratio above threshold).
   * @param {string} userId
   * @param {number} limit
   * @returns {Promise<Array>}
   */
  findHighAvoidance(userId, limit = 5) {
    return prisma.subtaskPatternSummary
      .findMany({
        where: {
          userId,
          skippedRatio: { gt: 0.5 },
        },
        orderBy: { skippedRatio: "desc" },
        take: limit,
      })
      .then((rows) => rows.map(_toPlainObj));
  },

  /**
   * Find patterns whose trend matches the given direction.
   * @param {string} userId
   * @param {"improving"|"declining"} direction
   * @param {number} limit
   * @returns {Promise<Array>}
   */
  findTrending(userId, direction, limit = 3) {
    if (!["improving", "declining"].includes(direction)) return Promise.resolve([]);
    return prisma.subtaskPatternSummary
      .findMany({
        where: { userId, trend: direction },
        orderBy: { computedAt: "desc" },
        take: limit,
      })
      .then((rows) => rows.map(_toPlainObj));
  },

  /**
   * Get the most recent computedAt date for a user.
   * @param {string} userId
   * @returns {Promise<Date|null>}
   */
  getLatestForUser(userId) {
    return prisma.subtaskPatternSummary
      .findFirst({
        where: { userId },
        orderBy: { computedAt: "desc" },
        select: { computedAt: true },
      })
      .then((row) => (row ? row.computedAt : null));
  },
};