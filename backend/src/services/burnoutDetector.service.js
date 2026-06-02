/**
 * BurnoutDetector — Detect burnout signals from declining performance over consecutive days
 *
 * Analyzes 6 independent signals from daily summaries, timer sessions, and break data,
 * then combines them into a total burnout risk score.
 *
 * Provides:
 * - detect() → { detected, score, level, signals, dailyTrend, suggestion }
 */

import { DailySummaryRepository } from "../repositories/dailySummary.repository.js";
import { TimerSessionRepository } from "../repositories/timerSession.repository.js";
import { BehaviorTrackingService } from "./behaviorTracking.service.js";
import { logger } from "../core/helpers.js";

// ─── Signal 1: Declining Completion (weight 25%) ────────────────────────────────

function computeDecliningCompletion(dailySummaries) {
  if (dailySummaries.length < 3) {
    return { detected: false, delta: 0, days: 0, score: 0 };
  }

  // Track each streak: { startIndex, length } where length = consecutive declines count
  let currentStreakStart = -1;
  let currentStreakLength = 0;
  let bestStreakStart = -1;
  let bestStreakLength = 0;

  for (let i = 1; i < dailySummaries.length; i++) {
    const prev = dailySummaries[i - 1].completionRate || 0;
    const curr = dailySummaries[i].completionRate || 0;

    if (curr < prev) {
      if (currentStreakStart === -1) currentStreakStart = i - 1;
      currentStreakLength++;
      if (currentStreakLength > bestStreakLength) {
        bestStreakLength = currentStreakLength;
        bestStreakStart = currentStreakStart;
      }
    } else {
      currentStreakStart = -1;
      currentStreakLength = 0;
    }
  }

  const consecutiveDeclineDays = bestStreakLength >= 2 ? bestStreakLength + 1 : 0;

  // Delta = drop from the START of the consecutive decline streak to the END of it.
  // NOT from day 1 of the window — avoids diluting the signal when early days were stable.
  const streakStartRate = bestStreakStart >= 0
    ? (dailySummaries[bestStreakStart].completionRate || 0)
    : (dailySummaries[0].completionRate || 0);
  const streakEndRate = dailySummaries[dailySummaries.length - 1].completionRate || 0;
  const delta = parseFloat((streakStartRate - streakEndRate).toFixed(3));
  const score = Math.min(25, Math.max(0, delta * 100));

  return {
    detected: consecutiveDeclineDays >= 3,
    delta,
    days: consecutiveDeclineDays,
    score,
  };
}

// ─── Signal 2: Escalating Delay (weight 25%) ─────────────────────────────────────

function computeEscalatingDelay(dailySummaries) {
  if (dailySummaries.length < 4) {
    return { detected: false, deltaMinutes: 0, days: 0, score: 0 };
  }

  const avgMinutesPerSession = dailySummaries.map((s) => {
    if (!s.sessionsDone || s.sessionsDone === 0) return 0;
    return s.totalFocusMin / s.sessionsDone;
  });

  // Track longest consecutive streak of INCREASES
  let currentStreakStart = -1;
  let currentStreakLength = 0;
  let bestStreakStart = -1;
  let bestStreakLength = 0;

  for (let i = 1; i < avgMinutesPerSession.length; i++) {
    if (avgMinutesPerSession[i] > avgMinutesPerSession[i - 1]) {
      if (currentStreakStart === -1) currentStreakStart = i - 1;
      currentStreakLength++;
      if (currentStreakLength > bestStreakLength) {
        bestStreakLength = currentStreakLength;
        bestStreakStart = currentStreakStart;
      }
    } else {
      currentStreakStart = -1;
      currentStreakLength = 0;
    }
  }

  const consecutiveIncreaseDays = bestStreakLength >= 2 ? bestStreakLength + 1 : 0;

  // Delta = rise from the START of the consecutive increase streak to the END of it.
  // NOT from day 1 of the window — avoids diluting the signal.
  const streakStartRate = bestStreakStart >= 0 ? avgMinutesPerSession[bestStreakStart] : avgMinutesPerSession[0];
  const streakEndRate = avgMinutesPerSession[avgMinutesPerSession.length - 1];
  const deltaMinutes = parseFloat((streakEndRate - streakStartRate).toFixed(2));
  const score = Math.min(25, Math.max(0, (deltaMinutes / 3) * 5));

  return { detected: consecutiveIncreaseDays >= 3, deltaMinutes, days: consecutiveIncreaseDays, score };
}

// ─── Signal 3: Increasing Failures (weight 20%) ──────────────────────────────────

function computeIncreasingFailures(dailySummaries) {
  const failedCount = dailySummaries.reduce((sum, s) => sum + (s.tasksFailed || 0), 0);
  const skippedCount = dailySummaries.reduce((sum, s) => sum + (s.tasksSkipped || 0), 0);
  const count = failedCount + skippedCount;
  const score = Math.min(20, count * 4);

  return { detected: count >= 3, count, score };
}

// ─── Signal 4: Declining Sessions (weight 15%) ───────────────────────────────────

function computeDecliningSessions(dailySummaries, prevDailySummaries) {
  const currentTotal = dailySummaries.reduce((sum, s) => sum + (s.sessionsDone || 0), 0);
  const currentAvg = currentTotal / Math.max(1, dailySummaries.length);

  const prevTotal = (prevDailySummaries || []).reduce((sum, s) => sum + (s.sessionsDone || 0), 0);
  const prevAvg = prevTotal / Math.max(1, (prevDailySummaries || []).length);

  if (prevAvg === 0) {
    return { detected: false, currentAvg: parseFloat(currentAvg.toFixed(2)), previousAvg: 0, score: 0 };
  }

  const ratio = currentAvg / prevAvg;
  const score = Math.min(15, Math.max(0, (1 - ratio) * 30));
  const detected = currentAvg < prevAvg * 0.7;

  return {
    detected,
    currentAvg: parseFloat(currentAvg.toFixed(2)),
    previousAvg: parseFloat(prevAvg.toFixed(2)),
    score,
  };
}

// ─── Signal 5: Declining Ratings (weight 15%) ────────────────────────────────────

function computeDecliningRatings(timerStats) {
  const avgRating = timerStats?._avg?.rating ?? null;

  if (avgRating === null || avgRating === 0) {
    return { detected: false, avgRating: 0, score: 0 };
  }

  const score = Math.min(15, Math.max(0, (4.0 - avgRating) * 5));
  const detected = avgRating < 3.0;

  return {
    detected,
    avgRating: parseFloat(avgRating.toFixed(2)),
    score,
  };
}

// ─── Signal 6: Break Discipline Decline (weight 15%) ─────────────────────────────

function computeBreakDisciplineDecline(breakData) {
  const { ratio } = breakData;
  const score = Math.min(15, ratio * 30);
  const detected = ratio > 0.5;

  return {
    detected,
    extendedBreakRatio: ratio,
    score,
  };
}

// ─── Daily Trend ─────────────────────────────────────────────────────────────────

function buildDailyTrend(dailySummaries) {
  return dailySummaries.map((s) => ({
    date: s.date,
    completionRate: s.completionRate || 0,
    failures: (s.tasksFailed || 0) + (s.tasksSkipped || 0),
    sessionsDone: s.sessionsDone || 0,
  }));
}

// ─── Score → Level ───────────────────────────────────────────────────────────────

const LEVEL_THRESHOLDS = [
  { max: 30, level: "none" },
  { max: 50, level: "mild_fatigue" },
  { max: 75, level: "moderate_burnout_risk" },
  { max: 100, level: "significant_burnout_risk" },
];

function computeLevel(totalScore) {
  for (const t of LEVEL_THRESHOLDS) {
    if (totalScore <= t.max) return t.level;
  }
  return "significant_burnout_risk";
}

// ─── Suggestion ──────────────────────────────────────────────────────────────────

function buildSuggestion(level, totalScore) {
  if (level === "none") {
    return "Your focus patterns look stable right now. Keep up your current rhythm.";
  }
  if (level === "mild_fatigue") {
    return "Your focus shows some recent strain. A lighter day or two might help you reset.";
  }
  if (level === "moderate_burnout_risk") {
    return "Several focus signals suggest you may be pushing quite hard. Consider shorter tasks and taking breaks between sessions.";
  }
  return "Your focus metrics show signs of sustained overload. Prioritizing rest and smaller, well-defined tasks could help you recover your momentum.";
}

// ─── Main Detect ─────────────────────────────────────────────────────────────────

export async function detect(userId, windowDays = 7) {
  try {
    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - windowDays);
    startDate.setHours(0, 0, 0, 0);

    const prevEndDate = new Date(startDate.getTime() - 1);
    const prevStartDate = new Date(prevEndDate);
    prevStartDate.setDate(prevStartDate.getDate() - windowDays);
    prevStartDate.setHours(0, 0, 0, 0);

    const [dailySummaries, prevDailySummaries, timerStats, breakData] = await Promise.all([
      DailySummaryRepository.findByDateRange(userId, startDate, endDate),
      DailySummaryRepository.findByDateRange(userId, prevStartDate, prevEndDate),
      TimerSessionRepository.getStats(userId, { startDate, endDate }),
      BehaviorTrackingService.countExtendedBreaks(userId, { startDate, endDate }),
    ]);

    if (!dailySummaries || dailySummaries.length < 5) {
      return { detected: false, reason: "insufficient_data" };
    }

    const s1 = computeDecliningCompletion(dailySummaries);
    const s2 = computeEscalatingDelay(dailySummaries);
    const s3 = computeIncreasingFailures(dailySummaries);
    const s4 = computeDecliningSessions(dailySummaries, prevDailySummaries);
    const s5 = computeDecliningRatings(timerStats);
    const s6 = computeBreakDisciplineDecline(breakData);

    const totalScore = s1.score + s2.score + s3.score + s4.score + s5.score + s6.score;
    const level = computeLevel(totalScore);

    return {
      detected: totalScore > 30,
      score: Math.min(100, Math.round(totalScore)),
      level,
      signals: {
        decliningCompletion: { detected: s1.detected, delta: s1.delta, days: s1.days },
        escalatingDelay: { detected: s2.detected, deltaMinutes: s2.deltaMinutes, days: s2.days },
        increasingFailures: { detected: s3.detected, count: s3.count },
        decliningSessions: { detected: s4.detected, currentAvg: s4.currentAvg, previousAvg: s4.previousAvg },
        decliningRatings: { detected: s5.detected, avgRating: s5.avgRating },
        breakDisciplineDecline: { detected: s6.detected, extendedBreakRatio: s6.extendedBreakRatio },
      },
      dailyTrend: buildDailyTrend(dailySummaries),
      suggestion: buildSuggestion(level, totalScore),
    };
  } catch (error) {
    logger.error("BurnoutDetector.detect failed", { userId, error: error.message });
    return { detected: false, reason: "internal_error" };
  }
}

export const BurnoutDetector = { detect };
