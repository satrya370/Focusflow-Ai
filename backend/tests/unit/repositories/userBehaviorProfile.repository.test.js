/**
 * FocusFlow AI — Unit Tests: UserBehaviorProfile Repository
 * Run: npm test -- tests/unit/repositories/userBehaviorProfile.repository.test.js
 */

import { jest } from "@jest/globals";

// Mock the Prisma client
const mockPrismaClient = {
  userBehaviorProfile: {
    upsert: jest.fn(),
    findUnique: jest.fn(),
  },
};

// Mock the prisma singleton
jest.unstable_mockModule("../../../src/db/index.js", () => ({
  default: mockPrismaClient,
}));

// Import after mocking
const { UserBehaviorProfileRepository } = await import(
  "../../../src/repositories/userBehaviorProfile.repository.js"
);

describe("UserBehaviorProfileRepository", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── upsert ──────────────────────────────────────────────────────────────────

  describe("upsert", () => {
    it("should upsert a user behavior profile with all fields", async () => {
      const userId = "user-123";
      const data = {
        bestFocusWindow: "morning",
        worstFailureWindow: "afternoon",
        avgCompletionRate: 0.74,
        overfocusTendency: 3,
        recentBadTasks: [
          { taskId: "task-1", rating: 3, note: "Too complex", date: "2026-05-15" },
        ],
        recentOverfocus: 1,
        recentBlockers: [
          { type: "distraction", count: 3 },
          { type: "procrastination", count: 2 },
        ],
        recentMissedHabits: 3,
        dominantBlocker: "distraction",
        dominantFocusIssue: "distraction",
        journalMoodTrend: ["positive", "neutral", "positive"],
        habitCompletionTrend: [1.0, 0.67, 0.33],
      };

      const expected = { id: "profile-1", userId, ...data };
      mockPrismaClient.userBehaviorProfile.upsert.mockResolvedValue(expected);

      const result = await UserBehaviorProfileRepository.upsert(userId, data);

      expect(mockPrismaClient.userBehaviorProfile.upsert).toHaveBeenCalledWith({
        where: { userId },
        create: { userId, ...data },
        update: expect.objectContaining(data),
      });
      expect(result).toEqual(expected);
    });

    it("should upsert and update an existing profile (nightly update)", async () => {
      const userId = "user-456";
      const updateData = {
        avgCompletionRate: 0.82,
        recentOverfocus: 2,
        dominantBlocker: "fatigue",
        journalMoodTrend: ["positive", "positive", "mixed"],
      };

      const expected = {
        id: "existing-profile",
        userId,
        ...updateData,
        lastUpdated: new Date(),
      };
      mockPrismaClient.userBehaviorProfile.upsert.mockResolvedValue(expected);

      const result = await UserBehaviorProfileRepository.upsert(
        userId,
        updateData
      );

      expect(result.avgCompletionRate).toBe(0.82);
      expect(result.dominantBlocker).toBe("fatigue");
    });

    it("should create a new profile for a new user", async () => {
      const userId = "user-new";
      const data = {
        bestFocusWindow: null,
        worstFailureWindow: null,
        avgCompletionRate: 0,
        overfocusTendency: 0,
        recentBadTasks: [],
        recentOverfocus: 0,
        recentBlockers: [],
        recentMissedHabits: 0,
      };

      const expected = { id: "new-profile", userId, ...data };
      mockPrismaClient.userBehaviorProfile.upsert.mockResolvedValue(expected);

      const result = await UserBehaviorProfileRepository.upsert(userId, data);

      expect(result.userId).toBe(userId);
      expect(result.avgCompletionRate).toBe(0);
    });
  });

  // ─── findByUserId ────────────────────────────────────────────────────────────

  describe("findByUserId", () => {
    it("should find a behavior profile by userId", async () => {
      const userId = "user-123";
      const expected = {
        id: "profile-1",
        userId,
        bestFocusWindow: "morning",
        avgCompletionRate: 0.74,
        dominantBlocker: "distraction",
      };
      mockPrismaClient.userBehaviorProfile.findUnique.mockResolvedValue(
        expected
      );

      const result = await UserBehaviorProfileRepository.findByUserId(userId);

      expect(mockPrismaClient.userBehaviorProfile.findUnique).toHaveBeenCalledWith(
        {
          where: { userId },
        }
      );
      expect(result).toEqual(expected);
    });

    it("should return null when no profile exists for the user", async () => {
      const userId = "user-no-profile";
      mockPrismaClient.userBehaviorProfile.findUnique.mockResolvedValue(null);

      const result = await UserBehaviorProfileRepository.findByUserId(userId);

      expect(result).toBeNull();
    });
  });
});
