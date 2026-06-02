import prisma from "../db/index.js";

export const BlockerLogRepository = {
  findAll(userId, filters = {}) {
    const { type, source, limit = 50 } = filters;
    return prisma.blockerLog.findMany({
      where: {
        userId,
        ...(type && { type }),
        ...(source && { source }),
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  findById(id) {
    return prisma.blockerLog.findUnique({ where: { id } });
  },

  create(data) {
    return prisma.blockerLog.create({ data });
  },

  createMany(dataArray) {
    return prisma.blockerLog.createMany({ data: dataArray });
  },

  delete(id) {
    return prisma.blockerLog.delete({ where: { id } });
  },

  // Group blockers by type for frequency analysis
  groupByType(userId, sinceDate) {
    return prisma.blockerLog.groupBy({
      by: ["type"],
      where: { userId, createdAt: { gte: sinceDate } },
      _count: { type: true },
      orderBy: { _count: { type: "desc" } },
    });
  },

  // Find blockers within a date range
  findByDateRange(userId, startDate, endDate) {
    return prisma.blockerLog.findMany({
      where: { userId, createdAt: { gte: startDate, lte: endDate } },
      orderBy: { createdAt: "desc" },
    });
  },
};