import { TimerSessionRepository } from "../repositories/timerSession.repository.js";
import { responseEnvelope } from "../core/helpers.js";

/**
 * TimerAnalytics Service — Analytics and statistics for timer sessions
 */
export const TimerAnalyticsService = {
  /**
   * Get daily stats for a user
   */
  getDailyStats: async (userId, date = new Date()) => {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const [stats, overfocusCount] = await Promise.all([
      TimerSessionRepository.getStats(userId, { startDate: startOfDay, endDate: endOfDay }),
      TimerSessionRepository.countOverfocus(userId, { startDate: startOfDay, endDate: endOfDay }),
    ]);

    const sessions = await TimerSessionRepository.findAll(
      userId,
      { startDate: startOfDay, endDate: endOfDay },
      { take: 100 }
    );

    return responseEnvelope({
      date: startOfDay.toISOString().split("T")[0],
      totalSessions: stats._count.id || 0,
      totalMinutes: stats._sum.actualMinutes || 0,
      avgSessionLength: stats._avg.actualMinutes || 0,
      avgRating: stats._avg.rating || 0,
      overfocusCount,
      sessions,
    });
  },

  /**
   * Get weekly stats for a user
   */
  getWeeklyStats: async (userId, weekStart = new Date()) => {
    const startOfWeek = new Date(weekStart);
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(endOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    const [stats, overfocusCount] = await Promise.all([
      TimerSessionRepository.getStats(userId, { startDate: startOfWeek, endDate: endOfWeek }),
      TimerSessionRepository.countOverfocus(userId, { startDate: startOfWeek, endDate: endOfWeek }),
    ]);

    // Get daily breakdown
    const dailyStats = [];
    for (let i = 0; i < 7; i++) {
      const dayStart = new Date(startOfWeek);
      dayStart.setDate(dayStart.getDate() + i);
      dayStart.setHours(0, 0, 0, 0);

      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);

      const dayStats = await TimerSessionRepository.getStats(userId, {
        startDate: dayStart,
        endDate: dayEnd,
      });

      dailyStats.push({
        day: dayStart.toISOString().split("T")[0],
        sessions: dayStats._count.id || 0,
        minutes: dayStats._sum.actualMinutes || 0,
      });
    }

    return responseEnvelope({
      weekStart: startOfWeek.toISOString().split("T")[0],
      weekEnd: endOfWeek.toISOString().split("T")[0],
      totalSessions: stats._count.id || 0,
      totalMinutes: stats._sum.actualMinutes || 0,
      avgSessionLength: stats._avg.actualMinutes || 0,
      avgRating: stats._avg.rating || 0,
      overfocusCount,
      dailyBreakdown: dailyStats,
    });
  },

  /**
   * Get monthly stats for a user
   */
  getMonthlyStats: async (userId, year, month) => {
    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59, 999);

    const [stats, overfocusCount] = await Promise.all([
      TimerSessionRepository.getStats(userId, { startDate: startOfMonth, endDate: endOfMonth }),
      TimerSessionRepository.countOverfocus(userId, { startDate: startOfMonth, endDate: endOfMonth }),
    ]);

    return responseEnvelope({
      year,
      month,
      totalSessions: stats._count.id || 0,
      totalMinutes: stats._sum.actualMinutes || 0,
      avgSessionLength: Math.round(stats._avg.actualMinutes || 0),
      avgRating: Math.round((stats._avg.rating || 0) * 10) / 10,
      overfocusCount,
    });
  },

  /**
   * Get focus quality score (0-100) based on patterns
   */
  getFocusQuality: async (userId, days = 7) => {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    const [stats, overfocusCount] = await Promise.all([
      TimerSessionRepository.getStats(userId, { startDate }),
      TimerSessionRepository.countOverfocus(userId, { startDate }),
    ]);

    const totalSessions = stats._count.id || 0;
    if (totalSessions === 0) {
      return responseEnvelope({ score: 0, factors: {} });
    }

    // Calculate factors
    const avgRating = stats._avg.rating || 5;
    const ratingFactor = (avgRating / 10) * 40; // 40% weight on rating

    const overfocusRatio = totalSessions > 0 ? overfocusCount / totalSessions : 0;
    const overfocusFactor = Math.max(0, 20 - overfocusRatio * 100); // 20% weight on overfocus

    const avgMinutes = stats._avg.actualMinutes || 0;
    const optimalMinutes = avgMinutes >= 20 && avgMinutes <= 45;
    const efficiencyFactor = optimalMinutes ? 20 : 15; // 20% weight on session length

    const consistencyFactor = Math.min(20, totalSessions * 2); // 20% weight on consistency

    const totalScore = Math.round(ratingFactor + overfocusFactor + efficiencyFactor + consistencyFactor);

    return responseEnvelope({
      score: Math.min(100, totalScore),
      factors: {
        rating: Math.round(ratingFactor),
        overfocus: Math.round(overfocusFactor),
        efficiency: Math.round(efficiencyFactor),
        consistency: Math.round(consistencyFactor),
      },
      details: {
        avgRating: Math.round(avgRating * 10) / 10,
        overfocusRatio: Math.round(overfocusRatio * 100) / 100,
        avgSessionMinutes: Math.round(avgMinutes),
        totalSessions,
        days,
      },
    });
  },
};