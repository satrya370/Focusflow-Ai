import prisma from "../db/index.js";

/**
 * Subtask Repository — Prisma queries for Subtask model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const SubtaskRepository = {
  /**
   * Find all subtasks for a task
   * @param {string} taskId
   * @returns {Promise<Array>}
   */
  findByTaskId(taskId) {
    return prisma.subtask.findMany({
      where: { taskId },
      orderBy: { position: "asc" },
    });
  },

  /**
   * Find a single subtask by ID
   * @param {string} id
   * @returns {Promise<Object|null>}
   */
  findById(id) {
    return prisma.subtask.findUnique({
      where: { id },
      include: {
        task: { select: { id: true, userId: true, title: true } },
        events: { orderBy: { createdAt: "desc" } },
      },
    });
  },

  /**
   * Create a single subtask
   * @param {string} taskId
   * @param {string} userId
   * @param {Object} data - { title, estimatedMinutes?, position? }
   * @returns {Promise<Object>}
   */
  create(taskId, userId, data) {
    return prisma.subtask.create({
      data: { ...data, taskId, userId },
    });
  },

  /**
   * Create many subtasks at once (from AI breakdown)
   * @param {string} taskId
   * @param {Array} subtasks - [{ title, estimatedMinutes?, position }]
   * @returns {Promise<Array>}
   */
  createMany(taskId, subtasks) {
    const data = subtasks.map((s, i) => ({
      taskId,
      title: s.title,
      estimatedMinutes: s.estimatedMinutes || null,
      position: s.position ?? i,
    }));
    return prisma.subtask.createMany({ data });
  },

  /**
   * Update a subtask
   * @param {string} id
   * @param {Object} data - fields to update
   * @returns {Promise<Object>}
   */
  update(id, data) {
    return prisma.subtask.update({ where: { id }, data });
  },

  /**
   * Delete a subtask
   * @param {string} id
   * @returns {Promise<Object>}
   */
  delete(id) {
    return prisma.subtask.delete({ where: { id } });
  },

  /**
   * Reorder subtasks within a task (update positions)
   * @param {string} taskId
   * @param {Array} orderedIds - array of subtask IDs in new order
   * @returns {Promise<Array>}
   */
  reorder(taskId, orderedIds) {
    const updates = orderedIds.map((id, index) =>
      prisma.subtask.update({
        where: { id },
        data: { position: index },
      })
    );
    return prisma.$transaction(updates);
  },

  /**
   * Count subtasks by status for a task
   * @param {string} taskId
   * @returns {Promise<Object>}
   */
  countByStatus(taskId) {
    return prisma.subtask.groupBy({
      by: ["status"],
      where: { taskId },
      _count: { status: true },
    });
  },

  /**
   * Get next incomplete subtask in a task (by position order)
   * @param {string} taskId
   * @returns {Promise<Object|null>}
   */
  getNextIncomplete(taskId) {
    return prisma.subtask.findFirst({
      where: {
        taskId,
        status: { in: ["pending", "in_progress"] },
      },
      orderBy: { position: "asc" },
    });
  },

  /**
   * Update subtask with timer completion results
   * @param {string} id
   * @param {Object} data - { actualMinutes }
   * @returns {Promise<Object>}
   */
  updateTimerResults(id, data) {
    return prisma.subtask.update({
      where: { id },
      data: {
        actualMinutes: data.actualMinutes,
        status: "completed",
        completedAt: new Date(),
      },
    });
  },

  /**
   * Get subtask progress summary for a task
   * @param {string} taskId
   * @returns {Promise<{ total: number, completed: number, skipped: number, percentage: number }>}
   */
  async getProgress(taskId) {
    const [total, completed, skipped] = await Promise.all([
      prisma.subtask.count({ where: { taskId } }),
      prisma.subtask.count({ where: { taskId, status: "completed" } }),
      prisma.subtask.count({ where: { taskId, status: "skipped" } }),
    ]);

    return {
      total,
      completed,
      skipped,
      percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  },

  /**
   * Find subtasks for tasks created within a date range
   * @param {string} userId
   * @param {Date} startDate
   * @param {Date} endDate
   * @returns {Promise<Array>}
   */
  findByDateRange(userId, startDate, endDate) {
    return prisma.subtask.findMany({
      where: {
        task: { userId, createdAt: { gte: startDate, lte: endDate } },
      },
      orderBy: { createdAt: "asc" },
    });
  },

  /**
   * Find all subtasks for a user (across all tasks)
   * @param {string} userId
   * @returns {Promise<Array>}
   */
  findByUserId(userId) {
    return prisma.subtask.findMany({
      where: { userId },
      orderBy: [{ taskId: "asc" }, { position: "asc" }],
      include: {
        task: { select: { id: true, title: true } },
      },
    });
  },
};