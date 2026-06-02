import prisma from "../db/index.js";

function toPlain(obj) {
  if (obj == null) return obj;
  return JSON.parse(JSON.stringify(obj));
}

export const GeneratedQuestionRepository = {
  create(userId, data) {
    return prisma.generatedQuestion
      .create({ data: { userId, ...data } })
      .then(toPlain);
  },

  findPending(userId, limit = 20, offset = 0) {
    return prisma.generatedQuestion
      .findMany({
        where: { userId, wasAnswered: false },
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
      })
      .then((rows) => rows.map(toPlain));
  },

  findByUser(userId, limit = 20, offset = 0) {
    return prisma.generatedQuestion
      .findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
      })
      .then((rows) => rows.map(toPlain));
  },

  findById(id) {
    return prisma.generatedQuestion.findUnique({ where: { id } }).then(toPlain);
  },

  markAnswered(id) {
    return prisma.generatedQuestion
      .update({
        where: { id },
        data: { wasAnswered: true, answeredAt: new Date(), lastActivityAt: new Date() },
      })
      .then(toPlain);
  },

  updateAnswer(id, answer) {
    return prisma.generatedQuestion
      .update({
        where: { id },
        data: { answer, wasAnswered: true, answeredAt: new Date(), status: "answered", lastActivityAt: new Date() },
      })
      .then(toPlain);
  },

  countUnanswered(userId) {
    return prisma.generatedQuestion.count({ where: { userId, wasAnswered: false } });
  },

  // ─── Session / Queue methods ─────────────────────────────────────────────

  findBySessionId(sessionId) {
    return prisma.generatedQuestion
      .findMany({
        where: { sessionId },
        orderBy: { questionOrder: "asc" },
      })
      .then((rows) => rows.map(toPlain));
  },

  findActiveSession(userId) {
    return prisma.generatedQuestion.findFirst({
      where: { userId, status: "active", sessionId: { not: null } },
      orderBy: { createdAt: "desc" },
    });
  },

  /** Get the next pending question in a session */
  findNextInSession(sessionId, currentOrder) {
    return prisma.generatedQuestion.findFirst({
      where: {
        sessionId,
        questionOrder: { gt: currentOrder },
        status: "pending",
      },
      orderBy: { questionOrder: "asc" },
    });
  },

  /** Activate the first pending question in a session */
  activateNextInSession(sessionId) {
    return prisma.generatedQuestion.findFirst({
      where: { sessionId, status: "pending" },
      orderBy: { questionOrder: "asc" },
    });
  },

  /** Mark a question as active */
  setActive(id) {
    return prisma.generatedQuestion
      .update({
        where: { id },
        data: { status: "active", sentAt: new Date(), lastActivityAt: new Date() },
      })
      .then(toPlain);
  },

  /** Expire all pending questions in a session */
  expireSession(sessionId) {
    return prisma.generatedQuestion.updateMany({
      where: { sessionId, status: { in: ["pending", "active"] } },
      data: { status: "expired" },
    });
  },

  /** Find sessions that have timed out (lastActivityAt > 15 min) */
  findTimedOutSessions() {
    const cutoff = new Date(Date.now() - 15 * 60 * 1000);
    return prisma.generatedQuestion.findMany({
      where: {
        status: "active",
        sessionId: { not: null },
        lastActivityAt: { lt: cutoff },
      },
      select: { sessionId: true },
      distinct: ["sessionId"],
    });
  },
};
