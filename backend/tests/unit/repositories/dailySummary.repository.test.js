/**
 * FocusFlow AI — Unit Tests: DailySummary Repository
 * Run: npm test -- tests/unit/repositories/dailySummary.repository.test.js
 */

import { jest } from "@jest/globals";

// Mock the Prisma client
const mockPrismaClient = {
  dailySummary: {
    upsert: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    deleteMany: jest.fn(),
  },
};

// Mock the prisma singleton
jest.unstable_mockModule("../../../src/db/index.js", () => ({
  default: mockPrismaClient,
}));

// Import after mocking
const { DailySummaryRepository } = await import(
  "../../../src/repositories/dailySummary.repository.js"
);

describe("DailySummaryRepository", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── upsert ──────────────────────────────────────────────────────────────────

  describe("upsert", () => {
    it("should upsert a daily summary with all fields", async () => {
      const userId = "user-123";
      const date = new Date("2026-05-17");
      const data = {
        tasksCreated: 5,
        tasksCompleted: 4,
        tasksFailed: 1,
        tasksSkipped: 0,
        completionRate: 0.8,
        avgTaskRating: 7.5,
        sessionsStarted: 4,
        sessionsDone: 3,
        sessionsCancelled: 1,
        totalFocusMin: 135,
        overfocusCount: 1,
        journalWritten: true,
        journalMood: "positive",
        blockerCount: 2,
        habitsTargeted: 3,
        habitsDone: 2,
        standoutPositive: ["Completed API docs before noon"],
        standoutNegative: ["Overfocus on backend debugging"],
        aiReflection: "A productive day overall.",
      };

      const expected = { id: "summary-1", userId, date, ...data };
      mockPrismaClient.dailySummary.upsert.mockResolvedValue(expected);

      const result = await DailySummaryRepository.upsert(userId, date, data);

      expect(mockPrismaClient.dailySummary.upsert).toHaveBeenCalledWith({
        where: { userId_date: { userId, date } },
        create: { userId, date, ...data },
        update: expect.objectContaining({ ...data, generatedAt: expect.any(Date) }),
      });
      expect(result).toEqual(expected);
    });

    it("should upsert a daily summary with zeros (no activity day)", async () => {
      const userId = "user-456";
      const date = new Date("2026-05-16");
      const data = {
        tasksCreated: 0,
        tasksCompleted: 0,
        tasksFailed: 0,
        tasksSkipped: 0,
        completionRate: 0,
        avgTaskRating: null,
        sessionsStarted: 0,
        sessionsDone: 0,
        sessionsCancelled: 0,
        totalFocusMin: 0,
        overfocusCount: 0,
        journalWritten: false,
        journalMood: null,
        blockerCount: 0,
        habitsTargeted: 2,
        habitsDone: 0,
      };

      const expected = { id: "summary-2", userId, date, ...data };
      mockPrismaClient.dailySummary.upsert.mockResolvedValue(expected);

      const result = await DailySummaryRepository.upsert(userId, date, data);

      expect(result.tasksCreated).toBe(0);
      expect(result.totalFocusMin).toBe(0);
    });

    it("should upsert and update an existing summary (idempotent re-run)", async () => {
      const userId = "user-789";
      const date = new Date("2026-05-15");
      const updateData = {
        tasksCreated: 3,
        tasksCompleted: 2,
        completionRate: 0.667,
        sessionsDone: 2,
      };

      const expected = {
        id: "existing-summary",
        userId,
        date,
        ...updateData,
        generatedAt: new Date(),
      };
      mockPrismaClient.dailySummary.upsert.mockResolvedValue(expected);

      const result = await DailySummaryRepository.upsert(userId, date, updateData);

      expect(mockPrismaClient.dailySummary.upsert).toHaveBeenCalled();
      expect(result.tasksCreated).toBe(3);
    });
  });

  // ─── findByDate ──────────────────────────────────────────────────────────────

  describe("findByDate", () => {
    it("should find a daily summary by userId and date", async () => {
      const userId = "user-123";
      const date = new Date("2026-05-17");
      const expected = {
        id: "summary-1",
        userId,
        date,
        tasksCompleted: 4,
        completionRate: 0.8,
      };
      mockPrismaClient.dailySummary.findUnique.mockResolvedValue(expected);

      const result = await DailySummaryRepository.findByDate(userId, date);

      expect(mockPrismaClient.dailySummary.findUnique).toHaveBeenCalledWith({
        where: { userId_date: { userId, date } },
      });
      expect(result).toEqual(expected);
    });

    it("should return null when no summary exists for the date", async () => {
      const userId = "user-123";
      const date = new Date("2026-05-01");
      mockPrismaClient.dailySummary.findUnique.mockResolvedValue(null);

      const result = await DailySummaryRepository.findByDate(userId, date);

      expect(result).toBeNull();
    });
  });

  // ─── findByDateRange ─────────────────────────────────────────────────────────

  describe("findByDateRange", () => {
    it("should find summaries within a date range", async () => {
      const userId = "user-123";
      const startDate = new Date("2026-05-15");
      const endDate = new Date("2026-05-17");
      const summaries = [
        { id: "summary-1", date: new Date("2026-05-15"), tasksCompleted: 2 },
        { id: "summary-2", date: new Date("2026-05-16"), tasksCompleted: 3 },
        { id: "summary-3", date: new Date("2026-05-17"), tasksCompleted: 4 },
      ];
      mockPrismaClient.dailySummary.findMany.mockResolvedValue(summaries);

      const result = await DailySummaryRepository.findByDateRange(
        userId,
        startDate,
        endDate
      );

      expect(mockPrismaClient.dailySummary.findMany).toHaveBeenCalledWith({
        where: { userId, date: { gte: startDate, lte: endDate } },
        orderBy: { date: "asc" },
      });
      expect(result).toHaveLength(3);
    });

    it("should return empty array when no summaries exist in range", async () => {
      const userId = "user-new";
      const startDate = new Date("2026-04-01");
      const endDate = new Date("2026-04-30");
      mockPrismaClient.dailySummary.findMany.mockResolvedValue([]);

      const result = await DailySummaryRepository.findByDateRange(
        userId,
        startDate,
        endDate
      );

      expect(result).toEqual([]);
    });
  });

  // ─── deleteOld ──────────────────────────────────────────────────────────────

  describe("deleteOld", () => {
    it("should delete summaries older than a given date", async () => {
      const beforeDate = new Date("2026-01-01");
      mockPrismaClient.dailySummary.deleteMany.mockResolvedValue({ count: 45 });

      const result = await DailySummaryRepository.deleteOld(beforeDate);

      expect(mockPrismaClient.dailySummary.deleteMany).toHaveBeenCalledWith({
        where: { date: { lt: beforeDate } },
      });
      expect(result.count).toBe(45);
    });

    it("should return count 0 when no old summaries exist", async () => {
      const beforeDate = new Date("2030-01-01");
      mockPrismaClient.dailySummary.deleteMany.mockResolvedValue({ count: 0 });

      const result = await DailySummaryRepository.deleteOld(beforeDate);

      expect(result.count).toBe(0);
    });
  });
});