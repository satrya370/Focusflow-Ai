import prisma from "../db/index.js";

/**
 * TimerTemplate Repository — Prisma queries for TimerTemplate model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const TimerTemplateRepository = {
  /**
   * Find all templates for a user
   * @param {string} userId
   * @param {Object} filters - { isActive }
   * @returns {Promise<Array>}
   */
  findAll(userId, filters = {}) {
    const { isActive } = filters;
    return prisma.timerTemplate.findMany({
      where: {
        userId,
        ...(isActive !== undefined && { isActive }),
      },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
  },

  /**
   * Find a single template by ID
   * @param {string} id
   * @param {string} userId
   * @returns {Promise<Object|null>}
   */
  findById(id, userId) {
    return prisma.timerTemplate.findFirst({
      where: { id, userId },
      include: {
        sessions: {
          orderBy: { startedAt: "desc" },
          take: 10,
        },
      },
    });
  },

  /**
   * Find default template for a user
   * @param {string} userId
   * @returns {Promise<Object|null>}
   */
  findDefault(userId) {
    return prisma.timerTemplate.findFirst({
      where: { userId, isDefault: true, isActive: true },
    });
  },

  /**
   * Create a new template
   * @param {string} userId
   * @param {Object} data - template data
   * @returns {Promise<Object>}
   */
  create(userId, data) {
    return prisma.timerTemplate.create({
      data: { ...data, userId },
    });
  },

  /**
   * Update a template
   * @param {string} id
   * @param {string} userId
   * @param {Object} data - fields to update
   * @returns {Promise<Object|null>}
   */
  async update(id, userId, data) {
    const template = await prisma.timerTemplate.findFirst({
      where: { id, userId },
    });

    if (!template) return null;

    // If setting as default, unset other defaults first
    if (data.isDefault) {
      await prisma.timerTemplate.updateMany({
        where: { userId, isDefault: true, id: { not: id } },
        data: { isDefault: false },
      });
    }

    return prisma.timerTemplate.update({
      where: { id },
      data,
    });
  },

  /**
   * Delete a template (hard delete)
   * @param {string} id
   * @param {string} userId
   * @returns {Promise<Object>}
   */
  delete(id, userId) {
    return prisma.timerTemplate.deleteMany({
      where: { id, userId },
    });
  },

  /**
   * Count templates for a user
   * @param {string} userId
   * @returns {Promise<number>}
   */
  count(userId) {
    return prisma.timerTemplate.count({
      where: { userId },
    });
  },

  /**
   * Check if template exists and belongs to user
   * @param {string} id
   * @param {string} userId
   * @returns {Promise<boolean>}
   */
  exists(id, userId) {
    return prisma.timerTemplate.findFirst({
      where: { id, userId },
      select: { id: true },
    }).then(Boolean);
  },

  /**
   * Unset all default templates for a user
   * @param {string} userId
   * @returns {Promise<Object>}
   */
  updateManyDefaults(userId) {
    return prisma.timerTemplate.updateMany({
      where: { userId, isDefault: true },
      data: { isDefault: false },
    });
  },
};