/**
 * EnergyPatternAnalyzer — Analyze time-of-day performance patterns.
 *
 * Three improvements over v1:
 *  1. Complexity weighting — scores are weighted by subtask complexity
 *     (estimatedMinutes / 60, clamped [0.3, 1.5]) so an easy task at 8 PM
 *     doesn't inflate that hour's score.
 *  2. Routine detection — hours dominated (>70%) by a single cluster label
 *     (min 5 occurrences) are flagged as "routine", not "peak".
 *  3. Weekday/weekend split — dayFilter param separates workdays from
 *     rest days. When dayFilter is "all", both are returned in daySplit.
 *
 * Provides:
 *  - getEnergyProfile() → { peakHours, troughHours, routineHours,
 *      consistency, hourlyStats, daySplit }
 *  - getPerformanceByHour() → Array<{ hour, avgRating, avgDelay, count, avgComplexity }>
 *  - getPeakHours()
 *  - getTroughHours()
 */

import { SubtaskPerformanceRepository } from "../repositories/subtaskPerformance.repository.js";
import { SubtaskRepository } from "../repositories/subtask.repository.js";
import { SubtaskClusterClassifier } from "./subtaskClusterClassifier.service.js";

const COMPLEXITY_REFERENCE_MINUTES = 60;
const MIN_WEIGHT = 0.3;
const MAX_WEIGHT = 1.5;
const ROUTINE_RATIO_THRESHOLD = 0.7;
const ROUTINE_MIN_COUNT = 5;
const MIN_SESSIONS_PER_HOUR = 3;

// ─── Helpers ────────────────────────────────────────────────────────────────

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getDayOfWeek(dateStr) {
  return new Date(dateStr).getDay(); // 0 = Sunday
}

function isWeekday(day) {
  return day >= 1 && day <= 5;
}

// ─── Weight map: subtaskId → complexity weight ──────────────────────────────

function buildWeightMap(subtaskMap) {
  const map = new Map();
  for (const [id, st] of subtaskMap) {
    const est = st.estimatedMinutes;
    if (est == null || est === 0) {
      map.set(id, 1.0);
      continue;
    }
    map.set(id, clamp(est / COMPLEXITY_REFERENCE_MINUTES, MIN_WEIGHT, MAX_WEIGHT));
  }
  return map;
}

// ─── Enrich logs with metadata (in-place, read-only downstream) ─────────────

function enrichLogs(logs, subtaskMap, weightMap, clusterLabels) {
  for (const log of logs) {
    const st = subtaskMap.get(log.subtaskId);
    log._weight = weightMap.get(log.subtaskId) || 1.0;
    log._label = clusterLabels[st?.title || ""] || "other";
    log._hour = new Date(log.createdAt).getHours();
    log._dayOfWeek = getDayOfWeek(log.createdAt);
  }
}

// ─── Day filter ─────────────────────────────────────────────────────────────

function filterByDay(logs, dayFilter) {
  if (dayFilter === "weekday") return logs.filter((l) => isWeekday(l._dayOfWeek));
  if (dayFilter === "weekend") return logs.filter((l) => !isWeekday(l._dayOfWeek));
  return logs;
}

// ─── Hourly Stats (with complexity weighting) ───────────────────────────────

function computeHourlyStats(logs) {
  const byHour = {};
  for (let i = 0; i < 24; i++) byHour[i] = [];

  for (const log of logs) {
    const h = log._hour;
    if (byHour[h]) byHour[h].push(log);
  }

  const result = [];
  for (let hour = 0; hour < 24; hour++) {
    const hourLogs = byHour[hour];
    const count = hourLogs.length;

    if (count === 0) {
      result.push({ hour, avgRating: 0, avgDelay: 0, count: 0, avgComplexity: 0 });
      continue;
    }

    // Weighted rating
    const rated = hourLogs.filter((l) => l.rating != null);
    const ratedWeight = rated.reduce((s, l) => s + l._weight, 0) || 1;
    const avgRating = rated.length > 0
      ? rated.reduce((s, l) => s + l.rating * l._weight, 0) / ratedWeight
      : 0;

    // Weighted delay
    const completed = hourLogs.filter((l) => !l.wasExpired);
    const compWeight = completed.reduce((s, l) => s + l._weight, 0) || 1;
    const avgDelay = completed.length > 0
      ? completed.reduce((s, l) => s + (l.completionDelayMinutes || 0) * l._weight, 0) / compWeight
      : 0;

    // Average complexity at this hour
    const avgComp = hourLogs.reduce((s, l) => s + l._weight, 0) / count;

    result.push({
      hour,
      avgRating: parseFloat(avgRating.toFixed(2)),
      avgDelay: parseFloat(avgDelay.toFixed(2)),
      count,
      avgComplexity: parseFloat(avgComp.toFixed(2)),
    });
  }

  return result;
}

// ─── Peak / Trough ──────────────────────────────────────────────────────────

function computePeakTrough(hourlyStats, routineHourSet) {
  const withData = hourlyStats.filter((h) => h.count >= MIN_SESSIONS_PER_HOUR);

  if (withData.length === 0) return { peakHours: [], troughHours: [] };

  const maxRating = Math.max(...withData.map((h) => h.avgRating), 1);
  const maxDelay = Math.max(...withData.map((h) => h.avgDelay), 1);

  const scored = withData.map((h) => {
    const base = (h.avgRating / maxRating) * 0.6 + (1 - h.avgDelay / maxDelay) * 0.4;
    return { hour: h.hour, score: base * (h.avgComplexity || 1) };
  });

  // Exclude routine hours from peak consideration
  const nonRoutine = scored.filter((h) => !routineHourSet.has(h.hour));

  const sortedDesc = [...nonRoutine].sort((a, b) => b.score - a.score);
  const sortedAsc = [...nonRoutine].sort((a, b) => a.score - b.score);

  return {
    peakHours: sortedDesc.slice(0, 3).map((h) => h.hour),
    troughHours: sortedAsc.slice(0, 3).map((h) => h.hour),
  };
}

// ─── Routine Detection ──────────────────────────────────────────────────────

function detectRoutines(logs) {
  // Count per (hour, label)
  const byCell = {};
  const totalPerHour = {};

  for (const log of logs) {
    const h = log._hour;
    const key = `${h}::${log._label}`;

    if (!byCell[key]) byCell[key] = [];
    byCell[key].push(log);

    totalPerHour[h] = (totalPerHour[h] || 0) + 1;
  }

  const routines = [];
  for (const [key, cellLogs] of Object.entries(byCell)) {
    const [hourStr, label] = key.split("::");
    const hour = parseInt(hourStr, 10);
    const hourTotal = totalPerHour[hour] || 0;
    const ratio = cellLogs.length / hourTotal;

    if (ratio >= ROUTINE_RATIO_THRESHOLD && cellLogs.length >= ROUTINE_MIN_COUNT && label !== "other") {
      routines.push({
        hour,
        dominantLabel: label,
        ratio: parseFloat(ratio.toFixed(2)),
        count: cellLogs.length,
      });
    }
  }

  return routines.sort((a, b) => b.ratio - a.ratio);
}

// ─── Consistency ────────────────────────────────────────────────────────────

function computeConsistency(hourlyStats) {
  const withData = hourlyStats.filter((h) => h.count >= MIN_SESSIONS_PER_HOUR);
  if (withData.length === 0) return "stable";

  const scores = withData.map((h) => h.avgRating - h.avgDelay / 10);
  const mean = scores.reduce((s, v) => s + v, 0) / scores.length;
  const variance = scores.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / scores.length;

  if (Math.sqrt(variance) > 1.5) return "highly_variable";
  if (Math.sqrt(variance) > 0.8) return "variable";
  return "stable";
}

// ─── Build day split ────────────────────────────────────────────────────────

function buildDaySplit(logs) {
  const weekdayLogs = filterByDay(logs, "weekday");
  const weekendLogs = filterByDay(logs, "weekend");

  const wdStats = computeHourlyStats(weekdayLogs);
  const weStats = computeHourlyStats(weekendLogs);

  const wdRoutineSet = new Set(detectRoutines(weekdayLogs).map((r) => r.hour));
  const weRoutineSet = new Set(detectRoutines(weekendLogs).map((r) => r.hour));

  return {
    weekday: {
      ...computePeakTrough(wdStats, wdRoutineSet),
      routineHours: detectRoutines(weekdayLogs),
    },
    weekend: {
      ...computePeakTrough(weStats, weRoutineSet),
      routineHours: detectRoutines(weekendLogs),
    },
  };
}

// ─── Public API ─────────────────────────────────────────────────────────────

export async function getPerformanceByHour(userId, days = 30, dayFilter = "all") {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  const endDate = new Date();

  const [logs, subtasks] = await Promise.all([
    SubtaskPerformanceRepository.findByDateRange(userId, startDate, endDate),
    SubtaskRepository.findByUserId(userId),
  ]);

  if (!logs || logs.length === 0) {
    return Array.from({ length: 24 }, (_, i) => ({
      hour: i,
      avgRating: 0,
      avgDelay: 0,
      count: 0,
      avgComplexity: 0,
    }));
  }

  const subtaskMap = new Map(subtasks.map((s) => [s.id, s]));
  const weightMap = buildWeightMap(subtaskMap);

  // Cluster labels for routine detection — classifyAll returns title→label
  const titles = [...new Set(logs.map((l) => subtaskMap.get(l.subtaskId)?.title || "").filter(Boolean))];
  const clusterLabels = titles.length > 0
    ? await SubtaskClusterClassifier.classify(titles)
    : {};

  enrichLogs(logs, subtaskMap, weightMap, clusterLabels);

  const filtered = filterByDay(logs, dayFilter);
  return computeHourlyStats(filtered);
}

export async function getPeakHours(userId, days = 30, dayFilter = "all") {
  const hourlyStats = await getPerformanceByHour(userId, days, dayFilter);
  const routines = new Set(); // peakHours is a simple function, no routine context here
  return computePeakTrough(hourlyStats, routines).peakHours;
}

export async function getTroughHours(userId, days = 30, dayFilter = "all") {
  const hourlyStats = await getPerformanceByHour(userId, days, dayFilter);
  const routines = new Set();
  return computePeakTrough(hourlyStats, routines).troughHours;
}

export async function getEnergyProfile(userId, days = 30, dayFilter = "all") {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  const endDate = new Date();

  const [logs, subtasks] = await Promise.all([
    SubtaskPerformanceRepository.findByDateRange(userId, startDate, endDate),
    SubtaskRepository.findByUserId(userId),
  ]);

  if (!logs || logs.length === 0) {
    return {
      peakHours: [],
      troughHours: [],
      routineHours: [],
      consistency: "stable",
      hourlyStats: Array.from({ length: 24 }, (_, i) => ({
        hour: i, avgRating: 0, avgDelay: 0, count: 0, avgComplexity: 0,
      })),
      daySplit: null,
    };
  }

  const subtaskMap = new Map(subtasks.map((s) => [s.id, s]));
  const weightMap = buildWeightMap(subtaskMap);

  const titles = [...new Set(logs.map((l) => subtaskMap.get(l.subtaskId)?.title || "").filter(Boolean))];
  const clusterLabels = titles.length > 0
    ? await SubtaskClusterClassifier.classify(titles)
    : {};

  enrichLogs(logs, subtaskMap, weightMap, clusterLabels);

  const filtered = filterByDay(logs, dayFilter);
  const hourlyStats = computeHourlyStats(filtered);

  const routineHours = detectRoutines(filtered);
  const routineHourSet = new Set(routineHours.map((r) => r.hour));

  const { peakHours, troughHours } = computePeakTrough(hourlyStats, routineHourSet);
  const consistency = computeConsistency(hourlyStats);

  const daySplit = dayFilter === "all" ? buildDaySplit(logs) : null;

  return {
    peakHours,
    troughHours,
    routineHours,
    consistency,
    hourlyStats,
    daySplit,
  };
}

export const EnergyPatternAnalyzer = {
  getPerformanceByHour,
  getPeakHours,
  getTroughHours,
  getEnergyProfile,
};
