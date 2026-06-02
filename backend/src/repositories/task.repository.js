import prisma from "../db/index.js";

/**
 * Task Repository — Prisma queries for Task model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const TaskRepository = {
  /**
   * Find all tasks for a user with optional filters and pagination
   * @param {string} userId
   * @param {Object} filters - { status, category, includeDeleted }
   * @param {Object} pagination - { page, limit }
   * @returns {Promise<Array>}
   */
  findAll(userId, filters = {}, pagination = {}) {
    const { status, category, includeDeleted } = filters;
    const { skip, take } = pagination;
    return prisma.task.findMany({
      where: {
        userId,
        ...(status && { status }),
        ...(category && { category }),
        ...(!includeDeleted && { deletedAt: null }),
      },
      include: {
        subtasks: { orderBy: { position: "asc" } },
        events: { orderBy: { createdAt: "desc" }, take: 5 },
      },
      orderBy: { createdAt: "desc" },
      ...(skip !== undefined && { skip }),
      ...(take !== undefined && { take }),
    });
  },

  /**
   * Count tasks for a user with optional filters
   * @param {string} userId
   * @param {Object} filters - { status, category }
   * @returns {Promise<number>}
   */
  count(userId, filters = {}) {
    const { status, category, includeDeleted } = filters;
    return prisma.task.count({
      where: {
        userId,
        ...(status && { status }),
        ...(category && { category }),
        ...(!includeDeleted && { deletedAt: null }),
      },
    });
  },

  /**
   * Find a single task by ID for a specific user
   * @param {string} id
   * @param {string} userId
   * @returns {Promise<Object|null>}
   */
  findById(id, userId) {
    return prisma.task.findFirst({
      where: { id, userId, deletedAt: null },
      include: {
        subtasks: { orderBy: { position: "asc" } },
        events: { orderBy: { createdAt: "desc" } },
        ratings: { orderBy: { createdAt: "desc" }, take: 1 },
        focusSessions: { orderBy: { startedAt: "desc" }, take: 5 },
      },
    });
  },

  /**
   * Create a new task
   * @param {string} userId
   * @param {Object} data - { title, description?, status?, category?, plannedMinutes? }
   * @returns {Promise<Object>}
   */
  create(userId, data) {
    return prisma.task.create({
      data: { ...data, userId },
    });
  },

  /**
   * Update a task (returns the updated record)
   * @param {string} id
   * @param {string} userId
   * @param {Object} data - fields to update
   * @returns {Promise<Object>}
   */
  async update(id, userId, data) {
    const task = await prisma.task.findFirst({
      where: { id, userId, deletedAt: null },
    });

    if (!task) return null;

    return prisma.task.update({
      where: { id },
      data,
    });
  },

  /**
   * Soft delete a task (sets deletedAt)
   * @param {string} id
   * @param {string} userId
   * @returns {Promise<Object>}
   */
  softDelete(id, userId) {
    return prisma.task.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  },

  /**
   * Hard delete a task (rarely used)
   * @param {string} id
   * @param {string} userId
   * @returns {Promise<Object>}
   */
  delete(id, userId) {
    return prisma.task.deleteMany({ where: { id, userId } });
  },

  /**
   * Count tasks by status for a user
   * @param {string} userId
   * @returns {Promise<Object>}
   */
  countByStatus(userId) {
    return prisma.task.groupBy({
      by: ["status"],
      where: { userId, deletedAt: null },
      _count: { status: true },
    });
  },

  /**
   * Get tasks created within a date range
   * @param {string} userId
   * @param {Date} startDate
   * @param {Date} endDate
   * @returns {Promise<Array>}
   */
  findByDateRange(userId, startDate, endDate) {
    return prisma.task.findMany({
      where: {
        userId,
        createdAt: { gte: startDate, lte: endDate },
        deletedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });
  },
};