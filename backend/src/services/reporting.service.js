import { DailySummaryRepository } from "../repositories/dailySummary.repository.js";
import { WeeklySummaryRepository } from "../repositories/weeklySummary.repository.js";
import { MonthlyReportRepository } from "../repositories/monthlyReport.repository.js";
import { DailyInsightRepository } from "../repositories/dailyInsight.repository.js";
import { TaskRepository } from "../repositories/task.repository.js";
import { SubtaskRepository } from "../repositories/subtask.repository.js";
import { FocusSessionRepository } from "../repositories/focusSession.repository.js";
import { JournalRepository } from "../repositories/journal.repository.js";
import { BlockerLogRepository } from "../repositories/blockerLog.repository.js";
import { HabitRepository } from "../repositories/habit.repository.js";
import { TaskRatingRepository } from "../repositories/taskRating.repository.js";
import { generateJSON } from "../modules/ai/index.js";
import { buildDailyReportPrompt, dailyReportOutputSchema } from "../modules/ai/prompts/dailyInsight.js";
import { buildWeeklyReportPrompt, weeklyReportOutputSchema } from "../modules/ai/prompts/weeklyInsight.js";
import { buildMonthlyReportPrompt, monthlyReportOutputSchema } from "../modules/ai/prompts/monthlyInsight.js";
import { SubtaskPatternService } from "./subtaskPattern.service.js";
import { logger } from "../core/helpers.js";

const toDateOnly = (d) => {
  const dt = new Date(d);
  dt.setUTCHours(0, 0, 0, 0);
  return dt;
};

const getISOWeekNumber = (date) => {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const week1 = new Date(d.getUTCFullYear(), 0, 4);
  return 1 + Math.round(((d - week1) / 86400000 - 3 + ((week1.getUTCDay() + 6) % 7)) / 7);
};

const getISOWeekMonday = (weekNumber, year) => {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - (jan4Day - 1));
  const monday = new Date(week1Monday);
  monday.setUTCDate(week1Monday.getUTCDate() + (weekNumber - 1) * 7);
  return monday;
};

const getISOWeekBounds = (weekNumber, year) => {
  const monday = getISOWeekMonday(weekNumber, year);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  sunday.setUTCHours(23, 59, 59, 999);
  return { monday, sunday };
};

// ─── Daily Aggregation ────────────────────────────────────────────────────

async function aggregateDaily(userId, date) {
  const start = new Date(date);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCHours(23, 59, 59, 999);

  const [tasks, subtasks, sessions, journals, blockers, habits, habitLogs, taskRatings] =
    await Promise.all([
      TaskRepository.findByDateRange(userId, start, end),
      SubtaskRepository.findByDateRange(userId, start, end),
      FocusSessionRepository.findByDateRange(userId, start, end),
      JournalRepository.findByDateRange(userId, start, end),
      BlockerLogRepository.findByDateRange(userId, start, end),
      HabitRepository.findAll(userId, { isActive: true }),
      HabitRepository.findByUserAndDateRange(userId, start, end),
      TaskRatingRepository.findByDateRange(userId, start, end),
    ]);

  const tasksCreated = tasks.length;
  const tasksCompleted = tasks.filter((t) => t.status === "done").length;
  const tasksFailed = tasks.filter((t) => t.status === "failed").length;
  const tasksSkipped = tasks.filter((t) => t.status === "skipped").length;
  const completionRate = tasksCreated > 0 ? tasksCompleted / tasksCreated : 0;

  const ratings = taskRatings.map((r) => r.rating).filter(Boolean);
  const avgTaskRating = ratings.length > 0
    ? ratings.reduce((s, r) => s + r, 0) / ratings.length
    : null;

  const subtasksCreated = subtasks.length;
  const subtasksDone = subtasks.filter((st) => st.status === "completed").length;
  const subtasksDoneRatio = subtasksCreated > 0 ? subtasksDone / subtasksCreated : 0;

  const sessionsStarted = sessions.length;
  const sessionsDone = sessions.filter((s) => s.status === "completed").length;
  const sessionsCancelled = sessions.filter((s) => s.status === "cancelled").length;
  const completedSessions = sessions.filter((s) => s.status === "completed");
  const totalFocusMin = completedSessions.reduce((sum, s) => sum + (s.actualMinutes || 0), 0);
  const overfocusCount = sessions.filter((s) => s.isOverfocus).length;

  const journalWritten = journals.length > 0;
  const lastJournal = journals[journals.length - 1] || {};
  const journalMood = lastJournal.mood || null;
  const journalStress = lastJournal.stress || null;
  const blockerCount = blockers.length;

  const habitsTargeted = habits.length;
  const habitsDone = habitLogs.length;

  return {
    tasksCreated, tasksCompleted, tasksFailed, tasksSkipped, completionRate,
    avgTaskRating, subtasksCreated, subtasksDone, subtasksDoneRatio,
    sessionsStarted, sessionsDone, sessionsCancelled, totalFocusMin, overfocusCount,
    journalWritten, journalMood, journalStress, blockerCount,
    habitsTargeted, habitsDone,
  };
}

// ─── Detector Aggregator ──────────────────────────────────────────────────

async function getDetectorResults(userId, windowDays = 7) {
  try {
    const [bottleneck, burnout, disparity, avoidance, energy, moodCorrelation] =
      await Promise.allSettled([
        SubtaskPatternService.getBottlenecks(userId, windowDays),
        SubtaskPatternService.getBurnoutSignals(userId, windowDays),
        SubtaskPatternService.getDisparity(userId, windowDays),
        SubtaskPatternService.detectAvoidance(userId, windowDays),
        SubtaskPatternService.getEnergyProfile(userId, windowDays),
        SubtaskPatternService.getMoodCorrelation(userId, windowDays),
      ]);

    return {
      bottleneck: bottleneck.status === "fulfilled" ? bottleneck.value : null,
      burnout: burnout.status === "fulfilled" ? burnout.value : null,
      disparity: disparity.status === "fulfilled" ? disparity.value : null,
      avoidance: avoidance.status === "fulfilled" ? avoidance.value : null,
      energy: energy.status === "fulfilled" ? energy.value : null,
      moodCorrelation: moodCorrelation.status === "fulfilled" ? moodCorrelation.value : null,
    };
  } catch {
    return {};
  }
}

// ─── Daily Report ─────────────────────────────────────────────────────────

async function computeDailyReport(userId, date) {
  const dateOnly = toDateOnly(date);
  const raw = await aggregateDaily(userId, dateOnly);

  const upserted = await DailySummaryRepository.upsert(userId, dateOnly, raw);
  logger.info(`[ReportingService] DailySummary upserted ${userId} ${dateOnly.toISOString().slice(0, 10)}`);

  const detectors = await getDetectorResults(userId, 7);

  const yesterday = new Date(dateOnly);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdaySummary = await DailySummaryRepository.findByDate(userId, yesterday);
  const yesterdayInsight = yesterdaySummary?.aiReflection || null;

  const prompt = buildDailyReportPrompt({ raw, detectors, yesterdayInsight });

  let aiResult = null;
  try {
    aiResult = await generateJSON(prompt, dailyReportOutputSchema, {
      temperature: 0.6,
      max_tokens: 1024,
    });
  } catch (err) {
    logger.error(`[ReportingService] Daily AI failed: ${err.message}`);
  }

  const aiReflection = aiResult?.summary || "Hari ini tercatat. Lanjutkan besok.";
  const trackingLog = aiResult?.trackingLog || [];
  const wins = aiResult?.wins || [];
  const patterns = aiResult?.patterns || [];
  const tomorrowSuggestion = aiResult?.tomorrowSuggestion || null;

  await DailySummaryRepository.upsert(userId, dateOnly, {
    ...raw,
    aiReflection,
    standoutPositive: wins.length > 0 ? wins : null,
    standoutNegative: patterns.length > 0 ? patterns : null,
    generatedAt: new Date(),
  });

  await DailyInsightRepository.upsert(userId, dateOnly, {
    summary: aiReflection,
    wins,
    patterns,
    tomorrowSuggestion,
    tasksCompleted: raw.tasksCompleted,
    sessionsDone: raw.sessionsDone,
    focusMinutes: raw.totalFocusMin,
    blockerCount: raw.blockerCount,
    mood: raw.journalMood,
  });

  logger.info(`[ReportingService] DailyReport done ${userId}`);
  return { raw, detectors, ai: aiResult };
}

// ─── Weekly Report ────────────────────────────────────────────────────────

async function aggregateWeekly(userId, weekNumber, year) {
  const { monday, sunday } = getISOWeekBounds(weekNumber, year);
  const dailySummaries = await DailySummaryRepository.findByDateRange(userId, monday, sunday);

  const tasksCreated = dailySummaries.reduce((s, d) => s + d.tasksCreated, 0);
  const tasksCompleted = dailySummaries.reduce((s, d) => s + d.tasksCompleted, 0);
  const completionRate = tasksCreated > 0 ? tasksCompleted / tasksCreated : 0;

  const ratings = dailySummaries.map((d) => d.avgTaskRating).filter((r) => r != null);
  const avgTaskRating = ratings.length > 0
    ? ratings.reduce((s, r) => s + r, 0) / ratings.length
    : null;

  const totalFocusMin = dailySummaries.reduce((s, d) => s + d.totalFocusMin, 0);
  const sessionsDone = dailySummaries.reduce((s, d) => s + d.sessionsDone, 0);
  const overfocusCount = dailySummaries.reduce((s, d) => s + d.overfocusCount, 0);
  const journalsWritten = dailySummaries.filter((d) => d.journalWritten).length;
  const blockerCount = dailySummaries.reduce((s, d) => s + d.blockerCount, 0);

  const habitRates = dailySummaries.map((d) => {
    if (d.habitsTargeted === 0) return null;
    return d.habitsDone / d.habitsTargeted;
  }).filter((r) => r != null);
  const habitCompletionRate = habitRates.length > 0
    ? habitRates.reduce((s, r) => s + r, 0) / habitRates.length
    : 0;

  const completionTrend = dailySummaries.map((d) => ({
    date: d.date,
    rate: d.completionRate,
  }));

  const moodCounts = {};
  for (const d of dailySummaries) {
    if (d.journalMood) {
      moodCounts[d.journalMood] = (moodCounts[d.journalMood] || 0) + 1;
    }
  }
  const dominantMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  // Top blockers by type (last 7 days)
  const blockers7 = await BlockerLogRepository.findByDateRange(userId, monday, sunday);
  const blockCounts = {};
  for (const b of blockers7) {
    blockCounts[b.type] = (blockCounts[b.type] || 0) + 1;
  }
  const topBlockers = Object.entries(blockCounts)
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Bad tasks: subtask ratings <= 2 in the week
  const ratings7 = await TaskRatingRepository.findByDateRange(userId, monday, sunday);
  const badTaskCount = ratings7.filter((r) => r.rating <= 2).length;

  // Energy: best and worst hours from patterns
  const patterns = await SubtaskPatternService.getPatterns(userId, 7).catch(() => null);
  const peakHours = patterns?.energy?.peakHours || [];
  const troughHours = patterns?.energy?.troughHours || [];

  const bestWindow = peakHours.length > 0
    ? `${peakHours[0]}:00`
    : null;
  const worstWindow = troughHours.length > 0
    ? `${troughHours[0]}:00`
    : null;

  // Previous week comparison
  const prevWeekMonday = new Date(monday);
  prevWeekMonday.setUTCDate(prevWeekMonday.getUTCDate() - 7);
  const prevWeekSunday = new Date(sunday);
  prevWeekSunday.setUTCDate(prevWeekSunday.getUTCDate() - 7);
  const prevWeekSummaries = await DailySummaryRepository.findByDateRange(
    userId, prevWeekMonday, prevWeekSunday
  );
  const prevCompleted = prevWeekSummaries.reduce((s, d) => s + d.tasksCompleted, 0);
  const prevFocus = prevWeekSummaries.reduce((s, d) => s + d.totalFocusMin, 0);
  const prevRate = prevWeekSummaries.length > 0
    ? prevWeekSummaries.reduce((s, d) => s + d.completionRate, 0) / prevWeekSummaries.length
    : 0;

  const vsPreviousWeek = {
    tasksCompletedDelta: tasksCompleted - prevCompleted,
    focusMinDelta: totalFocusMin - prevFocus,
    completionRateDelta: parseFloat((completionRate - prevRate).toFixed(3)),
  };

  return {
    tasksCreated, tasksCompleted, completionRate, avgTaskRating, badTaskCount,
    totalFocusMin, sessionsDone, overfocusCount, journalsWritten, dominantMood,
    blockerCount, habitCompletionRate, completionTrend, topBlockers,
    bestWindow, worstWindow, vsPreviousWeek,
    peakHours, troughHours,
    dailyReflections: dailySummaries.map((d) => d.aiReflection).filter(Boolean),
  };
}

async function computeWeeklyReport(userId, weekNumber, year) {
  const agg = await aggregateWeekly(userId, weekNumber, year);
  const { monday, sunday } = getISOWeekBounds(weekNumber, year);

  await WeeklySummaryRepository.upsert(userId, weekNumber, year, {
    weekStartDate: toDateOnly(monday),
    weekEndDate: toDateOnly(sunday),
    tasksCreated: agg.tasksCreated,
    tasksCompleted: agg.tasksCompleted,
    completionRate: agg.completionRate,
    avgTaskRating: agg.avgTaskRating,
    badTaskCount: agg.badTaskCount,
    totalFocusMin: agg.totalFocusMin,
    sessionsDone: agg.sessionsDone,
    overfocusCount: agg.overfocusCount,
    avgSessionRating: null,
    journalsWritten: agg.journalsWritten,
    dominantMood: agg.dominantMood,
    blockerCount: agg.blockerCount,
    habitCompletionRate: agg.habitCompletionRate,
    completionTrend: agg.completionTrend,
    topBlockers: agg.topBlockers,
    bestWindow: agg.bestWindow,
    worstWindow: agg.worstWindow,
    vsPreviousWeek: agg.vsPreviousWeek,
    reportGenerated: false,
  });
  logger.info(`[ReportingService] WeeklySummary upserted ${userId} W${weekNumber}/${year}`);

  const detectors = await getDetectorResults(userId, 30);

  const lastWeek = await WeeklySummaryRepository.findByWeek(userId, weekNumber - 1, year);
  const lastWeekHighlights = lastWeek?.aiHighlights || null;

  const promptCtx = {
    agg,
    dailyReflections: agg.dailyReflections,
    lastWeek: lastWeekHighlights,
    detectors,
  };
  const prompt = buildWeeklyReportPrompt(promptCtx);

  let aiResult = null;
  try {
    aiResult = await generateJSON(prompt, weeklyReportOutputSchema, {
      temperature: 0.6,
      max_tokens: 1536,
    });
  } catch (err) {
    logger.error(`[ReportingService] Weekly AI failed: ${err.message}`);
  }

  const aiHighlights = aiResult
    ? {
        weekSummary: aiResult.weekSummary || "",
        mainInsight: aiResult.mainInsight || "",
        habitInsights: aiResult.habitInsights || [],
        progressAreas: aiResult.progressAreas || [],
        watchAreas: aiResult.watchAreas || [],
        nextWeekSuggestion: aiResult.nextWeekSuggestion || "",
        trackingLog: aiResult.trackingLog || [],
      }
    : null;

  await WeeklySummaryRepository.upsert(userId, weekNumber, year, {
    ...agg,
    aiHighlights,
    reportGenerated: true,
    generatedAt: new Date(),
  });

  logger.info(`[ReportingService] WeeklyReport done ${userId} W${weekNumber}/${year}`);
  return { agg, ai: aiResult };
}

// ─── Monthly Report ───────────────────────────────────────────────────────

async function aggregateMonthly(userId, year, month) {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  const monthIndex = `${year}-${String(month).padStart(2, "0")}`;

  const weeklies = await WeeklySummaryRepository.findByDateRange(userId, start, end);

  const tasksCreated = weeklies.reduce((s, w) => s + w.tasksCreated, 0);
  const tasksCompleted = weeklies.reduce((s, w) => s + w.tasksCompleted, 0);
  const completionRate = tasksCreated > 0 ? tasksCompleted / tasksCreated : 0;
  const sessionsDone = weeklies.reduce((s, w) => s + w.sessionsDone, 0);
  const totalFocusMin = weeklies.reduce((s, w) => s + w.totalFocusMin, 0);
  const journalsWritten = weeklies.reduce((s, w) => s + w.journalsWritten, 0);
  const blockerCount = weeklies.reduce((s, w) => s + w.blockerCount, 0);
  const overfocusCount = weeklies.reduce((s, w) => s + w.overfocusCount, 0);
  const badTaskCount = weeklies.reduce((s, w) => s + (w.badTaskCount || 0), 0);
  const habitCompletionRate = weeklies.length > 0
    ? weeklies.reduce((s, w) => s + w.habitCompletionRate, 0) / weeklies.length
    : 0;

  const moodCounts = {};
  for (const w of weeklies) {
    if (w.dominantMood) {
      moodCounts[w.dominantMood] = (moodCounts[w.dominantMood] || 0) + 1;
    }
  }
  const dominantMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  const completionTrend = weeklies.map((w) => ({
    week: w.weekNumber,
    rate: w.completionRate,
  }));

  const weeklyHighlights = weeklies.map((w) => w.aiHighlights).filter(Boolean);

  // Previous month
  const prevStart = new Date(Date.UTC(year, month - 2, 1));
  const prevEnd = new Date(Date.UTC(year, month - 1, 0, 23, 59, 59, 999));
  const prevWeeklies = await WeeklySummaryRepository.findByDateRange(userId, prevStart, prevEnd);
  const prevCompleted = prevWeeklies.reduce((s, w) => s + w.tasksCompleted, 0);
  const prevFocus = prevWeeklies.reduce((s, w) => s + w.totalFocusMin, 0);
  const prevRate = prevWeeklies.length > 0
    ? prevWeeklies.reduce((s, w) => s + w.completionRate, 0) / prevWeeklies.length
    : 0;

  const vsPreviousMonth = {
    tasksCompletedDelta: tasksCompleted - prevCompleted,
    focusMinDelta: totalFocusMin - prevFocus,
    completionRateDelta: parseFloat((completionRate - prevRate).toFixed(3)),
  };

  return {
    monthIndex, tasksCreated, tasksCompleted, completionRate, sessionsDone,
    totalFocusMin, journalsWritten, blockerCount, overfocusCount, dominantMood,
    habitCompletionRate, badTaskCount, completionTrend, vsPreviousMonth,
    weeklyHighlights,
  };
}

async function computeMonthlyReport(userId, year, month) {
  const agg = await aggregateMonthly(userId, year, month);

  const lastMonthIdx = month === 1
    ? `${year - 1}-12`
    : `${year}-${String(month - 1).padStart(2, "0")}`;
  const lastMonth = await MonthlyReportRepository.findByIndex(userId, lastMonthIdx);
  const lastMonthHighlights = lastMonth?.aiHighlights || null;

  const promptCtx = {
    agg,
    weeklyHighlights: agg.weeklyHighlights,
    lastMonth: lastMonthHighlights,
  };
  const prompt = buildMonthlyReportPrompt(promptCtx);

  let aiResult = null;
  try {
    aiResult = await generateJSON(prompt, monthlyReportOutputSchema, {
      temperature: 0.6,
      max_tokens: 1536,
    });
  } catch (err) {
    logger.error(`[ReportingService] Monthly AI failed: ${err.message}`);
  }

  const aiHighlights = aiResult
    ? {
        monthSummary: aiResult.monthSummary || "",
        mainInsight: aiResult.mainInsight || "",
        progressAreas: aiResult.progressAreas || [],
        watchAreas: aiResult.watchAreas || [],
        nextMonthSuggestion: aiResult.nextMonthSuggestion || "",
      }
    : null;

  const trackingLog = aiResult?.trackingLog || [];

  await MonthlyReportRepository.upsert(userId, agg.monthIndex, {
    year,
    month,
    monthIndex: agg.monthIndex,
    periodStart: new Date(Date.UTC(year, month - 1, 1)),
    periodEnd: new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)),
    totalFocusMin: agg.totalFocusMin,
    sessionsDone: agg.sessionsDone,
    completionRate: agg.completionRate,
    tasksCreated: agg.tasksCreated,
    tasksCompleted: agg.tasksCompleted,
    journalsWritten: agg.journalsWritten,
    blockerCount: agg.blockerCount,
    overfocusCount: agg.overfocusCount,
    dominantMood: agg.dominantMood,
    habitCompletionRate: agg.habitCompletionRate,
    badTaskCount: agg.badTaskCount,
    completionTrend: agg.completionTrend,
    vsPreviousMonth: agg.vsPreviousMonth,
    aiHighlights,
    trackingLog,
    reportGenerated: true,
    generatedAt: new Date(),
  });

  logger.info(`[ReportingService] MonthlyReport done ${userId} ${agg.monthIndex}`);
  return { agg, ai: aiResult };
}

// ─── Public API ───────────────────────────────────────────────────────────

async function getDailyReport(userId, date) {
  const dateOnly = toDateOnly(date);
  const existing = await DailySummaryRepository.findByDate(userId, dateOnly);
  if (existing?.aiReflection) return existing;
  return (await computeDailyReport(userId, dateOnly)).raw;
}

async function getWeeklyReport(userId, weekNumber, year) {
  const existing = await WeeklySummaryRepository.findByWeek(userId, weekNumber, year);
  if (existing?.aiHighlights) return existing;
  return computeWeeklyReport(userId, weekNumber, year);
}

async function getMonthlyReport(userId, year, month) {
  const monthIndex = `${year}-${String(month).padStart(2, "0")}`;
  const existing = await MonthlyReportRepository.findByIndex(userId, monthIndex);
  if (existing?.aiHighlights) return existing;
  return computeMonthlyReport(userId, year, month);
}

export const ReportingService = {
  computeDailyReport,
  computeWeeklyReport,
  computeMonthlyReport,
  getDailyReport,
  getWeeklyReport,
  getMonthlyReport,
  aggregateDaily,
  aggregateWeekly,
  aggregateMonthly,
};
