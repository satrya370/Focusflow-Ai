# FocusFlow AI — AI and Deterministic Logic Design

This document separates all computation into two categories:

- **Deterministic Logic**: Pure database queries and mathematical formulas. No AI involved. Same input always produces same output.
- **AI Logic**: Natural language generation and classification. AI produces human-readable text from structured data.

---

## Part A: Deterministic Logic

Deterministic logic lives in `backend/src/modules/analytics/` and is called by services.

---

## A.1. High-Quality Focus Window Calculation

### Purpose

Identify the time-of-day window (e.g., "morning", "evening") where the user produces their best-quality work.

### Input Data

- All `FocusSession` records for the user over the last 30 days
- All `TaskEvent` records with `eventType = "completed"` in the same period
- All `TaskRating` records in the same period
- All `BlockerLog` records in the same period
- All `TaskEvent` records with `eventType = "rescheduled"` in the same period

### Output Data

```typescript
{
  windowStartHour: number;      // e.g., 9
  windowEndHour: number;         // e.g., 12
  windowLabel: string;           // e.g., "morning"
  qualityScore: number;          // 0–100
  taskCompletionRate: number;     // 0–1
  avgSessionRating: number;      // 1–10
  blockerCount: number;
  failedTaskCount: number;
  rescheduleCount: number;
  overfocusCount: number;
  sessionCount: number;
}
```

### Formula

```
TaskCompletionScore = completedTasks / totalTasks * 40
SubtaskCompletionScore = completedSubtasks / totalSubtasks * 20
SessionCompletionScore = completedSessions / totalSessions * 15
SatisfactionScore = avgRating / 10 * 15
BlockerPenalty = blockerCount * 2          // max penalty 10
FailedTaskPenalty = failedTaskCount * 3   // max penalty 15
ReschedulePenalty = rescheduleCount * 1.5 // max penalty 10
OverfocusPenalty = overfocusCount * 5     // max penalty 20

QualityScore =
  TaskCompletionScore
  + SubtaskCompletionScore
  + SessionCompletionScore
  + SatisfactionScore
  - min(BlockerPenalty, 10)
  - min(FailedTaskPenalty, 15)
  - min(ReschedulePenalty, 10)
  - min(OverfocusPenalty, 20)

QualityScore = clamp(QualityScore, 0, 100)
```

### Time Window Logic

Group sessions by start hour (0–23). For each hour bucket:
- Compute QualityScore for sessions that started in that hour ± 1 hour
- Pick the 3-hour window with the highest average QualityScore
- Map the hour range to a label: 5–8 = "early morning", 9–11 = "morning", 12–14 = "afternoon", 15–17 = "late afternoon", 18–20 = "evening", 21–4 = "night"

### Example Result

```json
{
  "windowStartHour": 9,
  "windowEndHour": 11,
  "windowLabel": "morning",
  "qualityScore": 74,
  "taskCompletionRate": 0.82,
  "avgSessionRating": 7.5,
  "blockerCount": 2,
  "failedTaskCount": 1,
  "rescheduleCount": 3,
  "overfocusCount": 0,
  "sessionCount": 12
}
```

---

## A.2. Failed Task Time Window Calculation

### Purpose

Identify the time window when the user most frequently fails or abandons tasks.

### Input Data

- All `TaskEvent` records where `eventType = "failed"` in the last 30 days
- `createdAt` timestamp for each event

### Output Data

```typescript
{
  windowStartHour: number;
  windowEndHour: number;
  windowLabel: string;
  failedTaskCount: number;
  totalTaskCount: number;
  failureRate: number;         // 0–1
}
```

### Formula

```
FailureRate = failedTaskCount / totalTaskCount for that window
```

Group events by hour of day. Find the 2-hour window with the highest failure rate where `failedTaskCount >= 2`.

### Example Result

```json
{
  "windowStartHour": 20,
  "windowEndHour": 22,
  "windowLabel": "evening",
  "failedTaskCount": 5,
  "totalTaskCount": 8,
  "failureRate": 0.625
}
```

---

## A.3. Task Completion Rate

### Purpose

Measure what percentage of tasks are completed.

### Input Data

- All `Task` records for the user
- All `TaskEvent` records

### Formula

```
CompletionRate = tasksWithStatusDone / totalTasks
```

Filter by date range (today, this week, this month, all time).

### Output Data

```typescript
{
  completed: number;
  total: number;
  rate: number;       // 0–1
}
```

---

## A.4. Subtask Completion Rate

### Purpose

Measure what percentage of subtasks are completed within a task.

### Formula

```
SubtaskCompletionRate = completedSubtasks / totalSubtasks
```

### Output Data

```typescript
{
  taskId: string;
  completed: number;
  total: number;
  rate: number;
}
```

---

## A.5. Overfocus Detection Rules

### Purpose

Detect when a focus session may be too long, potentially causing other tasks to be skipped.

### Input Data

- `FocusSession` record: `plannedMinutes`, `actualMinutes`, `taskId`
- `TaskEvent` records after the session
- User's average session duration

### Detection Rules

```
Rule 1: Duration Overrun
  if actualMinutes > plannedMinutes * 1.5 → overfocus = true

Rule 2: Long Single Session
  if actualMinutes > 90 → overfocus = true

Rule 3: Repeated Same Task
  count sessions on same taskId in same day
  if count >= 3 → overfocus = true

Rule 4: Missed Tasks After Long Session
  look at TaskEvents within 2 hours after session end
  if missed/skipped/failed events exist → flag (not hard overfocus)

Rule 5: Blocker Self-Report
  if journal mentions "could not stop" or similar → flag as overfocus
```

### Output Data

```typescript
{
  sessionId: string;
  isOverfocus: boolean;
  reasons: string[];          // ["DURATION_OVERRUN", "LONG_SESSION", ...]
  severity: "info" | "warning";
}
```

### AI Framing

If `isOverfocus = true`, the AI insight should say something like:

> "You sometimes spend long blocks on one task. This can be useful, but sometimes it means other planned tasks get moved. Consider setting a timer."

Never say: "You have an overfocus disorder."

---

## A.6. Reminder Due Detection

### Purpose

Find reminders that need to be sent right now.

### Input Data

- All `Reminder` records where:
  - `isActive = true`
  - `sent = false`
  - `remindAt <= now`

### Query

```typescript
const dueReminders = await prisma.reminder.findMany({
  where: {
    isActive: true,
    sent: false,
    remindAt: { lte: new Date() }
  },
  include: { user: true }
});
```

### Output Data

```typescript
{
  reminders: Array<{
    id: string;
    userId: string;
    message: string;
    taskId?: string;
    telegramChatId: string;
  }>
}
```

### Safety

- After sending, set `sent = true` and `sentAt = now`
- Never send the same reminder twice (the `sent` flag is the guard)

---

## A.7. Pomodoro Session Status Calculation

### Purpose

Compute the current state of an active Pomodoro session (for display purposes).

### Input Data

- `FocusSession` record: `startedAt`, `plannedMinutes`
- Current server time

### Formula

```
elapsedMs = now - startedAt
elapsedMinutes = floor(elapsedMs / 60000)
remainingMinutes = max(0, plannedMinutes - elapsedMinutes)
progressPercent = min(100, (elapsedMs / (plannedMinutes * 60000)) * 100)
status = if remainingMinutes > 0 then "active" else "expired"
```

### Output Data

```typescript
{
  sessionId: string;
  startedAt: Date;
  plannedMinutes: number;
  elapsedMinutes: number;
  remainingMinutes: number;
  progressPercent: number;
  status: "active" | "expired";
}
```

> **Note:** The frontend timer counts down locally. The backend only stores `startedAt` and `plannedMinutes`. The backend does not need to "tick" — it just provides the session record.

---

## A.8. Habit Completion Rate

### Purpose

Track how often a habit is completed over a period.

### Input Data

- `Habit` records for the user
- `HabitLog` records for the date range

### Formula

```
CompletionRate = completedDays / totalDays * 100
CurrentStreak = consecutive completed days ending today
LongestStreak = max consecutive completed days in range
```

### Output Data

```typescript
{
  habitId: string;
  habitName: string;
  completedDays: number;
  totalDays: number;
  completionRate: number;    // 0–100
  currentStreak: number;
  longestStreak: number;
}
```

---

## A.9. Rating Below 5/10 Detection

### Purpose

Find tasks and subtasks that are consistently rated poorly.

### Input Data

- All `TaskRating` records where `rating < 5`

### Formula

```
PoorlyRatedTasks = tasks where average rating < 5
PoorlyRatedSubtasks = subtasks where average rating < 5
```

Group by `taskId` or `subtaskId`. Also group by inferred category (via AI classification).

### Output Data

```typescript
{
  tasks: Array<{
    taskId: string;
    taskTitle: string;
    avgRating: number;
    ratingCount: number;
  }>;
  categories: Array<{
    category: string;
    avgRating: number;
    taskCount: number;
  }>;
}
```

---

## A.10. Task Category Failure Analysis

### Purpose

Identify which AI-classified task categories have the highest failure rates.

### Input Data

- `Task` records with `category` field (filled by AI classification)
- `TaskEvent` records

### Formula

```
CategoryFailureRate = failedTasks / totalTasks per category
```

### Output Data

```typescript
{
  categories: Array<{
    category: string;
    failedCount: number;
    totalCount: number;
    failureRate: number;   // 0–1
  }>;
}
```

---

## A.11. Blocker Frequency Analysis

### Purpose

Count how often each blocker type appears in journals and Telegram messages.

### Input Data

- `BlockerLog` records (created by AI journal review or Telegram message processing)
- `Journal` records (user-provided text)

### Formula

```
BlockerFrequency = count of each blockerType in date range
```

### Blocker Types (from AI classification)

- `distraction` — easily pulled away
- `procrastination` — delay without clear reason
- `fatigue` — low energy
- `perfectionism` — stuck refining details
- `unclear_goal` — not sure what to do
- `external_interrupt` — interrupted by outside events
- `overwhelm` — too much to do
- `other` — uncategorized

### Output Data

```typescript
{
  blockers: Array<{
    type: string;
    count: number;
    percentage: number;
  }>;
  totalBlockers: number;
}
```

---

## A.12. UserBehaviorProfile — Nightly Computation (Deterministic)

### Purpose

Compute behavior patterns from the last 7 days every night. Lives in `backend/src/services/behaviorProfile.service.js`.

### Input Data (last 7 days)

- All `Task` + `TaskEvent` records (status transitions)
- All `FocusSession` records (duration, overfocus flags)
- All `BlockerLog` records (blocker counts per type)
- All `Journal` records (mood, journal presence)
- All `HabitLog` records (habit completion)

### Output Data → Saved to `UserBehaviorProfile`

```typescript
{
  bestFocusWindow: string;       // "morning" | "afternoon" | "evening" | null
  worstFailureWindow: string;    // same labels, null if no failures
  avgCompletionRate: number;     // 0–1
  overfocusTendency: number;    // 0–10 score
  recentBadTasks: string[];     // task titles that were failed/skipped
  recentBlockers: string[];     // dominant blocker types
  recentOverfocus: string[];     // dates where overfocus was flagged
  recentMissedHabits: string[]; // habit names with low completion
  dominantBlocker: string;       // most frequent blocker type
  dominantFocusIssue: string;   // most frequent issue label
  journalMoodTrend: string;     // "improving" | "declining" | "stable"
  habitCompletionTrend: object;  // { habitName: "improving" | "declining" }
}
```

### Formula

```
avgCompletionRate = tasksDone / tasksTotal over last 7 days
overfocusTendency = overfocusCount / totalSessions * 10
bestFocusWindow = window with highest avg QualityScore (from A.1)
worstFailureWindow = window with highest failure rate (from A.2)
journalMoodTrend = mood trend over last 7 days (from journal mood field)
habitCompletionTrend = each habit's rate this week vs last week
```

### Trigger Logic

The `UserBehaviorProfile` flags trigger the **Reflexive Question System** (Part C.5):

| Flag | Trigger | Question Trigger Type |
|---|---|---|
| `avgCompletionRate < 0.5` | Low completion rate | `low_completion_day` |
| `overfocusTendency >= 7` | Overfocus pattern | `overfocus` |
| `recentBadTasks.length >= 2` | Multiple bad tasks | `bad_task` |
| `journalMoodTrend === "declining"` | Declining mood | `journal_blocker` |
| `recentMissedHabits.length >= 2` | Missed habits | `missed_habit` |

---

## Part B: AI Logic

All AI logic lives in `backend/src/modules/ai/`.

**Rule:** AI outputs structured JSON. Every AI response is validated with Zod before it is saved to the database.

---

## B.1. Task Classification

### Purpose

Classify a task into a category based on its title.

### Input Schema

```typescript
{
  taskTitle: string;
}
```

### Output Schema (Zod)

```typescript
z.object({
  category: z.enum([
    "coding",
    "writing",
    "research",
    "design",
    "planning",
    "communication",
    "admin",
    "learning",
    "review",
    "other"
  ])
})
```

### Prompt Rules

- Return only JSON
- Do not add explanations
- Default to "other" if unsure

### Example

**Input:** `{ "taskTitle": "Write unit tests for the auth module" }`
**Output:** `{ "category": "coding" }`

---

## B.2. Task Chunking (Breakdown)

### Purpose

Convert a large or vague task into a list of concrete subtasks.

### Input Schema

```typescript
{
  taskTitle: string;
  taskDescription?: string;
}
```

### Output Schema (Zod)

```typescript
z.object({
  subtasks: z.array(z.object({
    title: z.string().max(200),
    estimatedMinutes: z.number().int().min(1).max(180),
  })),
  tinyStep: z.object({
    title: z.string().max(150),
    description: z.string().max(300),
    estimatedMinutes: z.number().int().min(1).max(5),
  })
})
```

### Prompt Rules

- Output must be valid JSON only
- Subtasks must be concrete and actionable (not "work on it")
- Subtasks must be ordered sequentially
- Tiny step must be achievable in 2 minutes or less
- Do not include the original task as a subtask
- Do not use clinical or diagnostic language
- Keep descriptions calm and supportive

### Example

**Input:** `{ "taskTitle": "Prepare AI competition pitch" }`

**Output:**
```json
{
  "subtasks": [
    { "title": "Open the pitch document", "estimatedMinutes": 1 },
    { "title": "Write one sentence about the problem", "estimatedMinutes": 3 },
    { "title": "Write one sentence about the solution", "estimatedMinutes": 3 },
    { "title": "Add 3 screenshots or diagrams", "estimatedMinutes": 15 },
    { "title": "Practice the pitch once out loud", "estimatedMinutes": 10 }
  ],
  "tinyStep": {
    "title": "Open the pitch document",
    "description": "Open the pitch document and write: 'The problem I solve is...' Then stop. That's it for now.",
    "estimatedMinutes": 2
  }
}
```

---

## B.3. First Tiny Step Generation

### Purpose

Suggest one extremely small, concrete first step for a task.

### Input Schema

```typescript
{
  taskTitle: string;
  subtasks?: string[];   // optional, if already broken down
}
```

### Output Schema (Zod)

```typescript
z.object({
  tinyStep: z.object({
    title: z.string().max(150),
    description: z.string().max(300),
    estimatedMinutes: z.number().int().min(1).max(5),
    confidence: z.enum(["high", "medium", "low"])
  })
})
```

### Prompt Rules

- The step must be achievable in 2 minutes or less
- Must require zero willpower to start (e.g., "just open the file")
- Do not suggest starting with the hardest part
- Be specific — not "work on the task" but "open file X"

### Example

**Input:** `{ "taskTitle": "Clean up my code repository" }`
**Output:**
```json
{
  "tinyStep": {
    "title": "Open your repository folder",
    "description": "Open your code editor and navigate to the main folder. Don't change anything yet — just look at what files are there.",
    "estimatedMinutes": 1,
    "confidence": "high"
  }
}
```

---

## B.4. Stuck Helper

### Purpose

When a user marks a task as "stuck", provide 3 gentle options to help them move forward.

### Input Schema

```typescript
{
  taskTitle: string;
  subtaskTitle?: string;
  stuckDurationMinutes?: number;
}
```

### Output Schema (Zod)

```typescript
z.object({
  options: z.array(z.object({
    type: z.enum(["tiny_step", "break", "reframe", "skip", "ask_help"]),
    title: z.string().max(100),
    description: z.string().max(300),
    estimatedMinutes: z.number().int().min(1).max(30)
  })),
  encouragingNote: z.string().max(200)
})
```

### Prompt Rules

- Always provide exactly 3 options
- Options must be practical and low-barrier
- At least one option should be a "tiny step" (under 5 minutes)
- Include an encouraging note that is not condescending
- Never suggest the user "push through" if they're tired
- Never imply the user is failing

### Safety Rules

- If the user reports being stuck for a very long time, suggest a break
- Do not suggest professional help unless the user explicitly asks
- Do not use words like "failure", "giving up", "lazy", "unmotivated"

### Example

**Input:** `{ "taskTitle": "Write blog post", "stuckDurationMinutes": 45 }`
**Output:**
```json
{
  "options": [
    {
      "type": "tiny_step",
      "title": "Write just one headline",
      "description": "Open your editor and write one headline for the post. Nothing else.",
      "estimatedMinutes": 2
    },
    {
      "type": "break",
      "title": "Take a 5-minute break",
      "description": "Stand up, stretch, get some water. Come back in 5 minutes.",
      "estimatedMinutes": 5
    },
    {
      "type": "reframe",
      "title": "Write for 5 minutes without editing",
      "description": "Set a timer for 5 minutes. Write anything that comes to mind about the topic. Don't delete anything.",
      "estimatedMinutes": 5
    }
  ],
  "encouragingNote": "Being stuck on a writing task is very common — it usually means you care about doing it well."
}
```

---

## B.5. Journal Reflection

### Purpose

Review a journal entry and generate a gentle reflection prompt + blocker classification.

### Input Schema

```typescript
{
  journalText: string;
  date: string;   // ISO date string
}
```

### Output Schema (Zod)

```typescript
z.object({
  reflectionPrompt: z.string().max(500),
  detectedBlockers: z.array(z.object({
    type: z.enum([
      "distraction",
      "procrastination",
      "fatigue",
      "perfectionism",
      "unclear_goal",
      "external_interrupt",
      "overwhelm",
      "none"
    ]),
    description: z.string().max(200),
    severity: z.enum(["minor", "moderate", "significant"])
  })),
  mood: z.enum(["positive", "neutral", "mixed"]).optional()
})
```

### Prompt Rules

- Return only JSON
- `reflectionPrompt` should be a single open-ended question
- Use CBT/DBT-inspired prompts (e.g., "What would you tell a friend in this situation?")
- If no blockers are detected, return `detectedBlockers: [{ type: "none", description: "", severity: "minor" }]`
- `mood` is optional — only infer if clearly expressed
- Do not diagnose or label the user

### Example

**Input:** `{ "journalText": "Today I got distracted by Twitter for most of the afternoon. I only finished one task but I'm not too worried.", "date": "2026-05-17" }`

**Output:**
```json
{
  "reflectionPrompt": "You mentioned getting distracted. What was different about the morning when you finished your task? What conditions helped you stay focused?",
  "detectedBlockers": [
    {
      "type": "distraction",
      "description": "Social media use during afternoon work block",
      "severity": "minor"
    }
  ],
  "mood": "neutral"
}
```

---

## B.6. Blocker Classification (from Telegram Messages)

### Purpose

Classify blockers from natural Telegram messages (not journals).

### Input Schema

```typescript
{
  messageText: string;
  source: "telegram" | "journal";
}
```

### Output Schema (Zod)

```typescript
z.object({
  blocker: z.object({
    type: z.enum([
      "distraction",
      "procrastination",
      "fatigue",
      "perfectionism",
      "unclear_goal",
      "external_interrupt",
      "overwhelm",
      "other"
    ]),
    description: z.string().max(200),
    severity: z.enum(["minor", "moderate", "significant"])
  }) || null,   // null if no clear blocker
  isTaskRelated: boolean
})
```

### Prompt Rules

- If no clear blocker in the message, return `blocker: null`
- Keep descriptions brief and non-judgmental

### Example

**Input:** `{ "messageText": "I spent 3 hours on this one bug and still haven't fixed it", "source": "telegram" }`

**Output:**
```json
{
  "blocker": {
    "type": "unclear_goal",
    "description": "Long debugging session without resolution",
    "severity": "moderate"
  },
  "isTaskRelated": true
}
```

---

## B.7. Daily Insight Generation

### Purpose

Generate a friendly, non-judgmental summary of the user's productivity for the day.

### Input Schema

```typescript
{
  date: string;
  userId: string;
  tasksCompleted: number;
  tasksTotal: number;
  subtasksCompleted: number;
  focusSessionsCompleted: number;
  totalFocusMinutes: number;
  avgSessionRating?: number;
  blockerCount: number;
  topBlockers: Array<{ type: string; count: number }>;
  overfocusFlags: number;
  journalEntry?: string;
}
```

### Output Schema (Zod)

```typescript
z.object({
  summary: z.string().max(500),
  wins: z.array(z.string().max(100)),
  patterns: z.array(z.object({
    observation: z.string().max(200),
    suggestion: z.string().max(200).optional()
  })),
  tomorrowSuggestion: z.string().max(300)
})
```

### Prompt Rules

- Summary must be 2–4 sentences
- Wins must name specific accomplishments
- Patterns must be observational, not diagnostic
- TomorrowSuggestion must be a single concrete action
- Do not use "you should have", "you failed to", or similar judgmental language
- Do not mention medical or mental health conditions

### Example

**Input:**
```json
{
  "date": "2026-05-17",
  "tasksCompleted": 3,
  "tasksTotal": 5,
  "subtasksCompleted": 8,
  "focusSessionsCompleted": 2,
  "totalFocusMinutes": 50,
  "blockerCount": 2,
  "topBlockers": [{ "type": "distraction", "count": 2 }],
  "overfocusFlags": 0,
  "journalEntry": "Got distracted in the afternoon."
}
```

**Output:**
```json
{
  "summary": "Today you completed 3 of 5 tasks and 8 subtasks, with 50 minutes of focused work. You mentioned some afternoon distractions — this is very common.",
  "wins": [
    "Completed 3 main tasks",
    "Finished 8 smaller subtasks",
    "Logged a journal entry"
  ],
  "patterns": [
    {
      "observation": "You tend to get distracted in the afternoon.",
      "suggestion": "Try scheduling your most important task for the morning."
    }
  ],
  "tomorrowSuggestion": "Start your biggest task first thing tomorrow morning."
}
```

---

## B.8. Weekly Pattern Summary

### Purpose

Generate a weekly overview of focus patterns and habits.

### Input Schema

```typescript
{
  weekStartDate: string;
  weekEndDate: string;
  daysWithData: number;
  totalTasksCompleted: number;
  totalTasks: number;
  totalSubtasksCompleted: number;
  totalFocusMinutes: number;
  avgDailyFocusMinutes: number;
  focusSessionCount: number;
  avgSessionRating?: number;
  topBlockers: Array<{ type: string; count: number }>;
  highQualityWindow: { label: string; score: number } | null;
  overfocusDays: number;
  habitLogs: Array<{ habitName: string; completionRate: number }>;
  avgDailyJournalCount: number;
}
```

### Output Schema (Zod)

```typescript
z.object({
  weekSummary: z.string().max(600),
  wins: z.array(z.string().max(100)),
  patterns: z.array(z.object({
    observation: z.string().max(200),
    suggestion: z.string().max(200).optional()
  })),
  habitInsights: z.array(z.object({
    habitName: z.string(),
    insight: z.string().max(200)
  })),
  nextWeekSuggestion: z.string().max(300)
})
```

### Prompt Rules

- Week summary should be 3–5 sentences
- HabitInsights should celebrate consistency, not berate inconsistency
- If no data for the week, say "You didn't log much this week — that's okay, every week is a fresh start"
- Patterns should be framed constructively

### Example

**Input:**
```json
{
  "weekStartDate": "2026-05-11",
  "weekEndDate": "2026-05-17",
  "daysWithData": 5,
  "totalTasksCompleted": 12,
  "totalTasks": 18,
  "totalSubtasksCompleted": 30,
  "totalFocusMinutes": 240,
  "avgDailyFocusMinutes": 48,
  "focusSessionCount": 10,
  "avgSessionRating": 7.2,
  "topBlockers": [{ "type": "overwhelm", "count": 3 }],
  "highQualityWindow": { "label": "morning", "score": 78 },
  "overfocusDays": 2,
  "habitLogs": [{ "habitName": "Morning planning", "completionRate": 0.8 }],
  "avgDailyJournalCount": 0.8
}
```

**Output:**
```json
{
  "weekSummary": "This week you completed 12 of 18 tasks across 5 active days, with 240 total focus minutes and 10 sessions. Your mornings were your strongest window, averaging a quality score of 78. Overwhelm came up 3 times — a signal worth noting.",
  "wins": [
    "Completed 12 tasks",
    "Logged journal entries on 4 out of 5 days",
    "Maintained 80% habit completion for morning planning"
  ],
  "patterns": [
    {
      "observation": "Overwhelm was your most-reported blocker this week.",
      "suggestion": "Try breaking your largest task into smaller pieces at the start of each day."
    },
    {
      "observation": "Your mornings were your highest-quality focus time.",
      "suggestion": "Consider scheduling your most important task in the morning."
    }
  ],
  "habitInsights": [
    {
      "habitName": "Morning planning",
      "insight": "80% completion rate this week — you're building a solid habit. Keep it up."
    }
  ],
  "nextWeekSuggestion": "Start each morning by identifying just 3 things to accomplish that day."
}
```

---

## B.9. Telegram Response Generation

### Purpose

Generate natural, friendly responses for the Telegram bot when the user sends a natural language message.

### Input Schema

```typescript
{
  userMessage: string;
  userContext: {
    recentTasks: string[];
    activeReminders: string[];
    lastJournalDate?: string;
    lastInsight?: string;
  };
}
```

### Output Schema (Zod)

```typescript
z.object({
  response: z.string().max(1000),
  suggestedAction: z.object({
    type: z.enum(["create_task", "send_reminder", "show_insight", "journal_prompt", "none"]),
    payload: z.any().optional()
  }) || null
})
```

### Prompt Rules

- Keep responses conversational and short
- Maximum 3 short sentences for simple replies
- If user asks for help, offer to create a task or break down a task
- If user says they're stuck, offer the stuck helper
- Never provide therapy or medical advice
- Never say "I understand your mental state"

### Example

**Input:**
```json
{
  "userMessage": "I have to work on the pitch but I really don't want to",
  "userContext": {
    "recentTasks": ["Prepare AI competition pitch"],
    "activeReminders": [],
    "lastJournalDate": "2026-05-16"
  }
}
```

**Output:**
```json
{
  "response": "That feeling is really common when a task feels big or vague. Want me to break 'Prepare AI competition pitch' into tiny steps right now? Just one small step can make it easier to start.",
  "suggestedAction": {
    "type": "create_task",
    "payload": { "taskTitle": "Prepare AI competition pitch" }
  }
}
```

---

## B.10. AI Output Validation Strategy

Every AI response must be validated before use:

```javascript
// In the AI service wrapper
async function safeCall(prompt, outputSchema) {
  const raw = await aiProvider.complete(prompt);
  try {
    const parsed = JSON.parse(raw);
    return outputSchema.parse(parsed);
  } catch (err) {
    // Log the error
    console.error({ err, raw }, "AI output validation failed");
    // Return null or a safe fallback — do not throw
    return null;
  }
}
```

Fallback behavior:
- If breakdown fails → return `{ subtasks: [], tinyStep: null }`
- If stuck helper fails → return `{ options: [], encouragingNote: "Take a short break." }`
- If insight fails → log error, skip sending, don't crash the scheduler
- Never show raw AI error messages to the user

---

## Part C: AI Memory, RAG, and Report Pipeline

This section describes the AI memory layer, hybrid retrieval (BM25 + vector), cache strategy, behavior tracking, and the precomputed summary pipeline.

**Architecture summary:**
```
User Action → Deterministic Analytics → AI Memory (L1/L2/L3)
                                    ↓
                              RAG Retrieval (BM25 + Vector)
                                    ↓
                              AI Generation (contextual)
                                    ↓
                              Save to DB (DailySummary, WeeklySummary, etc.)
```

---

## C.1. AI Memory Overview

AI memory lives across 4 levels in `backend/src/modules/ai/memory/`:

| Layer | Storage | TTL | Purpose |
|---|---|---|---|
| L1 | In-memory `Map` | Per-request | Fast semantic lookup within a request |
| L2 | PostgreSQL (`TaskEmbedding`, `SubtaskTemplate`) | Persistent | Cross-request recall |
| L3 | `DailySummary`, `WeeklySummary` (precomputed) | Until next compute | Fast context for AI |
| L4 | AI-generated ephemeral context | Per-prompt | In-prompt context, not stored |

**Key principle:** Do not call the AI for data you can compute deterministically. Use AI only for generation and natural language understanding.

---

## C.2. Hybrid Search: BM25 + Vector

**No external vector DB needed.** PostgreSQL JSONB stores raw vectors; cosine similarity computed in-app.

### Files

- `backend/src/modules/ai/memory/vectorStore.js` — BM25 + cosine similarity
- `backend/src/modules/ai/memory/embeddings.js` — adaCODE embeddings provider

### Vector Storage in PostgreSQL (`TaskEmbedding` model)

```prisma
model TaskEmbedding {
  id               String   @id @default(uuid())
  taskId           String   @unique
  userId           String
  embedding        Json     // raw vector from adaCODE
  dimension        Int      // e.g., 1024
  normalizedEmbedding Json  // L2-normalized vector, stored for fast similarity
  inputHash        String   @unique  // SHA-256(title + description), for cache key
  similarTaskIds   String[] // precomputed array of taskIds
  similarityScores Json     // [0.0–1.0] parallel to similarTaskIds
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@index([userId])
  @@index([inputHash])
}
```

### Cosine Similarity (in-app)

```javascript
// cosineSim(a, b) — both vectors are pre-normalized (L2 = 1.0)
// stored in TaskEmbedding.normalizedEmbedding as JSONB
const cosineSim = (a, b) =>
  a.reduce((sum, v, i) => sum + v * b[i], 0);

// Query: find top-K similar tasks
const topK = taskEmbeddings
  .map(t => ({ id: t.id, score: cosineSim(queryVec, t.normalizedEmbedding) }))
  .sort((a, b) => b.score - a.score)
  .slice(0, K);
```

### BM25 Keyword Search

Use `bm25` npm package (BM25Okapi) for keyword matching.

```javascript
import BM25 from "bm25";

const corpus = tasks.map(t => t.title + " " + (t.description || ""));
const bm25 = new BM25(corpus);
bm25.index();

// Query
const scores = bm25.search(userQuery);
// Returns [{ index: 0, score: 2.4 }, ...]
```

### Hybrid Retrieval Flow

When generating a response that needs task context (breakdown, stuck helper):

```
1. BM25: keyword search over all user tasks → top 20 candidates (fast, no API cost)
2. Vector: cosine similarity on the top 20 candidates → top 5 similar tasks
3. Combine: merge BM25 + vector scores (weighted: 0.4*BM25 + 0.6*vector)
4. Return: top 3 tasks as context for AI prompt
```

### Cache Key

Use SHA-256 of normalized (lowercase, trimmed) task title + description to avoid re-embedding identical tasks.

```javascript
import crypto from "crypto";

const cacheKey = (title, description = "") =>
  crypto.createHash("sha256")
    .update((title + description).toLowerCase().trim())
    .digest("hex");
```

---

## C.3. Cache Strategy (L1/L2/L3)

### L1: In-Memory Map (Request-Scoped)

```javascript
// backend/src/modules/ai/memory/cache.js
const l1Cache = new Map(); // key: cacheKey, value: { data, expiresAt }

export const cacheL1 = {
  get(key) {
    const entry = l1Cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) { l1Cache.delete(key); return null; }
    return entry.data;
  },
  set(key, data, ttlMs = 300_000) {
    l1Cache.set(key, { data, expiresAt: Date.now() + ttlMs });
  },
  clear() { l1Cache.clear(); },
};
```

Use L1 for: repeated AI calls within the same request cycle, RAG retrieval results (5-minute TTL).

### L2: PostgreSQL Cache (Persistent)

```javascript
// On task breakdown: check if similar task was already broken down
const cached = await TaskEmbedding.findFirst({
  where: { userId, inputHash: cacheKey(title, description) }
});
if (cached?.subtasks?.length > 0) {
  return cached.subtasks; // skip AI call
}

// On subtask creation: learn the pattern
await SubtaskTemplate.upsert({
  where: { userIdCategory: { userId, category } },
  create: { userId, category, typicalSubtaskTitles: [title] },
  update: { usageCount: { increment: 1 } },
});
```

### L3: Precomputed Summaries (DailySummary → WeeklySummary)

Computed by scheduler, not on-demand:

```
Nightly (11 PM):    compute all metrics → save DailySummary
Monday (6 AM):      read 7 DailySummary → compute WeeklySummary
Monthly (1st):      read 4 WeeklySummary + 4 weeks of daily → sequential AI calls
```

See Section C.5 for the full pipeline.

---

## C.4. Reflexive Question System

The AI generates personalized reflection questions based on `UserBehaviorProfile` triggers.

### Trigger Types (QuestionTemplate.trigger)

| Trigger | Condition | Question Template Weight |
|---|---|---|
| `bad_task` | ≥2 tasks with status failed/skipped this week | `what_hard` |
| `overfocus` | overfocusTendency ≥ 7 in UserBehaviorProfile | `overfocus_self` |
| `journal_blocker` | journalMoodTrend === "declining" | `journal_reflect` |
| `missed_habit` | ≥2 habits missed this week | `habit_compassion` |
| `low_completion_day` | avgCompletionRate < 0.5 | `low_progress_kind` |
| `high_distraction_day` | blockerCount ≥ 3 in a day | `distraction_pattern` |
| `improving_trend` | journalMoodTrend === "improving" | `celebrate_progress` |
| `declining_trend` | journalMoodTrend === "declining" | `gentle_checkin` |

### QuestionTemplate Seed Data

```javascript
// backend/prisma/seed.js — QuestionTemplate records
const questionTemplates = [
  // bad_task
  { trigger: "bad_task", contextType: "self_question",
    basePrompt: "You had some tasks that didn't go well this week. What was the hardest part about them? What would make the next attempt easier?",
    weight: 1.0, isActive: true },
  // overfocus
  { trigger: "overfocus", contextType: "self_question",
    basePrompt: "You've had some sessions that went longer than planned. How did that feel — useful or exhausting? What would an ideal session look like for you?",
    weight: 1.0, isActive: true },
  // journal_blocker
  { trigger: "journal_blocker", contextType: "self_question",
    basePrompt: "Your journal entries have mentioned some blockers recently. Is there one that keeps coming up? What would help with that?",
    weight: 1.2, isActive: true }, // higher weight for mood concerns
  // missed_habit
  { trigger: "missed_habit", contextType: "self_question",
    basePrompt: "You missed a few habits you were tracking. What got in the way? Was the habit still the right one for you?",
    weight: 1.0, isActive: true },
  // low_completion_day
  { trigger: "low_completion_day", contextType: "self_question",
    basePrompt: "Today was a lower-productivity day than usual. What happened? Was there something that made it harder to get things done?",
    weight: 1.0, isActive: true },
  // high_distraction_day
  { trigger: "high_distraction_day", contextType: "self_question",
    basePrompt: "You mentioned several distractions today. What were the main ones? How much control did you feel you had over them?",
    weight: 1.0, isActive: true },
  // improving_trend
  { trigger: "improving_trend", contextType: "celebration",
    basePrompt: "Your mood and focus seem to be improving over the past week. What's been different? What has helped?",
    weight: 1.5, isActive: true }, // higher weight for positive triggers
  // declining_trend
  { trigger: "declining_trend", contextType: "gentle_checkin",
    basePrompt: "It seems like things have been a bit harder this week. Remember: difficult periods happen to everyone. What's been the biggest challenge?",
    weight: 1.5, isActive: true },
];
```

### AI Generation: ReflexiveQuestion Prompt

```javascript
// backend/src/modules/ai/prompts/reflexiveQuestion.js
export const buildReflexiveQuestionPrompt = (behaviorProfile, trigger) => {
  return `
You are a gentle, non-judgmental productivity reflection assistant.
The user has triggered a "${trigger}" reflective question.

Their behavior profile over the last 7 days:
- Best focus window: ${behaviorProfile.bestFocusWindow || "unknown"}
- Average completion rate: ${(behaviorProfile.avgCompletionRate * 100).toFixed(0)}%
- Overfocus tendency: ${behaviorProfile.overfocusTendency}/10
- Dominant blocker: ${behaviorProfile.dominantBlocker || "none recorded"}
- Recent bad tasks: ${behaviorProfile.recentBadTasks?.join(", ") || "none"}

Generate ONE gentle, open-ended question (max 80 words) that:
1. Acknowledges their effort, not just their failures
2. Is specific to the "${trigger}" trigger
3. Uses CBT/DBT-inspired phrasing
4. Never mentions medical conditions, ADHD, or clinical language
5. Feels like a supportive friend, not a therapist

Output ONLY the question text, no explanation.
`.trim();
};
```

### Output Schema (Zod)

```typescript
z.object({
  question: z.string().max(300),
  trigger: z.string(),        // the trigger type
  suggestedContext: z.string().max(200).optional(),
  sendVia: z.enum(["telegram", "journal_prompt", "insight"]),
})
```

### When Questions Are Sent

| Condition | Send Via |
|---|---|
| `UserBehaviorProfile` computed (nightly, 11 PM) | Telegram if connected, else journal prompt |
| User opens Insights page (on-demand) | Display in Insights page |
| After journal entry (B.5) | Append to AI review response |

---

## C.5. Report Pipeline: Precomputed Summary Pyramid

### Architecture

```
DailySummary (1 record/day)
  ↓ computed at 11 PM each night
WeeklySummary (1 record/week, Monday 6 AM)
  ↓ reads 7 DailySummary records
MonthlyReport — Sequential AI Calls (1st of month)
  ↓ reads 4 WeeklySummary + 4 weeks of daily data
```

### DailySummary — Computed at 11 PM

Deterministic computation, no AI:

```typescript
{
  id, userId, date,
  // Task metrics
  tasksCreated: number,
  tasksCompleted: number,
  tasksFailed: number,
  tasksSkipped: number,
  completionRate: number,       // done / total
  avgTaskRating: number | null,
  // Subtask metrics
  subtasksCreated: number,
  subtasksDone: number,
  subtasksDoneRatio: number,
  // Focus session metrics
  sessionsStarted: number,
  sessionsDone: number,
  sessionsCancelled: number,
  totalFocusMinutes: number,
  overfocusCount: number,
  // Journal metrics
  journalWritten: boolean,
  journalMood: string | null,   // from AI review
  blockerCount: number,
  // Habit metrics
  habitsTargeted: number,
  habitsDone: number,
  // AI reflection (the only AI part — optional text field)
  standoutPositive: Json,      // ["Completed the pitch", "No overfocus days"]
  standoutNegative: Json,       // ["3 blockers logged", "2 tasks skipped"]
  aiReflection: Text,          // optional free-text reflection from AI (can be null)
  generatedAt: DateTime,
}
```

**Computation logic (deterministic):**
```
tasksCreated = SELECT COUNT(*) FROM Task WHERE date = today AND userId
tasksCompleted = SELECT COUNT(*) FROM Task WHERE date = today AND status = 'done'
completionRate = tasksCompleted / tasksCreated
sessionsDone = SELECT COUNT(*) FROM FocusSession WHERE date = today AND status = 'completed'
totalFocusMinutes = SUM(actualMinutes) FROM FocusSession WHERE date = today AND status = 'completed'
overfocusCount = COUNT(*) FROM FocusSession WHERE date = today AND isOverfocus = true
blockerCount = COUNT(*) FROM BlockerLog WHERE date = today
habitsDone = COUNT(*) FROM HabitLog WHERE date = today AND completed = true
```

### WeeklySummary — Computed Monday 6 AM

Reads 7 `DailySummary` records, aggregates deterministically, then calls AI:

```typescript
{
  id, userId, weekNumber, year,
  weekStartDate, weekEndDate,
  // Aggregated counts
  tasksCreated: number,       // SUM of 7 days
  tasksCompleted: number,
  completionRate: number,     // aggregate
  avgTaskRating: number | null,
  badTaskCount: number,       // tasks with status failed/skipped
  // Focus
  totalFocusMinutes: number,
  sessionsDone: number,
  overfocusCount: number,
  avgSessionRating: number | null,
  // Journal + Blocker
  journalsWritten: number,
  dominantMood: string | null,
  blockerCount: number,
  // Habits
  habitCompletionRate: number,
  // AI-generated
  completionTrend: Json,      // ["Monday: 80%", "Tuesday: 60%", ...]
  topBlockers: Json,          // [{type, count, percentage}]
  bestWindow: Json,           // {label, score}
  worstWindow: Json,         // {label, score}
  vsPreviousWeek: Json,      // {tasksCompleted: +2, completionRate: +5%}
  aiHighlights: Json,        // {summary, wins, patterns, nextWeekSuggestion}
  reportGenerated: boolean,
  generatedAt: DateTime,
}
```

### Monthly Report — Sequential AI Calls (1st of month)

**No single AI call can handle a full month.** Strategy: sequential calls with chunking.

**Token budget (~15K tokens total):**
- Context header: ~500 tokens
- 4 × weekly chunks: 4 × ~3K = ~12K tokens
- Final synthesis: ~1.5K tokens
- Safety margin: ~1K tokens

**Sequential call strategy:**

```javascript
// Step 1: Weekly summaries (read from DB, no AI)
// → Already have 4 WeeklySummary records

// Step 2: AI call per week (4 calls)
for (const week of [week1, week2, week3, week4]) {
  const weekContext = `
    Week of ${week.weekStartDate}:
    - Tasks: ${week.tasksCompleted}/${week.tasksCreated} (${(week.completionRate*100).toFixed(0)}%)
    - Focus: ${week.totalFocusMinutes}min across ${week.sessionsDone} sessions
    - Blockers: ${week.blockerCount} (top: ${week.topBlockers?.[0]?.type || 'none'})
    - Habit completion: ${(week.habitCompletionRate*100).toFixed(0)}%
    - ${week.aiHighlights?.summary || ''}
  `;
  // AI call: summarize this week in 3 sentences
  const weekSummary = await ai.call(buildMonthWeekPrompt(weekContext));
}

// Step 3: Aggregate context + final synthesis
const aggregateContext = weeklySummaries.join("\n\n");
const finalReport = await ai.call(buildMonthFinalPrompt(aggregateContext));
```

### Chunking Method

Use **date-based chunking** (not fixed token limits):

```
Month = 4 weeks (week1..week4)
Week = 7 days (each day is a DailySummary)
```

The scheduler computes DailySummary at 11 PM, so by end of month:
- 28–31 DailySummary records exist
- 4 WeeklySummary records exist (computed Monday 6 AM)

Monthly report on the 1st reads all of these from DB.

---

## C.6. Embeddings Provider (adaCODE)

```javascript
// backend/src/modules/ai/memory/embeddings.js
import axios from "axios";
import { config } from "../../../config/index.js";

const ADA_API_KEY = config.ADA_API_KEY || config.ANTHROPIC_API_KEY;
const ADA_BASE_URL = "https://api.adacode.ai/v1";

// Use adaCODE embeddings for semantic search
// Model: "embed-3" or whatever adaCODE provides
export const getEmbedding = async (text) => {
  const response = await axios.post(
    `${ADA_BASE_URL}/embeddings`,
    {
      model: "embed-3",
      input: text,
    },
    {
      headers: {
        "Authorization": `Bearer ${ADA_API_KEY}`,
        "Content-Type": "application/json",
      },
    }
  );
  return response.data.embedding; // float array
};

// L2 normalize for cosine similarity
export const normalizeVector = (vec) => {
  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  return vec.map(v => v / norm);
};
```

**Note:** If adaCODE embeddings are unavailable, fall back to BM25-only retrieval. Never block task breakdown because embeddings failed.

---

## C.7. AI Memory File Summary

| File | Purpose |
|---|---|
| `modules/ai/memory/vectorStore.js` | BM25 + cosine similarity, hybrid retrieval, cache key |
| `modules/ai/memory/cache.js` | L1 (in-memory), L2 (PostgreSQL) cache helpers |
| `modules/ai/memory/reportPipeline.js` | DailySummary → WeeklySummary → MonthlyReport pipeline |
| `modules/ai/memory/embeddings.js` | adaCODE embeddings provider + normalization |
| `modules/ai/prompts/reflexiveQuestion.js` | Behavior-triggered reflection question prompt |
| `modules/ai/prompts/monthlyReport.js` | Sequential weekly + final synthesis prompts |
| `services/behaviorProfile.service.js` | Nightly computation of UserBehaviorProfile |

---

## C.8. Safety Rules (AI Memory + Reports)

- **Never let AI change task status** — deterministic rules only
- **Never diagnose mental health conditions** — safe language only
- **AI context is always a supplement** — deterministic data is the source of truth
- **Monthly report runs on 1st of month** — if no data, say "You didn't log much this month"
- **Reflexive questions are optional** — if UserBehaviorProfile is null, skip question generation
- **Cache embeddings on task create/update** — not on every retrieval
- **BM25 fallback** — if embeddings fail, BM25-only retrieval still works

---

## Part D: Conflicting Design Resolution

The following items from earlier design versions were **removed** because they conflict with the current architecture:

| Removed Item | Reason for Removal |
|---|---|
| `AiInsight.insightType = "daily" \| "weekly"` | Replaced by `DailySummary` / `WeeklySummary` as separate models for clearer separation of precomputed vs. on-demand insights |
| `TaskCategory` enum only 10 values | AI classification (B.1) handles categorization dynamically; no hard enum needed |
| `BlockerLog` only from journal | Now also from Telegram messages via B.6 (blockerClassification) and AI journal review (B.5) |
| Weekly summary computed ad-hoc | Replaced by `WeeklySummary` model with `reportGenerated` flag and deterministic computation |
| Monthly report as single AI call | Replaced by sequential AI calls with weekly chunking (Section C.5) |

**If any earlier design document references the above items, this document takes precedence.**