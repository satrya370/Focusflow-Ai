/**
 * FocusFlow AI — Unit Tests: BehaviorProfileService
 * Run: npm test -- tests/unit/services/behaviorProfile.service.test.js
 *
 * Tests updateProfile aggregation logic.
 * Mocks all repository dependencies.
 */

import { jest } from "@jest/globals";

// ─── Mock Repositories ─────────────────────────────────────────────────────

const mockDailySummaryRepository = {
  findByDateRange: jest.fn(),
};
const mockFocusSessionRepository = {
  findByDateRange: jest.fn(),
};
const mockTaskEventRepository = {
  findByDateRange: jest.fn(),
};
const mockTaskRatingRepository = {
  findByDateRange: jest.fn(),
};
const mockBlockerLogRepository = {
  findByDateRange: jest.fn(),
};
const mockJournalRepository = {
  findByDateRange: jest.fn(),
};
const mockHabitRepository = {
  findActiveByUser: jest.fn(),
};
// Note: habitLogRepository is in habit.repository.js (same module)
const mockHabitLogRepository = {
  findByUserAndDateRange: jest.fn(),
};
const mockUserBehaviorProfileRepository = {
  upsert: jest.fn(),
};

// ─── Mock modules ──────────────────────────────────────────────────────────

jest.unstable_mockModule(
  "../../../src/repositories/dailySummary.repository.js",
  () => ({ DailySummaryRepository: mockDailySummaryRepository })
);
jest.unstable_mockModule(
  "../../../src/repositories/focusSession.repository.js",
  () => ({ FocusSessionRepository: mockFocusSessionRepository })
);
jest.unstable_mockModule(
  "../../../src/repositories/taskEvent.repository.js",
  () => ({ TaskEventRepository: mockTaskEventRepository })
);
jest.unstable_mockModule(
  "../../../src/repositories/taskRating.repository.js",
  () => ({ TaskRatingRepository: mockTaskRatingRepository })
);
jest.unstable_mockModule(
  "../../../src/repositories/blockerLog.repository.js",
  () => ({ BlockerLogRepository: mockBlockerLogRepository })
);
jest.unstable_mockModule(
  "../../../src/repositories/journal.repository.js",
  () => ({ JournalRepository: mockJournalRepository })
);
jest.unstable_mockModule(
  "../../../src/repositories/habit.repository.js",
  () => ({ HabitRepository: mockHabitRepository })
);
jest.unstable_mockModule(
  "../../../src/repositories/habitLog.repository.js",
  () => ({ HabitLogRepository: mockHabitLogRepository })
);
jest.unstable_mockModule(
  "../../../src/repositories/userBehaviorProfile.repository.js",
  () => ({ UserBehaviorProfileRepository: mockUserBehaviorProfileRepository })
);

// Mock logger
jest.unstable_mockModule("../../../src/core/helpers.js", () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  },
}));

// ─── Import service after mocks ────────────────────────────────────────────

const { BehaviorProfileService } = await import(
  "../../../src/services/behaviorProfile.service.js"
);

describe("BehaviorProfileService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── updateProfile ─────────────────────────────────────────────────────────

  describe("updateProfile", () => {
    it("should compute all behavior profile fields correctly", async () => {
      const userId = "user-123";

      // Mock 7-day daily summaries (30-day set is smaller here for test)
      const dailySummaries7 = [
        { date: new Date("2026-05-17"), completionRate: 0.8, habitsTargeted: 3, habitsDone: 3 },
        { date: new Date("2026-05-16"), completionRate: 0.5, habitsTargeted: 3, habitsDone: 1 },
        { date: new Date("2026-05-15"), completionRate: 0.75, habitsTargeted: 3, habitsDone: 2 },
      ];
      const dailySummaries30 = [
        { completionRate: 0.8 }, { completionRate: 0.5 }, { completionRate: 0.75 },
        { completionRate: 0.6 }, { completionRate: 0.9 }, { completionRate: 0.7 },
        { completionRate: 0.8 }, { completionRate: 0.4 }, { completionRate: 0.65 },
        { completionRate: 0.55 },
      ];

      // Sessions with time windows and ratings
      const sessions7 = [
        { id: "s1", startedAt: new Date("2026-05-17T09:00:00Z"), rating: 9, isOverfocus: false },
        { id: "s2", startedAt: new Date("2026-05-17T10:00:00Z"), rating: 8, isOverfocus: false },
        { id: "s3", startedAt: new Date("2026-05-17T14:00:00Z"), rating: 5, isOverfocus: false },
        { id: "s4", startedAt: new Date("2026-05-17T20:00:00Z"), rating: 6, isOverfocus: true },
      ];

      // Failed events at specific times
      const failedEvents = [
        { eventType: "failed", createdAt: new Date("2026-05-17T15:00:00Z") },
        { eventType: "failed", createdAt: new Date("2026-05-16T14:00:00Z") },
        { eventType: "failed", createdAt: new Date("2026-05-15T14:00:00Z") },
      ];

      // Task ratings (some bad)
      const badRatings = [
        { taskId: "t1", rating: 3, note: "Too complex", createdAt: new Date("2026-05-17") },
        { taskId: "t2", rating: 4, note: "Unclear", createdAt: new Date("2026-05-16") },
        { taskId: "t3", rating: 7, note: "Good", createdAt: new Date("2026-05-15") },
        { taskId: "t4", rating: 9, note: "Excellent", createdAt: new Date("2026-05-14") },
      ];

      // Blockers
      const blockers7 = [
        { type: "distraction" }, { type: "distraction" }, { type: "distraction" },
        { type: "procrastination" }, { type: "fatigue" },
      ];

      // Journals
      const journals7 = [
        { mood: "positive" }, { mood: "neutral" }, { mood: "mixed" },
        { mood: "positive" }, { mood: "neutral" },
      ];

      // Habits
      const habits = [
        { id: "h1", name: "Morning planning", targetDays: ["monday", "tuesday", "wednesday", "thursday", "friday"] },
        { id: "h2", name: "Evening review", targetDays: ["monday", "wednesday", "friday"] },
      ];

      // Habit logs
      const habitLogs7 = [
        { habitId: "h1", completedAt: new Date("2026-05-17") },
        { habitId: "h1", completedAt: new Date("2026-05-16") },
        { habitId: "h2", completedAt: new Date("2026-05-17") },
      ];

      // 30-day blockers for dominant blocker
      const blockers30 = [
        { type: "distraction" }, { type: "distraction" }, { type: "distraction" },
        { type: "distraction" }, { type: "distraction" },
        { type: "procrastination" }, { type: "procrastination" },
        { type: "fatigue" },
      ];

      // Wire up all mocks
      mockDailySummaryRepository.findByDateRange
        .mockResolvedValueOnce(dailySummaries7)
        .mockResolvedValueOnce(dailySummaries30);
      mockFocusSessionRepository.findByDateRange.mockResolvedValue(sessions7);
      mockTaskEventRepository.findByDateRange.mockResolvedValue(failedEvents);
      mockTaskRatingRepository.findByDateRange.mockResolvedValue(badRatings);
      mockBlockerLogRepository.findByDateRange
        .mockResolvedValueOnce(blockers7)
        .mockResolvedValueOnce(blockers30);
      mockJournalRepository.findByDateRange.mockResolvedValue(journals7);
      mockHabitRepository.findActiveByUser.mockResolvedValue(habits);
      mockHabitLogRepository.findByUserAndDateRange.mockResolvedValue(habitLogs7);
      mockUserBehaviorProfileRepository.upsert.mockImplementation((uid, data) => ({
        userId: uid,
        ...data,
        lastUpdated: new Date(),
      }));

      const result = await BehaviorProfileService.updateProfile(userId);

      // Best focus window: morning (09:00, 10:00) avg=8.5 vs afternoon avg=5
      expect(result.bestFocusWindow).toBe("morning");

      // Worst failure window: afternoon (14:00) with 3 failures
      expect(result.worstFailureWindow).toBe("afternoon");

      // 30-day avg completion rate
      const expectedAvg = dailySummaries30.reduce((s, d) => s + d.completionRate, 0) / dailySummaries30.length;
      expect(result.avgCompletionRate).toBeCloseTo(expectedAvg, 4);

      // Overfocus tendency: 1/4 sessions = 0.25 * 10 = 3 (rounded)
      expect(result.overfocusTendency).toBe(3);

      // Recent bad tasks (rating < 5)
      expect(result.recentBadTasks).toHaveLength(2);
      expect(result.recentBadTasks[0].rating).toBe(3);
      expect(result.recentBadTasks[1].rating).toBe(4);

      // Recent overfocus
      expect(result.recentOverfocus).toBe(1);

      // Recent blockers (sorted by count desc)
      expect(result.recentBlockers[0].type).toBe("distraction");
      expect(result.recentBlockers[0].count).toBe(3);
      expect(result.recentBlockers[1].type).toBe("procrastination");
      expect(result.recentBlockers[1].count).toBe(1);

      // Dominant blocker (30 days)
      expect(result.dominantBlocker).toBe("distraction");

      // Journal mood trend (last 7)
      expect(result.journalMoodTrend).toEqual(["positive", "neutral", "mixed", "positive", "neutral"]);

      // Habit completion trend (last 7, non-null days)
      // Only 2 non-null days in dailySummaries7 for habits: 1.0 and ~0.667
      expect(result.habitCompletionTrend.length).toBeGreaterThan(0);
    });

    it("should handle new user with no data (defaults)", async () => {
      const userId = "user-new";

      mockDailySummaryRepository.findByDateRange
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      mockFocusSessionRepository.findByDateRange.mockResolvedValue([]);
      mockTaskEventRepository.findByDateRange.mockResolvedValue([]);
      mockTaskRatingRepository.findByDateRange.mockResolvedValue([]);
      mockBlockerLogRepository.findByDateRange
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      mockJournalRepository.findByDateRange.mockResolvedValue([]);
      mockHabitRepository.findActiveByUser.mockResolvedValue([]);
      mockHabitLogRepository.findByUserAndDateRange.mockResolvedValue([]);
      mockUserBehaviorProfileRepository.upsert.mockImplementation((uid, data) => ({
        userId: uid,
        ...data,
        lastUpdated: new Date(),
      }));

      const result = await BehaviorProfileService.updateProfile(userId);

      expect(result.bestFocusWindow).toBeNull();
      expect(result.worstFailureWindow).toBeNull();
      expect(result.avgCompletionRate).toBe(0);
      expect(result.overfocusTendency).toBe(0);
      expect(result.recentBadTasks).toEqual([]);
      expect(result.recentOverfocus).toBe(0);
      expect(result.recentBlockers).toEqual([]);
      expect(result.recentMissedHabits).toBe(0);
    });

    it("should compute dominantFocusIssue correctly for overfocus tendency", async () => {
      const userId = "user-overfocus";

      // High overfocus sessions
      const sessions7 = Array.from({ length: 10 }, (_, i) => ({
        id: `s${i}`,
        startedAt: new Date(`2026-05-17T${9 + i}:00:00Z`),
        rating: 8,
        isOverfocus: i < 7, // 7 out of 10 overfocus
      }));

      const dailySummaries7 = [{ completionRate: 0.7, habitsTargeted: 0, habitsDone: 0 }];
      const dailySummaries30 = Array.from({ length: 30 }, () => ({
        completionRate: 0.7,
      }));

      mockDailySummaryRepository.findByDateRange
        .mockResolvedValueOnce(dailySummaries7)
        .mockResolvedValueOnce(dailySummaries30);
      mockFocusSessionRepository.findByDateRange.mockResolvedValue(sessions7);
      mockTaskEventRepository.findByDateRange.mockResolvedValue([]);
      mockTaskRatingRepository.findByDateRange.mockResolvedValue([]);
      mockBlockerLogRepository.findByDateRange
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      mockJournalRepository.findByDateRange.mockResolvedValue([]);
      mockHabitRepository.findActiveByUser.mockResolvedValue([]);
      mockHabitLogRepository.findByUserAndDateRange.mockResolvedValue([]);
      mockUserBehaviorProfileRepository.upsert.mockImplementation((uid, data) => ({
        userId: uid,
        ...data,
      }));

      const result = await BehaviorProfileService.updateProfile(userId);

      // overfocusTendency = 7/10 * 10 = 7
      expect(result.overfocusTendency).toBe(7);
      expect(result.dominantFocusIssue).toBe("overfocus");
    });

    it("should compute dominantFocusIssue as distraction when blockers >= 3", async () => {
      const userId = "user-distracted";

      const sessions7 = Array.from({ length: 10 }, () => ({
        startedAt: new Date("2026-05-17T10:00:00Z"),
        rating: 7,
        isOverfocus: false,
      }));

      const blockers7 = Array.from({ length: 5 }, () => ({ type: "distraction" }));
      const blockers30 = [...blockers7];

      const dailySummaries7 = [{ completionRate: 0.6, habitsTargeted: 0, habitsDone: 0 }];
      const dailySummaries30 = Array.from({ length: 10 }, () => ({
        completionRate: 0.6,
      }));

      mockDailySummaryRepository.findByDateRange
        .mockResolvedValueOnce(dailySummaries7)
        .mockResolvedValueOnce(dailySummaries30);
      mockFocusSessionRepository.findByDateRange.mockResolvedValue(sessions7);
      mockTaskEventRepository.findByDateRange.mockResolvedValue([]);
      mockTaskRatingRepository.findByDateRange.mockResolvedValue([]);
      mockBlockerLogRepository.findByDateRange
        .mockResolvedValueOnce(blockers7)
        .mockResolvedValueOnce(blockers30);
      mockJournalRepository.findByDateRange.mockResolvedValue([]);
      mockHabitRepository.findActiveByUser.mockResolvedValue([]);
      mockHabitLogRepository.findByUserAndDateRange.mockResolvedValue([]);
      mockUserBehaviorProfileRepository.upsert.mockImplementation((uid, data) => ({
        userId: uid,
        ...data,
      }));

      const result = await BehaviorProfileService.updateProfile(userId);

      // recentBlockers[0].count = 5 >= 3 → distraction
      expect(result.dominantFocusIssue).toBe("distraction");
    });

    it("should compute dominantFocusIssue as underfocus when completion < 0.4", async () => {
      const userId = "user-underfocus";

      const sessions7 = Array.from({ length: 5 }, () => ({
        startedAt: new Date("2026-05-17T10:00:00Z"),
        rating: 6,
        isOverfocus: false,
      }));

      const dailySummaries7 = [{ completionRate: 0.35, habitsTargeted: 0, habitsDone: 0 }];
      const dailySummaries30 = Array.from({ length: 10 }, () => ({
        completionRate: 0.35,
      }));

      mockDailySummaryRepository.findByDateRange
        .mockResolvedValueOnce(dailySummaries7)
        .mockResolvedValueOnce(dailySummaries30);
      mockFocusSessionRepository.findByDateRange.mockResolvedValue(sessions7);
      mockTaskEventRepository.findByDateRange.mockResolvedValue([]);
      mockTaskRatingRepository.findByDateRange.mockResolvedValue([]);
      mockBlockerLogRepository.findByDateRange
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      mockJournalRepository.findByDateRange.mockResolvedValue([]);
      mockHabitRepository.findActiveByUser.mockResolvedValue([]);
      mockHabitLogRepository.findByUserAndDateRange.mockResolvedValue([]);
      mockUserBehaviorProfileRepository.upsert.mockImplementation((uid, data) => ({
        userId: uid,
        ...data,
      }));

      const result = await BehaviorProfileService.updateProfile(userId);

      expect(result.avgCompletionRate).toBeLessThan(0.4);
      expect(result.dominantFocusIssue).toBe("underfocus");
    });

    it("should cap recentBadTasks to 10 entries", async () => {
      const userId = "user-many-bad-tasks";

      const badRatings = Array.from({ length: 20 }, (_, i) => ({
        taskId: `t${i}`,
        rating: i % 5, // 0-4 (all < 5)
        note: `Note ${i}`,
        createdAt: new Date(),
      }));

      const dailySummaries7 = [{ completionRate: 0.5, habitsTargeted: 0, habitsDone: 0 }];
      const dailySummaries30 = Array.from({ length: 5 }, () => ({
        completionRate: 0.5,
      }));

      mockDailySummaryRepository.findByDateRange
        .mockResolvedValueOnce(dailySummaries7)
        .mockResolvedValueOnce(dailySummaries30);
      mockFocusSessionRepository.findByDateRange.mockResolvedValue([]);
      mockTaskEventRepository.findByDateRange.mockResolvedValue([]);
      mockTaskRatingRepository.findByDateRange.mockResolvedValue(badRatings);
      mockBlockerLogRepository.findByDateRange
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      mockJournalRepository.findByDateRange.mockResolvedValue([]);
      mockHabitRepository.findActiveByUser.mockResolvedValue([]);
      mockHabitLogRepository.findByUserAndDateRange.mockResolvedValue([]);
      mockUserBehaviorProfileRepository.upsert.mockImplementation((uid, data) => ({
        userId: uid,
        ...data,
      }));

      const result = await BehaviorProfileService.updateProfile(userId);

      expect(result.recentBadTasks.length).toBeLessThanOrEqual(10);
    });

    it("should sort recent blockers by count descending", async () => {
      const userId = "user-blocker-sort";

      const blockers7 = [
        { type: "fatigue" }, { type: "fatigue" },
        { type: "procrastination" },
        { type: "distraction" }, { type: "distraction" }, { type: "distraction" },
      ];

      const dailySummaries7 = [{ completionRate: 0.6, habitsTargeted: 0, habitsDone: 0 }];
      const dailySummaries30 = [{ completionRate: 0.6 }];

      mockDailySummaryRepository.findByDateRange
        .mockResolvedValueOnce(dailySummaries7)
        .mockResolvedValueOnce(dailySummaries30);
      mockFocusSessionRepository.findByDateRange.mockResolvedValue([]);
      mockTaskEventRepository.findByDateRange.mockResolvedValue([]);
      mockTaskRatingRepository.findByDateRange.mockResolvedValue([]);
      mockBlockerLogRepository.findByDateRange
        .mockResolvedValueOnce(blockers7)
        .mockResolvedValueOnce(blockers7);
      mockJournalRepository.findByDateRange.mockResolvedValue([]);
      mockHabitRepository.findActiveByUser.mockResolvedValue([]);
      mockHabitLogRepository.findByUserAndDateRange.mockResolvedValue([]);
      mockUserBehaviorProfileRepository.upsert.mockImplementation((uid, data) => ({
        userId: uid,
        ...data,
      }));

      const result = await BehaviorProfileService.updateProfile(userId);

      expect(result.recentBlockers[0].type).toBe("distraction");
      expect(result.recentBlockers[0].count).toBe(3);
      expect(result.recentBlockers[1].type).toBe("fatigue");
      expect(result.recentBlockers[1].count).toBe(2);
      expect(result.recentBlockers[2].type).toBe("procrastination");
      expect(result.recentBlockers[2].count).toBe(1);
    });
  });
});