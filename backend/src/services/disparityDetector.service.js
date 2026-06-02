/**
 * DisparityDetector — Detect performance disparity between short vs long subtasks.
 *
 * Groups subtasks by estimatedMinutes into short / medium / long using percentile
 * thresholds (p33 / p66), then compares completion metrics across groups.
 *
 * Four correctness improvements over v1:
 *  1. Outlier filter: IQR-based (Tukey's fences) + hard floor (3 min) / ceiling (480 min)
 *     to prevent one extreme estimate from skewing all percentiles.
 *  2. Medium group: subtasks between p33–p66 are analysed (not discarded) so the
 *     "sweet spot" of a user's productivity is visible.
 *  3. Validation confidence: if >30% of short-group subtask executions had completion
 *     delays exceeding 50% of their estimate, a soft note warns about under-estimation.
 *  4. Sequential bias: groups logs by time-of-day window (morning / afternoon / evening /
 *     night). If >60% of long-task logs fall in evening/night, a note flags possible
 *     fatigue confounding rather than pure duration effect.
 *
 * Provides:
 *  - detect() → { detected, severity, shortStats, mediumStats, longStats,
 *                  disparityScore, interpretation, validationNote, sequentialBiasNote,
 *                  timeDistribution, outliersFiltered }
 */

import { SubtaskPerformanceRepository } from "../repositories/subtaskPerformance.repository.js";
import { SubtaskRepository } from "../repositories/subtask.repository.js";
import { logger } from "../core/helpers.js";

// ─── Constants ──────────────────────────────────────────────────────────────

const MIN_ESTIMATE_MINUTES = 3;
const MAX_ESTIMATE_MINUTES = 480;
const IQR_MULTIPLIER = 1.5;
const UNDER_ESTIMATE_RATIO = 0.5;
const UNDER_ESTIMATE_THRESHOLD = 0.3;
const BIAS_EVENING_RATIO = 0.6;

// ─── Percentile ─────────────────────────────────────────────────────────────

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

// ─── Group Stats ────────────────────────────────────────────────────────────

function computeGroupStats(subtaskIds, logs) {
  const idSet = new Set(subtaskIds);
  const groupLogs = logs.filter((l) => idSet.has(l.subtaskId));
  const total = groupLogs.length;

  if (total === 0) {
    return { count: 0, completionRate: 0, avgDelay: 0, avgRating: 0, expiredRatio: 0 };
  }

  const expired = groupLogs.filter((l) => l.wasExpired).length;
  const completed = groupLogs.filter((l) => !l.wasExpired);
  const rated = groupLogs.filter((l) => l.rating !== null && l.rating !== undefined);

  return {
    count: total,
    completionRate: parseFloat(((total - expired) / total).toFixed(3)),
    avgDelay: parseFloat(
      completed.length > 0
        ? completed.reduce((sum, l) => sum + (l.completionDelayMinutes || 0), 0) / completed.length
        : 0
    ).toFixed(3),
    avgRating: parseFloat(
      rated.length > 0
        ? rated.reduce((sum, l) => sum + l.rating, 0) / rated.length
        : 0
    ).toFixed(2),
    expiredRatio: parseFloat((expired / total).toFixed(3)),
  };
}

// ─── Outlier Filter (Issue 2) ───────────────────────────────────────────────

function filterOutliers(subtasks) {
  const estimates = subtasks.map((s) => s.estimatedMinutes);

  // Hard floor / ceiling
  const withoutExtremes = subtasks.filter(
    (s) => s.estimatedMinutes >= MIN_ESTIMATE_MINUTES && s.estimatedMinutes <= MAX_ESTIMATE_MINUTES
  );

  if (withoutExtremes.length < 8) return { filtered: withoutExtremes, removed: subtasks.length - withoutExtremes.length };

  // IQR fences
  const vals = withoutExtremes.map((s) => s.estimatedMinutes);
  const q1 = percentile(vals, 25);
  const q3 = percentile(vals, 75);
  const iqr = q3 - q1;

  // If all values are the same, IQR is 0 — skip IQR filter
  if (iqr === 0) return { filtered: withoutExtremes, removed: subtasks.length - withoutExtremes.length };

  const lowerFence = q1 - IQR_MULTIPLIER * iqr;
  const upperFence = q3 + IQR_MULTIPLIER * iqr;

  const filtered = withoutExtremes.filter(
    (s) => s.estimatedMinutes >= lowerFence && s.estimatedMinutes <= upperFence
  );

  return {
    filtered,
    removed: subtasks.length - filtered.length,
  };
}

// ─── Time-of-Day Window (Issue 4) ───────────────────────────────────────────

const TIME_WINDOWS = [
  { key: "morning", range: [5, 12] },
  { key: "afternoon", range: [12, 17] },
  { key: "evening", range: [17, 22] },
  { key: "night", range: [22, 29] }, // 22-23 + 0-4 (handled in getWindow)
];

function getWindow(hour) {
  if (hour >= 22 || hour < 5) return "night";
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  return "evening";
}

function computeTimeDistribution(logs, shortIdSet, mediumIdSet, longIdSet) {
  const dist = {
    morning: { short: 0, medium: 0, long: 0 },
    afternoon: { short: 0, medium: 0, long: 0 },
    evening: { short: 0, medium: 0, long: 0 },
    night: { short: 0, medium: 0, long: 0 },
  };

  for (const log of logs) {
    if (!log.createdAt) continue;

    const hour = new Date(log.createdAt).getHours();
    const window = getWindow(hour);
    const stId = log.subtaskId;

    if (shortIdSet.has(stId)) dist[window].short++;
    else if (longIdSet.has(stId)) dist[window].long++;
    else if (mediumIdSet.has(stId)) dist[window].medium++;
  }

  return dist;
}

function buildSequentialBiasNote(timeDist) {
  let longTotal = 0;
  let longEveningNight = 0;

  for (const w of Object.keys(timeDist)) {
    longTotal += timeDist[w].long || 0;
    if (w === "evening" || w === "night") {
      longEveningNight += timeDist[w].long || 0;
    }
  }

  if (longTotal > 0 && longEveningNight / longTotal >= BIAS_EVENING_RATIO) {
    return "Most long subtasks were started in the evening or night, which may affect their performance independently of task length. Consider scheduling challenging tasks during your peak energy hours.";
  }
  return null;
}

// ─── Under-Estimation Check (Issue 1) ───────────────────────────────────────

function buildValidationNote(shortIds, logs, subtaskMap) {
  const shortLogs = logs.filter((l) => {
    const st = subtaskMap.get(l.subtaskId);
    return st && shortIds.has(st.id);
  });

  if (shortLogs.length === 0) return null;

  const underEstimatedCount = shortLogs.filter((l) => {
    const st = subtaskMap.get(l.subtaskId);
    if (!st || st.estimatedMinutes == null || st.estimatedMinutes === 0) return false;
    return (l.completionDelayMinutes || 0) > st.estimatedMinutes * UNDER_ESTIMATE_RATIO;
  }).length;

  if (underEstimatedCount / shortLogs.length >= UNDER_ESTIMATE_THRESHOLD) {
    return "Note: some subtasks in the short group had completion delays exceeding 50% of their estimated time, suggesting they may have been harder than originally planned. The short-vs-long disparity may be partially influenced by estimation accuracy rather than task length alone.";
  }
  return null;
}

// ─── Interpretation ─────────────────────────────────────────────────────────

function buildInterpretation(severity, shortStats, longStats, mediumStats) {
  if (severity === "none") {
    return "Your completion patterns are similar across subtasks of different lengths. The planned duration of a subtask doesn't seem to strongly affect your ability to finish it.";
  }
  if (severity === "mild") {
    return "You complete shorter subtasks slightly more reliably than longer ones. Breaking larger subtasks into smaller pieces may help you maintain momentum.";
  }
  if (severity === "moderate") {
    return "There is a noticeable gap between how you handle short versus long subtasks. Longer subtasks may benefit from being broken down further into smaller, well-defined steps.";
  }
  return "A clear pattern shows that longer subtasks are much harder to complete than shorter ones. Breaking large tasks into very small, concrete steps could help you maintain progress and reduce task friction.";
}

// ─── Main Export ────────────────────────────────────────────────────────────

export async function detect(userId, windowDays = 30) {
  try {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - windowDays);

    const [performanceLogs, allSubtasks] = await Promise.all([
      SubtaskPerformanceRepository.findByDateRange(userId, startDate, endDate),
      SubtaskRepository.findByUserId(userId),
    ]);

    if (!performanceLogs || performanceLogs.length < 8) {
      return { detected: false, reason: "insufficient_data" };
    }

    const subtaskMap = new Map();
    for (const st of allSubtasks) {
      subtaskMap.set(st.id, st);
    }

    const subtasksWithEstimate = [];
    for (const log of performanceLogs) {
      const subtask = subtaskMap.get(log.subtaskId);
      if (subtask && subtask.estimatedMinutes != null) {
        subtasksWithEstimate.push(subtask);
      }
    }

    if (subtasksWithEstimate.length < 8) {
      return { detected: false, reason: "insufficient_data" };
    }

    // ── Issue 2: Outlier filter ─────────────────────────────────────────────
    const { filtered, removed: outliersFiltered } = filterOutliers(subtasksWithEstimate);

    if (filtered.length < 8) {
      return { detected: false, reason: "insufficient_data" };
    }

    // ── Percentile thresholds ───────────────────────────────────────────────
    const cleanEstimates = filtered.map((s) => s.estimatedMinutes);
    const p33 = percentile(cleanEstimates, 33);
    const p66 = percentile(cleanEstimates, 66);

    if (p33 === p66) {
      return { detected: false, reason: "insufficient_data" };
    }

    // ── Three-group split (Issue 3) ─────────────────────────────────────────
    const shortIds = new Set(filtered.filter((s) => s.estimatedMinutes <= p33).map((s) => s.id));
    const mediumIds = new Set(
      filtered.filter((s) => s.estimatedMinutes > p33 && s.estimatedMinutes < p66).map((s) => s.id)
    );
    const longIds = new Set(filtered.filter((s) => s.estimatedMinutes >= p66).map((s) => s.id));

    const shortStats = computeGroupStats([...shortIds], performanceLogs);
    const mediumStats = computeGroupStats([...mediumIds], performanceLogs);
    const longStats = computeGroupStats([...longIds], performanceLogs);

    // ── Disparity score (short vs long only, medium is informational) ───────
    const completionDelta = Math.max(0, shortStats.completionRate - longStats.completionRate);
    const delayDelta = Math.min(1, Math.max(0, (longStats.avgDelay - shortStats.avgDelay) / 30));
    const ratingDelta = Math.min(1, Math.max(0, (shortStats.avgRating - longStats.avgRating) / 5));
    const expiredDelta = Math.max(0, longStats.expiredRatio - shortStats.expiredRatio);

    const disparityScore = parseFloat(
      (completionDelta * 0.35 + delayDelta * 0.30 + ratingDelta * 0.20 + expiredDelta * 0.15).toFixed(3)
    );

    let severity = "none";
    if (disparityScore >= 0.7) severity = "significant";
    else if (disparityScore >= 0.5) severity = "moderate";
    else if (disparityScore >= 0.3) severity = "mild";

    // ── Issue 1: Validation confidence ─────────────────────────────────────
    const validationNote = buildValidationNote(shortIds, performanceLogs, subtaskMap);

    // ── Issue 4: Sequential bias ───────────────────────────────────────────
    const timeDistribution = computeTimeDistribution(performanceLogs, shortIds, mediumIds, longIds);
    const sequentialBiasNote = buildSequentialBiasNote(timeDistribution);

    const interpretation = buildInterpretation(severity, shortStats, longStats, mediumStats);

    return {
      detected: severity !== "none",
      severity,
      shortStats,
      mediumStats,
      longStats,
      disparityScore,
      outliersFiltered,
      interpretation,
      validationNote,
      sequentialBiasNote,
      timeDistribution,
    };
  } catch (error) {
    logger.error("DisparityDetector.detect failed", { userId, error: error.message });
    return { detected: false, reason: "internal_error" };
  }
}

export const DisparityDetector = { detect };
