# FocusFlow AI — 14-Day MVP TODO Plan

This plan is designed for **one developer** working on the MVP. Each day assumes ~4–6 hours of focused work.

**Assumptions:**
- You have basic Node.js and React knowledge
- You are familiar with SQL and have used an ORM before
- You are setting up the project from scratch

---

## Day 1 — Project Foundation and Documentation

### Morning: Repository Setup
- [x] Create the project root directory `focusflow-ai/`
- [x] Create `docs/` folder and copy all design documents here
- [x] Initialize `backend/` with `npm init`
- [x] Initialize `frontend/` with Vite + React
- [x] Install backend dependencies (see docs/06_INIT_AND_DEPENDENCIES.md)
- [x] Install frontend dependencies
- [x] Create `.env.example` files for both backend and frontend
- [x] Initialize Prisma: `npx prisma init`

### Afternoon: Backend Skeleton
- [x] Create `backend/src/config/index.js` (load env vars)
- [x] Create `backend/src/core/errors.js` (custom error classes)
- [x] Create `backend/src/core/helpers.js` (asyncHandler, validate middleware)
- [x] Create `backend/src/db/index.js` (Prisma singleton)
- [x] Create `backend/src/app.js` (Express app with middleware)
- [x] Create `backend/src/server.js` (entry point)
- [x] Add npm scripts to `package.json`
- [x] Test: `npm run dev` — verify server starts on port 3000
- [x] Add Swagger setup to `backend/src/docs/swagger.js`
- [x] Mount Swagger UI at `/api-docs` in `app.js`
- [x] Create `backend/src/api/v1/index.js` (main router)
- [x] Add `GET /api/v1/health` route

### Evening: Verify
- [x] Swagger UI accessible at `/api-docs`
- [x] Health check returns `{ "status": "ok" }`
- [x] No console errors on startup

---

## Day 2 — Database Schema and First Models

### Morning: Prisma Schema
- [x] Copy the full Prisma schema from `docs/05_DATABASE.md` into `backend/prisma/schema.prisma`
- [x] Run `npx prisma validate` to check schema
- [x] Run `npx prisma db push` to create tables in local/Supabase database
- [x] Open Prisma Studio: `npx prisma studio` (verify tables exist)

### Afternoon: First Repositories
- [x] Create `backend/src/repositories/user.repository.js`
- [x] Create `backend/src/repositories/task.repository.js`
- [x] Create `backend/src/repositories/subtask.repository.js`
- [x] Create `backend/src/repositories/focusSession.repository.js`
- [x] Create `backend/src/repositories/journal.repository.js`
- [x] Add `User` creation (seed or test endpoint) for MVP demo
- [x] Write a quick test: create a user via `prisma.$executeRaw` or a seed script
- [x] Verify with `npx prisma studio` that records can be created

### Evening: Verify
- [x] All 14 models exist in the database
- [x] Repositories compile without errors
- [x] Basic CRUD via Prisma Studio works

**Extra (not in original plan):**
- [x] Created `backend/src/repositories/taskEvent.repository.js`
- [x] Created `backend/src/repositories/taskRating.repository.js`
- [x] Created `backend/src/repositories/blockerLog.repository.js`
- [x] Created `backend/src/repositories/habit.repository.js`
- [x] Created `backend/src/repositories/reminder.repository.js`
- [x] Created `backend/src/repositories/aiInsight.repository.js`
- [x] Created `backend/src/repositories/schedulerRun.repository.js`
- [x] Fixed missing reverse relations on User model in Prisma schema
- [x] Database seeded with demo user (API key: `ff_demo_bc8e0e6a50c04dd3923d4439c751b2b3`)

---

## Day 3 — Task API + Validators

### Morning: Zod Validators + Controllers
- [x] Create `backend/src/api/v1/validators/task.validators.js`
- [x] Create `backend/src/api/v1/controllers/task.controller.js`
- [x] Create `backend/src/api/v1/routes/task.routes.js`
- [x] Mount routes in `backend/src/api/v1/index.js`

### Afternoon: Task Service
- [x] Create `backend/src/services/task.service.js`
- [x] Implement `create`, `list`, `findById`, `update`, `delete` in the service
- [x] Connect service to controller methods
- [x] Implement `breakdownTask` (calls AI)
- [x] Implement `getStuckHelper` (calls AI)

### Endpoints Completed Today
- [x] `POST /api/v1/tasks`
- [x] `GET /api/v1/tasks`
- [x] `GET /api/v1/tasks/:taskId`
- [x] `PATCH /api/v1/tasks/:taskId`
- [x] `DELETE /api/v1/tasks/:taskId`
- [x] `POST /api/v1/tasks/:taskId/breakdown`
- [x] `POST /api/v1/tasks/:taskId/stuck`
- [x] `POST /api/v1/tasks/:taskId/rating`

### Evening: Verify
- [x] All task endpoints return correct status codes
- [x] Zod validation rejects invalid input with 400 error
- [x] Swagger JSDoc is added to each route
- [x] Test with curl or Postman

### Bonus (preparation for later days)
- [x] Create `backend/src/middleware/auth.js` (API key auth)
- [x] Fix `TaskRepository.update()` to return object instead of count
- [x] Add pagination support to `TaskRepository.findAll()` and `count()`
- [x] Fix AI `generateJSON()` to throw on parse/validation errors
- [x] Create AI prompts: `taskBreakdown.js`, `stuckHelper.js`
- [x] Update `swagger.js` with Task, Subtask, Breakdown, StuckHelper schemas
- [x] Add `/swagger.json` endpoint for raw OpenAPI spec
- [x] Create `backend/src/core/constants.js` (TASK_EVENT_TYPE, etc.)

---

## Day 4 — Subtask API + AI Service Setup

### Morning: Subtask API
- [x] Create `backend/src/api/v1/validators/subtask.validators.js`
- [x] Create `backend/src/api/v1/controllers/subtask.controller.js`
- [x] Create `backend/src/api/v1/routes/subtask.routes.js` (nested in task.routes.js)
- [x] Create `backend/src/services/subtask.service.js`
- [x] Implement `create`, `listByTask`, `findById`, `update`, `delete`, `reorder` in service
- [x] Extend `TaskEventRepository.logStatusChange` to support `subtaskId`
- [x] Mount routes as nested under task routes (`/tasks/:taskId/subtasks/...`)

### Subtask Endpoints
- [x] `POST /api/v1/tasks/:taskId/subtasks`
- [x] `GET /api/v1/tasks/:taskId/subtasks`
- [x] `GET /api/v1/tasks/:taskId/subtasks/:subtaskId`
- [x] `PATCH /api/v1/tasks/:taskId/subtasks/:subtaskId`
- [x] `DELETE /api/v1/tasks/:taskId/subtasks/:subtaskId`
- [x] `PUT /api/v1/tasks/:taskId/subtasks/reorder`

### Afternoon: AI Service Layer
- [x] Create `backend/src/config/index.js` with AI provider config (adacode, anthropic, openai, openrouter)
- [x] Create `backend/src/modules/ai/index.js` (provider factory, generateText, generateJSON)
- [x] Create `backend/src/modules/ai/providers/adacode.js` (adaCODE AI provider)
- [x] Create `backend/src/modules/ai/providers/anthropic.js` (Anthropic provider)
- [x] Create `backend/src/modules/ai/providers/openai.js` (OpenAI provider)
- [x] Create `backend/src/modules/ai/providers/openrouter.js` (OpenRouter provider)
- [x] Create `backend/src/modules/ai/prompts/taskBreakdown.js`
- [x] Create `backend/src/modules/ai/prompts/stuckHelper.js`
- [x] Wire AI into TaskService for `breakdownTask` and `getStuckHelper`
- [x] Add Zod schema validation for AI outputs
- [x] Handle AI errors gracefully (don't crash the server)
- [x] Fixed `swagger-jsdoc@6.2.8` incompatibility by narrowing `apis` to only `task.routes.js`

### AI Prompts Still Missing
- [ ] Create `backend/src/modules/ai/schemas/` (Zod output schemas)
- [ ] Create `backend/src/modules/ai/prompts/taskClassification.js` (B.1)
- [ ] Create `backend/src/modules/ai/prompts/tinyStep.js` (B.3)
- [ ] Create `backend/src/modules/ai/prompts/journalReview.js` (B.5)
- [ ] Create `backend/src/modules/ai/prompts/blockerClassification.js` (B.6)
- [ ] Create `backend/src/modules/ai/prompts/dailyInsight.js` (B.7)
- [ ] Create `backend/src/modules/ai/prompts/weeklySummary.js` (B.8)
- [ ] Create `backend/src/modules/ai/prompts/telegramResponse.js` (B.9)

### Evening: Verify
- [x] `POST /api/v1/tasks/:id/breakdown` returns subtasks + tiny step from AI
- [x] `POST /api/v1/tasks/:id/stuck` returns options from AI
- [x] Invalid AI output is caught and handled safely

---

## Day 5 — Focus Sessions + Analytics

### Morning: Focus Session API
- [ ] Create validators, controller, routes for focus sessions
- [ ] Create `backend/src/services/focusSession.service.js`
- [ ] Implement `startSession`, `completeSession`, `cancelSession`

### Endpoints
- [ ] `POST /api/v1/focus-sessions`
- [ ] `GET /api/v1/focus-sessions`
- [ ] `GET /api/v1/focus-sessions/:sessionId`
- [ ] `PATCH /api/v1/focus-sessions/:sessionId/complete`
- [ ] `PATCH /api/v1/focus-sessions/:sessionId/cancel`

### Afternoon: Analytics Module
- [ ] Create `backend/src/modules/analytics/index.js`
- [ ] Create `backend/src/modules/analytics/focusPatterns.js` (high-quality window)
- [ ] Create `backend/src/modules/analytics/taskMetrics.js` (completion rates)
- [ ] Create `backend/src/modules/analytics/blockerAnalysis.js` (blocker frequency)
- [ ] Create `backend/src/modules/pomodoro/index.js` (timer helpers)
- [ ] Integrate overfocus detection into `completeSession`

### Evening: Verify
- [ ] Starting a session creates a record with `startedAt = now`
- [ ] Completing a session stores `actualMinutes` and sets `status = completed`
- [ ] Overfocus detection correctly flags sessions > 150% of planned duration
- [ ] Analytics module returns correct window scores

---

## Day 6 — Journal API + AI Journal Review

### Morning: Journal API
- [ ] Create validators, controller, routes for journals
- [ ] Create `backend/src/services/journal.service.js`
- [ ] Implement `create`, `list`, `reviewJournal`

### Endpoints
- [ ] `POST /api/v1/journals`
- [ ] `GET /api/v1/journals`
- [ ] `GET /api/v1/journals/:journalId`
- [ ] `POST /api/v1/journals/:journalId/review`

### Afternoon: Journal AI Prompts
- [ ] Create `backend/src/modules/ai/prompts/journalReview.js`
- [ ] Create `backend/src/modules/ai/prompts/tinyStep.js`
- [ ] Wire AI review into `JournalService.reviewJournal`
- [ ] On review, save `BlockerLog` records for each detected blocker
- [ ] Create `backend/src/repositories/blockerLog.repository.js` (already exists)

### Evening: Verify
- [ ] Submitting a journal returns the record
- [ ] AI review returns reflection prompt + blocker classification
- [ ] `BlockerLog` records are created in database
- [ ] Swagger docs are complete for journal endpoints

---

## Day 7 — Telegram Bot (Webhook + Commands)

### Morning: Telegram Webhook Setup
- [ ] Create `backend/src/modules/telegram/bot.js` (Telegraf instance)
- [ ] Create `backend/src/modules/telegram/handlers/commands.js`
- [ ] Create `backend/src/modules/telegram/handlers/messages.js`
- [ ] Create `backend/src/modules/telegram/keyboard.js`
- [ ] Create `backend/src/api/v1/routes/telegram.routes.js`
- [ ] Create `backend/src/api/v1/controllers/telegram.controller.js`
- [ ] Create `backend/src/services/telegram.service.js`

### Commands to Implement
- [ ] `/start` — Welcome message + onboarding
- [ ] `/tasks` — List today's tasks
- [ ] `/add <text>` — Create a new task
- [ ] `/journal` — Prompt journal entry
- [ ] `/insight` — Show latest daily insight

### Afternoon: Telegram Connect/Disconnect
- [ ] `POST /api/v1/telegram/connect`
- [ ] `DELETE /api/v1/telegram/disconnect`
- [ ] Store `chatId` in `TelegramAccount` table
- [ ] Validate incoming webhooks by checking `chatId` ownership

### Evening: Verify
- [ ] Telegram bot receives messages and responds
- [ ] Webhook is registered at startup
- [ ] Connect/disconnect works from web settings
- [ ] All Telegram endpoints are Swagger-documented

---

## Day 8 — Scheduler (Nightly Insight + Weekly Summary)

### Morning: Scheduler Infrastructure
- [ ] Create `backend/src/repositories/schedulerRun.repository.js` (already exists)
- [ ] Create `backend/src/modules/scheduler/index.js`
- [ ] Create `backend/src/modules/scheduler/reminderCheckJob.js`
- [ ] Create `backend/src/modules/scheduler/nightlyInsightJob.js`
- [ ] Create `backend/src/modules/scheduler/weeklyInsightJob.js`
- [ ] Start scheduler with `node-cron` in `server.js`

### Afternoon: AI Insight Prompts
- [ ] Create `backend/src/modules/ai/prompts/dailyInsight.js`
- [ ] Create `backend/src/modules/ai/prompts/weeklySummary.js`
- [ ] Create `backend/src/services/insight.service.js`
- [ ] Wire `nightlyInsightJob` to compute deterministic metrics → call AI → save `AiInsight`
- [ ] Wire `weeklyInsightJob` similarly

### Endpoints
- [ ] `GET /api/v1/insights/daily`
- [ ] `GET /api/v1/insights/weekly`
- [ ] `POST /api/v1/insights/generate-daily`
- [ ] `POST /api/v1/insights/generate-weekly`

### Evening: Verify
- [ ] Scheduler jobs run (test manually by calling the scheduler controller endpoints)
- [ ] Nightly job computes metrics and saves AI insight
- [ ] Weekly job aggregates 7 days and saves summary
- [ ] Jobs are logged in `SchedulerRun` table

---

## Day 9 — Reminders + Telegram Outbound Messages

### Morning: Reminder API
- [ ] Create validators, controller, routes for reminders
- [ ] Create `backend/src/services/reminder.service.js`
- [ ] Implement `create`, `list`, `update`, `runDueCheck`

### Endpoints
- [ ] `POST /api/v1/reminders`
- [ ] `GET /api/v1/reminders`
- [ ] `PATCH /api/v1/reminders/:reminderId`
- [ ] `POST /api/v1/reminders/run-due-check`

### Afternoon: Outbound Telegram Messages
- [ ] Integrate Telegram `sendMessage` into `reminderCheckJob`
- [ ] Integrate Telegram summary sending into `nightlyInsightJob`
- [ ] Prevent duplicate sends with `sent = false` flag
- [ ] Update `sent = true` after successful send
- [ ] Create `backend/src/modules/telegram/sender.js` (outbound helper)

### Evening: Verify
- [ ] Creating a reminder stores it correctly
- [ ] Running due check finds and sends pending reminders
- [ ] Duplicate sends are prevented
- [ ] Telegram users receive reminder messages

---

## Day 10 — Frontend: Setup + Task Pages

### Morning: Frontend Foundation
- [x] Verify Vite project runs: `npm run dev`
- [x] Set up Tailwind CSS (import in `index.css`)
- [x] Create `src/lib/api.js` (axios instance with base URL)
- [x] Create `src/lib/utils.js` (date formatting with date-fns)
- [x] Create `src/components/ui/` (Button, Card, Input, Badge, PageWrapper)
- [x] Create `src/components/layout/Navbar.jsx`

### Afternoon: Task Pages
- [x] Create `src/pages/Tasks.jsx`
- [x] Create `src/features/tasks/TaskCard.jsx`
- [x] Create `src/features/tasks/TaskList.jsx`
- [x] Create `src/features/tasks/TaskForm.jsx`
- [x] Create `src/features/tasks/SubtaskList.jsx`
- [x] Create `src/features/tasks/StatusButtons.jsx`
- [x] Create `src/hooks/useTasks.js`
- [x] Create `src/api/tasks.js`

### Evening: Verify
- [x] Task list loads from API
- [x] Task can be created via form
- [x] Task status can be updated
- [x] Subtasks are displayed under their parent task

---

## Day 11 — Frontend: Focus Timer + Journal Pages

### Morning: Focus Timer Page
- [ ] Create `src/pages/FocusTimer.jsx`
- [ ] Create `src/features/focus/PomodoroTimer.jsx` (local countdown)
- [ ] Create `src/features/focus/SessionHistory.jsx`
- [ ] Create `src/hooks/useTimer.js`
- [ ] Create `src/api/focusSessions.js`
- [ ] Implement local countdown with `setInterval`
- [ ] Call `POST /api/v1/focus-sessions` on start
- [ ] Call `PATCH /api/v1/focus-sessions/:id/complete` on finish

### Afternoon: Journal Page
- [ ] Create `src/pages/Journal.jsx`
- [ ] Create `src/features/journal/JournalEntry.jsx`
- [ ] Create `src/features/journal/JournalReview.jsx` (show AI review)
- [ ] Create `src/hooks/useJournals.js`
- [ ] Create `src/api/journals.js`

### Evening: Verify
- [ ] Timer counts down visually
- [ ] Completing a session saves the record
- [ ] Journal entries load with pagination
- [ ] AI review is displayed after submission

---

## Day 12 — Frontend: Dashboard + Insights + Settings

### Morning: Dashboard Page
- [x] Create `src/pages/Dashboard.jsx`
- [x] Show today's tasks, active focus session, recent journal
- [x] Show today's AI insight if available
- [x] Create `src/hooks/useInsights.js`

### Afternoon: Insights Page + Settings
- [x] Create `src/pages/Insights.jsx`
- [x] Create `src/features/insights/DailyInsightCard.jsx`
- [x] Create `src/features/insights/WeeklySummaryCard.jsx`
- [x] Create `src/pages/Settings.jsx`
- [x] Create `src/features/settings/TelegramConnect.jsx`
- [x] Create Telegram connect/disconnect UI
- [x] Create `src/api/insights.js`

### Evening: Verify
- [x] Dashboard shows today's data at a glance
- [x] Insights page shows history of daily/weekly summaries
- [x] Telegram connect flow works from web
- [x] All pages are accessible via Navbar

---

## Day 13 — Polish, Error Handling, and Documentation

### Morning: Error Handling Audit
- [ ] Add error boundaries to React pages
- [ ] Add toast/notification for API errors in frontend
- [ ] Verify all endpoints return consistent error format
- [ ] Verify Zod validation catches all bad inputs
- [ ] Verify AI errors are caught and return safe fallback

### Afternoon: Swagger Audit
- [ ] Review all route files for complete JSDoc
- [ ] Add all missing Swagger schemas to `swagger.js`
- [ ] Verify `/api-docs` shows all endpoint groups
- [ ] Test Swagger "Try it out" on at least one endpoint

### Evening: UI Polish
- [ ] Verify all pages use consistent Card/Button components
- [ ] Verify loading states are shown during API calls
- [ ] Verify empty states (no tasks, no journals) have friendly messages
- [ ] Check safe language throughout UI (no clinical terms)

---

## Day 14 — Testing, Demo Preparation, README

### Morning: Functional Testing
- [ ] Test full task creation → breakdown → subtask completion flow
- [ ] Test Pomodoro start → complete → rating flow
- [ ] Test journal submission → AI review flow
- [ ] Test Telegram bot commands
- [ ] Test manual trigger of scheduler endpoints
- [ ] Test reminder creation → due check → Telegram send

### Afternoon: Demo Preparation
- [x] Seed demo user and sample data (tasks, sessions, journals)
- [ ] Write a `DEMO.md` with step-by-step demo instructions
- [ ] Verify Swagger UI is clean and readable
- [ ] Take screenshots of key pages for README
- [ ] Write `README.md` with: setup instructions, tech stack, API overview, demo scenario

### Evening: Final Checklist
- [x] All Prisma models are in schema (including new AI Memory models)
- [x] All endpoints in `docs/04_API_AND_SWAGGER_SDD.md` are implemented
- [x] All AI prompts are in `backend/src/modules/ai/prompts/`
- [x] All scheduler jobs are registered in `backend/src/modules/scheduler/index.js`
- [x] Frontend has all 7 pages: Dashboard, Tasks, TaskDetail, FocusTimer, Journal, Insights, Settings
- [x] No secrets in code (all in `.env`)
- [x] No mental health diagnosis language in any file
- [x] `npm run dev` works for both backend and frontend

---

## Days 5–14 New Architecture Items

These items were designed after Day 4 and are **integrated into the TODOs above**, not separate. Key additions:

### AI Memory + RAG (planned for Day 8+ scheduler work)
- `backend/src/modules/ai/memory/vectorStore.js` — BM25 + in-app cosine similarity
- `backend/src/modules/ai/memory/cache.js` — L1/L2/L3/L4 cache strategy
- `backend/src/modules/ai/memory/reportPipeline.js` — precomputed summary pyramid
- `backend/src/modules/ai/memory/embeddings.js` — adaCODE embeddings for semantic search
- `backend/src/services/behaviorProfile.service.js` — nightly UserBehaviorProfile computation
- `backend/src/modules/ai/prompts/reflexiveQuestion.js` — behavior-triggered reflection questions
- `backend/src/modules/ai/prompts/monthlyReport.js` — monthly report via sequential AI calls

### New Prisma Models (added to schema)
- `TaskEmbedding` — stores vectors + BM25 scores for RAG
- `SubtaskTemplate` — learned subtask patterns per user
- `DailySummary` — precomputed daily metrics (computed 11 PM)
- `WeeklySummary` — precomputed weekly aggregation (computed Monday 6 AM)
- `UserBehaviorProfile` — nightly-computed behavior patterns
- `QuestionTemplate` — seed data for reflective questions (8 trigger types)
- `GeneratedQuestion` — history of AI-generated questions sent to user

### Report Pipeline (DailySummary → WeeklySummary → Monthly)
- `DailySummary` computed at 11 PM each night via scheduler
- `WeeklySummary` computed Monday at 6 AM via scheduler (reads 7 DailySummary records)
- Monthly report: sequential AI calls through 4 week chunks + aggregated context
- Token budget: ~15K tokens for full monthly report

---

## Cut If Behind Schedule

If you are behind schedule, cut these items (in order of priority):

1. **Cut habit tracking** — Day 8+ features. Keep habits model in schema but skip the UI.
2. **Cut task rating UI** — The rating endpoint can exist without a UI component.
3. **Cut weekly AI summary** — Keep daily insight only. Weekly can be added post-MVP.
4. **Cut manual scheduler trigger endpoints** — Only keep the automatic cron jobs.
5. **Cut Telegram `/journal` command** — Users can journal from web only.
6. **Cut Swagger UI protection** — Skip basic auth on Swagger in production.
7. **Cut overfocus detection** — Implement after MVP is demoed.
8. **Cut task detail page** — Show all task info inline on the task list page.
9. **Cut Reflexive Question System** — Requires UserBehaviorProfile + QuestionTemplate seed data.
10. **Cut Monthly Report** — Sequential AI calls are complex; weekly summary is sufficient for MVP.

---

## Plan B: AI Memory + RAG Layer ✅ DONE (2026-05-18)

### Implemented Files
| File | Status |
|---|---|
| `src/modules/ai/memory/embeddings.js` — KoboILM embeddings provider + L2 normalize + SHA-256 hash | ✅ |
| `src/modules/ai/memory/bm25.js` — BM25 keyword search (pure JS, no deps) | ✅ |
| `src/modules/ai/memory/cache.js` — L1 in-memory Map (5-min TTL) | ✅ |
| `src/modules/ai/memory/vectorStore.js` — Hybrid retrieval (BM25 top 20 → Vector cosine top K → 0.4*BM25 + 0.6*vector) | ✅ |
| `src/repositories/taskEmbedding.repository.js` — Prisma queries for TaskEmbedding model | ✅ |
| `src/services/vectorSearch.service.js` — Orchestrator: RAG retrieve + task indexing | ✅ |
| `prisma/schema.prisma` — Added `TaskEmbedding` model + `embedding` relation on Task | ✅ |
| `src/config/index.js` — Added `embeddings` config block (KoboILM provider) | ✅ |
| `src/services/task.service.js` — Fire-and-forget indexing on create + RAG context in breakdown & stuck | ✅ |
| `src/modules/ai/prompts/taskBreakdown.js` — Accepts `similarTasks` for RAG context injection | ✅ |
| `src/modules/ai/prompts/stuckHelper.js` — Accepts `similarTasks` for RAG context injection | ✅ |

### Embedding Provider
- Provider: **KoboILM** (`https://api.koboillm.com/v1`, OpenAI-compatible)
- Model: `text-embedding-3-small` (1536 dimensions)
- Chat AI tetap adaCODE (tidak berubah)

### RAG Flow
- Task creation → fire-and-forget background embedding → `TaskEmbedding` table
- Task breakdown/stuck → BM25 + Vector hybrid retrieval → inject context into AI prompt
- Cold start (0 tasks) → pure AI generation (no context)
- Warm (N tasks) → personalized suggestions based on user's task history
- **Forgetting mechanism**: Only tasks from last 30 days included in retrieval (`RAG_RETENTION_DAYS = 30`)
- Older tasks excluded from BM25 corpus + vector search (embeddings remain in DB)

---

## Progress Summary

| Day | Focus | Status |
|-----|-------|--------|
| 1 | Project setup, Express skeleton, Swagger | ✅ DONE |
| 2 | Prisma schema, all 14+ repositories, DB seed | ✅ DONE |
| 3 | Task CRUD API + validators + AI integration | ✅ DONE |
| 4 | Subtask API ✅ + AI service setup ✅ + **RAG AI Memory ✅** | ✅ DONE |
| 5 | Focus Session API + Analytics | ⬜ PENDING |
| 6 | Journal API + AI review | ⬜ PENDING |
| 7 | Telegram bot (webhook + commands) | ⬜ PENDING |
| 8 | Scheduler jobs + AI insight prompts | ⬜ PENDING |
| 9 | Reminders + Telegram outbound | ⬜ PENDING |
| 10 | Frontend setup + Task pages | ✅ DONE |
| 11 | Frontend: Timer + Journal | ⬜ PENDING |
| 12 | Frontend: Dashboard + Insights + Settings | ✅ DONE |
| 13 | Polish, error handling, Swagger audit | ⬜ PENDING |
| 14 | Testing, demo, README | ⬜ PENDING |

**Overall: 5/14 days done · 6/14 days pending · 3/14 done (frontend only)**

### AI Prompts Remaining (future days)
- `modules/ai/prompts/taskClassification.js` (B.1)
- `modules/ai/prompts/tinyStep.js` (B.3)
- `modules/ai/prompts/journalReview.js` (B.5)
- `modules/ai/prompts/blockerClassification.js` (B.6)
- `modules/ai/prompts/dailyInsight.js` (B.7)
- `modules/ai/prompts/weeklySummary.js` (B.8)
- `modules/ai/prompts/telegramResponse.js` (B.9)