# FocusFlow AI — DB & QA Test Plan
> Document: 08_DB_QA_TESTPLAN.md
> Last updated: 2026-05-18
> Coverage: Summary Pipeline, Behavior Profile, Reflexive Questions, Report Hierarchy

---

## 1. Test Scope

### In Scope
- **Unit tests**: Repository methods, service aggregation logic, scheduler job handler
- **Integration tests**: Full pipeline from raw data → DailySummary → WeeklySummary
- **Migration**: Backward-compatible migration adding new enums, models, fields
- **Seed data**: QuestionTemplate, DailySummary, WeeklySummary, UserBehaviorProfile
- **Edge cases**: Empty data, idempotent re-runs, missing summaries

### Out of Scope
- E2E browser/UI tests (frontend)
- Telegram bot integration tests
- AI prompt output validation (AI is mocked in unit tests)
- Performance/load testing at scale

---

## 2. Test File Overview

| File | Type | What It Tests |
|---|---|---|
| `tests/unit/repositories/dailySummary.repository.test.js` | Unit | `upsert`, `findByDate`, `findByDateRange`, `deleteOld` |
| `tests/unit/repositories/weeklySummary.repository.test.js` | Unit | `upsert`, `findByWeek`, `findByYear`, `findByDateRange` |
| `tests/unit/repositories/userBehaviorProfile.repository.test.js` | Unit | `upsert`, `findByUserId` |
| `tests/unit/services/summary.service.test.js` | Unit | `computeDailySummary`, `computeWeeklySummary`, `getDailySummary`, `getWeeklySummary` |
| `tests/unit/services/behaviorProfile.service.test.js` | Unit | `updateProfile` (all computed fields) |
| `tests/unit/scheduler/nightlySummary.job.test.js` | Unit | Job idempotency, batch processing, error handling |
| `tests/integration/summary.pipeline.test.js` | Integration | Full pipeline end-to-end with in-memory mock DB |

---

## 3. Unit Test Plan

### 3.1 DailySummary Repository (`dailySummary.repository.test.js`)

**upsert**
- ✅ Upsert with all fields → correct Prisma call
- ✅ Upsert with zeros (no activity day) → 0 values stored
- ✅ Upsert update on re-run → `generatedAt` refreshed

**findByDate**
- ✅ Finds existing summary by userId + date
- ✅ Returns null when no summary exists

**findByDateRange**
- ✅ Returns summaries ordered by date ascending within range
- ✅ Returns empty array when no data in range

**deleteOld**
- ✅ Deletes summaries older than given date (data retention)
- ✅ Returns `{ count: 0 }` when nothing to delete

---

### 3.2 WeeklySummary Repository (`weeklySummary.repository.test.js`)

**upsert**
- ✅ Upsert with all fields including JSONB columns
- ✅ Idempotent re-run → only one record per user/week/year

**findByWeek**
- ✅ Finds by `userId + weekNumber + year` unique key
- ✅ Returns null when not found

**findByYear**
- ✅ Returns all weekly summaries for a year, ordered by weekNumber asc
- ✅ Returns empty array for year with no summaries

**findByDateRange**
- ✅ Finds summaries within `weekStartDate >= start AND weekEndDate <= end`
- ✅ Returns empty when none in range

---

### 3.3 UserBehaviorProfile Repository (`userBehaviorProfile.repository.test.js`)

**upsert**
- ✅ Creates new profile with all JSONB fields
- ✅ Updates existing profile (lastUpdated refreshed)
- ✅ Creates profile for new user with null/zero defaults

**findByUserId**
- ✅ Finds existing profile
- ✅ Returns null for user with no profile

---

### 3.4 SummaryService (`summary.service.test.js`)

**computeDailySummary**
- ✅ Aggregates all metrics (tasks, sessions, journals, habits, blockers) correctly
- ✅ Zero-activity day → all zeros, no division errors
- ✅ Completion rate = 0 when no tasks created (guarded)
- ✅ `journalWritten = true` only when journals exist
- ✅ Uses last journal mood (not first) when journal exists
- ✅ Uses `journalMood = null` when no journals

**computeWeeklySummary**
- ✅ Sums 7 DailySummary records correctly
- ✅ `avgTaskRating` skips null values (only averages non-null)
- ✅ Handles missing daily summaries gracefully (uses available data)
- ✅ Zero summaries → all zeros, no errors
- ✅ `habitCompletionRate` = average of per-day non-null rates
- ✅ `journalsWritten` = count of days where `journalWritten = true`

**getDailySummary / getWeeklySummary**
- ✅ Returns existing summary if already computed (no recompute)
- ✅ Computes on the fly if not found

---

### 3.5 BehaviorProfileService (`behaviorProfile.service.test.js`)

**updateProfile**
- ✅ `bestFocusWindow`: morning avg rating 8.5 > afternoon avg 5.0
- ✅ `worstFailureWindow`: afternoon has most `failed` events
- ✅ `avgCompletionRate`: 30-day rolling average computed correctly
- ✅ `overfocusTendency`: `(overfocusSessions / totalSessions) * 10`, rounded
- ✅ `recentBadTasks`: filters rating < 5, capped at 10
- ✅ `recentOverfocus`: count of `isOverfocus = true` sessions
- ✅ `recentBlockers`: grouped by type, sorted by count descending
- ✅ `dominantBlocker`: from 30-day blocker data
- ✅ `journalMoodTrend`: last 7 mood values
- ✅ `habitCompletionTrend`: per-day rates, null for zero-targeted
- ✅ `dominantFocusIssue = "overfocus"` when tendency >= 7
- ✅ `dominantFocusIssue = "underfocus"` when avgCompletionRate < 0.4
- ✅ `dominantFocusIssue = "distraction"` when top blocker count >= 3
- ✅ New user with no data → all nulls/0, no crashes

---

### 3.6 NightlySummaryJob Scheduler (`nightlySummary.job.test.js`)

**Idempotency**
- ✅ Skips if existing `running` SchedulerRun found
- ✅ Proceeds when no running job found

**User Processing**
- ✅ Queries users with activity in last 7 days (tasks OR focusSessions)
- ✅ Computes yesterday's date correctly (system time - 1 day)
- ✅ Calls `computeDailySummary` for every active user
- ✅ Zero active users → 0 processed, no errors

**Error Handling**
- ✅ User failure logged but batch continues (Promise.allSettled)
- ✅ All users counted in `usersProcessed` even if some fail
- ✅ SchedulerRun `complete` called with error list on partial failure
- ✅ Fatal error (DB) → `fail` called, error thrown

**Batch Processing**
- ✅ Processes in batches of 50 (BATCH_SIZE constant)
- ✅ All users processed even if > BATCH_SIZE

**SchedulerRun Lifecycle**
- ✅ `create` called on start
- ✅ `complete` called with correct `(runId, count, errors)`
- ✅ `fail` called on unhandled exceptions

---

## 4. Integration Test Plan

### 4.1 Summary Pipeline (`summary.pipeline.test.js`)

**DailySummary Integration**
- ✅ Full day with all data types → correct aggregates (tasks, sessions, journals, habits, blockers)
- ✅ Subtask metrics computed from focus session → task → subtasks relationship
- ✅ DailySummary persisted to repository (findable by userId + date)
- ✅ Re-run overwrites existing record (idempotency, not duplicate)
- ✅ Zero-activity day → all zeros stored

**WeeklySummary Integration**
- ✅ 7 days of daily summaries → correctly aggregated to weekly
- ✅ `avgTaskRating` skips null daily summaries
- ✅ WeeklySummary persisted to repository (findable by userId + weekNumber + year)
- ✅ Re-run overwrites (not duplicate)

**Missing Data Handling**
- ✅ 3 available daily summaries (out of 7) → weekly computed from 3
- ✅ Empty data → zero summary, no errors

**Full Pipeline**
- ✅ Create raw data → compute daily → verify aggregates → compute weekly → verify aggregates
- ✅ `tasksCreated = sum(daily.tasksCreated)` (4 tasks * 5 days = 20)
- ✅ `sessionsDone = sum(daily.sessionsDone)` (2 sessions * 5 days = 10)
- ✅ `totalFocusMin = sum(daily.totalFocusMin)` (70 * 5 = 350)
- ✅ `journalsWritten = count(daily.journalWritten = true)` (5)
- ✅ `completionRate = tasksCompleted / tasksCreated` (10/20 = 0.5)

---

## 5. Edge Cases

| Scenario | Expected Behavior |
|---|---|
| Computing summary for day with no data | All metrics = 0 (or null for avg), no errors |
| Re-running summary for same day | Upsert, not duplicate — only 1 record in DB |
| Weekly summary with 3/7 daily summaries missing | Aggregate available data, no errors |
| New user with zero history | Profile created with all nulls/zeros, no crash |
| Completion rate: tasksCreated = 0 | Guard: `completionRate = 0` (no division by zero) |
| avgTaskRating: no ratings for day | `avgTaskRating = null` (not 0) |
| habitCompletionTrend: habitTargeted = 0 | `null` skipped in average |
| Overfocus tendency: 0 sessions | `(0/1) * 10 = 0` (guarded with `|| 1`) |
| Scheduler job already running | Skip, log message, no duplicate processing |
| DB connection error during job | SchedulerRun marked `failed`, error thrown, job stops |

---

## 6. Performance Considerations

### Batch Processing
- `BATCH_SIZE = 50` in `nightlySummary.job.js`
- Users processed in parallel batches using `Promise.allSettled`
- 1,000 users → ~20 batches, completes in seconds

### Database Indexes
The migration adds these indexes to ensure efficient queries:

| Index | Table | Columns | Purpose |
|---|---|---|---|
| `tasks_user_id_week_number_idx` | tasks | `(user_id, week_number)` | Weekly task queries |
| `tasks_user_id_month_number_idx` | tasks | `(user_id, month_number)` | Monthly task queries |
| `daily_summaries_user_id_date_idx` | daily_summaries | `(user_id, date)` | Daily summary lookups |
| `weekly_summaries_user_id_week_start_date_idx` | weekly_summaries | `(user_id, week_start_date)` | Weekly date range |
| `subtask_templates_user_id_category_idx` | subtask_templates | `(user_id, category)` | Template matching |
| `question_templates_trigger_is_active_idx` | question_templates | `(trigger, is_active)` | Question matching |
| `ai_insights_user_id_week_number_idx` | ai_insights | `(user_id, week_number)` | AI insight queries |
| `ai_insights_user_id_month_number_idx` | ai_insights | `(user_id, month_number)` | Monthly AI insight |

### Index Usage Verification
Run `EXPLAIN ANALYZE` on these key queries in development:
```sql
-- Daily summary lookup
EXPLAIN ANALYZE SELECT * FROM daily_summaries
WHERE user_id = $1 AND date >= $2 AND date <= $3;

-- Weekly summary by week
EXPLAIN ANALYZE SELECT * FROM weekly_summaries
WHERE user_id = $1 AND week_number = $2 AND year = $3;

-- Active users for scheduler
EXPLAIN ANALYZE SELECT id FROM users
WHERE tasks.created_at >= NOW() - INTERVAL '7 days'
   OR focus_sessions.started_at >= NOW() - INTERVAL '7 days';
```

---

## 7. Data Retention Tests

### DailySummary (90-day retention)
```sql
-- Test: deleteOld removes records older than threshold
DELETE FROM daily_summaries WHERE date < NOW() - INTERVAL '90 days';
-- Should remove old records, keep recent 90 days
```

### WeeklySummary (90-day retention)
```sql
-- Test: verify weekly data can be safely deleted after 90 days
DELETE FROM weekly_summaries
WHERE week_start_date < NOW() - INTERVAL '90 days';
```

### Test Plan for Retention
- **Unit test**: `deleteOld` calls correct Prisma `deleteMany` with `lt` date
- **Manual verification**: Run after 90 days of production data, confirm records removed
- **Backup**: Before running retention job, verify WeeklySummary can be rebuilt from DailySummary

---

## 8. Running Tests

### Prerequisites
```bash
cd backend
npm install jest @jest/globals --save-dev
```

### Add to package.json scripts
```json
{
  "scripts": {
    "test": "node --experimental-vm-modules node_modules/jest/bin/jest.js",
    "test:unit": "node --experimental-vm-modules node_modules/jest/bin/jest.js tests/unit",
    "test:integration": "node --experimental-vm-modules node_modules/jest/bin/jest.js tests/integration",
    "test:coverage": "node --experimental-vm-modules node_modules/jest/bin/jest.js --coverage"
  }
}
```

### Run Commands
```bash
# All tests
npm test

# Unit tests only
npm run test:unit

# Integration tests only
npm run test:integration

# With coverage
npm run test:coverage

# Single file
npm test -- tests/unit/services/summary.service.test.js
```

### Jest Configuration (`jest.config.js`)
```javascript
export default {
  testEnvironment: "node",
  transform: {},
  moduleFileExtensions: ["js", "mjs"],
  testMatch: ["**/tests/**/*.test.js"],
  collectCoverageFrom: [
    "src/services/**/*.js",
    "src/repositories/**/*.js",
    "src/modules/scheduler/jobs/*.job.js",
  ],
  coverageDirectory: "coverage",
  verbose: true,
};
```

---

## 9. Migration Verification

### Pre-Migration Checklist
- [ ] Backup database before running migration
- [ ] Verify no existing `daily_summaries`, `weekly_summaries`, `user_behavior_profiles`, `subtask_templates`, `question_templates`, `generated_questions` tables exist (would conflict)
- [ ] Verify `InsightType` enum does not already have `monthly` value (avoid duplicate)
- [ ] Verify `SchedulerJobName` enum does not already have the 5 new values

### Post-Migration Checklist
- [ ] Run `npx prisma db push --accept-data-loss` to sync schema with DB
- [ ] Verify all new tables exist with correct columns
- [ ] Verify new enum values available in PostgreSQL
- [ ] Run seed: `npm run db:seed` → confirm 8 QuestionTemplate records created
- [ ] Verify existing data (tasks, sessions) not affected (backward-compatible)
- [ ] Verify `week_number`, `month_number`, `year` added to existing tasks (null for old tasks — backfill runs in migration)
- [ ] Run unit tests: `npm test` → all tests green
- [ ] Run `npx prisma studio` to visually verify new tables

### Migration Rollback Plan
If migration fails:
```sql
-- Remove new tables
DROP TABLE IF EXISTS generated_questions;
DROP TABLE IF EXISTS question_templates;
DROP TABLE IF EXISTS subtask_templates;
DROP TABLE IF EXISTS user_behavior_profiles;
DROP TABLE IF EXISTS weekly_summaries;
DROP TABLE IF EXISTS daily_summaries;

-- Remove new enum values (PostgreSQL)
ALTER TYPE "InsightType" DROP VALUE IF EXISTS 'monthly';
ALTER TYPE "SchedulerJobName" DROP VALUE IF EXISTS 'nightly_summary';
ALTER TYPE "SchedulerJobName" DROP VALUE IF EXISTS 'weekly_summary';
ALTER TYPE "SchedulerJobName" DROP VALUE IF EXISTS 'learn_subtask_patterns';
ALTER TYPE "SchedulerJobName" DROP VALUE IF EXISTS 'update_behavior_profile';
ALTER TYPE "SchedulerJobName" DROP VALUE IF EXISTS 'generate_reflexive_questions';

-- Drop new enum types
DROP TYPE IF EXISTS "QuestionTrigger";
DROP TYPE IF EXISTS "QuestionContextType";
DROP TYPE IF EXISTS "QuestionSentVia";

-- Remove Task columns
ALTER TABLE "tasks" DROP COLUMN IF EXISTS "week_number";
ALTER TABLE "tasks" DROP COLUMN IF EXISTS "month_number";
ALTER TABLE "tasks" DROP COLUMN IF EXISTS "year";
ALTER TABLE "tasks" DROP COLUMN IF EXISTS "tags";

-- Remove AiInsight columns
ALTER TABLE "ai_insights" DROP COLUMN IF EXISTS "week_number";
ALTER TABLE "ai_insights" DROP COLUMN IF EXISTS "month_number";
ALTER TABLE "ai_insights" DROP COLUMN IF EXISTS "year";
```

---

## 10. Test Data: Seed vs. Tests

| Data | Source | Purpose |
|---|---|---|
| 8 QuestionTemplates | `prisma/seed.js` | Shared across all users, trigger types B.1–B.8 |
| 3 DailySummary records | `prisma/seed.js` | Development/demo: yesterday, 2d ago, 3d ago |
| 1 WeeklySummary record | `prisma/seed.js` | Development/demo: current ISO week |
| 1 UserBehaviorProfile | `prisma/seed.js` | Development/demo: baseline profile |
| Mock data (in-memory) | Test files | Unit/integration tests, never touches real DB |

---

## 11. CI/CD Integration

```yaml
# .github/workflows/test.yml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: "npm"
          cache-dependency-path: backend/package-lock.json
      - run: cd backend && npm ci
      - run: cd backend && npm test
```

---

## 12. Known Limitations

1. **Mocked AI**: AI calls are mocked in unit tests. Real AI output validation requires integration tests with a real/test API key.
2. **No real DB in tests**: Unit tests use Jest mocks, not a real PostgreSQL instance. Integration tests use in-memory simulation.
3. **SubtaskTemplate and QuestionTemplate seed**: QuestionTemplate is seeded; SubtaskTemplate learning is triggered by `learn_subtask_patterns` job (not covered in MVP tests).
4. **GeneratedQuestion flow**: Tested implicitly via BehaviorProfileService integration. Full end-to-end question generation requires a live AI provider.
5. **Telegram sending**: Scheduler tests mock the Telegram sender; real sending requires connected Telegram account.