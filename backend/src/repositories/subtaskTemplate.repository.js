import prisma from "../db/index.js";

/**
 * SubtaskTemplate Repository — Prisma queries for SubtaskTemplate model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const SubtaskTemplateRepository = {
  /**
   * Create a new subtask template
   * @param {string} userId
   * @param {Object} data - Template fields
   * @returns {Promise<Object>}
   */
  create(userId, data) {
    return prisma.subtaskTemplate.create({
      data: { userId, ...data },
    });
  },

  /**
   * Find templates by user and optional category
   * @param {string} userId
   * @param {string|null} category
   * @returns {Promise<Array>}
   */
  findByUserAndCategory(userId, category) {
    return prisma.subtaskTemplate.findMany({
      where: { userId, ...(category && { category }) },
      orderBy: { successRate: "desc" },
    });
  },

  /**
   * Find top N templates by success rate for a user
   * @param {string} userId
   * @param {number} limit
   * @returns {Promise<Array>}
   */
  findTopByUser(userId, limit = 20) {
    return prisma.subtaskTemplate.findMany({
      where: { userId },
      orderBy: { successRate: "desc" },
      take: limit,
    });
  },

  /**
   * Increment the use count of a template
   * @param {string} id
   * @returns {Promise<Object>}
   */
  incrementUseCount(id) {
    return prisma.subtaskTemplate.update({
      where: { id },
      data: { useCount: { increment: 1 }, lastUsedAt: new Date() },
    });
  },

  /**
   * Update success rate after a subtask outcome
   * @param {string} id
   * @param {boolean} succeeded
   * @returns {Promise<Object>}
   */
  updateSuccessRate(id, succeeded) {
    return prisma.subtaskTemplate.update({
      where: { id },
      data: succeeded
        ? { successCount: { increment: 1 } }
        : { failureCount: { increment: 1 } },
    });
  },

  /**
   * Find templates similar to a given embedding (in-app cosine similarity)
   * Returns all for a user — caller computes similarity scores
   * @param {string} userId
   * @returns {Promise<Array>}
   */
  findByUser(userId) {
    return prisma.subtaskTemplate.findMany({
      where: { userId },
      orderBy: { successRate: "desc" },
    });
  },
};