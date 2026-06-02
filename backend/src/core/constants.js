// Named constants for FocusFlow AI

export const TASK_STATUS = {
  PENDING: "pending",
  IN_PROGRESS: "in_progress",
  DONE: "done",
  SKIPPED: "skipped",
  FAILED: "failed",
  STUCK: "stuck",
};

export const TASK_EVENT_TYPE = {
  CREATED: "created",
  STATUS_CHANGED: "status_changed",
  RESCHEDULED: "rescheduled",
  SKIPPED: "skipped",
  FAILED: "failed",
  STUCK: "stuck",
  RESUMED: "resumed",
};

export const FOCUS_SESSION_STATUS = {
  ACTIVE: "active",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
};

export const BLOCKER_TYPE = {
  DISTRACTION: "distraction",
  PROCRASTINATION: "procrastination",
  FATIGUE: "fatigue",
  PERFECTIONISM: "perfectionism",
  UNCLEAR_GOAL: "unclear_goal",
  EXTERNAL_INTERRUPT: "external_interrupt",
  OVERWHELM: "overwhelm",
  OTHER: "other",
};

export const BLOCKER_SEVERITY = {
  MINOR: "minor",
  MODERATE: "moderate",
  SIGNIFICANT: "significant",
};

export const BLOCKER_SOURCE = {
  JOURNAL: "journal",
  TELEGRAM: "telegram",
  TASK_EVENT: "task_event",
};

export const JOURNAL_MOOD = {
  FOCUSED: "focused",
  ENERGETIC: "energetic",
  CALM: "calm",
  MOTIVATED: "motivated",
  ANXIOUS: "anxious",
  FRUSTRATED: "frustrated",
  TIRED: "tired",
  OVERWHELMED: "overwhelmed",
};

export const STRESS_RANGE = { MIN: 1, MAX: 10 };

export const HABIT_FREQUENCY = {
  DAILY: "daily",
  WEEKLY: "weekly",
};

export const INSIGHT_TYPE = {
  DAILY: "daily",
  WEEKLY: "weekly",
  MONTHLY: "monthly",
};

export const QUESTION_TRIGGER = {
  BAD_TASK: "bad_task",
  OVERFOCUS: "overfocus",
  JOURNAL_BLOCKER: "journal_blocker",
  MISSED_HABIT: "missed_habit",
  LOW_COMPLETION_DAY: "low_completion_day",
  HIGH_DISTRACTION_DAY: "high_distraction_day",
  IMPROVING_TREND: "improving_trend",
  DECLINING_TREND: "declining_trend",
};

export const QUESTION_CONTEXT_TYPE = {
  TASK: "task",
  FOCUS: "focus",
  JOURNAL: "journal",
  HABIT: "habit",
};

export const SCHEDULER_JOB_NAME = {
  NIGHTLY_INSIGHT: "nightly_insight",
  NIGHTLY_SUMMARY: "nightly_summary",
  WEEKLY_SUMMARY: "weekly_summary",
  LEARN_SUBTASK_PATTERNS: "learn_subtask_patterns",
  UPDATE_BEHAVIOR_PROFILE: "update_behavior_profile",
  GENERATE_REFLEXIVE_QUESTIONS: "generate_reflexive_questions",
  REMINDER_CHECK: "reminder_check",
};

export const SCHEDULER_RUN_STATUS = {
  RUNNING: "running",
  COMPLETED: "completed",
  FAILED: "failed",
};

// Data retention periods (in days)
export const DATA_RETENTION = {
  DAILY_SUMMARY: 90,      // DailySummary retention
  WEEKLY_SUMMARY: 90,     // WeeklySummary retention
  AI_INSIGHT: 90,         // AiInsight retention
  SCHEDULER_RUN: 30,      // SchedulerRun debug logs
  GENERATED_QUESTION: 60, // GeneratedQuestion history
};

// AI Memory / RAG retrieval constants
export const RAG_CONFIG = {
  RECENT_TASK_DAYS: 30,       // Only retrieve tasks within last 30 days
  MIN_SIMILARITY_SCORE: 0.3,  // Minimum hybrid score to include
  MAX_CONTEXT_TASKS: 3,       // Max similar tasks to inject into prompt
};

// Default Pomodoro durations (in minutes)
export const POMODORO_DEFAULTS = {
  WORK: 25,
  SHORT_BREAK: 5,
  LONG_BREAK: 15,
  LONG_BREAK_INTERVAL: 4,
  CYCLES: 4,
  BUFFER: 3,
  BREAK_BUFFER: 2,
};

// Overfocus detection thresholds — based on completion delay after alarm fires
export const OVERFOCUS_THRESHOLDS = {
  HYPERFOCUS_DELAY_MINUTES: 10,     // completion delay >= 10 min  → overfocus
  EXPIRED_OVERFOCUS_MINUTES: 30,    // expired session with >= 30 min → overfocus
};

// AI response timeouts (in ms)
export const AI_TIMEOUT = {
  TASK_BREAKDOWN: 30000,
  STUCK_HELPER: 20000,
  JOURNAL_REVIEW: 30000,
  DAILY_INSIGHT: 45000,
  WEEKLY_SUMMARY: 60000,
};

// ─── Timer Session Types ───────────────────────────────────────────────────────
export const TIMER_SESSION_TYPE = {
  WORK: "work",
  SHORT_BREAK: "short_break",
  LONG_BREAK: "long_break",
};

export const TIMER_SESSION_STATUS = {
  SCHEDULED: "scheduled",
  ACTIVE: "active",
  ALARM_ELAPSED: "alarm_elapsed",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
  EXPIRED: "expired",
};

// ─── Timer Template Types ──────────────────────────────────────────────────────
export const TIMER_TEMPLATE_TYPE = {
  POMODORO: "pomodoro",
  CUSTOM: "custom",
};

export const TIMER_PLAN_SCOPE = {
  TASK: "task",
  SUBTASK: "subtask",
};

export const TIMER_COMPLETION_SOURCE = {
  MANUAL: "manual",
  AUTO_BUFFER: "auto_buffer",
  SYSTEM_EXPIRED: "system_expired",
};