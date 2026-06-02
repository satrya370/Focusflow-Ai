/**
 * AvoidanceDetector — Detect avoidance patterns from performance logs.
 *
 * Provides:
 *  - detectPositionAvoidance()    → { detected, score, positions[], details }
 *  - detectClusterAvoidance()     → { detected, clusterLabels[], scores }  (replaces keyword avoidance)
 *  - detectEscalationAvoidance()  → { detected, severity, deltaMinutes }
 *  - getAvoidanceSummary()        → combined avoidance report
 *
 * Each log object may carry a `clusterLabel` property (set by SubtaskClusterClassifier).
 * The cluster avoidance detector groups by that label instead of by extracted keyword.
 */

// ─── Position Avoidance ──────────────────────────────────────────────────────

export function detectPositionAvoidance(logs) {
  if (!Array.isArray(logs) || logs.length === 0) {
    return { detected: false, score: 0, positions: [], details: {} };
  }

  const byPosition = {};
  for (const log of logs) {
    const pos = log.position ?? 0;
    if (!byPosition[pos]) byPosition[pos] = [];
    byPosition[pos].push(log);
  }

  const positionScores = [];
  for (const [pos, posLogs] of Object.entries(byPosition)) {
    const total = posLogs.length;
    const expired = posLogs.filter((l) => l.wasExpired).length;
    const completed = posLogs.filter((l) => !l.wasExpired);
    const avgDelay =
      completed.length > 0
        ? completed.reduce((sum, l) => sum + (l.completionDelayMinutes || 0), 0) /
          completed.length
        : 0;

    const expiryRate = expired / total;
    const delayScore = Math.min(avgDelay / 30, 1);
    const score = 0.7 * expiryRate + 0.3 * delayScore;

    positionScores.push({
      position: parseInt(pos, 10),
      score: parseFloat(score.toFixed(3)),
      expiryRate: parseFloat(expiryRate.toFixed(3)),
      avgDelay: parseFloat(avgDelay.toFixed(2)),
      count: total,
    });
  }

  positionScores.sort((a, b) => b.score - a.score);

  const topPosition = positionScores[0];
  const detected = topPosition && topPosition.score > 0.5 && topPosition.count >= 3;

  const avoidedPositions = positionScores.filter((p) => p.score > 0.4).map((p) => p.position);

  const details = {};
  for (const p of positionScores) {
    details[p.position] = {
      score: p.score,
      expiryRate: p.expiryRate,
      avgDelay: p.avgDelay,
      count: p.count,
    };
  }

  return { detected, score: topPosition ? topPosition.score : 0, positions: avoidedPositions, details };
}

// ─── Cluster Avoidance (replaces keyword avoidance) ─────────────────────────

export function detectClusterAvoidance(logs) {
  if (!Array.isArray(logs) || logs.length === 0) {
    return { detected: false, clusterLabels: [], scores: {} };
  }

  const byCluster = {};
  for (const log of logs) {
    const label = log.clusterLabel || "other";
    if (!byCluster[label]) byCluster[label] = [];
    byCluster[label].push(log);
  }

  const scores = {};
  for (const [label, clusterLogs] of Object.entries(byCluster)) {
    const total = clusterLogs.length;
    const expired = clusterLogs.filter((l) => l.wasExpired).length;
    const completed = clusterLogs.filter((l) => !l.wasExpired);
    const avgDelay =
      completed.length > 0
        ? completed.reduce((sum, l) => sum + (l.completionDelayMinutes || 0), 0) /
          completed.length
        : 0;

    const expiryRate = expired / total;
    const delayScore = Math.min(avgDelay / 30, 1);
    scores[label] = parseFloat((0.7 * expiryRate + 0.3 * delayScore).toFixed(3));
  }

  const avoided = Object.entries(scores)
    .filter(([label, score]) => score > 0.5 && (byCluster[label]?.length ?? 0) >= 3)
    .map(([label]) => label);

  return {
    detected: avoided.length > 0,
    clusterLabels: avoided,
    scores,
  };
}

// ─── Escalation Avoidance ────────────────────────────────────────────────────

export function detectEscalationAvoidance(logs) {
  if (!Array.isArray(logs) || logs.length < 4) {
    return { detected: false, severity: "none", deltaMinutes: 0 };
  }

  const sorted = [...logs].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const mid = Math.floor(sorted.length / 2);
  const firstHalf = sorted.slice(0, mid);
  const secondHalf = sorted.slice(mid);

  const avgFirst = computeAvgDelay(firstHalf);
  const avgSecond = computeAvgDelay(secondHalf);
  const delta = avgSecond - avgFirst;

  let severity = "none";
  if (delta >= 15) severity = "significant";
  else if (delta >= 10) severity = "moderate";
  else if (delta >= 5) severity = "mild";

  return {
    detected: delta >= 5,
    severity,
    deltaMinutes: parseFloat(delta.toFixed(2)),
  };
}

function computeAvgDelay(logs) {
  const completed = logs.filter((l) => !l.wasExpired);
  if (completed.length === 0) return 0;
  return completed.reduce((sum, l) => sum + (l.completionDelayMinutes || 0), 0) / completed.length;
}

// ─── Combined Avoidance Summary ──────────────────────────────────────────────

export function getAvoidanceSummary(logs) {
  const position = detectPositionAvoidance(logs);
  const cluster = detectClusterAvoidance(logs);
  const escalation = detectEscalationAvoidance(logs);

  const hasAvoidance = position.detected || cluster.detected || escalation.detected;

  return { hasAvoidance, position, cluster, escalation };
}

// ─── Public Service ──────────────────────────────────────────────────────────

export const AvoidanceDetector = {
  detectPositionAvoidance,
  detectClusterAvoidance,
  detectEscalationAvoidance,
  getAvoidanceSummary,
};
