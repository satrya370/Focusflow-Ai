/**
 * FocusFlow AI — Prisma Database Seed
 * Run: npm run db:seed
 */

import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";

const prisma = new PrismaClient();

async function main() {
  console.log("[Seed] Starting database seed...");

  // Check if demo user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email: "demo@focusflow.ai" },
  });

  if (existingUser) {
    console.log("[Seed] Demo user already exists, skipping...");
    return;
  }

  // Create demo user
  const user = await prisma.user.create({
    data: {
      id: randomUUID(),
      email: "demo@focusflow.ai",
      name: "Demo User",
      apiKey: `ff_demo_${randomUUID().replace(/-/g, "")}`,
      timezone: "Asia/Makassar",
    },
  });

  console.log(`[Seed] Created demo user: ${user.email}`);

  // Create sample tasks
  const tasks = [
    {
      id: randomUUID(),
      userId: user.id,
      title: "Prepare AI competition pitch deck",
      description:
        "Create a compelling 10-slide presentation for the upcoming AI competition. Include problem statement, solution, tech stack, and demo.",
      status: "in_progress",
      category: "work",
      plannedMinutes: 120,
    },
    {
      id: randomUUID(),
      userId: user.id,
      title: "Read chapter 5 of productivity book",
      description: "Focus on chapters about deep work and task prioritization.",
      status: "pending",
      category: "learning",
      plannedMinutes: 30,
    },
    {
      id: randomUUID(),
      userId: user.id,
      title: "Reply to client emails",
      description: "Check and respond to all pending client communications.",
      status: "done",
      category: "admin",
      plannedMinutes: 20,
    },
  ];

  for (const task of tasks) {
    await prisma.task.create({ data: task });
  }

  console.log(`[Seed] Created ${tasks.length} sample tasks`);

  // Create sample focus sessions
  const focusSessions = [
    {
      id: randomUUID(),
      userId: user.id,
      plannedMinutes: 25,
      actualMinutes: 27,
      startedAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
      completedAt: new Date(Date.now() - 90 * 60 * 1000), // 90 min ago
      status: "completed",
      isOverfocus: false,
    },
    {
      id: randomUUID(),
      userId: user.id,
      plannedMinutes: 25,
      actualMinutes: 45,
      startedAt: new Date(Date.now() - 5 * 60 * 60 * 1000), // 5 hours ago
      completedAt: new Date(Date.now() - 4.25 * 60 * 60 * 1000),
      status: "completed",
      isOverfocus: true,
      overfocusReasons: { reasons: ["DURATION_OVERRUN"] },
    },
  ];

  for (const session of focusSessions) {
    await prisma.focusSession.create({ data: session });
  }

  console.log(`[Seed] Created ${focusSessions.length} sample focus sessions`);

  // Create sample journal entries
  const journals = [
    {
      id: randomUUID(),
      userId: user.id,
      content:
        "Today I managed to complete two subtasks from the pitch deck. Felt good about the progress. Got a bit distracted by social media in the afternoon but managed to refocus.",
      mood: "positive",
      tags: ["productivity", "learning"],
    },
    {
      id: randomUUID(),
      userId: user.id,
      content:
        "Struggled to start the reading task. Felt overwhelmed with the amount of information. Will try breaking it into smaller chunks tomorrow.",
      mood: "mixed",
      tags: ["challenges", "learning"],
    },
  ];

  for (const journal of journals) {
    await prisma.journal.create({ data: journal });
  }

  console.log(`[Seed] Created ${journals.length} sample journal entries`);

  // ─── QuestionTemplate Seed Data ─────────────────────────────────────────────
  // These are shared across all users (not user-specific)

  const questionTemplates = [
    {
      id: randomUUID(),
      trigger: "bad_task",
      contextType: "task",
      weight: 10,
      basePrompt:
        "Based on the task '{taskTitle}' rated {rating}/10 with note: '{note}', generate a gentle, non-judgmental reflective question about what made this task difficult. Ask in second person, keep it to 1 question, no longer than 2 sentences.",
      isActive: true,
    },
    {
      id: randomUUID(),
      trigger: "overfocus",
      contextType: "focus",
      weight: 8,
      basePrompt:
        "You overfocused on task '{taskTitle}' for {actualMinutes} minutes (planned: {plannedMinutes}). Generate a reflective question about what a shorter, more focused version of that task would look like. Keep it practical, not philosophical.",
      isActive: true,
    },
    {
      id: randomUUID(),
      trigger: "journal_blocker",
      contextType: "journal",
      weight: 7,
      basePrompt:
        "Your journal mentioned a '{blockerType}' blocker: '{description}'. Generate a gentle question that helps you reflect on this pattern without judgment. Ask about context, not about yourself as a person.",
      isActive: true,
    },
    {
      id: randomUUID(),
      trigger: "missed_habit",
      contextType: "habit",
      weight: 6,
      basePrompt:
        "You didn't complete '{habitName}' today. Generate a gentle question about what might have made it harder to do today compared to other days. Keep it observational, not corrective.",
      isActive: true,
    },
    {
      id: randomUUID(),
      trigger: "low_completion_day",
      contextType: "task",
      weight: 5,
      basePrompt:
        "Today you completed {completed}/{total} tasks ({rate}% completion rate). Generate a gentle question about what might have been different about today. Avoid framing it as failure.",
      isActive: true,
    },
    {
      id: randomUUID(),
      trigger: "high_distraction_day",
      contextType: "focus",
      weight: 6,
      basePrompt:
        "You mentioned getting distracted {count} times today. Generate a gentle question about what typically causes that distraction — the environment, the task, or something else. Keep it practical and curious.",
      isActive: true,
    },
    {
      id: randomUUID(),
      trigger: "improving_trend",
      contextType: "task",
      weight: 4,
      basePrompt:
        "Your completion rate improved from {prevRate}% last week to {currRate}% this week. Generate a brief, positive question that celebrates this without setting pressure. Focus on what helped.",
      isActive: true,
    },
    {
      id: randomUUID(),
      trigger: "declining_trend",
      contextType: "habit",
      weight: 3,
      basePrompt:
        "This week was harder than last week — {prevRate}% completion vs {currRate}%. Generate a gentle question that explores what might be different without suggesting something is wrong with you.",
      isActive: true,
    },
  ];

  for (const qt of questionTemplates) {
    await prisma.questionTemplate.upsert({
      where: { id: qt.id },
      update: {},
      create: qt,
    });
  }

  console.log(`[Seed] Created ${questionTemplates.length} question templates`);

  // ─── Sample DailySummary Records ────────────────────────────────────────────
  // Create 3 sample daily summaries for the demo user (yesterday, 2 days ago, 3 days ago)

  const getStartOfDay = (date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  };

  const today = new Date();
  const yesterday = getStartOfDay(new Date(today.getTime() - 24 * 60 * 60 * 1000));
  const twoDaysAgo = getStartOfDay(new Date(today.getTime() - 2 * 24 * 60 * 60 * 1000));
  const threeDaysAgo = getStartOfDay(new Date(today.getTime() - 3 * 24 * 60 * 60 * 1000));

  const dailySummaries = [
    {
      userId: user.id,
      date: yesterday,
      tasksCreated: 5,
      tasksCompleted: 4,
      tasksFailed: 0,
      tasksSkipped: 1,
      completionRate: 0.8,
      avgTaskRating: 7.5,
      subtasksCreated: 12,
      subtasksDone: 10,
      subtasksDoneRatio: 0.833,
      sessionsStarted: 4,
      sessionsDone: 3,
      sessionsCancelled: 1,
      totalFocusMin: 135,
      overfocusCount: 1,
      journalWritten: true,
      journalMood: "positive",
      blockerCount: 2,
      habitsTargeted: 3,
      habitsDone: 2,
      standoutPositive: [
        "Selesai dokumentasi API sebelum jam 10 pagi",
        "Focus session pagi produktif tanpa gangguan",
      ],
      standoutNegative: [
        "Overfocus saat debugging backend selama 90 menit",
      ],
      aiReflection:
        "Hari yang cukup produktif dengan fokus yang baik di pagi hari. Overfocus terjadi pada sesi debugging, mungkin karena tantangan teknis yang menarik.",
    },
    {
      userId: user.id,
      date: twoDaysAgo,
      tasksCreated: 3,
      tasksCompleted: 2,
      tasksFailed: 0,
      tasksSkipped: 1,
      completionRate: 0.667,
      avgTaskRating: 6.0,
      subtasksCreated: 8,
      subtasksDone: 5,
      subtasksDoneRatio: 0.625,
      sessionsStarted: 3,
      sessionsDone: 2,
      sessionsCancelled: 1,
      totalFocusMin: 75,
      overfocusCount: 0,
      journalWritten: true,
      journalMood: "neutral",
      blockerCount: 3,
      habitsTargeted: 3,
      habitsDone: 1,
      standoutPositive: ["Review pull request selesai"],
      standoutNegative: [
        "Distraksi social media beberapa kali",
        "Tidak menyelesaikan task frontend",
      ],
      aiReflection:
        "Hari ini lebih lambat dari biasanya. Distraksi digital cukup sering terjadi, pertimbangkan untuk mem-block situs media sosial saat jam kerja.",
    },
    {
      userId: user.id,
      date: threeDaysAgo,
      tasksCreated: 4,
      tasksCompleted: 3,
      tasksFailed: 0,
      tasksSkipped: 1,
      completionRate: 0.75,
      avgTaskRating: 8.0,
      subtasksCreated: 10,
      subtasksDone: 9,
      subtasksDoneRatio: 0.9,
      sessionsStarted: 4,
      sessionsDone: 4,
      sessionsCancelled: 0,
      totalFocusMin: 150,
      overfocusCount: 0,
      journalWritten: false,
      journalMood: null,
      blockerCount: 1,
      habitsTargeted: 3,
      habitsDone: 3,
      standoutPositive: [
        "Semua habit harian terpenuhi",
        "Focus session sangat efektif",
        "Menghabiskan task yang sulit dengan baik",
      ],
      standoutNegative: [
        "Tidak sempat menulis jurnal di malam hari",
      ],
      aiReflection:
        "Hari yang sangat efektif. Semua habit terpenuhi dan focus session berjalan lancar. Pertimbangkan untuk meluangkan waktu 5 menit untuk jurnal sebelum tidur.",
    },
  ];

  for (const ds of dailySummaries) {
    await prisma.dailySummary.upsert({
      where: {
        userId_date: {
          userId: ds.userId,
          date: ds.date,
        },
      },
      update: {},
      create: ds,
    });
  }

  console.log(`[Seed] Created ${dailySummaries.length} sample daily summaries`);

  // ─── Sample WeeklySummary Record ─────────────────────────────────────────────

  // Get ISO week info for current week
  const getWeekInfo = (date) => {
    const d = new Date(date);
    const dayOfWeek = d.getDay();
    const diff = d.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Monday as first day
    const monday = new Date(d.setDate(diff));
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(sunday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    const weekNumber = getISOWeek(new Date());
    const year = new Date().getFullYear();

    return { weekNumber, year, weekStartDate: monday, weekEndDate: sunday };
  };

  // Simple ISO week calculation (week 1-53)
  function getISOWeek(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  }

  const { weekNumber, year, weekStartDate, weekEndDate } = getWeekInfo(today);

  const weeklySummary = {
    userId: user.id,
    weekNumber,
    year,
    weekStartDate,
    weekEndDate,
    tasksCreated: 12,
    tasksCompleted: 9,
    completionRate: 0.75,
    avgTaskRating: 7.17,
    badTaskCount: 0,
    totalFocusMin: 360,
    sessionsDone: 9,
    overfocusCount: 1,
    avgSessionRating: 7.5,
    journalsWritten: 2,
    dominantMood: "positive",
    blockerCount: 6,
    habitCompletionRate: 0.67,
    completionTrend: [
      { day: "Mon", rate: 0.75 },
      { day: "Tue", rate: 0.667 },
      { day: "Wed", rate: 0.75 },
      { day: "Thu", rate: 0.8 },
      { day: "Fri", rate: 0.85 },
    ],
    topBlockers: [
      { type: "distraction", count: 3 },
      { type: "procrastination", count: 2 },
      { type: "fatigue", count: 1 },
    ],
    bestWindow: {
      label: "morning",
      sessions_count: 5,
      avg_rating: 8.2,
      completion_rate: 0.9,
    },
    worstWindow: {
      label: "afternoon",
      sessions_count: 3,
      avg_rating: 6.5,
      completion_rate: 0.67,
    },
    vsPreviousWeek: {
      completionRateChange: "+5%",
      focusMinutesChange: "+15%",
      blockerCountChange: "-10%",
    },
    aiHighlights: [
      "Fokus pagi hari (07:00-11:00) paling produktif",
      "Overfocus terjadi sekali saat debugging backend",
      "Habit harian tercapai 67% dari target",
    ],
    reportGenerated: false,
  };

  await prisma.weeklySummary.upsert({
    where: {
      userId_weekNumber_year: {
        userId: weeklySummary.userId,
        weekNumber: weeklySummary.weekNumber,
        year: weeklySummary.year,
      },
    },
    update: {},
    create: weeklySummary,
  });

  console.log(`[Seed] Created sample weekly summary for week ${weekNumber}`);

  // ─── Sample UserBehaviorProfile ──────────────────────────────────────────────

  const behaviorProfile = {
    userId: user.id,
    bestFocusWindow: "morning",
    worstFailureWindow: "afternoon",
    avgCompletionRate: 0.74,
    overfocusTendency: 3,
    recentBadTasks: [],
    recentOverfocus: 1,
    recentBlockers: [
      { type: "distraction", count: 3 },
      { type: "procrastination", count: 2 },
      { type: "fatigue", count: 1 },
    ],
    recentMissedHabits: 3,
    dominantBlocker: "distraction",
    dominantFocusIssue: "distraction",
    journalMoodTrend: ["positive", "neutral", "positive"],
    habitCompletionTrend: [1.0, 0.67, 0.33],
  };

  await prisma.userBehaviorProfile.upsert({
    where: { userId: behaviorProfile.userId },
    update: {},
    create: behaviorProfile,
  });

  console.log(`[Seed] Created sample user behavior profile`);

  console.log("[Seed] Database seed completed successfully!");
  console.log(`[Seed] Demo API Key: ${user.apiKey}`);
}

main()
  .catch((e) => {
    console.error("[Seed] Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });