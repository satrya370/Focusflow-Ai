import prisma from "../db/index.js";

export const ReminderRepository = {
  findAll(userId, filters = {}) {
    const { isActive, sent } = filters;
    return prisma.reminder.findMany({
      where: {
        userId,
        ...(isActive !== undefined && { isActive }),
        ...(sent !== undefined && { sent }),
      },
      include: { task: { select: { id: true, title: true } } },
      orderBy: { remindAt: "asc" },
    });
  },

  findById(id) {
    return prisma.reminder.findUnique({
      where: { id },
      include: { task: { select: { id: true, title: true } } },
    });
  },

  create(userId, data) {
    return prisma.reminder.create({
      data: { ...data, userId },
    });
  },

  update(id, data) {
    return prisma.reminder.update({ where: { id }, data });
  },

  delete(id) {
    return prisma.reminder.delete({ where: { id } });
  },

  // Find reminders due now
  findDue(now = new Date()) {
    return prisma.reminder.findMany({
      where: {
        isActive: true,
        sent: false,
        remindAt: { lte: now },
      },
      include: {
        user: { select: { id: true, timezone: true } },
        task: { select: { id: true, title: true } },
      },
    });
  },

  markSent(id) {
    return prisma.reminder.update({
      where: { id },
      data: { sent: true, sentAt: new Date() },
    });
  },
};