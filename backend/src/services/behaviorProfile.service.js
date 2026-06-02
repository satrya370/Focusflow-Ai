import { UserBehaviorProfileRepository } from "../repositories/userBehaviorProfile.repository.js";
import { DailySummaryRepository } from "../repositories/dailySummary.repository.js";
import { FocusSessionRepository } from "../repositories/focusSession.repository.js";
import { TaskEventRepository } from "../repositories/taskEvent.repository.js";
import { TaskRatingRepository } from "../repositories/taskRating.repository.js";
import { BlockerLogRepository } from "../repositories/blockerLog.repository.js";
import { JournalRepository } from "../repositories/journal.repository.js";
import { HabitRepository } from "../repositories/habit.repository.js";
import { BehaviorTrackingService } from "./behaviorTracking.service.js";
import { logger } from "../core/helpers.js";

const DAYS_7 = 7;
const DAYS_30 = 30;

const daysAgo = (n) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

const timeWindow = (date) => {
  const h = new Date(date).getUTCHours();
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  if (h >= 17 && h < 21) return "evening";
  return "night";
};

/**
 * Compute and upsert the UserBehaviorProfile for a user.
 * Uses data from the last 7–30 days.
 */
const updateProfile = async (userId) => {
  const now = new Date();
  const ago7 = daysAgo(DAYS_7);
  const ago30 = daysAgo(DAYS_30);

  const [
    dailySummaries7,
    dailySummaries30,
    sessions7,
    failedEvents,
    badRatings,
    blockers7,
    journals7,
    habits,
    habitLogs7,
  ] = await Promise.all([
    DailySummaryRepository.findByDateRange(userId, ago7, now),
    DailySummaryRepository.findByDateRange(userId, ago30, now),
    FocusSessionRepository.findByDateRange(userId, ago7, now),
    TaskEventRepository.findByDateRange(userId, ago7, now),
    TaskRatingRepository.findByDateRange(userId, ago7, now),
    BlockerLogRepository.findByDateRange(userId, ago7, now),
    JournalRepository.findByDateRange(userId, ago7, now),
    HabitRepository.findActiveByUser(userId),
    HabitRepository.findByUserAndDateRange(userId, ago7, now),
  ]);

  // Best focus window: hour with highest avg rated session
  const ratedSessions = sessions7.filter((s) => s.rating != null);
  const byWindow = {};
  for (const s of ratedSessions) {
    const w = timeWindow(s.startedAt);
    if (!byWindow[w]) byWindow[w] = { sum: 0, count: 0 };
    byWindow[w].sum += s.rating;
    byWindow[w].count += 1;
  }
  const bestFocusWindow = Object.entries(byWindow)
    .filter(([, v]) => v.count >= 2)
    .sort((a, b) => b[1].sum / b[1].count - a[1].sum / a[1].count)[0]?.[0] || null;

  // Worst failure window: hour with most failed events
  const failedByWindow = {};
  for (const e of failedEvents.filter((ev) => ev.eventType === "failed")) {
    const w = timeWindow(e.createdAt);
    failedByWindow[w] = (failedByWindow[w] || 0) + 1;
  }
  const worstFailureWindow = Object.entries(failedByWindow)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  // 30-day avg completion rate
  const rates = dailySummaries30.map((d) => d.completionRate).filter((r) => r > 0);
  const avgCompletionRate = rates.length > 0
    ? rates.reduce((s, r) => s + r, 0) / rates.length
    : 0;

  // Overfocus tendency score (0-10)
  const totalSessions = sessions7.length || 1;
  const overfocusTendency = Math.round((sessions7.filter((s) => s.isOverfocus).length / totalSessions) * 10);

  // Break discipline score (0-10)
  const breakStats = await BehaviorTrackingService.countExtendedBreaks(userId, {
    startDate: ago7,
    endDate: now,
  });
  const avgBreakOverrun = breakStats.totalBreaks > 0 ? breakStats.avgOverrun : null;
  const extendedBreakFrequency = breakStats.totalBreaks > 0 ? breakStats.ratio : null;
  const breakDisciplineScore = breakStats.totalBreaks > 0
    ? parseFloat((Math.max(0, 10 - breakStats.ratio * 15)).toFixed(1))
    : null;

  // Recent bad tasks (rating < 5)
  const recentBadTasks = badRatings
    .filter((r) => r.rating < 5)
    .slice(0, 10)
    .map((r) => ({
      taskId: r.taskId,
      rating: r.rating,
      note: r.note,
      date: r.createdAt,
    }));

  // Recent overfocus count
  const recentOverfocus = sessions7.filter((s) => s.isOverfocus).length;

  // Recent blockers grouped by type
  const blockerCounts = {};
  for (const b of blockers7) {
    blockerCounts[b.type] = (blockerCounts[b.type] || 0) + 1;
  }
  const recentBlockers = Object.entries(blockerCounts)
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);

  // Recent missed habits
  const missedHabits = habits.reduce((missed, h) => {
    const doneDates = new Set(
      habitLogs7
        .filter((l) => l.habitId === h.id)
        .map((l) => l.completedAt.toISOString().slice(0, 10))
    );
    let target = 0;
    const today = new Date();
    for (let i = 0; i < DAYS_7; i++) {
      const d = new Date(today);
      d.setUTCDate(today.getUTCDate() - i);
      const dayName = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][d.getUTCDay()];
      if (h.targetDays.includes(dayName)) {
        target++;
        if (!doneDates.has(d.toISOString().slice(0, 10))) {
          missed++;
        }
      }
    }
    return missed;
  }, 0);

  // Dominant blocker (last 30 days)
  const blockers30 = await BlockerLogRepository.findByDateRange(userId, ago30, now);
  const blockCounts30 = {};
  for (const b of blockers30) {
    blockCounts30[b.type] = (blockCounts30[b.type] || 0) + 1;
  }
  const dominantBlocker = Object.entries(blockCounts30)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  // Journal mood trend (last 7)
  const journalMoodTrend = journals7
    .map((j) => j.mood)
    .filter(Boolean)
    .slice(0, DAYS_7);

  // Habit completion trend (last 7 days)
  const habitCompletionTrend = dailySummaries7
    .map((d) => {
      if (d.habitsTargeted === 0) return null;
      return d.habitsDone / d.habitsTargeted;
    })
    .filter((r) => r != null);

  // Dominant focus issue
  let dominantFocusIssue = null;
  if (overfocusTendency >= 7) dominantFocusIssue = "overfocus";
  else if (avgCompletionRate < 0.4) dominantFocusIssue = "underfocus";
  else if (recentBlockers[0]?.count >= 3) dominantFocusIssue = "distraction";

  const profile = await UserBehaviorProfileRepository.upsert(userId, {
    bestFocusWindow,
    worstFailureWindow,
    avgCompletionRate,
    overfocusTendency,
    recentBadTasks,
    recentOverfocus,
    recentBlockers,
    recentMissedHabits: missedHabits,
    dominantBlocker,
    dominantFocusIssue,
    journalMoodTrend,
    habitCompletionTrend,
    avgBreakOverrun,
    extendedBreakFrequency,
    breakDisciplineScore,
  });

  logger.info(`[BehaviorProfileService] Profile updated for ${userId}`);
  return profile;
};

export const BehaviorProfileService = {
  updateProfile,
};