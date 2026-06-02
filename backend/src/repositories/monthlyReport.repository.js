import prisma from "../db/index.js";

export const MonthlyReportRepository = {
  upsert(userId, monthIndex, data) {
    return prisma.monthlyReport.upsert({
      where: { userId_monthIndex: { userId, monthIndex } },
      create: { userId, monthIndex, ...data },
      update: { ...data, generatedAt: new Date() },
    });
  },

  findByIndex(userId, monthIndex) {
    return prisma.monthlyReport.findUnique({
      where: { userId_monthIndex: { userId, monthIndex } },
    });
  },

  findByRange(userId, year, startMonth, endMonth) {
    return prisma.monthlyReport.findMany({
      where: { userId, year, month: { gte: startMonth, lte: endMonth } },
      orderBy: { month: "desc" },
    });
  },
};
