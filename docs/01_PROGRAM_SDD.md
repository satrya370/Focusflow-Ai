# FocusFlow AI — Software Design Document

## 1. Product Name

**FocusFlow AI**

A Telegram-first and web-based AI focus assistant for users who want help with task initiation, task breakdown, focus consistency, journaling, and habit reflection.

---

## 2. Product Summary

FocusFlow AI helps users start tasks they find difficult to begin, break large tasks into manageable pieces, track focus sessions, journal their progress, and receive AI-powered personal productivity insights. The product runs as a web dashboard and a Telegram bot, keeping the user engaged wherever they prefer to work.

---

## 3. Problem Statement

Many users struggle with:

- **Task initiation** — knowing exactly where to start on a large or vague task
- **Focus consistency** — staying on track without getting lost in rabbit holes or skipping breaks
- **Task breakdown** — converting a big project into concrete next actions
- **Self-reflection** — understanding what blocks their productivity without judging themselves
- **Habit tracking** — maintaining daily habits that support their goals

This product does not diagnose conditions. It provides structure, gentle prompts, and pattern awareness as a personal productivity companion.

---

## 4. Target Users

| User Type | Description |
|---|---|
| Knowledge workers | People juggling multiple projects who want better focus habits |
| Students | Learners who struggle to start study sessions or break down assignments |
| Freelancers | Self-directed workers who need accountability and task clarity |
| Anyone | Anyone who wants a non-judgmental reflection and focus tool |

---

## 5. MVP Goals

1. Create tasks from web or Telegram
2. Break large tasks into subtasks using AI
3. Generate a "first tiny step" (2-minute action) for any task
4. Start and track Pomodoro/focus sessions from the web
5. Mark tasks/subtasks as done, skipped, failed, or stuck
6. Submit short journal entries and check-ins
7. Have AI review journal entries and surface blockers
8. Track deterministic focus patterns (no AI for raw scoring)
9. Generate a nightly AI insight summary
10. Generate a weekly focus pattern summary
11. Send Telegram reminders and summaries
12. Document all API endpoints with Swagger UI

---

## 6. Non-Goals (MVP Scope Boundaries)

- The product does NOT diagnose ADHD, depression, anxiety, or any mental health condition
- The product does NOT provide medical or clinical advice
- The product does NOT include a mobile native app (Telegram is the mobile interface)
- The product does NOT include team collaboration features
- The product does NOT include billing/payment integration for MVP
- The product does NOT include push notifications from the web app (Telegram handles notifications)

---

## 7. Core User Journeys

### Journey 1: Task Creation and Breakdown

1. User creates a task via web or Telegram (e.g., "Prepare AI competition pitch")
2. System stores the task
3. User requests AI breakdown
4. AI returns: Task → Subtasks → Tiny Step
5. User sees the breakdown in web and Telegram

### Journey 2: Focus Session

1. User starts a Pomodoro timer on the web (25 min default)
2. System creates a FocusSession record
3. Timer counts down on the frontend
4. User can mark session as completed or cancelled
5. System updates session record
6. Deterministic logic scores the session

### Journey 3: Task Status Update

1. User marks a task/subtask as done, skipped, failed, or stuck
2. System creates a TaskEvent record
3. If "stuck", AI generates a helper response
4. If "failed", a BlockerLog is created
5. Pattern tracking updates

### Journey 4: Journal and Reflection

1. User writes a short journal entry (morning or evening)
2. System stores the Journal record
3. User requests AI review
4. AI classifies any blockers and returns a gentle reflection prompt
5. BlockerLog entries are created from classified blockers

### Journey 5: Nightly Insight

1. Scheduler runs nightly job (e.g., 9 PM local)
2. System collects today's tasks, sessions, journals, habits
3. Deterministic metrics are computed first
4. AI generates a friendly summary sentence
5. AIInsight record is saved
6. Telegram sends a summary to connected users

### Journey 6: Telegram Interaction

1. User connects Telegram via web settings
2. User sends commands or messages to the bot
3. Bot responds with task list, reminders, or AI help
4. All activity is logged and synced to web dashboard

---

## 8. Main Features

| Feature | Description |
|---|---|
| Task Management | Create, read, update, delete tasks and subtasks |
| AI Task Breakdown | Convert large tasks into subtasks and a tiny step |
| Stuck Helper | When a task is marked stuck, AI suggests options |
| Pomodoro Timer | Start, complete, or cancel focus sessions |
| Journal | Submit short journal entries and check-ins |
| AI Journal Review | AI reviews journal and classifies blockers |
| Pattern Tracking | Deterministic computation of focus patterns |
| Nightly Insight | Daily AI summary of productivity patterns |
| Weekly Summary | Weekly AI summary of focus patterns |
| Telegram Bot | Create tasks, receive reminders, get summaries via Telegram |
| Swagger Docs | Full API documentation |

---

## 9. Feature Priority Table

| Priority | Features |
|---|---|
| **Must-have (MVP)** | Task CRUD, Subtask CRUD, AI task breakdown, Tiny step generation, Pomodoro sessions, Task status updates (done/skipped/failed/stuck), Journal submission, Pattern tracking (deterministic), Nightly AI insight, Weekly AI summary, Telegram reminders, Swagger UI |
| **Should-have** | Habit tracking, Habit logs, Habit completion rate, Overfocus detection, Task rating, Journal review with blocker classification |
| **Could-have** | Task categories, Task priorities, Custom Pomodoro durations, Multiple Telegram commands, Daily morning check-in prompt |
| **Won't-have (post-MVP)** | Team collaboration, Mobile native app, Payment/billing, AI coaching sessions, Export data, Dark mode, Widget integration |

---

## 10. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend (React)                      │
│  Today Dashboard | Tasks | Timer | Journal | Insights | Settings │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS / REST API
┌──────────────────────────▼──────────────────────────────────┐
│                     Backend (Express.js)                      │
│  Routes → Controllers → Services → Repositories → Prisma    │
│                                                              │
│  Modules:                                                    │
│  ├─ AI Service (provider-agnostic)                          │
│  ├─ Telegram Bot (webhook receiver)                         │
│  ├─ Scheduler (cron jobs)                                   │
│  ├─ Analytics (deterministic patterns)                      │
│  └─ Pomodoro (timer state)                                  │
└──────┬─────────────────────────┬────────────────────────────┘
       │                         │
       ▼                         ▼
┌─────────────┐          ┌─────────────────┐
│ PostgreSQL  │          │ Telegram Bot API │
│  (Prisma)   │          │  (outbound msgs)  │
└─────────────┘          └──────────────────┘
```

---

## 11. Frontend Architecture

```
frontend/
├─ src/
│  ├─ pages/           # Route-level page components
│  ├─ components/     # Shared reusable UI components
│  ├─ features/       # Feature-scoped components
│  │  ├─ tasks/
│  │  ├─ focus/
│  │  ├─ journal/
│  │  ├─ insights/
│  │  └─ settings/
│  ├─ lib/            # Utilities, API client, helpers
│  ├─ hooks/          # Custom React hooks
│  ├─ api/            # API call wrappers (axios/fetch)
│  └─ App.jsx         # Root component with routing
└─ package.json
```

### Routing (React Router)

| Path | Page |
|---|---|
| `/` | Today Dashboard |
| `/tasks` | Task List |
| `/tasks/:taskId` | Task Detail |
| `/focus` | Focus Timer |
| `/journal` | Journal |
| `/insights` | Insights |
| `/settings` | Settings / Telegram Connect |

### State Management

- **Zustand** for global app state (user session, theme, connected Telegram account)
- **React state** for local component state
- **React Query / SWR** (optional) for server state
- No Redux for MVP

---

## 12. Backend Architecture

```
backend/
├─ src/
│  ├─ api/
│  │  └─ v1/
│  │     ├─ routes/       # Express routers
│  │     ├─ controllers/  # req/res handlers
│  │     └─ validators/   # Zod schemas
│  ├─ services/           # Business logic
│  ├─ repositories/       # Prisma queries
│  ├─ modules/
│  │  ├─ ai/              # AI provider wrapper + prompts
│  │  ├─ telegram/        # Telegram bot logic
│  │  ├─ scheduler/       # Cron job definitions
│  │  ├─ analytics/       # Deterministic pattern logic
│  │  └─ pomodoro/       # Pomodoro state helpers
│  ├─ config/             # Environment variable parsing
│  ├─ core/               # Constants, custom errors, helpers
│  ├─ db/                 # Prisma client instance
│  ├─ docs/               # Swagger JSDoc annotations
│  └─ app.js              # Express app setup
├─ prisma/
│  └─ schema.prisma
└─ package.json
```

### Direction of Dependencies

```
Routes → Controllers → Services → Repositories → Prisma
                                    ↑
Modules (AI, Telegram, Scheduler, Analytics, Pomodoro)
```

- **Controllers**: Only handle `req`, `res`, `next`. No business logic.
- **Services**: All business logic lives here. No `req`/`res`.
- **Repositories**: All Prisma queries live here. No business logic.
- **Modules**: Reusable utilities imported by services (AI, Telegram, etc.)

---

## 13. Telegram Bot Architecture

```
Telegram Bot (telegraf/grammY)
       │
       ▼
POST /api/v1/telegram/webhook
       │
       ▼
telegramController.processUpdate()
       │
       ▼
TelegramService.handleMessage()
       │
       ├── /start        → Welcome + onboarding
       ├── /tasks        → List today's tasks
       ├── /add <text>   → Create task
       ├── /journal      → Prompt journal entry
       ├── /insight      → Today's insight summary
       ├── Natural msg   → AI response (breakdown, stuck help)
       └── Reminders     → Scheduled outbound messages
```

### Telegram Webhook Flow

1. User sends message to Telegram bot
2. Telegram sends update to `POST /api/v1/telegram/webhook`
3. Backend validates and processes the update
4. Appropriate handler is called (command or natural message)
5. Bot sends response back to user via Telegram Bot API
6. Activity is logged to database

### Outbound Messages (Reminders / Summaries)

- Scheduler triggers outbound messages
- Service fetches users with due reminders or scheduled summaries
- Message is sent via Telegram Bot API `sendMessage`
- `Reminder` or `AiInsight` record is updated to `sent = true`

---

## 14. Scheduler Architecture

All schedulers are **database-backed cron jobs** running on the backend server.

```
backend/src/modules/scheduler/
├─ index.js              # Registers all cron jobs
├─ nightlyInsightJob.js
├─ weeklyInsightJob.js
└─ reminderCheckJob.js
```

### Cron Schedule

| Job | Schedule | Purpose |
|---|---|---|
| Reminder Check | Every 5 minutes | Send due reminders |
| Nightly Insight | Daily at 9 PM | Generate daily AI insight |
| Weekly Summary | Monday at 9 AM | Generate weekly pattern summary |

### Scheduler Rules

- All jobs are **idempotent** — running twice must not cause double results
- All jobs are logged in the `SchedulerRun` table
- Duplicate reminder sends are prevented with `sent` flag
- Jobs are skipped if a previous run of the same job is still in progress

---

## 15. AI Architecture

### Provider-Agnostic Design

```
backend/src/modules/ai/
├─ index.js              # Exported AI service functions (generateText, generateJSON)
├─ providers/
│  ├─ adacode.js         # adaCODE AI provider (primary)
│  ├─ anthropic.js       # Anthropic Claude API implementation
│  ├─ openai.js          # OpenAI API implementation
│  └─ openrouter.js      # OpenRouter compatible API
├─ prompts/
│  ├─ taskBreakdown.js   # Task → subtasks + tiny step (with RAG context support)
│  ├─ stuckHelper.js     # Stuck options + encouraging note (with RAG context support)
│  ├─ tinyStep.js
│  ├─ journalReview.js
│  ├─ dailyInsight.js
│  └─ weeklySummary.js
├─ memory/               # AI Memory & RAG Layer (IMPLEMENTED)
│  ├─ embeddings.js      # KoboILM embeddings provider + L2 normalize + SHA-256 hash
│  ├─ bm25.js            # BM25 keyword search (pure JS, no deps)
│  ├─ cache.js           # L1 in-memory Map (5-min TTL)
│  └─ vectorStore.js     # Hybrid retrieval: BM25 + vector cosine similarity
└─ schemas/              # Expected JSON output schemas
   ├─ taskBreakdown.js
   ├─ tinyStep.js
   ├─ stuckHelper.js
   ├─ journalReview.js
   └─ insight.js
```

### AI Provider Switching

To switch providers, set `AI_PROVIDER=adacode|anthropic|openai|openrouter` in `.env`.
The `AiService` factory reads this and returns the correct provider.

### Embeddings Provider

Uses `EMBEDDINGS_PROVIDER=koboillm` with OpenAI-compatible API at `https://api.koboillm.com/v1`.
Model: `text-embedding-3-small` (1536 dimensions).
Config fields: `KOBOILLM_API_KEY`, `KOBOILLM_BASE_URL`, `EMBEDDINGS_MODEL`.

### AI Usage Rules

| Use AI For | Don't Use AI For |
|---|---|
| Natural language task breakdown | Reminder due date calculation |
| Tiny step suggestion | Pomodoro timer math |
| Journal reflection | Focus score calculation |
| Blocker classification | Task completion tracking |
| Friendly insight wording | Database queries |
| Weekly pattern summary | Authentication |
| **Text embeddings (RAG)** | **Deterministic scores** |

### AI Output Validation

All AI responses must be validated against a Zod schema before saving to the database.
Invalid responses trigger a safe fallback (log error, return null, don't crash).

### AI Memory & RAG (Implemented)

- **TaskEmbedding** model in PostgreSQL stores L2-normalized vectors as JSONB
- **BM25** keyword search (fast, no API cost) → top 20 candidates
- **Vector cosine similarity** (in-app, dot product on normalized vectors) → top 5
- **Hybrid score**: `0.4 * BM25 + 0.6 * Vector` → top 3 for prompt context
- **Cache**: L1 (in-memory Map, 5-min TTL) + L2 (PostgreSQL TaskEmbedding table)
- **Fire-and-forget indexing**: Task creation triggers background embedding generation
- **Cold start handling**: Returns pure AI generation when no similar tasks exist
- **30-day sliding window**: Only tasks from last 30 days are included in retrieval corpus to keep suggestions relevant to current workflow patterns (configurable via `RAG_RETENTION.RECENT_TASK_DAYS`)

---

## 16. Data Flow Examples

### Example 1: Task Breakdown Flow

```
User (web) → POST /api/v1/tasks
          → TaskController.createTask()
          → TaskService.createTask()
          → TaskRepository.create()
          → Prisma → PostgreSQL

User → POST /api/v1/tasks/:id/breakdown
     → TaskController.breakdownTask()
     → TaskService.breakdownTask()
     → AiService.generateBreakdown(task)
     → AI provider (Claude/OpenAI)
     → Zod validation of AI output
     → SubtaskRepository.createMany()
     → Return { task, subtasks, tinyStep }
```

### Example 2: Focus Session Flow

```
User → POST /api/v1/focus-sessions
    → FocusSessionController.startSession()
    → FocusSessionService.startSession()
    → FocusSessionRepository.create()
    → Return { sessionId, startedAt, plannedMinutes }

Frontend timer counts down (no backend ticks)

User → PATCH /api/v1/focus-sessions/:id/complete
    → FocusSessionController.completeSession()
    → FocusSessionService.completeSession()
    → FocusSessionRepository.update()
    → AnalyticsService.scoreSession()
    → AnalyticsService.detectOverfocus()
    → Return { session, score }
```

### Example 3: Nightly Insight Flow

```
Scheduler (9 PM)
  → SchedulerService.runNightlyInsight()
  → For each active user:
     → AnalyticsService.computeDailyMetrics(userId, date)
     → AiService.generateDailyInsight(metrics)
     → AiInsightRepository.create()
     → TelegramService.sendSummary(userId, insight)
     → SchedulerRunRepository.logRun()
```

---

## 17. Deployment Plan

### Backend

| Option | Notes |
|---|---|
| Railway | Easiest — supports Node.js, Postgres, cron |
| Render | Good free tier, long cold starts |
| Fly.io | Best for global latency, more config needed |

**Requirements:**
- Node.js 18+
- Environment variables set
- PostgreSQL connection string
- Telegram Bot Token
- AI API key

### Frontend

| Option | Notes |
|---|---|
| Vercel | Fastest deploy, good React support |
| Netlify | Drag-and-drop, good for static |

**Requirements:**
- `VITE_API_BASE_URL` pointing to backend

### Database

| Option | Notes |
|---|---|
| Supabase | Best free tier, built-in auth optional |
| Neon | Serverless Postgres, scales to zero |
| Railway Postgres | Good if using Railway for backend |

### Telegram Webhook Setup

1. Set `TELEGRAM_BOT_TOKEN` in backend environment
2. Backend must have a public HTTPS URL
3. On startup (or via admin endpoint), call Telegram API to set webhook
4. Telegram sends all bot updates to `https://your-domain.com/api/v1/telegram/webhook`

### Environment Variables Summary

```env
# Backend
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://...
TELEGRAM_BOT_TOKEN=...
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=...
OPENAI_API_KEY=...
# OR
OPENROUTER_API_KEY=...
CORS_ORIGIN=http://localhost:5173

# Frontend
VITE_API_BASE_URL=http://localhost:3000
```

---

## 18. Security Considerations

| Concern | Mitigation |
|---|---|
| API authentication | Simple token-based auth for MVP (JWT or API key in header) |
| Telegram webhook | Validate `X-Telegram-Webhook-Secret` or `chat_id` ownership |
| AI prompt injection | Validate and sanitize all user input before inserting into prompts |
| Database access | Prisma parameterized queries (default) |
| CORS | Whitelist only the frontend origin |
| Secrets in code | All secrets in `.env`, never committed |
| Swagger access | Protect `/api-docs` with basic auth in production |
| Rate limiting | Express rate limiter on public endpoints |
| Input validation | Zod validation on every endpoint |

---

## 19. Safety Boundaries for Mental-Health Language

This product is a **productivity and reflection tool**, not a medical or clinical tool.

### Safe Language

Always use:
- "focus pattern"
- "task friction"
- "blocker"
- "reflection"
- "personal productivity insight"
- "habit tracking"
- "CBT/DBT-inspired reflection prompts"
- "gentle suggestion"
- "pattern noticed over time"

### Never Use

Do NOT write, say, or imply:
- "diagnose ADHD"
- "detect mental illness"
- "clinical assessment"
- "medical advice"
- "treat"
- "therapy"
- "disorder"
- "symptom"
- "condition"

### Example Safe Copy

> "You often start coding tasks in the evening and tend to work past your planned break time. This can be useful, but sometimes it means other tasks get moved to the next day. Would you like to try a shorter timer?"

### Example Unsafe Copy (NEVER)

> "Your focus patterns show ADHD-like hyperfocus symptoms."

---

## 20. MVP Demo Scenario

**Setup:** One demo user connected to the web app and Telegram.

**Day-in-life demo flow:**

1. User opens web dashboard → sees empty task list
2. User types "Prepare AI competition pitch" in the task form → task is created
3. User clicks "Break Down" on the task → AI returns 5 subtasks + tiny step
4. User starts a 25-minute Pomodoro timer → timer runs
5. After 25 minutes, user marks session complete → session is saved
6. User marks the first subtask as done → event is logged
7. User marks second subtask as "stuck" → AI returns 3 options
8. User submits journal: "I got distracted by social media but managed to finish the first two steps" → journal saved
9. User requests AI review → AI classifies "distraction" as a minor blocker
10. Scheduler fires at 9 PM → nightly insight generated and sent to Telegram
11. User opens Telegram → sees summary: "Today you completed 2 subtasks and finished one focus session. You mentioned some distraction — consider a shorter work block tomorrow."
