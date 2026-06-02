import prisma from "../db/index.js";

export const TimerPlanRepository = {
  findForTask(userId, taskId) {
    return prisma.timerPlan.findFirst({
      where: { userId, taskId, subtaskId: null },
      include: { template: true },
      orderBy: { updatedAt: "desc" },
    });
  },

  findForSubtask(userId, subtaskId) {
    return prisma.timerPlan.findFirst({
      where: { userId, subtaskId },
      include: { template: true },
      orderBy: { updatedAt: "desc" },
    });
  },

  upsertForTask(userId, taskId, data) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.timerPlan.findFirst({
        where: { userId, taskId, subtaskId: null },
        select: { id: true },
      });

      if (existing) {
        return tx.timerPlan.update({
          where: { id: existing.id },
          data,
        });
      }

      return tx.timerPlan.create({
        data: { ...data, userId, taskId, scope: "task" },
      });
    });
  },

  upsertForSubtask(userId, taskId, subtaskId, data) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.timerPlan.findFirst({
        where: { userId, subtaskId },
        select: { id: true },
      });

      if (existing) {
        return tx.timerPlan.update({
          where: { id: existing.id },
          data,
        });
      }

      return tx.timerPlan.create({
        data: { ...data, userId, taskId, subtaskId, scope: "subtask" },
      });
    });
  },

  delete(id, userId) {
    return prisma.timerPlan.deleteMany({ where: { id, userId } });
  },
};
