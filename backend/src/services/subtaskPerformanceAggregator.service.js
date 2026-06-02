/**
 * SubtaskPerformanceAggregator — Aggregate performance stats per similarity group
 *
 * Provides:
 * - computeGroupStats()      → { avgRating, avgDelay, counts, trend }
 * - computeTrend()           → "improving" | "stable" | "declining"
 * - aggregateAllGroups()     → map of group → stats
 */

// ─── Group Stats Computation ───────────────────────────────────────────────────

/**
 * Compute aggregate performance statistics for a group of performance logs.
 *
 * @param {Array<Object>} logs - SubtaskPerformanceLog objects
 * @returns {{
 *   avgRating: number,
 *   avgDelay: number,
 *   avgStartDelay: number,
 *   counts: { total: number, expired: number, overfocus: number, rated: number },
 *   trend: string
 * }}
 */
export function computeGroupStats(logs) {
  if (!Array.isArray(logs) || logs.length === 0) {
    return {
      avgRating: 0,
      avgDelay: 0,
      avgStartDelay: 0,
      counts: { total: 0, expired: 0, overfocus: 0, rated: 0 },
      trend: "stable",
    };
  }

  const total = logs.length;
  const expired = logs.filter((l) => l.wasExpired).length;
  const overfocus = logs.filter((l) => l.isOverfocus).length;
  const rated = logs.filter((l) => l.rating !== null && l.rating !== undefined).length;

  // Average rating (only from rated logs)
  const ratedLogs = logs.filter((l) => l.rating !== null && l.rating !== undefined);
  const avgRating = ratedLogs.length > 0
    ? ratedLogs.reduce((sum, l) => sum + l.rating, 0) / ratedLogs.length
    : 0;

  // Average completion delay (exclude expired sessions)
  const completedLogs = logs.filter((l) => !l.wasExpired);
  const avgDelay = completedLogs.length > 0
    ? completedLogs.reduce((sum, l) => sum + (l.completionDelayMinutes || 0), 0) / completedLogs.length
    : 0;

  // Average start delay
  const logsWithStartDelay = logs.filter((l) => l.startDelayMinutes !== null && l.startDelayMinutes !== undefined);
  const avgStartDelay = logsWithStartDelay.length > 0
    ? logsWithStartDelay.reduce((sum, l) => sum + l.startDelayMinutes, 0) / logsWithStartDelay.length
    : 0;

  // Compute trend
  const trend = computeTrend(logs);

  return {
    avgRating: parseFloat(avgRating.toFixed(2)),
    avgDelay: parseFloat(avgDelay.toFixed(2)),
    avgStartDelay: parseFloat(avgStartDelay.toFixed(2)),
    counts: { total, expired, overfocus, rated },
    trend,
  };
}

// ─── Trend Computation ─────────────────────────────────────────────────────────

/**
 * Compute performance trend from a time-ordered list of logs.
 * Compares first half vs second half of the logs.
 *
 * @param {Array<Object>} logs - SubtaskPerformanceLog objects (ordered by createdAt desc)
 * @returns {string} "improving" | "stable" | "declining"
 */
export function computeTrend(logs) {
  if (!Array.isArray(logs) || logs.length < 4) {
    return "stable";
  }

  // Sort by createdAt ascending (oldest first)
  const sorted = [...logs].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  const mid = Math.floor(sorted.length / 2);
  const firstHalf = sorted.slice(0, mid);
  const secondHalf = sorted.slice(mid);

  // Compute average delay for each half (lower is better)
  const avgDelayFirst = computeAvgDelay(firstHalf);
  const avgDelaySecond = computeAvgDelay(secondHalf);

  // Compute average rating for each half (higher is better)
  const avgRatingFirst = computeAvgRating(firstHalf);
  const avgRatingSecond = computeAvgRating(secondHalf);

  // Trend logic: improving if delay decting increased
  const delayDelta = avgDelaySecond - avgDelayFirst;
  const ratingDelta = avgRatingSecond - avgRatingFirst;

  // Thresholds
  const DELAY_THRESHOLD = 3; // minutes
  const RATING_THRESHOLD = 0.5; // rating points

  const delayImproved = delayDelta < -DELAY_THRESHOLD;
  const delayWorsened = delayDelta > DELAY_THRESHOLD;
  const ratingImproved = ratingDelta > RATING_THRESHOLD;
  const ratingWorsened = ratingDelta < -RATING_THRESHOLD;

  if (delayImproved || ratingImproved) return "improving";
  if (delayWorsened || ratingWorsened) return "declining";
  return "stable";
}

/**
 * Helper: compute average completion delay for a set of logs.
 * @param {Array<Object>} logs
 * @returns {number}
 */
function computeAvgDelay(logs) {
  const completed = logs.filter((l) => !l.wasExpired);
  if (completed.length === 0) return 0;
  return completed.reduce((sum, l) => sum + (l.completionDelayMinutes || 0), 0) / completed.length;
}

/**
 * Helper: compute average rating for a set of logs.
 * @param {Array<Object>} logs
 * @returns {number}
 */
function computeAvgRating(logs) {
  const rated = logs.filter((l) => l.rating !== null && l.rating !== undefined);
  if (rated.length === 0) return 0;
  return rated.reduce((sum, l) => sum + l.rating, 0) / rated.length;
}

// ─── Aggregate All Groups ──────────────────────────────────────────────────────

/**
 * Aggregate performance stats for all groups.
 *
 * @param {Record<string, Array<Object>>} groupedLogs - Map of group key → logs
 * @returns {Record<string, Object>} Map of group key → stats
 */
export function aggregateAllGroups(groupedLogs) {
  if (!groupedLogs || typeof groupedLogs !== "object") {
    return {};
  }

  const result = {};
  for (const [groupKey, logs] of Object.entries(groupedLogs)) {
    result[groupKey] = computeGroupStats(logs);
  }
  return result;
}

// ─── Public Service ────────────────────────────────────────────────────────────

export const SubtaskPerformanceAggregator = {
  computeGroupStats,
  computeTrend,
  aggregateAllGroups,
};
