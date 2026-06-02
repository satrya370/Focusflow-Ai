import prisma from "../db/index.js";

export const AiInsightRepository = {
  findAll(userId, filters = {}) {
    const { type, limit = 30 } = filters;
    return prisma.aiInsight.findMany({
      where: { userId, ...(type && { type }) },
      orderBy: { date: "desc" },
      take: limit,
    });
  },

  findById(id) {
    return prisma.aiInsight.findUnique({ where: { id } });
  },

  // Get the latest daily insight for a user
  findLatestDaily(userId) {
    return prisma.aiInsight.findFirst({
      where: { userId, type: "daily" },
      orderBy: { date: "desc" },
    });
  },

  // Get the latest weekly insight for a user
  findLatestWeekly(userId) {
    return prisma.aiInsight.findFirst({
      where: { userId, type: "weekly" },
      orderBy: { date: "desc" },
    });
  },

  // Get insight for a specific date
  findByDate(userId, type, date) {
    return prisma.aiInsight.findUnique({
      where: { userId_type_date: { userId, type, date } },
    });
  },

  create(data) {
    return prisma.aiInsight.create({ data });
  },

  upsert(userId, type, date, data) {
    return prisma.aiInsight.upsert({
      where: { userId_type_date: { userId, type, date } },
      update: data,
      create: { ...data, userId, type, date },
    });
  },

  delete(id) {
    return prisma.aiInsight.delete({ where: { id } });
  },
};