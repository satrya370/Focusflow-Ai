# FocusFlow AI — Database Design (PostgreSQL + Prisma)

> Last updated: 2026-05-22
> Changes: Added AI Memory system (TaskEmbedding, SubtaskTemplate), Report Hierarchy (DailySummary, WeeklySummary, UserBehaviorProfile), Reflective Question system (QuestionTemplate, GeneratedQuestion), and Phase 2 Subtask Pattern Analysis (SubtaskPatternSummary).

---

## 1. Database Design Principles

1. **Store everything needed for pattern analysis** — the database must support answering all pattern questions in section 3.
2. **Log events, don't mutate history** — use `TaskEvent` records to track task state changes. Never overwrite the previous state.
3. **Deterministic queries first, AI second** — compute metrics with SQL/Prisma before sending to AI.
4. **Soft deletes preferred** — use `deletedAt` timestamps rather than hard deletes where possible.
5. **Timestamps everywhere** — every record has `createdAt` and `updatedAt`.
6. **One JSON field per table maximum** — only use JSON fields for flexible metadata, not for core fields.
7. **Idempotent scheduler writes** — use `upsert` or unique constraints to prevent duplicate runs.
8. **Precomputed summaries for reporting** — DailySummary and WeeklySummary are computed by cron, not on-demand, to reduce AI processing cost.

---

## 2. Entity Relationship Overview

```
User
  ├─ TelegramAccount (1:1)
  ├─ Task (1:many)
  │   ├─ Subtask (1:many)
  │   │   └─ TaskEmbedding (1:1, for AI memory)
  │   ├─ TaskEvent (1:many)
  │   ├─ TaskRating (1:many)
  │   ├─ FocusSession (1:many)
  │   └─ Reminder (1:many)
  ├─ Journal (1:many)
  │   └─ BlockerLog (1:many)
  ├─ Habit (1:many)
  │   └─ HabitLog (1:many)
  ├─ DailySummary (1:many) ───────────────┐
  ├─ WeeklySummary (1:many) ───────────────┤─ Report Hierarchy
  ├─ UserBehaviorProfile (1:1) ───────────┤
  ├─ TaskEmbedding (1:many) ───────────────┤─ AI Memory
  ├─ SubtaskTemplate (1:many) ──────────────┤
  ├─ GeneratedQuestion (1:many) ─────────────┘
  ├─ AiInsight (1:many)
  ├─ BlockerLog (1:many)
  └─ QuestionTemplate (1:many) ← seed data, no user FK
```

---

## 3. Pattern Support: Required Query Capability

The schema must support answering these questions:

| Question | How It's Answered |
|---|---|
| What time window produces high-quality focus? | `FocusSession.startedAt` + `TaskRating.rating` + `TaskEvent.eventType` |
| What time window often produces failed tasks? | `TaskEvent.createdAt` + `eventType=failed` |
| Which categories often remain incomplete? | `Task.category` + `TaskEvent.eventType` |
| Which tasks are rated below 5/10? | `TaskRating.rating < 5` grouped by taskId |
| What blockers appear most often? | `BlockerLog.type` + `createdAt` grouped by type |
| What patterns cause overfocus? | `FocusSession.actualMinutes` vs `plannedMinutes` + session count |
| What habits correlate with better completion? | `HabitLog` vs `TaskEvent.eventType` on same days |
| What are similar tasks for RAG context? | `TaskEmbedding.embedding` (cosine similarity via JSONB) |
| Which subtask patterns have highest success rate? | `SubtaskTemplate.successRate` (learned from history) |

---

## 4. Report Memory Hierarchy

Reports are generated through a precomputed pyramid:

```
Monthly Report
  └─ Aggregated from 4 WeeklySummary records
       └─ Each WeeklySummary aggregated from 7 DailySummary records
            └─ Each DailySummary computed nightly from raw data
                 (Tasks, FocusSessions, Journals, HabitLogs, BlockerLogs)

Token budget: ~15,000 tokens for full monthly report (well under 200K context window)
```

This replaces computing from raw data on every report request.

---

## 5. Table Definitions

### 5.1. User

Stores the user account.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `email` | `VARCHAR(255)` | Unique, nullable for MVP |
| `name` | `VARCHAR(100)` | Display name |
| `api_key` | `VARCHAR(64)` | Unique, used for API auth |
| `timezone` | `VARCHAR(50)` | e.g., "America/New_York" |
| `created_at` | `TIMESTAMPTZ` | Auto-set |
| `updated_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `email` (unique), `api_key` (unique)

---

### 5.2. TelegramAccount

Links a Telegram account to a user.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User, unique |
| `chat_id` | `VARCHAR(20)` | Telegram chat ID, unique |
| `username` | `VARCHAR(255)` | Telegram username |
| `is_active` | `BOOLEAN` | Default true |
| `connected_at` | `TIMESTAMPTZ` | When connected |
| `disconnected_at` | `TIMESTAMPTZ` | Nullable |

**Indexes:** `chat_id` (unique), `user_id` (unique)

---

### 5.3. Task

A single task or project. Extended with week/month identifiers for report hierarchy.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `title` | `VARCHAR(300)` | Required |
| `description` | `TEXT` | Optional |
| `status` | `ENUM` | pending, in_progress, done, skipped, failed, stuck |
| `category` | `VARCHAR(50)` | Set by AI classification or user |
| `planned_minutes` | `INT` | Optional |
| `week_number` | `INT` | ISO week number (1-53), set on create |
| `month_number` | `INT` | Month number (1-12), set on create |
| `year` | `INT` | Year, set on create |
| `tags` | `TEXT[]` | For similarity matching (e.g., ["react", "api"]) |
| `deleted_at` | `TIMESTAMPTZ` | Soft delete |
| `created_at` | `TIMESTAMPTZ` | Auto-set |
| `updated_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `user_id`, `status`, `category`, `created_at`, `(user_id, week_number)`, `(user_id, month_number)`
**Enum:** `task_status` = `pending | in_progress | done | skipped | failed | stuck`

---

### 5.4. Subtask

A single step within a task. Created by AI breakdown or manually.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `task_id` | `UUID` | Foreign key → Task |
| `title` | `VARCHAR(200)` | Required |
| `status` | `ENUM` | Same as Task status |
| `estimated_minutes` | `INT` | AI-provided or user-set |
| `position` | `INT` | Order within task (0-indexed) |
| `created_at` | `TIMESTAMPTZ` | Auto-set |
| `updated_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `task_id`, `status`, `position`

---

### 5.5. TaskEvent

Immutable log of task/subtask state changes. Append-only.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `task_id` | `UUID` | Foreign key → Task (nullable for subtask-only events) |
| `subtask_id` | `UUID` | Foreign key → Subtask (nullable) |
| `event_type` | `ENUM` | See enum below |
| `note` | `TEXT` | Optional user note |
| `metadata` | `JSONB` | Extra context (e.g., previousStatus) |
| `created_at` | `TIMESTAMPTZ` | Timestamp of the event |

**Indexes:** `user_id`, `task_id`, `subtask_id`, `event_type`, `created_at`
**Composite index:** `(user_id, created_at)` for time-window queries
**Enum:** `task_event_type` = `created | status_changed | rescheduled | skipped | failed | stuck | resumed`

---

### 5.6. FocusSession

A Pomodoro or focus session.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `task_id` | `UUID` | Foreign key → Task (optional) |
| `planned_minutes` | `INT` | Set when session starts |
| `actual_minutes` | `INT` | Set when session completes |
| `started_at` | `TIMESTAMPTZ` | When session began |
| `completed_at` | `TIMESTAMPTZ` | Nullable until complete |
| `cancelled_at` | `TIMESTAMPTZ` | Nullable if cancelled |
| `status` | `ENUM` | active, completed, cancelled |
| `is_overfocus` | `BOOLEAN` | Deterministic flag (from completion logic) |
| `overfocus_reasons` | `JSONB` | Array of reason strings |
| `rating` | `INT` | Post-session rating 1-10 |
| `note` | `VARCHAR(500)` | Optional note |
| `created_at` | `TIMESTAMPTZ` | Auto-set |
| `updated_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `user_id`, `task_id`, `status`, `started_at`
**Composite index:** `(user_id, started_at)` for time-window analysis

---

### 5.7. TaskRating

Rating given by the user to a task or subtask after completion.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `task_id` | `UUID` | Foreign key → Task |
| `subtask_id` | `UUID` | Foreign key → Subtask (nullable) |
| `rating` | `INT` | 1–10 |
| `note` | `VARCHAR(500)` | Optional note |
| `created_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `task_id`, `subtask_id`, `rating`, `(user_id, created_at)`
**Note:** Used to identify worst tasks (rating < 5) for reflective question generation.

---

### 5.8. Journal

A journal or check-in entry submitted by the user.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `content` | `TEXT` | Journal text, max 3000 |
| `mood` | `ENUM` | positive, neutral, mixed (nullable) |
| `tags` | `TEXT[]` | Array of string tags |
| `reviewed_at` | `TIMESTAMPTZ` | When AI review completed |
| `created_at` | `TIMESTAMPTZ` | Auto-set |
| `updated_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `user_id`, `created_at`

---

### 5.9. BlockerLog

A blocker identified by AI from journal review or Telegram message.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `type` | `ENUM` | Blocker type |
| `description` | `VARCHAR(200)` | AI-generated description |
| `severity` | `ENUM` | minor, moderate, significant |
| `source` | `ENUM` | journal, telegram, task_event |
| `source_id` | `UUID` | journal_id or message_id |
| `created_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `user_id`, `type`, `source`, `created_at`
**Composite index:** `(user_id, type, created_at)` for frequency analysis
**Enum:** `blocker_type` = `distraction | procrastination | fatigue | perfectionism | unclear_goal | external_interrupt | overwhelm | other`
**Enum:** `blocker_severity` = `minor | moderate | significant`
**Enum:** `blocker_source` = `journal | telegram | task_event`

---

### 5.10. Habit

A trackable habit.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `name` | `VARCHAR(100)` | e.g., "Morning planning" |
| `frequency` | `ENUM` | daily, weekly |
| `target_days` | `TEXT[]` | e.g., ["monday","tuesday",...] |
| `is_active` | `BOOLEAN` | Default true |
| `created_at` | `TIMESTAMPTZ` | Auto-set |
| `updated_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `user_id`, `is_active`

---

### 5.11. HabitLog

A single completion of a habit on a specific date.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `habit_id` | `UUID` | Foreign key → Habit |
| `user_id` | `UUID` | Foreign key → User |
| `completed_at` | `DATE` | The date the habit was completed |
| `created_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `habit_id`, `(habit_id, completed_at)` unique constraint to prevent duplicate logs

---

### 5.12. Reminder

A scheduled reminder to the user via Telegram.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `task_id` | `UUID` | Foreign key → Task (optional) |
| `message` | `VARCHAR(500)` | Reminder message text |
| `remind_at` | `TIMESTAMPTZ` | When to send |
| `is_recurring` | `BOOLEAN` | Default false |
| `recurring_pattern` | `ENUM` | daily, weekly (nullable) |
| `is_active` | `BOOLEAN` | Can be toggled off |
| `sent` | `BOOLEAN` | Default false — prevents duplicate sends |
| `sent_at` | `TIMESTAMPTZ` | When actually sent |
| `created_at` | `TIMESTAMPTZ` | Auto-set |
| `updated_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `user_id`, `is_active`, `sent`, `remind_at`
**Composite index:** `(is_active, sent, remind_at)` for due-reminder query

---

### 5.13. AiInsight

A generated AI insight (daily or weekly). Extended with week/month identifiers.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `type` | `ENUM` | daily, weekly, monthly |
| `date` | `DATE` | The date (for daily) or week start (for weekly) |
| `week_number` | `INT` | ISO week number (for weekly/monthly) |
| `month_number` | `INT` | Month number (for monthly) |
| `year` | `INT` | Year |
| `summary` | `TEXT` | AI-generated summary |
| `wins` | `TEXT[]` | Array of win strings |
| `patterns` | `JSONB` | Array of { observation, suggestion } objects |
| `tomorrow_suggestion` | `TEXT` | (daily only) |
| `week_summary` | `TEXT` | (weekly only) |
| `habit_insights` | `JSONB` | Array of { habitName, insight } (weekly) |
| `next_week_suggestion` | `TEXT` | (weekly only) |
| `metrics` | `JSONB` | The raw deterministic metrics sent to AI |
| `created_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `user_id`, `type`, `date`, `(user_id, week_number)`, `(user_id, month_number)`
**Unique constraint:** `(user_id, type, date)` — ensures one insight per day/week

---

### 5.14. SchedulerRun

Logs each scheduler job execution for idempotency and monitoring.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `job_name` | `VARCHAR(100)` | e.g., "nightly_insight", "reminder_check" |
| `status` | `ENUM` | running, completed, failed |
| `started_at` | `TIMESTAMPTZ` | When job started |
| `completed_at` | `TIMESTAMPTZ` | Nullable until done |
| `users_processed` | `INT` | Number of users processed |
| `errors` | `JSONB` | Array of error strings |
| `created_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `job_name`, `status`, `started_at`

---

### 5.15. DailySummary (NEW — AI Memory: Report Layer)

Precomputed daily aggregates for weekly and monthly report generation.

**Computed by:** Nightly cron (11 PM)
**Used by:** WeeklySummary aggregation, Report generation

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `date` | `DATE` | The date being summarized (unique with user_id) |

**Task metrics** |
| `tasks_created` | `INT` | Default 0 |
| `tasks_completed` | `INT` | Default 0 |
| `tasks_failed` | `INT` | Default 0 |
| `tasks_skipped` | `INT` | Default 0 |
| `completion_rate` | `FLOAT` | Computed: completed / total |
| `avg_task_rating` | `FLOAT` | From TaskRating, nullable |

**Subtask metrics** |
| `subtasks_created` | `INT` | Default 0 |
| `subtasks_done` | `INT` | Default 0 |
| `subtasks_done_ratio` | `FLOAT` | Done / created |

**Focus metrics** |
| `sessions_started` | `INT` | Default 0 |
| `sessions_done` | `INT` | Default 0 |
| `sessions_cancelled` | `INT` | Default 0 |
| `total_focus_minutes` | `INT` | Default 0 |
| `overfocus_count` | `INT` | Default 0 |

**Journal metrics** |
| `journal_written` | `BOOLEAN` | Default false |
| `journal_mood` | `VARCHAR(20)` | positive, neutral, mixed |
| `blocker_count` | `INT` | Default 0 |

**Habit metrics** |
| `habits_targeted` | `INT` | Default 0 |
| `habits_done` | `INT` | Default 0 |

**Standout events** |
| `standout_positive` | `JSONB` | Array of strings |
| `standout_negative` | `JSONB` | Array of strings |
| `ai_reflection` | `TEXT` | 2-3 sentence AI reflection note |

**Metadata** |
| `generated_at` | `TIMESTAMPTZ` | When this summary was computed |

**Indexes:** `@@unique([user_id, date])`, `@@index([user_id, date])`
**Note:** This table replaces on-demand raw data queries for report generation. Reduces AI token cost significantly.

---

### 5.16. WeeklySummary (NEW — AI Memory: Report Layer)

Precomputed weekly aggregates, built from DailySummary records.

**Computed by:** Weekly cron (Monday 6 AM)
**Used by:** Monthly report generation, weekly insight

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `week_number` | `INT` | ISO week (1-53) |
| `year` | `INT` | Year |
| `week_start_date` | `DATE` | Monday of the week |
| `week_end_date` | `DATE` | Sunday of the week |

**Task aggregates** |
| `tasks_created` | `INT` | Default 0 |
| `tasks_completed` | `INT` | Default 0 |
| `completion_rate` | `FLOAT` | Computed |
| `avg_task_rating` | `FLOAT` | Nullable |
| `bad_task_count` | `INT` | Tasks with rating < 5 |

**Focus aggregates** |
| `total_focus_minutes` | `INT` | Default 0 |
| `sessions_done` | `INT` | Default 0 |
| `overfocus_count` | `INT` | Default 0 |
| `avg_session_rating` | `FLOAT` | Nullable |

**Journal** |
| `journals_written` | `INT` | Default 0 |
| `dominant_mood` | `VARCHAR(20)` | Most frequent mood |
| `blocker_count` | `INT` | Default 0 |

**Habit** |
| `habit_completion_rate` | `FLOAT` | Default 0 |

**JSON flexible fields** |
| `completion_trend` | `JSONB` | Per-day completion rates |
| `top_blockers` | `JSONB` | `[{type, count}]` |
| `best_window` | `JSONB` | `{label, sessions_count, avg_rating, completion_rate}` |
| `worst_window` | `JSONB` | Same structure |
| `vs_previous_week` | `JSONB` | Change metrics vs last week |
| `ai_highlights` | `JSONB` | AI-generated highlights array |

**Report flag** |
| `report_generated` | `BOOLEAN` | Whether weekly report was sent |
| `generated_at` | `TIMESTAMPTZ` | When computed |

**Indexes:** `@@unique([user_id, week_number, year])`, `@@index([user_id, week_start_date])`

---

### 5.17. UserBehaviorProfile (NEW — AI Memory: Behavior)

Computed behavior patterns for reflective question generation.

**Updated by:** Nightly cron + after reflective question generation

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User, unique |

**Focus patterns** |
| `best_focus_window` | `VARCHAR(30)` | morning, afternoon, evening, night |
| `worst_failure_window` | `VARCHAR(30)` | Time window with most failures |
| `avg_completion_rate` | `FLOAT` | 30-day rolling average |
| `overfocus_tendency` | `INT` | Score 0-10, computed from frequency |

**Recent history (last 7 days)** |
| `recent_bad_tasks` | `JSONB` | `[{taskId, rating, note, date}]` |
| `recent_overfocus` | `INT` | Count of overfocus incidents |
| `recent_blockers` | `JSONB` | `[{type, count}]` |
| `recent_missed_habits` | `INT` | Count |

**Aggregate behavior** |
| `dominant_blocker` | `VARCHAR(30)` | Most frequent blocker type |
| `dominant_focus_issue` | `VARCHAR(30)` | overfocus, underfocus, distraction |
| `journal_mood_trend` | `JSONB` | Last 7 mood values |
| `habit_completion_trend` | `JSONB` | Last 7 daily rates |

**Timestamp** |
| `last_updated` | `TIMESTAMPTZ` | Last computed |

**Indexes:** `@@map("user_behavior_profiles")` — unique on user_id

---

### 5.18. TaskEmbedding (NEW — AI Memory: Vector Store)

Stores embedding vectors for semantic similarity search in RAG.

**Why JSONB instead of pgvector:** No extension needed. Cosine similarity computed in-app. User task count < 1000 makes in-app computation fast enough.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `task_id` | `UUID` | Foreign key → Task, unique |
| `user_id` | `UUID` | Foreign key → User |

**Vector data** |
| `embedding` | `JSONB` | Raw embedding array, e.g. `[0.023, -0.089, ...]` |
| `dimension` | `INT` | Embedding dimension (default 1024) |
| `normalized_embedding` | `JSONB` | L2-normalized for fast cosine sim |

**Cache** |
| `input_hash` | `VARCHAR(64)` | SHA256 of normalized input (for cache check) |
| `similar_task_ids` | `TEXT[]` | Pre-computed top-5 most similar task IDs |
| `similarity_scores` | `JSONB` | Scores matching similar_task_ids order |

**Timestamp** |
| `created_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `@@index([user_id])`, `@@index([input_hash])`

---

### 5.19. SubtaskTemplate (NEW — AI Memory: Learned Patterns)

Learned subtask patterns from completed tasks, used for context-aware breakdown.

**Updated by:** Nightly learning job (after task completion analysis)

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `category` | `VARCHAR(50)` | e.g., coding, design, planning (nullable) |
| `pattern_text` | `VARCHAR(200)` | The subtask text pattern |
| `embedding` | `JSONB` | Vector for semantic similarity |
| `normalized_embedding` | `JSONB` | L2-normalized |
| `dimension` | `INT` | Default 1024 |
| `estimated_minutes` | `INT` | Default 5 |
| `use_count` | `INT` | How many times this pattern was used |
| `success_count` | `INT` | Times this pattern resulted in completed subtask |
| `failure_count` | `INT` | Times subtask was skipped/failed |
| `success_rate` | `FLOAT` | Computed: success_count / use_count |
| `last_used_at` | `TIMESTAMPTZ` | Nullable |
| `created_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `@@index([user_id, category])`

---

### 5.20. QuestionTemplate (NEW — AI Memory: Reflective Questions)

Seed data for reflective question generation. Defines base prompts per trigger type.

**Not user-specific** — same templates across all users.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `trigger` | `VARCHAR(50)` | bad_task, overfocus, journal_blocker, missed_habit, low_completion_day |
| `context_type` | `VARCHAR(30)` | task, focus, journal, habit |
| `base_prompt` | `TEXT` | Base prompt template for AI |
| `weight` | `INT` | Priority/weight (higher = more likely to be used) |
| `is_active` | `BOOLEAN` | Default true — can be toggled |
| `created_at` | `TIMESTAMPTZ` | Auto-set |

**Example seed data:**
```
trigger: "bad_task", weight: 10, base_prompt: "Based on the task '{taskTitle}' rated {rating}/10 with note: '{note}', generate a gentle reflective question about what made this task difficult..."
trigger: "overfocus", weight: 8, base_prompt: "User overfocused on task '{taskTitle}' for {actualMinutes} minutes (planned: {plannedMinutes}). Generate a question about what a shorter version would look like..."
```

**Indexes:** `@@index([trigger, is_active])`

---

### 5.21. GeneratedQuestion (NEW — AI Memory: Question History)

Stores AI-generated reflective questions sent to user.

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key → User |
| `question` | `TEXT` | The generated question |
| `trigger_type` | `VARCHAR(50)` | What triggered this (bad_task, overfocus, etc.) |
| `behavior_context` | `JSONB` | Full context that triggered the question |
| `task_id` | `UUID` | Related task if applicable |
| `sent_via` | `VARCHAR(20)` | telegram or in_app |
| `sent_at` | `TIMESTAMPTZ` | Nullable |
| `was_answered` | `BOOLEAN` | Did user respond to this question |
| `answered_at` | `TIMESTAMPTZ` | Nullable |
| `created_at` | `TIMESTAMPTZ` | Auto-set |

**Indexes:** `@@index([user_id, created_at])`, `@@index([user_id, sent_via])`

---

## 6. Important Indexes Summary

| Table | Index | Purpose |
|---|---|---|
| TaskEvent | `(user_id, created_at)` | Time-window pattern queries |
| TaskEvent | `(user_id, event_type)` | Failed task analysis |
| FocusSession | `(user_id, started_at)` | Focus window analysis |
| FocusSession | `(user_id, status, started_at)` | Active session lookup |
| BlockerLog | `(user_id, type, created_at)` | Blocker frequency analysis |
| Reminder | `(is_active, sent, remind_at)` | Due reminder check |
| AiInsight | `(user_id, type, date)` unique | One insight per day/week |
| HabitLog | `(habit_id, completed_at)` unique | Prevent duplicate logs |
| TaskEvent | `(task_id, event_type)` | Subtask completion rate |
| DailySummary | `(user_id, date)` unique | Daily summary per user per day |
| WeeklySummary | `(user_id, week_number, year)` unique | Weekly summary per user per week |
| UserBehaviorProfile | `user_id` unique | One profile per user |
| TaskEmbedding | `user_id`, `input_hash` | Vector search + cache lookup |

---

## 7. Enum Definitions

```prisma
enum TaskStatus {
  pending
  in_progress
  done
  skipped
  failed
  stuck
}

enum TaskEventType {
  created
  status_changed
  rescheduled
  skipped
  failed
  stuck
  resumed
}

enum FocusSessionStatus {
  active
  completed
  cancelled
}

enum BlockerType {
  distraction
  procrastination
  fatigue
  perfectionism
  unclear_goal
  external_interrupt
  overwhelm
  other
}

enum BlockerSeverity {
  minor
  moderate
  significant
}

enum BlockerSource {
  journal
  telegram
  task_event
}

enum JournalMood {
  positive
  neutral
  mixed
}

enum HabitFrequency {
  daily
  weekly
}

enum InsightType {
  daily
  weekly
  monthly
}

enum SchedulerJobName {
  nightly_insight
  nightly_summary    // NEW: Compute DailySummary
  weekly_summary     // NEW: Compute WeeklySummary
  learn_subtask_patterns  // NEW: Update SubtaskTemplate
  update_behavior_profile // NEW: Update UserBehaviorProfile
  generate_reflexive_questions // NEW: Generate questions
  reminder_check
}

enum SchedulerRunStatus {
  running
  completed
  failed
}

enum QuestionTrigger {
  bad_task          // Task rated < 5
  overfocus         // Overfocus detected
  journal_blocker    // Journal review found blockers
  missed_habit      // Habit not completed
  low_completion_day // Completion rate below threshold
  high_distraction_day // BlockerLog distraction > threshold
  improving_trend   // Week-over-week improvement
  declining_trend   // Week-over-week decline
}

enum QuestionContextType {
  task
  focus
  journal
  habit
}

enum QuestionSentVia {
  telegram
  in_app
}
```

---

## 8. JSON Field Usage

| Field | Type | Stored Data |
|---|---|---|
| `TaskEvent.metadata` | `JSONB` | `{ "previousStatus": "pending", "newStatus": "in_progress" }` |
| `FocusSession.overfocus_reasons` | `JSONB` | `["DURATION_OVERRUN", "LONG_SESSION"]` |
| `AiInsight.patterns` | `JSONB` | `[{ "observation": "...", "suggestion": "..." }]` |
| `AiInsight.habit_insights` | `JSONB` | `[{ "habitName": "...", "insight": "..." }]` |
| `AiInsight.metrics` | `JSONB` | The raw deterministic input metrics |
| `SchedulerRun.errors` | `JSONB` | `["User 123 failed: timeout", "User 456: no data"]` |
| `DailySummary.standout_positive` | `JSONB` | `["Completed 3 tasks before noon"]` |
| `DailySummary.standout_negative` | `JSONB` | `["Overfocus on API debugging for 90 min"]` |
| `WeeklySummary.completion_trend` | `JSONB` | `[{day: "Mon", rate: 0.75}, ...]` |
| `WeeklySummary.best_window` | `JSONB` | `{label: "morning", sessions_count: 8, avg_rating: 8.2}` |
| `UserBehaviorProfile.recent_bad_tasks` | `JSONB` | `[{taskId: "...", rating: 3, note: "...", date: "..."}]` |
| `UserBehaviorProfile.recent_blockers` | `JSONB` | `[{type: "distraction", count: 5}]` |
| `TaskEmbedding.embedding` | `JSONB` | `[0.023, -0.089, ...]` (1024-dim vector) |
| `TaskEmbedding.similarity_scores` | `JSONB` | `[0.91, 0.87, 0.34, ...]` (top-5 scores) |
| `SubtaskTemplate.embedding` | `JSONB` | `[...]` (1024-dim vector) |
| `GeneratedQuestion.behavior_context` | `JSONB` | Full context object for reproducibility |
| `UserBehaviorProfile.journal_mood_trend` | `JSONB` | `["neutral", "positive", "mixed", ...]` (last 7) |

---

## 9. Data Retention Considerations

| Data Type | Retention | Reason |
|---|---|---|
| TaskEvent | Forever | Historical pattern analysis |
| FocusSession | Forever | Focus pattern analysis |
| BlockerLog | Forever | Blocker frequency trends |
| Journal | Forever | User owns their journal |
| DailySummary | 90 days | Summary data, raw logs |
| WeeklySummary | 90 days | Summary data |
| AiInsight | 90 days | Summary data, raw logs |
| SchedulerRun | 30 days | Debug logs |
| Reminder (sent) | 30 days | After sent, keep for 30 days then delete |
| TaskEmbedding | Forever | RAG memory, grows with tasks |
| SubtaskTemplate | Forever | Learned patterns |
| GeneratedQuestion | 60 days | Question history |
| UserBehaviorProfile | Forever | Always current, small |

Implement with a periodic cleanup job.

---

## 10. Report Pipeline (Precomputed Summary Pyramid)

### Daily Cycle (11 PM)

```
For each active user:
  1. Query: Tasks, FocusSessions, Journals, HabitLogs for date D
  2. Compute: rates, ratings, blockers, standout events
  3. Store: DailySummary[userId, D]
  4. Invalidate: any higher-level summary affected
```

### Weekly Cycle (Monday 6 AM)

```
For each active user:
  1. Load: 7 DailySummary records (Mon-Sun)
  2. Aggregate: totals, trends, patterns
  3. AI call: generate aiHighlights
  4. Compute: vsPreviousWeek (change from last week)
  5. Store: WeeklySummary[userId, weekNumber]
  6. Mark: report_generated = false
```

### Monthly Cycle (1st day of month, 8 AM)

```
For the previous month:
  1. Load: 4 WeeklySummary records
  2. Sequential AI calls: one per week chunk (3,000 tokens each)
  3. Aggregate: month-level patterns
  4. Final AI call: generate monthly report (1,500 tokens prompt)
  5. Store: AiInsight(type=monthly)
  6. Send: Telegram summary to connected users
```

### Token Budget for Monthly Report

```
Context budget: ~20,000 tokens (10% buffer of 200K context window)

├── Monthly raw aggregates: 200 tokens
├── Week chunks (4 × 2,500): 10,000 tokens
│   (summary + key daily details per week)
├── Behavior snapshot: 500 tokens
├── Report prompt + schema: 1,500 tokens
├── Output generation: 800 tokens
└── Buffer: 500 tokens

Total: ~13,500 tokens ✓ (well under limit)
```

---

## 11. Cosine Similarity (In-App, No pgvector Extension)

Since we store embeddings as JSONB, cosine similarity is computed in JavaScript:

```javascript
// Normalize a vector (L2 norm)
const normalize = (vec) => {
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
  return norm > 0 ? vec.map(v => v / norm) : vec;
};

// Cosine similarity (after normalization: just dot product)
const cosineSim = (a, b) => {
  return a.reduce((sum, val, i) => sum + val * b[i], 0);
};

// For batch search: load all user embeddings, compute scores, sort
async function findSimilarTasks(userId, queryVec, topK = 5) {
  const embeddings = await TaskEmbedding.findAllByUser(userId);
  const normalizedQuery = normalize(queryVec);

  const scored = embeddings.map(e => ({
    taskId: e.taskId,
    score: cosineSim(normalizedQuery, e.normalizedEmbedding)
  }));

  return scored
    .filter(s => s.score > 0.85)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
```

**Performance note:** With < 1,000 tasks per user and in-app computation, this completes in < 50ms. No external vector database needed for MVP scale.

---

## 12. Prisma Schema Draft (Complete)

```prisma
// backend/prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── Enums ────────────────────────────────────────────────────────────────

enum TaskStatus {
  pending
  in_progress
  done
  skipped
  failed
  stuck
}

enum TaskEventType {
  created
  status_changed
  rescheduled
  skipped
  failed
  stuck
  resumed
}

enum FocusSessionStatus {
  active
  completed
  cancelled
}

enum BlockerType {
  distraction
  procrastination
  fatigue
  perfectionism
  unclear_goal
  external_interrupt
  overwhelm
  other
}

enum BlockerSeverity {
  minor
  moderate
  significant
}

enum BlockerSource {
  journal
  telegram
  task_event
}

enum JournalMood {
  positive
  neutral
  mixed
}

enum HabitFrequency {
  daily
  weekly
}

enum InsightType {
  daily
  weekly
  monthly
}

enum SchedulerJobName {
  nightly_insight
  nightly_summary
  weekly_summary
  learn_subtask_patterns
  update_behavior_profile
  generate_reflexive_questions
  reminder_check
}

enum SchedulerRunStatus {
  running
  completed
  failed
}

enum QuestionTrigger {
  bad_task
  overfocus
  journal_blocker
  missed_habit
  low_completion_day
  high_distraction_day
  improving_trend
  declining_trend
}

enum QuestionContextType {
  task
  focus
  journal
  habit
}

enum QuestionSentVia {
  telegram
  in_app
}

// ─── Models ───────────────────────────────────────────────────────────────

model User {
  id        String   @id @default(uuid())
  email     String?  @unique
  name      String   @db.VarChar(100)
  apiKey    String   @unique @map("api_key") @db.VarChar(64)
  timezone  String   @default("UTC") @db.VarChar(50)
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  telegramAccount      TelegramAccount?
  tasks                Task[]
  journals             Journal[]
  habits               Habit[]
  aiInsights           AiInsight[]
  blockerLogs          BlockerLog[]
  focusSessions       FocusSession[]
  taskEvents           TaskEvent[]
  taskRatings          TaskRating[]
  habitLogs            HabitLog[]
  reminders            Reminder[]
  dailySummaries        DailySummary[]
  weeklySummaries        WeeklySummary[]
  behaviorProfile       UserBehaviorProfile?
  taskEmbeddings        TaskEmbedding[]
  subtaskTemplates      SubtaskTemplate[]
  generatedQuestions    GeneratedQuestion[]
  questionTemplates      QuestionTemplate[]

  @@map("users")
}

model TelegramAccount {
  id              String    @id @default(uuid())
  userId          String    @unique @map("user_id")
  chatId          String    @unique @map("chat_id") @db.VarChar(20)
  username        String?   @db.VarChar(255)
  isActive        Boolean   @default(true) @map("is_active")
  connectedAt     DateTime  @default(now()) @map("connected_at")
  disconnectedAt  DateTime? @map("disconnected_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("telegram_accounts")
}

model Task {
  id              String     @id @default(uuid())
  userId          String     @map("user_id")
  title           String     @db.VarChar(300)
  description     String?    @db.Text
  status          TaskStatus @default(pending)
  category        String?    @db.VarChar(50)
  plannedMinutes  Int?       @map("planned_minutes")
  weekNumber      Int?       @map("week_number")
  monthNumber     Int?       @map("month_number")
  year            Int?       @map("year")
  tags            String[]   @default([]) @map("tags")
  deletedAt       DateTime?  @map("deleted_at")
  createdAt       DateTime   @default(now()) @map("created_at")
  updatedAt       DateTime   @updatedAt @map("updated_at")

  user          User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  subtasks      Subtask[]
  events        TaskEvent[]
  ratings       TaskRating[]
  focusSessions FocusSession[]
  reminders     Reminder[]
  embedding     TaskEmbedding?

  @@index([userId])
  @@index([status])
  @@index([category])
  @@index([createdAt])
  @@index([userId, weekNumber])
  @@index([userId, monthNumber])
  @@map("tasks")
}

model Subtask {
  id               String     @id @default(uuid())
  taskId           String     @map("task_id")
  title            String     @db.VarChar(200)
  status           TaskStatus @default(pending)
  estimatedMinutes Int?       @map("estimated_minutes")
  position         Int        @default(0)
  createdAt        DateTime   @default(now()) @map("created_at")
  updatedAt        DateTime   @updatedAt @map("updated_at")

  task    Task        @relation(fields: [taskId], references: [id], onDelete: Cascade)
  events  TaskEvent[]
  ratings TaskRating[]

  @@index([taskId])
  @@index([status])
  @@map("subtasks")
}

model TaskEvent {
  id         String         @id @default(uuid())
  userId     String         @map("user_id")
  taskId     String?        @map("task_id")
  subtaskId  String?        @map("subtask_id")
  eventType  TaskEventType  @map("event_type")
  note       String?        @db.Text
  metadata   Json?          @map("metadata") @db.JsonB
  createdAt  DateTime       @default(now()) @map("created_at")

  user    User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  task    Task?    @relation(fields: [taskId], references: [id], onDelete: SetNull)
  subtask Subtask? @relation(fields: [subtaskId], references: [id], onDelete: SetNull)

  @@index([userId])
  @@index([taskId])
  @@index([subtaskId])
  @@index([eventType])
  @@index([userId, createdAt])
  @@map("task_events")
}

model FocusSession {
  id               String              @id @default(uuid())
  userId           String              @map("user_id")
  taskId           String?             @map("task_id")
  plannedMinutes   Int                 @map("planned_minutes")
  actualMinutes    Int?                @map("actual_minutes")
  startedAt        DateTime            @map("started_at")
  completedAt      DateTime?          @map("completed_at")
  cancelledAt      DateTime?          @map("cancelled_at")
  status           FocusSessionStatus  @default(active)
  isOverfocus      Boolean             @default(false) @map("is_overfocus")
  overfocusReasons Json?              @map("overfocus_reasons") @db.JsonB
  rating           Int?
  note             String?            @map("note") @db.VarChar(500)
  createdAt        DateTime            @default(now()) @map("created_at")
  updatedAt        DateTime            @updatedAt @map("updated_at")

  user User  @relation(fields: [userId], references: [id], onDelete: Cascade)
  task Task? @relation(fields: [taskId], references: [id], onDelete: SetNull)

  @@index([userId])
  @@index([taskId])
  @@index([status])
  @@index([userId, startedAt])
  @@map("focus_sessions")
}

model TaskRating {
  id        String   @id @default(uuid())
  userId    String   @map("user_id")
  taskId    String   @map("task_id")
  subtaskId String?  @map("subtask_id")
  rating    Int
  note      String?  @db.VarChar(500)
  createdAt DateTime @default(now()) @map("created_at")

  user    User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  task    Task    @relation(fields: [taskId], references: [id], onDelete: Cascade)
  subtask Subtask? @relation(fields: [subtaskId], references: [id], onDelete: SetNull)

  @@index([taskId])
  @@index([subtaskId])
  @@index([rating])
  @@index([userId, createdAt])
  @@map("task_ratings")
}

model Journal {
  id         String       @id @default(uuid())
  userId     String       @map("user_id")
  content    String       @db.Text
  mood       JournalMood?
  tags       String[]     @default([])
  reviewedAt DateTime?    @map("reviewed_at")
  createdAt  DateTime     @default(now()) @map("created_at")
  updatedAt  DateTime     @updatedAt @map("updated_at")

  user        User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  blockerLogs BlockerLog[]

  @@index([userId])
  @@index([createdAt])
  @@map("journals")
}

model BlockerLog {
  id          String          @id @default(uuid())
  userId      String          @map("user_id")
  type        BlockerType
  description String          @db.VarChar(200)
  severity    BlockerSeverity
  source      BlockerSource
  sourceId    String?         @map("source_id")
  createdAt   DateTime        @default(now()) @map("created_at")

  user    User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  journal Journal? @relation(fields: [sourceId], references: [id], onDelete: SetNull)

  @@index([userId])
  @@index([type])
  @@index([source])
  @@index([userId, type, createdAt])
  @@map("blocker_logs")
}

model Habit {
  id         String         @id @default(uuid())
  userId     String         @map("user_id")
  name       String         @db.VarChar(100)
  frequency  HabitFrequency @default(daily)
  targetDays String[]       @default([]) @map("target_days")
  isActive   Boolean        @default(true) @map("is_active")
  createdAt  DateTime        @default(now()) @map("created_at")
  updatedAt  DateTime        @updatedAt @map("updated_at")

  user User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  logs HabitLog[]

  @@index([userId])
  @@index([isActive])
  @@map("habits")
}

model HabitLog {
  id          String   @id @default(uuid())
  habitId     String   @map("habit_id")
  userId      String   @map("user_id")
  completedAt DateTime @map("completed_at") @db.Date
  createdAt   DateTime @default(now()) @map("created_at")

  habit Habit @relation(fields: [habitId], references: [id], onDelete: Cascade)
  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([habitId, completedAt])
  @@index([habitId])
  @@map("habit_logs")
}

model Reminder {
  id               String        @id @default(uuid())
  userId           String        @map("user_id")
  taskId           String?       @map("task_id")
  message          String        @db.VarChar(500)
  remindAt         DateTime      @map("remind_at")
  isRecurring      Boolean       @default(false) @map("is_recurring")
  recurringPattern String?       @map("recurring_pattern")
  isActive         Boolean       @default(true) @map("is_active")
  sent             Boolean       @default(false)
  sentAt           DateTime?     @map("sent_at")
  createdAt        DateTime      @default(now()) @map("created_at")
  updatedAt        DateTime      @updatedAt @map("updated_at")

  user User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  task Task?  @relation(fields: [taskId], references: [id], onDelete: SetNull)

  @@index([userId])
  @@index([isActive])
  @@index([sent])
  @@index([isActive, sent, remindAt])
  @@map("reminders")
}

model AiInsight {
  id                 String      @id @default(uuid())
  userId             String      @map("user_id")
  type               InsightType
  date               DateTime    @db.Date
  weekNumber         Int?        @map("week_number")
  monthNumber        Int?        @map("month_number")
  year               Int?        @map("year")
  summary            String?     @db.Text
  wins               String[]    @default([]) @map("wins")
  patterns           Json?       @db.JsonB
  tomorrowSuggestion String?     @map("tomorrow_suggestion") @db.Text
  weekSummary        String?     @map("week_summary") @db.Text
  habitInsights      Json?       @map("habit_insights") @db.JsonB
  nextWeekSuggestion String?     @map("next_week_suggestion") @db.Text
  metrics            Json?       @db.JsonB
  createdAt          DateTime    @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, type, date])
  @@index([userId])
  @@index([type])
  @@index([userId, weekNumber])
  @@index([userId, monthNumber])
  @@map("ai_insights")
}

model SchedulerRun {
  id              String             @id @default(uuid())
  jobName         SchedulerJobName   @map("job_name")
  status          SchedulerRunStatus @default(running)
  startedAt       DateTime           @default(now()) @map("started_at")
  completedAt     DateTime?          @map("completed_at")
  usersProcessed  Int                @default(0) @map("users_processed")
  errors          Json?              @db.JsonB
  createdAt       DateTime           @default(now()) @map("created_at")

  @@index([jobName])
  @@index([status])
  @@index([startedAt])
  @@map("scheduler_runs")
}

// ─── NEW: AI Memory Models ────────────────────────────────────────────────

model DailySummary {
  id              String   @id @default(uuid())
  userId          String   @map("user_id")
  date            DateTime @db.Date

  tasksCreated    Int      @default(0) @map("tasks_created")
  tasksCompleted  Int      @default(0) @map("tasks_completed")
  tasksFailed     Int      @default(0) @map("tasks_failed")
  tasksSkipped    Int      @default(0) @map("tasks_skipped")
  completionRate  Float    @default(0) @map("completion_rate")
  avgTaskRating   Float?   @map("avg_task_rating")

  subtasksCreated Int      @default(0) @map("subtasks_created")
  subtasksDone    Int      @default(0) @map("subtasks_done")
  subtasksDoneRatio Float @default(0) @map("subtasks_done_ratio")

  sessionsStarted   Int      @default(0) @map("sessions_started")
  sessionsDone       Int      @default(0) @map("sessions_done")
  sessionsCancelled Int      @default(0) @map("sessions_cancelled")
  totalFocusMin     Int      @default(0) @map("total_focus_minutes")
  overfocusCount    Int      @default(0) @map("overfocus_count")

  journalWritten  Boolean @default(false) @map("journal_written")
  journalMood     String? @map("journal_mood")
  blockerCount   Int     @default(0) @map("blocker_count")

  habitsTargeted  Int      @default(0) @map("habits_targeted")
  habitsDone      Int      @default(0) @map("habits_done")

  standoutPositive Json?   @map("standout_positive") @db.JsonB
  standoutNegative Json?   @map("standout_negative") @db.JsonB
  aiReflection      String? @db.Text @map("ai_reflection")

  generatedAt     DateTime @default(now()) @map("generated_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, date])
  @@index([userId, date])
  @@map("daily_summaries")
}

model WeeklySummary {
  id              String   @id @default(uuid())
  userId          String   @map("user_id")

  weekNumber      Int      @map("week_number")
  year            Int      @map("year")
  weekStartDate   DateTime @db.Date @map("week_start_date")
  weekEndDate     DateTime @db.Date @map("week_end_date")

  tasksCreated    Int      @default(0) @map("tasks_created")
  tasksCompleted  Int      @default(0) @map("tasks_completed")
  completionRate  Float    @default(0) @map("completion_rate")
  avgTaskRating   Float?   @map("avg_task_rating")
  badTaskCount    Int      @default(0) @map("bad_task_count")

  totalFocusMin   Int      @default(0) @map("total_focus_minutes")
  sessionsDone    Int      @default(0) @map("sessions_done")
  overfocusCount  Int      @default(0) @map("overfocus_count")
  avgSessionRating Float?  @map("avg_session_rating")

  journalsWritten Int      @default(0) @map("journals_written")
  dominantMood    String?  @map("dominant_mood")
  blockerCount    Int      @default(0) @map("blocker_count")

  habitCompletionRate Float @default(0) @map("habit_completion_rate")

  completionTrend  Json?    @map("completion_trend") @db.JsonB
  topBlockers      Json?    @map("top_blockers") @db.JsonB
  bestWindow      Json?    @map("best_window") @db.JsonB
  worstWindow     Json?    @map("worst_window") @db.JsonB
  vsPreviousWeek  Json?    @map("vs_previous_week") @db.JsonB
  aiHighlights    Json?    @map("ai_highlights") @db.JsonB

  reportGenerated Boolean  @default(false) @map("report_generated")
  generatedAt     DateTime @default(now()) @map("generated_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, weekNumber, year])
  @@index([userId, weekStartDate])
  @@map("weekly_summaries")
}

model UserBehaviorProfile {
  id                    String   @id @default(uuid())
  userId                String   @unique @map("user_id")

  bestFocusWindow       String?  @map("best_focus_window") // morning | afternoon | evening | night
  worstFailureWindow   String?  @map("worst_failure_window")
  avgCompletionRate     Float    @default(0) @map("avg_completion_rate")
  overfocusTendency     Int      @default(0) @map("overfocus_tendency") // 0-10

  recentBadTasks        Json?    @map("recent_bad_tasks") @db.JsonB
  recentOverfocus       Int      @default(0) @map("recent_overfocus")
  recentBlockers        Json?    @map("recent_blockers") @db.JsonB
  recentMissedHabits    Int      @default(0) @map("recent_missed_habits")

  dominantBlocker       String?  @map("dominant_blocker")
  dominantFocusIssue     String?  @map("dominant_focus_issue")
  journalMoodTrend       Json?    @map("journal_mood_trend") @db.JsonB
  habitCompletionTrend   Json?    @map("habit_completion_trend") @db.JsonB

  lastUpdated          DateTime @default(now()) @map("last_updated")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("user_behavior_profiles")
}

model TaskEmbedding {
  id                 String   @id @default(uuid())
  taskId             String   @unique @map("task_id")
  userId             String   @map("user_id")

  embedding          Json     @map("embedding") @db.JsonB
  dimension          Int      @default(1024) @map("dimension")
  normalizedEmbedding Json    @map("normalized_embedding") @db.JsonB

  inputHash          String   @unique @map("input_hash")
  similarTaskIds    String[] @default([]) @map("similar_task_ids")
  similarityScores  Json?    @map("similarity_scores") @db.JsonB

  createdAt         DateTime @default(now()) @map("created_at")

  task Task @relation(fields: [taskId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([inputHash])
  @@map("task_embeddings")
}

model SubtaskTemplate {
  id                  String   @id @default(uuid())
  userId              String   @map("user_id")
  category            String?  @db.VarChar(50)
  patternText         String   @db.VarChar(200) @map("pattern_text")
  embedding           Json     @map("embedding") @db.JsonB
  normalizedEmbedding Json     @map("normalized_embedding") @db.JsonB
  dimension           Int      @default(1024) @map("dimension")
  estimatedMinutes   Int      @default(5) @map("estimated_minutes")
  useCount            Int      @default(0) @map("use_count")
  successCount        Int      @default(0) @map("success_count")
  failureCount        Int      @default(0) @map("failure_count")
  successRate         Float    @default(0.5) @map("success_rate")
  lastUsedAt          DateTime? @map("last_used_at")
  createdAt           DateTime  @default(now()) @map("created_at")

  @@index([userId, category])
  @@map("subtask_templates")
}

model QuestionTemplate {
  id          String   @id @default(uuid())
  trigger     String   @map("trigger") // bad_task | overfocus | journal_blocker | etc.
  contextType String   @map("context_type") // task | focus | journal | habit
  basePrompt  String   @db.Text @map("base_prompt")
  weight      Int      @default(1) @map("weight")
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at")

  @@index([trigger, isActive])
  @@map("question_templates")
}

model GeneratedQuestion {
  id               String   @id @default(uuid())
  userId           String   @map("user_id")
  question         String   @db.Text
  triggerType      String   @map("trigger_type")
  behaviorContext  Json?    @map("behavior_context") @db.JsonB
  taskId           String?  @map("task_id")
  sentVia          String   @default("telegram") @map("sent_via") // telegram | in_app
  sentAt           DateTime? @map("sent_at")
  wasAnswered      Boolean  @default(false) @map("was_answered")
  answeredAt       DateTime? @map("answered_at")
  createdAt        DateTime @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, createdAt])
  @@index([userId, sentVia])
  @@map("generated_questions")
}
```

---

## 13. Seed Data: Question Templates

```javascript
// prisma/seed.js — add QuestionTemplate seed

const questionTemplates = [
  {
    trigger: "bad_task",
    contextType: "task",
    weight: 10,
    basePrompt: "Based on the task '{taskTitle}' rated {rating}/10 with note: '{note}', generate a gentle, non-judgmental reflective question about what made this task difficult. Ask in second person, keep it to 1 question, no longer than 2 sentences."
  },
  {
    trigger: "overfocus",
    contextType: "focus",
    weight: 8,
    basePrompt: "You overfocused on task '{taskTitle}' for {actualMinutes} minutes (planned: {plannedMinutes}). Generate a reflective question about what a shorter, more focused version of that task would look like. Keep it practical, not philosophical."
  },
  {
    trigger: "journal_blocker",
    contextType: "journal",
    weight: 7,
    basePrompt: "Your journal mentioned a '{blockerType}' blocker: '{description}'. Generate a gentle question that helps you reflect on this pattern without judgment. Ask about context, not about yourself as a person."
  },
  {
    trigger: "missed_habit",
    contextType: "habit",
    weight: 6,
    basePrompt: "You didn't complete '{habitName}' today. Generate a gentle question about what might have made it harder to do today compared to other days. Keep it observational, not corrective."
  },
  {
    trigger: "low_completion_day",
    contextType: "task",
    weight: 5,
    basePrompt: "Today you completed {completed}/{total} tasks ({rate}% completion rate). Generate a gentle question about what might have been different about today. Avoid framing it as failure."
  },
  {
    trigger: "high_distraction_day",
    contextType: "focus",
    weight: 6,
    basePrompt: "You mentioned getting distracted {count} times today. Generate a gentle question about what typically causes that distraction — the environment, the task, or something else. Keep it practical and curious."
  },
  {
    trigger: "improving_trend",
    contextType: "task",
    weight: 4,
    basePrompt: "Your completion rate improved from {prevRate}% last week to {currRate}% this week. Generate a brief, positive question that celebrates this without setting pressure. Focus on what helped."
  },
  {
    trigger: "declining_trend",
    contextType: "habit",
    weight: 3,
    basePrompt: "This week was harder than last week — {prevRate}% completion vs {currRate}%. Generate a gentle question that explores what might be different without suggesting something is wrong with you."
  }
];
```