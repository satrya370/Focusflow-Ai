/**
 * SubtaskPatternService — Main service that ties all pattern analysis together
 *
 * Provides:
 *  - computeAllPatterns()     → compute patterns for all groups
 *  - getPatterns()            → get precomputed patterns
 *  - detectAvoidance()        → get avoidance patterns
 *  - getEnergyProfile()       → get time-of-day patterns
 *  - getDisparity()           → short vs long subtask disparity
 *  - getBurnoutSignals()      → burnout risk signals
 *  - getBottlenecks()         → positional bottleneck detection
 *  - getMoodCorrelation()     → mood-performance correlation
 *
 * Grouping now uses SubtaskClusterClassifier (embed + cluster + AI label)
 * instead of the old deterministic keyword map.
 */

import { SubtaskPerformanceRepository } from "../repositories/subtaskPerformance.repository.js";
import { SimilarSubtaskGrouper } from "./similarSubtaskGrouper.service.js";
import { SubtaskClusterClassifier } from "./subtaskClusterClassifier.service.js";
import { SubtaskPerformanceAggregator } from "./subtaskPerformanceAggregator.service.js";
import { AvoidanceDetector } from "./avoidanceDetector.service.js";
import { EnergyPatternAnalyzer } from "./energyPatternAnalyzer.service.js";

// ─── Attach cluster labels to logs ───────────────────────────────────────────

async function attachClusterLabels(logs) {
  const titles = [...new Set(logs.map((l) => l.subtaskTitle || "").filter(Boolean))];
  if (titles.length === 0) return logs;

  const labels = await SubtaskClusterClassifier.classify(titles);

  for (const log of logs) {
    log.clusterLabel = labels[log.subtaskTitle || ""] || "other";
  }
  return logs;
}

// ─── Compute All Patterns ────────────────────────────────────────────────────

export async function computeAllPatterns(userId, options = {}) {
  const { windowDays = 30, groupBy = "cluster" } = options;

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - windowDays);
  const endDate = new Date();

  const logs = await SubtaskPerformanceRepository.findByDateRange(userId, startDate, endDate);

  if (!logs || logs.length === 0) {
    return {
      groupedPatterns: {},
      avoidance: {
        hasAvoidance: false,
        position: { detected: false, score: 0, positions: [], details: {} },
        cluster: { detected: false, clusterLabels: [], scores: {} },
        escalation: { detected: false, severity: "none", deltaMinutes: 0 },
      },
      energy: {
        peakHours: [],
        troughHours: [],
        consistency: "stable",
        hourlyStats: [],
      },
      summary: { totalSessions: 0, totalGroups: 0, hasPatterns: false },
    };
  }

  // Classify + attach cluster labels once (shared by grouper and avoidance detector)
  await attachClusterLabels(logs);

  // Group by selected method
  let groupedLogs = {};
  if (groupBy === "cluster") {
    groupedLogs = SimilarSubtaskGrouper.groupByCluster(logs);
  } else if (groupBy === "position") {
    groupedLogs = SimilarSubtaskGrouper.groupByPosition(logs);
  } else {
    groupedLogs = SimilarSubtaskGrouper.groupByCluster(logs);
  }

  const groupedPatterns = SubtaskPerformanceAggregator.aggregateAllGroups(groupedLogs);
  const avoidance = AvoidanceDetector.getAvoidanceSummary(logs);
  const energy = await EnergyPatternAnalyzer.getEnergyProfile(userId, windowDays);

  const summary = {
    totalSessions: logs.length,
    totalGroups: Object.keys(groupedPatterns).length,
    hasPatterns: Object.keys(groupedPatterns).length > 0,
  };

  return { groupedPatterns, avoidance, energy, summary };
}

// ─── Get Patterns ────────────────────────────────────────────────────────────

export async function getPatterns(userId, windowDays = 30) {
  return computeAllPatterns(userId, { windowDays });
}

// ─── Detect Avoidance ────────────────────────────────────────────────────────

export async function detectAvoidance(userId, windowDays = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - windowDays);
  const endDate = new Date();

  const logs = await SubtaskPerformanceRepository.findByDateRange(userId, startDate, endDate);

  if (!logs || logs.length === 0) {
    return {
      hasAvoidance: false,
      position: { detected: false, score: 0, positions: [], details: {} },
      cluster: { detected: false, clusterLabels: [], scores: {} },
      escalation: { detected: false, severity: "none", deltaMinutes: 0 },
    };
  }

  await attachClusterLabels(logs);
  return AvoidanceDetector.getAvoidanceSummary(logs);
}

// ─── Get Energy Profile ──────────────────────────────────────────────────────

export async function getEnergyProfile(userId, windowDays = 30) {
  return EnergyPatternAnalyzer.getEnergyProfile(userId, windowDays);
}

// ─── Get Group Performance ───────────────────────────────────────────────────

export async function getGroupPerformance(userId, groupKey, windowDays = 30) {
  const patterns = await computeAllPatterns(userId, { windowDays });
  return patterns.groupedPatterns[groupKey] || null;
}

// ─── Get Worst Performing Groups ─────────────────────────────────────────────

export async function getWorstPerformingGroups(userId, windowDays = 30, limit = 3) {
  const patterns = await computeAllPatterns(userId, { windowDays });

  if (!patterns.groupedPatterns || Object.keys(patterns.groupedPatterns).length === 0) {
    return [];
  }

  const scored = Object.entries(patterns.groupedPatterns).map(([groupKey, stats]) => {
    const ratingScore = (stats.avgRating / 5) * 0.6;
    const delayScore = (1 - Math.min(stats.avgDelay / 30, 1)) * 0.4;
    return { groupKey, stats, score: ratingScore + delayScore };
  });

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, limit).map(({ groupKey, stats }) => ({ groupKey, stats }));
}

// ─── Get Best Performing Groups ──────────────────────────────────────────────

export async function getBestPerformingGroups(userId, windowDays = 30, limit = 3) {
  const patterns = await computeAllPatterns(userId, { windowDays });

  if (!patterns.groupedPatterns || Object.keys(patterns.groupedPatterns).length === 0) {
    return [];
  }

  const scored = Object.entries(patterns.groupedPatterns).map(([groupKey, stats]) => {
    const ratingScore = (stats.avgRating / 5) * 0.6;
    const delayScore = (1 - Math.min(stats.avgDelay / 30, 1)) * 0.4;
    return { groupKey, stats, score: ratingScore + delayScore };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(({ groupKey, stats }) => ({ groupKey, stats }));
}

// ─── Disparity Detection ─────────────────────────────────────────────────────

export async function getDisparity(userId, windowDays = 30) {
  const { DisparityDetector } = await import("./disparityDetector.service.js");
  return DisparityDetector.detect(userId, windowDays);
}

// ─── Burnout Detection ───────────────────────────────────────────────────────

export async function getBurnoutSignals(userId, windowDays = 7) {
  const { BurnoutDetector } = await import("./burnoutDetector.service.js");
  return BurnoutDetector.detect(userId, windowDays);
}

// ─── Bottleneck Detection ────────────────────────────────────────────────────

export async function getBottlenecks(userId, windowDays = 30) {
  const { BottleneckDetector } = await import("./bottleneckDetector.service.js");
  return BottleneckDetector.detect(userId, windowDays);
}

// ─── Mood-Performance Correlation ────────────────────────────────────────────

export async function getMoodCorrelation(userId, windowDays = 30) {
  const { MoodPerformanceCorrelator } = await import("./moodPerformanceCorrelator.service.js");
  return MoodPerformanceCorrelator.correlate(userId, windowDays);
}

// ─── Public Service ──────────────────────────────────────────────────────────

export const SubtaskPatternService = {
  computeAllPatterns,
  getPatterns,
  detectAvoidance,
  getEnergyProfile,
  getGroupPerformance,
  getWorstPerformingGroups,
  getBestPerformingGroups,
  getDisparity,
  getBurnoutSignals,
  getBottlenecks,
  getMoodCorrelation,
};
