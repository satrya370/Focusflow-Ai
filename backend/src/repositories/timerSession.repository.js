import prisma from "../db/index.js";

const buildStartedAtFilter = ({ startDate, endDate } = {}) => {
  if (!startDate && !endDate) return {};
  return {
    startedAt: {
      ...(startDate && { gte: startDate }),
      ...(endDate && { lte: endDate }),
    },
  };
};

/**
 * TimerSession Repository — Prisma queries for TimerSession model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const TimerSessionRepository = {
  /**
   * Find all sessions for a user with optional filters
   * @param {string} userId
   * @param {Object} filters - { status, taskId, templateId, startDate?, endDate? }
   * @param {Object} pagination - { skip, take }
   * @returns {Promise<Array>}
   */
  findAll(userId, filters = {}, pagination = {}) {
    const { status, taskId, templateId, startDate, endDate } = filters;
    const { skip, take } = pagination;

    return prisma.timerSession.findMany({
      where: {
        userId,
        ...(status && { status }),
        ...(taskId && { taskId }),
        ...(templateId && { templateId }),
        ...buildStartedAtFilter({ startDate, endDate }),
      },
      include: {
        template: { select: { id: true, name: true, type: true } },
        task: { select: { id: true, title: true } },
      },
      orderBy: { startedAt: "desc" },
      ...(skip !== undefined && { skip }),
      ...(take !== undefined && { take }),
    });
  },

  /**
   * Find a single session by ID
   * @param {string} id
   * @param {string} userId
   * @returns {Promise<Object|null>}
   */
  findById(id, userId) {
    return prisma.timerSession.findFirst({
      where: { id, userId },
      include: {
        template: { select: { id: true, name: true, type: true } },
        task: { select: { id: true, title: true } },
      },
    });
  },

  /**
   * Find active session for a user (if any)
   * @param {string} userId
   * @returns {Promise<Object|null>}
   */
  findActive(userId, extraWhere = {}) {
    return prisma.timerSession.findFirst({
      where: {
        userId,
        status: "active",
        OR: [
          { taskId: null },
          { task: { isNot: null } },
        ],
        ...extraWhere,
      },
      include: {
        template: { select: { id: true, name: true, type: true } },
        task: { select: { id: true, title: true } },
      },
      orderBy: { startedAt: "desc" },
    });
  },

  /**
   * Create a new session
   * @param {string} userId
   * @param {Object} data - session data
   * @returns {Promise<Object>}
   */
  create(userId, data) {
    return prisma.timerSession.create({
      data: { ...data, userId },
    });
  },

  /**
   * Update a session
   * @param {string} id
   * @param {string} userId
   * @param {Object} data - fields to update
   * @returns {Promise<Object|null>}
   */
  async update(id, userId, data) {
    const session = await prisma.timerSession.findFirst({
      where: { id, userId },
    });

    if (!session) return null;

    return prisma.timerSession.update({
      where: { id },
      data,
    });
  },

  /**
   * Complete a session
   * @param {string} id
   * @param {string} userId
   * @param {Object} data - { actualMinutes, rating?, note?, isOverfocus?, overfocusReasons?, completionDelayMinutes?, startDelayMinutes?, breakOverrunMinutes? }
   * @returns {Promise<Object|null>}
   */
  async complete(id, userId, data) {
    const session = await prisma.timerSession.findFirst({
      where: { id, userId, status: { in: ["active", "alarm_elapsed"] } },
    });

    if (!session) return null;

    const completedAt = new Date();
    const idleAfterAlarmMinutes = session.alarmFiredAt
      ? Math.max(0, Math.ceil((completedAt - session.alarmFiredAt) / 60000))
      : null;

    return prisma.timerSession.update({
      where: { id },
      data: {
        ...data,
        status: "completed",
        completedAt,
        completedBy: data.completedBy || "manual",
        idleAfterAlarmMinutes,
        bufferMinutesUsed: idleAfterAlarmMinutes,
        bufferExceeded: idleAfterAlarmMinutes != null && idleAfterAlarmMinutes > 0,
        taskFrictionSignals: idleAfterAlarmMinutes != null
          ? { lateComplete: idleAfterAlarmMinutes > 0, responseDelayMinutes: idleAfterAlarmMinutes }
          : data.taskFrictionSignals,
        // Phase 1: store computed delays
        completionDelayMinutes: data.completionDelayMinutes,
        startDelayMinutes: data.startDelayMinutes,
        breakOverrunMinutes: data.breakOverrunMinutes,
      },
    });
  },

  /**
   * Cancel a session
   * @param {string} id
   * @param {string} userId
   * @param {Object} data - { actualMinutes?, note? }
   * @returns {Promise<Object|null>}
   */
  async cancel(id, userId, data = {}) {
    const session = await prisma.timerSession.findFirst({
      where: { id, userId, status: "active" },
    });

    if (!session) return null;

    return prisma.timerSession.update({
      where: { id },
      data: {
        ...data,
        status: "cancelled",
        cancelledAt: new Date(),
      },
    });
  },

  /**
   * Delete a session
   * @param {string} id
   * @param {string} userId
   * @returns {Promise<Object>}
   */
  delete(id, userId) {
    return prisma.timerSession.deleteMany({
      where: { id, userId },
    });
  },

  /**
   * Count sessions by status for a user
   * @param {string} userId
   * @param {Object} filters - { startDate?, endDate? }
   * @returns {Promise<Object>}
   */
  countByStatus(userId, filters = {}) {
    const { startDate, endDate } = filters;
    return prisma.timerSession.groupBy({
      by: ["status"],
      where: {
        userId,
        ...buildStartedAtFilter({ startDate, endDate }),
      },
      _count: { status: true },
    });
  },

  /**
   * Get session stats for a user
   * @param {string} userId
   * @param {Object} filters - { startDate?, endDate? }
   * @returns {Promise<Object>}
   */
  getStats(userId, filters = {}) {
    const { startDate, endDate } = filters;
    return prisma.timerSession.aggregate({
      where: {
        userId,
        status: "completed",
        ...buildStartedAtFilter({ startDate, endDate }),
      },
      _count: { id: true },
      _sum: { actualMinutes: true },
      _avg: { actualMinutes: true, rating: true },
    });
  },

  /**
   * Get overfocus sessions count
   * @param {string} userId
   * @param {Object} filters - { startDate?, endDate? }
   * @returns {Promise<number>}
   */
  countOverfocus(userId, filters = {}) {
    const { startDate, endDate } = filters;
    return prisma.timerSession.count({
      where: {
        userId,
        isOverfocus: true,
        ...buildStartedAtFilter({ startDate, endDate }),
      },
    });
  },

  async markAlarmElapsed(id, userId, data = {}) {
    const session = await prisma.timerSession.findFirst({
      where: { id, userId, status: "active" },
    });

    if (!session) return null;

    const alarmFiredAt = data.alarmFiredAt || new Date();
    return prisma.timerSession.update({
      where: { id },
      data: {
        status: "alarm_elapsed",
        alarmFiredAt,
      },
    });
  },

  findExpiredBuffers(now = new Date()) {
    return prisma.timerSession.findMany({
      where: {
        status: "alarm_elapsed",
        bufferUntil: { lt: now },
      },
      orderBy: { bufferUntil: "asc" },
    });
  },

  /**
   * Mark sessions as expired (timer ran out without user action)
   * Sessions in "alarm_elapsed" state past their buffer window are candidates.
   * @param {Date} now - current timestamp
   * @returns {Promise<Array>} - list of sessions that were marked expired
   */
  async markExpiredSessions(now = new Date()) {
    const candidates = await prisma.timerSession.findMany({
      where: {
        status: { in: ["active", "alarm_elapsed"] },
        expectedEndAt: { lt: now },
      },
    });

    const expired = await Promise.all(
      candidates.map((session) =>
        prisma.timerSession.update({
          where: { id: session.id },
          data: {
            status: "expired",
            completedAt: new Date(),
            completedBy: "system_expired",
            wasExpired: true,
            expiredAt: new Date(),
          },
        })
      )
    );

    return expired;
  },

  /**
   * Mark a single session as expired
   * @param {string} id
   * @param {string} userId
   * @returns {Promise<Object|null>}
   */
  async markExpired(id, userId) {
    const session = await prisma.timerSession.findFirst({
      where: { id, userId, status: { in: ["active", "alarm_elapsed"] } },
    });

    if (!session) return null;

    return prisma.timerSession.update({
      where: { id },
      data: {
        status: "expired",
        completedAt: new Date(),
        completedBy: "system_expired",
        wasExpired: true,
        expiredAt: new Date(),
      },
    });
  },
};