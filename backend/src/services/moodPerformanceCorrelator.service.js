/**
 * MoodPerformanceCorrelator — Correlates journal mood/stress with task performance.
 *
 * Six analysis dimensions:
 *  1. Mood → performance (per-mood completion rate, rating, sessions, focus, overfocus)
 *  2. Stress → performance (high vs low stress)
 *  3. Stress pattern (A) — High-Functioning Anxiety: high stress → high performance + burnout risk
 *  4. Lag effect (B) — Recovery period: journal today → performance tomorrow
 *  5. Stress × Mood interaction (D) — combo matrix
 *  6. Time trend (E) — is the correlation strengthening or weakening over time?
 *
 * NOT causal — only shows patterns. Uses safe, non-clinical language.
 */

import { JournalRepository } from "../repositories/journal.repository.js";
import { DailySummaryRepository } from "../repositories/dailySummary.repository.js";
import { logger } from "../core/helpers.js";

const MIN_SAMPLES = 3;
const DELTA_STRONG = 0.3;
const DELTA_MODERATE = 0.15;
const STRESS_HIGH = 7;
const STRESS_LOW = 3;

// ─── Helpers ────────────────────────────────────────────────────────────────

function toDateKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function offsetDateKey(dateKey, days) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return toDateKey(dt);
}

function avg(values) {
  if (values.length === 0) return 0;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

function getStrength(delta) {
  if (Math.abs(delta) > DELTA_STRONG) return "strong";
  if (Math.abs(delta) > DELTA_MODERATE) return "moderate";
  return "weak";
}

// ─── Pair builders ──────────────────────────────────────────────────────────

function buildPairs(journals, summaryMap) {
  const pairs = [];
  for (const j of journals) {
    const key = toDateKey(j.createdAt);
    pairs.push({
      mood: j.mood,
      stress: j.stress,
      summary: summaryMap.get(key) || null,
    });
  }
  return pairs;
}

function buildLagPairs(journals, summaryMap) {
  const pairs = [];
  for (const j of journals) {
    const nextKey = offsetDateKey(toDateKey(j.createdAt), 1);
    const nextSummary = summaryMap.get(nextKey);
    if (nextSummary) {
      pairs.push({
        mood: j.mood,
        stress: j.stress,
        summary: nextSummary,
      });
    }
  }
  return pairs;
}

// ─── Mood correlations (with richer metrics) ────────────────────────────────

function computeMoodCorrelations(pairs) {
  const groups = {};
  for (const p of pairs) {
    if (!p.mood) continue;
    if (!groups[p.mood]) groups[p.mood] = [];
    groups[p.mood].push(p);
  }

  const withSummary = pairs.filter((p) => p.summary);
  const overallComp = avg(withSummary.map((p) => p.summary.completionRate || 0));
  const overallRating = avg(
    withSummary.filter((p) => p.summary.avgTaskRating != null).map((p) => p.summary.avgTaskRating)
  );

  const correlations = [];
  for (const [mood, group] of Object.entries(groups)) {
    if (group.length < MIN_SAMPLES) continue;

    const hasSummary = group.filter((g) => g.summary);
    const sampleDays = hasSummary.length;
    const completionRates = hasSummary.map((g) => g.summary.completionRate || 0);
    const ratings = hasSummary
      .filter((g) => g.summary.avgTaskRating != null)
      .map((g) => g.summary.avgTaskRating);
    const sessions = hasSummary.map((g) => g.summary.sessionsDone || 0);
    const focusMin = hasSummary.map((g) => g.summary.totalFocusMin || 0);
    const overfocus = hasSummary.map((g) => g.summary.overfocusCount || 0);

    correlations.push({
      mood,
      sampleDays,
      avgCompletionRate: parseFloat(avg(completionRates).toFixed(3)),
      avgRating: parseFloat(avg(ratings).toFixed(2)),
      avgSessionsDone: parseFloat(avg(sessions).toFixed(1)),
      avgFocusMin: Math.round(avg(focusMin)),
      avgOverfocusCount: parseFloat(avg(overfocus).toFixed(1)),
      comparedToOverall: {
        completionRateDelta: parseFloat((avg(completionRates) - overallComp).toFixed(3)),
        ratingDelta: parseFloat((avg(ratings) - overallRating).toFixed(2)),
      },
    });
  }

  return correlations;
}

// ─── Stress correlation (enhanced) ──────────────────────────────────────────

function computeStressCorrelation(pairs) {
  const highStress = pairs.filter((p) => p.stress != null && p.stress >= STRESS_HIGH);
  const lowStress = pairs.filter((p) => p.stress != null && p.stress <= STRESS_LOW);

  const highRates = highStress.filter((p) => p.summary).map((p) => p.summary.completionRate || 0);
  const highRatings = highStress
    .filter((p) => p.summary && p.summary.avgTaskRating != null)
    .map((p) => p.summary.avgTaskRating);
  const lowRates = lowStress.filter((p) => p.summary).map((p) => p.summary.completionRate || 0);
  const lowRatings = lowStress
    .filter((p) => p.summary && p.summary.avgTaskRating != null)
    .map((p) => p.summary.avgTaskRating);

  const highAvg = {
    completionRate: parseFloat(avg(highRates).toFixed(3)),
    avgRating: parseFloat(avg(highRatings).toFixed(2)),
    sampleDays: highStress.filter((p) => p.summary).length,
  };
  const lowAvg = {
    completionRate: parseFloat(avg(lowRates).toFixed(3)),
    avgRating: parseFloat(avg(lowRatings).toFixed(2)),
    sampleDays: lowStress.filter((p) => p.summary).length,
  };

  const delta = parseFloat((highAvg.completionRate - lowAvg.completionRate).toFixed(3));

  return { highStressAvg: highAvg, lowStressAvg: lowAvg, delta, correlationStrength: getStrength(delta) };
}

// ─── A: Stress Pattern (High-Functioning Anxiety) ───────────────────────────

function computeStressPattern(pairs, stressCorr) {
  const highStress = pairs.filter((p) => p.stress != null && p.stress >= STRESS_HIGH);
  const withSummary = pairs.filter((p) => p.summary);
  const overallComp = avg(withSummary.map((p) => p.summary.completionRate || 0));

  const highComp = stressCorr.highStressAvg.completionRate;
  const lowComp = stressCorr.lowStressAvg.completionRate;
  const highSamples = stressCorr.highStressAvg.sampleDays;
  const lowSamples = stressCorr.lowStressAvg.sampleDays;

  if (highSamples < MIN_SAMPLES || lowSamples < MIN_SAMPLES) {
    return { detected: false, type: "insufficient_data", suggestion: null };
  }

  // High-Functioning Anxiety: high stress → higher performance than both low-stress AND overall
  if (highComp > lowComp && highComp > overallComp + DELTA_MODERATE) {
    const stressSessionsHigh = highStress
      .filter((p) => p.summary)
      .map((p) => p.summary.sessionsDone || 0);
    const stressSessionsLow = pairs
      .filter((p) => p.stress != null && p.stress <= STRESS_LOW && p.summary)
      .map((p) => p.summary.sessionsDone || 0);

    const sessionDrop = avg(stressSessionsHigh) > avg(stressSessionsLow) * 1.3;

    return {
      detected: true,
      type: "high_functioning_anxiety",
      description:
        "Your completion rate is higher on high-stress days, which can indicate you push through under pressure. However, this pattern often leads to faster fatigue.",
      sessionWarning: sessionDrop
        ? "You also tend to do more sessions on high-stress days, which may increase burnout risk."
        : null,
    };
  }

  // Stress impairs: high stress → lower performance (expected pattern)
  if (highComp < lowComp && lowComp - highComp > DELTA_MODERATE) {
    return {
      detected: true,
      type: "stress_impairment",
      description:
        "High-stress days are correlated with lower completion rates. Your focus may benefit from lighter task loads on those days.",
      sessionWarning: null,
    };
  }

  return { detected: false, type: "neutral", suggestion: null };
}

// ─── B: Lag Effect (Recovery Period) ────────────────────────────────────────

function computeLagCorrelation(lagPairs) {
  if (lagPairs.length < MIN_SAMPLES * 2) {
    return { detected: false, type: "insufficient_data", afterNegativeMood: null, afterHighStress: null };
  }

  // After negative mood → next day performance
  const negativeMoods = ["anxious", "frustrated", "tired", "overwhelmed"];
  const afterNegative = lagPairs.filter(
    (p) => p.mood && negativeMoods.includes(p.mood.toLowerCase())
  );
  const afterPositive = lagPairs.filter(
    (p) => p.mood && !negativeMoods.includes(p.mood.toLowerCase())
  );

  let afterNegativeMood = null;
  if (afterNegative.length >= MIN_SAMPLES && afterPositive.length >= MIN_SAMPLES) {
    const negComp = avg(afterNegative.filter((p) => p.summary).map((p) => p.summary.completionRate || 0));
    const posComp = avg(afterPositive.filter((p) => p.summary).map((p) => p.summary.completionRate || 0));

    afterNegativeMood = {
      sampleDays: afterNegative.filter((p) => p.summary).length,
      nextDayCompletionRate: parseFloat(negComp.toFixed(3)),
      comparedToAfterPositive: parseFloat((negComp - posComp).toFixed(3)),
    };
  }

  // After high stress → next day performance
  const afterHighStress = lagPairs.filter((p) => p.stress != null && p.stress >= STRESS_HIGH);
  const afterLowStress = lagPairs.filter((p) => p.stress != null && p.stress <= STRESS_LOW);

  let afterHighStressResult = null;
  if (afterHighStress.length >= MIN_SAMPLES && afterLowStress.length >= MIN_SAMPLES) {
    const highComp = avg(
      afterHighStress.filter((p) => p.summary).map((p) => p.summary.completionRate || 0)
    );
    const lowComp = avg(
      afterLowStress.filter((p) => p.summary).map((p) => p.summary.completionRate || 0)
    );

    afterHighStressResult = {
      sampleDays: afterHighStress.filter((p) => p.summary).length,
      nextDayCompletionRate: parseFloat(highComp.toFixed(3)),
      comparedToAfterLowStress: parseFloat((highComp - lowComp).toFixed(3)),
    };
  }

  const detected =
    (afterNegativeMood && afterNegativeMood.comparedToAfterPositive < -DELTA_MODERATE) ||
    (afterHighStressResult && afterHighStressResult.comparedToAfterLowStress < -DELTA_MODERATE);

  return { detected, afterNegativeMood, afterHighStress: afterHighStressResult };
}

function buildLagSuggestion(lagCorr) {
  const parts = [];
  if (
    lagCorr.afterNegativeMood &&
    lagCorr.afterNegativeMood.comparedToAfterPositive < -DELTA_MODERATE
  ) {
    parts.push(
      "After a tough day, your next day's completion rate tends to dip. A lighter task load the day after a difficult journal entry may help you recover."
    );
  }
  if (
    lagCorr.afterHighStress &&
    lagCorr.afterHighStress.comparedToAfterLowStress < -DELTA_MODERATE
  ) {
    parts.push(
      "High-stress days are followed by lower performance on the next day. Consider a recovery buffer after intense workdays."
    );
  }
  return parts.length > 0 ? parts.join(" ") : null;
}

// ─── D: Stress × Mood Interaction Matrix ────────────────────────────────────

function computeStressMoodMatrix(pairs) {
  const cells = {};

  for (const p of pairs) {
    if (p.stress == null || !p.mood || !p.summary) continue;
    const stressLevel = p.stress >= STRESS_HIGH ? "high" : p.stress <= STRESS_LOW ? "low" : "mid";
    const key = `${stressLevel}::${p.mood}`;
    if (!cells[key]) cells[key] = { stressLevel, mood: p.mood, rates: [], ratings: [] };
    cells[key].rates.push(p.summary.completionRate || 0);
    if (p.summary.avgTaskRating != null) cells[key].ratings.push(p.summary.avgTaskRating);
  }

  const matrix = [];
  for (const cell of Object.values(cells)) {
    if (cell.rates.length < MIN_SAMPLES) continue;
    matrix.push({
      stressLevel: cell.stressLevel,
      mood: cell.mood,
      sampleDays: cell.rates.length,
      avgCompletionRate: parseFloat(avg(cell.rates).toFixed(3)),
      avgRating: parseFloat(avg(cell.ratings).toFixed(2)),
    });
  }

  matrix.sort((a, b) => b.avgCompletionRate - a.avgCompletionRate);
  return matrix;
}

// ─── E: Time Trend ──────────────────────────────────────────────────────────

function computeTrend(pairs) {
  if (pairs.length < MIN_SAMPLES * 4) {
    return { direction: "insufficient_data", firstHalf: null, secondHalf: null };
  }

  const sorted = [...pairs].sort(
    (a, b) => new Date(a.summary?.date || 0) - new Date(b.summary?.date || 0)
  );

  const mid = Math.floor(sorted.length / 2);
  const firstHalf = sorted.slice(0, mid);
  const secondHalf = sorted.slice(mid);

  const firstCorr = computeMoodCorrelations(firstHalf);
  const secondCorr = computeMoodCorrelations(secondHalf);

  if (firstCorr.length === 0 || secondCorr.length === 0) {
    return { direction: "insufficient_data", firstHalf: null, secondHalf: null };
  }

  // Compare the strongest mood delta between halves
  const firstBest =
    firstCorr.length > 0
      ? firstCorr.reduce((a, b) =>
          Math.abs(a.comparedToOverall.completionRateDelta) > Math.abs(b.comparedToOverall.completionRateDelta) ? a : b
        )
      : null;
  const secondBest =
    secondCorr.length > 0
      ? secondCorr.reduce((a, b) =>
          Math.abs(a.comparedToOverall.completionRateDelta) > Math.abs(b.comparedToOverall.completionRateDelta) ? a : b
        )
      : null;

  let direction = "stable";
  if (firstBest && secondBest) {
    const firstDelta = Math.abs(firstBest.comparedToOverall.completionRateDelta);
    const secondDelta = Math.abs(secondBest.comparedToOverall.completionRateDelta);
    if (secondDelta - firstDelta > DELTA_MODERATE) direction = "strengthening";
    else if (firstDelta - secondDelta > DELTA_MODERATE) direction = "weakening";
  }

  return {
    direction,
    firstHalfMoodCount: firstCorr.length,
    secondHalfMoodCount: secondCorr.length,
    note:
      direction === "strengthening"
        ? "The link between your journal mood and task performance is becoming more pronounced over time."
        : direction === "weakening"
          ? "The link between your journal mood and task performance is becoming less pronounced."
          : "The connection between your journal mood and performance has been stable over this period.",
  };
}

// ─── Suggestion builder ─────────────────────────────────────────────────────

function buildOverallSuggestion(moodCorrelations, stressPattern, lagSuggestion) {
  const parts = [];

  const positive = moodCorrelations.filter((m) => m.comparedToOverall.completionRateDelta > 0);
  if (positive.length > 0) {
    parts.push(
      `When your journal reflects feeling ${positive[0].mood}, your completion rate tends to be higher. Noticing this pattern may help you plan around it.`
    );
  }

  if (stressPattern.detected && stressPattern.type === "high_functioning_anxiety") {
    parts.push(stressPattern.description);
  }

  if (lagSuggestion) {
    parts.push(lagSuggestion);
  }

  if (parts.length === 0) {
    return "Your journal moods show some patterns with task completion. Tracking more entries over time can reveal useful trends.";
  }

  return parts.join(" ");
}

// ─── Coverage ───────────────────────────────────────────────────────────────

function getReliability(coverageRate) {
  if (coverageRate >= 0.8) return "high";
  if (coverageRate >= 0.5) return "moderate";
  return "low";
}

function buildCoverageNote(reliability) {
  if (reliability === "low") return "You journal on less than half of active days. More journal entries = more accurate patterns.";
  if (reliability === "moderate") return "You journal on most active days. A few more entries can sharpen these patterns.";
  return "You journal consistently on active days. These patterns have good coverage.";
}

// ─── Main Export ────────────────────────────────────────────────────────────

export async function correlate(userId, windowDays = 30) {
  try {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - windowDays);

    const [journals, summaries] = await Promise.all([
      JournalRepository.findByDateRange(userId, startDate, endDate),
      DailySummaryRepository.findByDateRange(userId, startDate, endDate),
    ]);

    const summaryMap = new Map();
    for (const s of summaries) {
      summaryMap.set(toDateKey(s.date), s);
    }

    // Match each journal to same-day summary
    const pairs = buildPairs(journals, summaryMap);

    // Match each journal to NEXT-day summary (lag effect)
    const lagPairs = buildLagPairs(journals, summaryMap);

    // Coverage
    const journalDays = new Set();
    for (const j of journals) journalDays.add(toDateKey(j.createdAt));
    const summaryDays = new Set();
    for (const s of summaries) summaryDays.add(toDateKey(s.date));

    const daysWithJournal = journalDays.size;
    const daysWithActivity = summaryDays.size;
    const coverageRate =
      daysWithActivity > 0
        ? parseFloat((daysWithJournal / daysWithActivity).toFixed(3))
        : 0;
    const reliability = getReliability(coverageRate);

    // 1. Mood correlations
    const moodCorrelations = computeMoodCorrelations(pairs);

    // 2. Stress correlation
    const stressCorrelation = computeStressCorrelation(pairs);

    // A. Stress pattern
    const stressPattern = computeStressPattern(pairs, stressCorrelation);

    // B. Lag effect
    const lagCorrelation = computeLagCorrelation(lagPairs);
    const lagSuggestion = buildLagSuggestion(lagCorrelation);

    // D. Stress × Mood matrix
    const stressMoodMatrix = computeStressMoodMatrix(pairs);

    // E. Time trend
    const trendAnalysis = computeTrend(pairs);

    // Build suggestion
    const suggestion = buildOverallSuggestion(moodCorrelations, stressPattern, lagSuggestion);

    const correlationDetected =
      moodCorrelations.length > 0 ||
      stressCorrelation.correlationStrength !== "weak" ||
      stressPattern.detected ||
      lagCorrelation.detected ||
      stressMoodMatrix.length > 0;

    return {
      correlationDetected,
      coverageCheck: {
        daysWithJournal,
        daysWithActivity,
        coverageRate,
        reliability,
        note: buildCoverageNote(reliability),
      },
      moodCorrelations,
      stressCorrelation,
      stressPattern,
      lagCorrelation,
      stressMoodMatrix,
      trendAnalysis,
      suggestion,
    };
  } catch (error) {
    logger.error("MoodPerformanceCorrelator.correlate failed", { userId, error: error.message });
    return {
      correlationDetected: false,
      coverageCheck: {
        daysWithJournal: 0,
        daysWithActivity: 0,
        coverageRate: 0,
        reliability: "low",
        note: "Unable to compute correlations. Try again later.",
      },
      moodCorrelations: [],
      stressCorrelation: {
        highStressAvg: { completionRate: 0, avgRating: 0, sampleDays: 0 },
        lowStressAvg: { completionRate: 0, avgRating: 0, sampleDays: 0 },
        delta: 0,
        correlationStrength: "weak",
      },
      stressPattern: { detected: false, type: "error", suggestion: null },
      lagCorrelation: { detected: false, afterNegativeMood: null, afterHighStress: null },
      stressMoodMatrix: [],
      trendAnalysis: { direction: "insufficient_data", firstHalfMoodCount: 0, secondHalfMoodCount: 0, note: null },
      suggestion: "Not enough data to find patterns between your journal mood and task performance. Try journaling on more active days.",
    };
  }
}

export const MoodPerformanceCorrelator = { correlate };
