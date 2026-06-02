import prisma from "../db/index.js";

/**
 * QuestionTemplate Repository — Prisma queries for QuestionTemplate model
 * Not user-specific — shared seed data across all users
 * All methods return plain JS objects (not Prisma proxies)
 */
export const QuestionTemplateRepository = {
  /**
   * Find templates by trigger type
   * @param {string} trigger - e.g. "bad_task", "overfocus"
   * @returns {Promise<Array>}
   */
  findByTrigger(trigger) {
    return prisma.questionTemplate.findMany({
      where: { trigger, isActive: true },
    });
  },

  /**
   * Find active templates filtered by context type
   * @param {string} contextType - e.g. "task", "focus", "journal", "habit"
   * @returns {Promise<Array>}
   */
  findActiveByContext(contextType) {
    return prisma.questionTemplate.findMany({
      where: { contextType, isActive: true },
      orderBy: { weight: "desc" },
    });
  },

  /**
   * Find all question templates
   * @returns {Promise<Array>}
   */
  findAll() {
    return prisma.questionTemplate.findMany({
      orderBy: { trigger: "asc" },
    });
  },
};