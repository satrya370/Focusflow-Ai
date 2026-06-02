/**
 * FocusFlow AI — Unit Tests: WeeklySummary Repository
 * Run: npm test -- tests/unit/repositories/weeklySummary.repository.test.js
 */

import { jest } from "@jest/globals";

// Mock the Prisma client
const mockPrismaClient = {
  weeklySummary: {
    upsert: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
  },
};

// Mock the prisma singleton
jest.unstable_mockModule("../../../src/db/index.js", () => ({
  default: mockPrismaClient,
}));

// Import after mocking
const { WeeklySummaryRepository } = await import(
  "../../../src/repositories/weeklySummary.repository.js"
);

describe("WeeklySummaryRepository", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── upsert ──────────────────────────────────────────────────────────────────

  describe("upsert", () => {
    it("should upsert a weekly summary with all fields", async () => {
      const userId = "user-123";
      const weekNumber = 20;
      const year = 2026;
      const data = {
        weekStartDate: new Date("2026-05-12"),
        weekEndDate: new Date("2026-05-18"),
        tasksCreated: 12,
        tasksCompleted: 9,
        completionRate: 0.75,
        avgTaskRating: 7.17,
        badTaskCount: 0,
        totalFocusMin: 360,
        sessionsDone: 9,
        overfocusCount: 1,
        avgSessionRating: 7.5,
        journalsWritten: 2,
        dominantMood: "positive",
        blockerCount: 6,
        habitCompletionRate: 0.67,
        completionTrend: [{ day: "Mon", rate: 0.75 }],
        topBlockers: [{ type: "distraction", count: 3 }],
        bestWindow: { label: "morning", sessions_count: 5 },
        worstWindow: { label: "afternoon", sessions_count: 3 },
        vsPreviousWeek: { completionRateChange: "+5%" },
        aiHighlights: ["Morning focus is best"],
        reportGenerated: false,
      };

      const expected = { id: "weekly-1", userId, weekNumber, year, ...data };
      mockPrismaClient.weeklySummary.upsert.mockResolvedValue(expected);

      const result = await WeeklySummaryRepository.upsert(
        userId,
        weekNumber,
        year,
        data
      );

      expect(mockPrismaClient.weeklySummary.upsert).toHaveBeenCalledWith({
        where: { userId_weekNumber_year: { userId, weekNumber, year } },
        create: { userId, weekNumber, year, ...data },
        update: expect.objectContaining(data),
      });
      expect(result).toEqual(expected);
    });

    it("should upsert and update an existing weekly summary (idempotent)", async () => {
      const userId = "user-456";
      const weekNumber = 19;
      const year = 2026;
      const updateData = {
        weekStartDate: new Date("2026-05-05"),
        weekEndDate: new Date("2026-05-11"),
        tasksCreated: 8,
        tasksCompleted: 6,
        completionRate: 0.75,
        reportGenerated: true,
      };

      const expected = {
        id: "existing-weekly",
        userId,
        weekNumber,
        year,
        ...updateData,
      };
      mockPrismaClient.weeklySummary.upsert.mockResolvedValue(expected);

      const result = await WeeklySummaryRepository.upsert(
        userId,
        weekNumber,
        year,
        updateData
      );

      expect(result.reportGenerated).toBe(true);
    });
  });

  // ─── findByWeek ──────────────────────────────────────────────────────────────

  describe("findByWeek", () => {
    it("should find a weekly summary by userId, weekNumber, and year", async () => {
      const userId = "user-123";
      const weekNumber = 20;
      const year = 2026;
      const expected = {
        id: "weekly-1",
        userId,
        weekNumber,
        year,
        tasksCompleted: 9,
        completionRate: 0.75,
      };
      mockPrismaClient.weeklySummary.findUnique.mockResolvedValue(expected);

      const result = await WeeklySummaryRepository.findByWeek(
        userId,
        weekNumber,
        year
      );

      expect(mockPrismaClient.weeklySummary.findUnique).toHaveBeenCalledWith({
        where: { userId_weekNumber_year: { userId, weekNumber, year } },
      });
      expect(result).toEqual(expected);
    });

    it("should return null when no summary exists for the week", async () => {
      const userId = "user-123";
      const weekNumber = 1;
      const year = 2025;
      mockPrismaClient.weeklySummary.findUnique.mockResolvedValue(null);

      const result = await WeeklySummaryRepository.findByWeek(
        userId,
        weekNumber,
        year
      );

      expect(result).toBeNull();
    });
  });

  // ─── findByYear ──────────────────────────────────────────────────────────────

  describe("findByYear", () => {
    it("should find all weekly summaries for a user in a given year", async () => {
      const userId = "user-123";
      const year = 2026;
      const summaries = [
        { id: "w1", weekNumber: 1, year: 2026, tasksCompleted: 5 },
        { id: "w2", weekNumber: 2, year: 2026, tasksCompleted: 7 },
        { id: "w3", weekNumber: 3, year: 2026, tasksCompleted: 6 },
      ];
      mockPrismaClient.weeklySummary.findMany.mockResolvedValue(summaries);

      const result = await WeeklySummaryRepository.findByYear(userId, year);

      expect(mockPrismaClient.weeklySummary.findMany).toHaveBeenCalledWith({
        where: { userId, year },
        orderBy: { weekNumber: "asc" },
      });
      expect(result).toHaveLength(3);
    });

    it("should return empty array when no summaries exist for the year", async () => {
      const userId = "user-new";
      const year = 2025;
      mockPrismaClient.weeklySummary.findMany.mockResolvedValue([]);

      const result = await WeeklySummaryRepository.findByYear(userId, year);

      expect(result).toEqual([]);
    });
  });

  // ─── findByDateRange ─────────────────────────────────────────────────────────

  describe("findByDateRange", () => {
    it("should find summaries within a date range", async () => {
      const userId = "user-123";
      const startDate = new Date("2026-05-01");
      const endDate = new Date("2026-05-31");
      const summaries = [
        {
          id: "w1",
          weekNumber: 18,
          weekStartDate: new Date("2026-05-05"),
          weekEndDate: new Date("2026-05-11"),
        },
        {
          id: "w2",
          weekNumber: 19,
          weekStartDate: new Date("2026-05-12"),
          weekEndDate: new Date("2026-05-18"),

      ];
      mockPrismaClient.weeklySummary.findMany.mockResolvedValue(summaries);

      const result = await WeeklySummaryRepository.findByDateRange(
        userId,
        startDate,
        endDate
      );

      expect(mockPrismaClient.weeklySummary.findMany).toHaveBeenCalledWith({
        where: {
          userId,
          weekStartDate: { gte: startDate },
          weekEndDate: { lte: endDate },
        },
        orderBy: { weekNumber: "asc" },
      });
      expect(result).toHaveLength(2);
    });
  });
});
