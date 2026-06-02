/**
 * BottleneckDetector — Detect positional bottleneck subtasks
 *
 * A "true bottleneck" is a subtask at position N that was completed but consistently
 * causes the next subtask (N+1) to have completion problems.
 *
 * Three correctness guarantees:
 *   1. Only subtasks with performance logs in the window are analysed (no stale data).
 *   2. N must be completed (not expired) for N→N+1 to be considered a bottleneck.
 *      If N itself was expired, that's a "blocker", not a bottleneck — it's skipped.
 *   3. Gap time between N completion and N+1 is measured. If > 8 hours, the pair
 *      is flagged as having an external gap (confidence reduced).
 *
 * Provides:
 *  - detect() → { detected, bottlenecks, worstBottleneck, summary }
 */

import { SubtaskPerformanceRepository } from "../repositories/subtaskPerformance.repository.js";
import { SubtaskRepository } from "../repositories/subtask.repository.js";
import { logger } from "../core/helpers.js";

const MAX_GAP_HOURS = 8;

// ─── Pair Building (Issue 1 fix: only subtasks with performance data) ────────

function buildPairs(subtasks) {
  const byTask = {};
  for (const st of subtasks) {
    if (!byTask[st.taskId]) byTask[st.taskId] = [];
    byTask[st.taskId].push(st);
  }
  for (const taskId of Object.keys(byTask)) {
    byTask[taskId].sort((a, b) => a.position - b.position);
  }

  const pairs = [];
  for (const taskId of Object.keys(byTask)) {
    const list = byTask[taskId];
    for (let i = 0; i < list.length - 1; i++) {
      pairs.push({
        subtaskN: list[i],
        subtaskN1: list[i + 1],
        position: list[i].position,
      });
    }
  }
  return pairs;
}

// ─── Problem Detection on N+1 ────────────────────────────────────────────────

function checkLogs(logs) {
  let hasProblem = false;
  const types = { startDelay: 0, completionDelay: 0, expired: 0, lowRating: 0 };
  let totalDelay = 0;
  let completedCount = 0;

  for (const log of logs) {
    let logHasProblem = false;
    if (log.startDelayMinutes >= 10) {
      types.startDelay++;
      logHasProblem = true;
    }
    if (log.completionDelayMinutes >= 15) {
      types.completionDelay++;
      logHasProblem = true;
    }
    if (log.wasExpired) {
      types.expired++;
      logHasProblem = true;
    }
    if (log.rating != null && log.rating <= 2) {
      types.lowRating++;
      logHasProblem = true;
    }
    if (logHasProblem) hasProblem = true;
    if (!log.wasExpired) {
      totalDelay += log.completionDelayMinutes || 0;
      completedCount++;
    }
  }
  return { hasProblem, types, totalDelay, completedCount };
}

// ─── Stats Initialization ────────────────────────────────────────────────────

function newPositionStats(pos, subtaskN, subtaskN1) {
  return {
    position: pos,
    taskTitleSample: subtaskN.title,
    nextTaskSample: subtaskN1.title,
    occurrenceCount: 0,
    problemCount: 0,
    problemTypes: { startDelay: 0, completionDelay: 0, expired: 0, lowRating: 0 },
    totalNextDelay: 0,
    completedNextCount: 0,
    externalGapCount: 0,
  };
}

// ─── Stats Computation (Issue 2 + 3 fixes included) ──────────────────────────

function groupLogsBySubtask(performanceLogs) {
  const map = {};
  for (const log of performanceLogs) {
    if (!map[log.subtaskId]) map[log.subtaskId] = [];
    map[log.subtaskId].push(log);
  }
  return map;
}

function computeStats(pairs, logsBySubtask) {
  const stats = {};

  for (const pair of pairs) {
    const pos = pair.position;
    if (!stats[pos]) {
      stats[pos] = newPositionStats(pos, pair.subtaskN, pair.subtaskN1);
    }

    // ── Issue 2 fix: N must be completed ─────────────────────────────────────
    const nLogs = logsBySubtask[pair.subtaskN.id] || [];
    const nCompleted = nLogs.some((l) => !l.wasExpired);
    if (!nCompleted) continue;

    stats[pos].occurrenceCount++;

    const nextLogs = logsBySubtask[pair.subtaskN1.id] || [];
    if (nextLogs.length === 0) continue;

    const { hasProblem, types, totalDelay, completedCount } = checkLogs(nextLogs);
    if (hasProblem) {
      stats[pos].problemCount++;
      stats[pos].problemTypes.startDelay += types.startDelay;
      stats[pos].problemTypes.completionDelay += types.completionDelay;
      stats[pos].problemTypes.expired += types.expired;
      stats[pos].problemTypes.lowRating += types.lowRating;
      stats[pos].totalNextDelay += totalDelay;
      stats[pos].completedNextCount += completedCount;

      // ── Issue 3 fix: gap time ──────────────────────────────────────────────
      const nTimestamps = nLogs
        .filter((l) => !l.wasExpired)
        .map((l) => new Date(l.createdAt).getTime())
        .sort((a, b) => b - a);
      const n1Timestamps = nextLogs
        .map((l) => new Date(l.createdAt).getTime())
        .sort((a, b) => a - b);

      const nLast = nTimestamps[0];
      const n1First = n1Timestamps[0];

      if (nLast && n1First) {
        const gapHours = (n1First - nLast) / 3600000;
        if (gapHours > MAX_GAP_HOURS) {
          stats[pos].externalGapCount++;
        }
      }
    }
  }
  return stats;
}

// ─── Bottleneck Scoring ──────────────────────────────────────────────────────

function computeBottlenecks(stats) {
  const bottlenecks = [];
  for (const entry of Object.values(stats)) {
    if (entry.occurrenceCount < 3) continue;

    const problemRate = parseFloat(
      (entry.problemCount / entry.occurrenceCount).toFixed(3)
    );

    if (problemRate < 0.6) continue;

    const avgNextDelayMinutes =
      entry.completedNextCount > 0
        ? parseFloat((entry.totalNextDelay / entry.completedNextCount).toFixed(2))
        : 0;

    const hasExternalGap = entry.externalGapCount > 0;

    bottlenecks.push({
      position: entry.position,
      taskTitleSample: entry.taskTitleSample,
      nextTaskSample: entry.nextTaskSample,
      occurrenceCount: entry.occurrenceCount,
      problemRate,
      problemTypes: { ...entry.problemTypes },
      avgNextDelayMinutes,
      externalGapCount: entry.externalGapCount,
      hasExternalGap,
      suggestion: buildSuggestion(entry, hasExternalGap),
    });
  }
  bottlenecks.sort((a, b) => b.problemRate - a.problemRate);
  return bottlenecks;
}

// ─── Suggestion ──────────────────────────────────────────────────────────────

function buildSuggestion(b, hasExternalGap) {
  const gapNote = hasExternalGap
    ? " Note: some gaps between these subtasks were large, so external factors may also have played a role."
    : "";

  if (b.problemRate >= 0.9) {
    return `"${b.taskTitleSample}" is a strong bottleneck. Consider breaking this subtask into smaller steps or changing its approach entirely.${gapNote}`;
  }
  if (b.problemRate >= 0.75) {
    return `"${b.taskTitleSample}" frequently makes the next step harder. Try adding a small buffer or reward after completing it.${gapNote}`;
  }
  return `"${b.taskTitleSample}" sometimes disrupts your flow. Check if this type of subtask needs a different strategy.${gapNote}`;
}

function buildSummary(bottlenecks) {
  const worst = bottlenecks[0];
  const pct = Math.round(worst.problemRate * 100);
  if (bottlenecks.length === 1) {
    return `Found 1 bottleneck pattern. "${worst.taskTitleSample}" causes issues for the next subtask ${pct}% of the time.`;
  }
  return `Found ${bottlenecks.length} bottleneck patterns. The strongest is "${worst.taskTitleSample}" (${pct}% problem rate).`;
}

// ─── Main Export ─────────────────────────────────────────────────────────────

export async function detect(userId, windowDays = 30) {
  try {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - windowDays);

    const [allSubtasks, performanceLogs] = await Promise.all([
      SubtaskRepository.findByUserId(userId),
      SubtaskPerformanceRepository.findByDateRange(userId, startDate, endDate),
    ]);

    if (!performanceLogs || performanceLogs.length < 6) {
      return { detected: false, reason: "insufficient_data" };
    }

    // ── Issue 1 fix: only subtasks present in the performance window ─────────
    const subtaskIdsInWindow = new Set(performanceLogs.map((l) => l.subtaskId));
    const relevantSubtasks = allSubtasks.filter((st) =>
      subtaskIdsInWindow.has(st.id)
    );

    const pairs = buildPairs(relevantSubtasks);

    if (pairs.length < 3) {
      return { detected: false, reason: "insufficient_data" };
    }

    const logsBySubtask = groupLogsBySubtask(performanceLogs);
    const stats = computeStats(pairs, logsBySubtask);
    const bottlenecks = computeBottlenecks(stats);

    if (bottlenecks.length === 0) {
      return {
        detected: false,
        bottlenecks: [],
        worstBottleneck: null,
        summary: "No bottleneck patterns detected in your recent workflow. Your task sequence flows smoothly.",
      };
    }

    return {
      detected: true,
      bottlenecks,
      worstBottleneck: bottlenecks[0],
      summary: buildSummary(bottlenecks),
    };
  } catch (error) {
    logger.error("BottleneckDetector.detect failed", {
      userId,
      error: error.message,
    });
    return { detected: false, reason: "internal_error" };
  }
}

export const BottleneckDetector = { detect };
