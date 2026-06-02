# FocusFlow AI - System Design Document (SDD)

**Version:** 1.0  
**Last Updated:** 2026-05-22  
**Status:** Production-Ready MVP

---

## 1. Executive Summary

FocusFlow AI is a productivity and reflection tool designed to help users manage tasks, track focus sessions, and receive AI-powered insights. The system uses a 3-tier architecture with React frontend, Node.js/Express backend, and PostgreSQL database.

**Key Features:**
- Task management with AI-powered breakdown
- Pomodoro timer with subtask workflow
- Behavior pattern analysis
- AI-generated daily/weekly insights
- Journal with AI review
- Telegram bot integration (planned)

**Technology Stack:**
- Frontend: React 18 + Vite + Tailwind CSS + Zustand
- Backend: Node.js 20 + Express.js + Prisma ORM
- Database: PostgreSQL 15
- AI: adaCODE, Anthropic Claude, OpenAI, OpenRouter

---

## 2. System Architecture

### 2.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│  PRESENTATION LAYER (Port 5173)                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  React SPA (Vite)                               │   │
│  │  - Pages (Tasks, Timer, Insights, Journal)     │   │
│  │  - Components (UI primitives, features)        │   │
│  │  - State Management (Zustand)                  │   │
│  │  - API Client (Axios + interceptors)           │   │
│  └─────────────────────────────────────────────────┘   │
└────────────────────┬────────────────────────────────────┘
                     │ HTTP/REST (JSON)
                     │ Auth: X-API-Key header
                     ↓
┌─────────────────────────────────────────────────────────┐
│  APPLICATION LAYER (Port 3000)                          │
│  ┌─────────────────────────────────────────────────┐   │
│  │  Express.js REST API                            │   │
│  │  ├─ Middleware (CORS, Auth, Validation)        │   │
│  │  ├─ Routes (RESTful endpoints)                 │   │
│  │  ├─ Controllers (Request/Response handling)    │   │
│  │  ├─ Services (Business logic)                  │   │
│  │  ├─ Repositories (Data access)                 │   │
│  │  └─ Modules (AI, Scheduler, Telegram)          │   │
│  └─────────────────────────────────────────────────┘   │
└────────────────────┬────────────────────────────────────┘
                     │ Prisma ORM
                     │ SQL queries
                     ↓
┌─────────────────────────────────────────────────────────┐
│  DATA LAYER (Port 5432)                                 │
│  ┌─────────────────────────────────────────────────┐   │
│  │  PostgreSQL Database                            │   │
│  │  - 14+ tables (User, Task, Subtask, etc.)     │   │
│  │  - JSONB for embeddings & metadata            │   │
│  │  - Indexes for performance                     │   │
│  └─────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘

External Services:
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│  adaCODE AI  │  │ Anthropic AI │  │  OpenAI API  │
└──────────────┘  └──────────────┘  └──────────────┘
```

### 2.2 Backend Architecture (Layered)

```
Request Flow:
HTTP Request
    ↓
Middleware Stack
    ├─ Helmet (security headers)
    ├─ CORS (cross-origin)
    ├─ Morgan (logging)
    ├─ express.json() (body parser)
    ├─ Auth (API key validation)
    └─ Validator (Zod schema)
    ↓
Router (routes/*.routes.js)
    ↓
Controller (controllers/*.controller.js)
    - Handles req/res
    - Calls service methods
    - Returns JSON response
    ↓
Service (services/*.service.js)
    - Business logic
    - Orchestrates repositories
    - Calls AI modules
    - Returns plain objects
    ↓
Repository (repositories/*.repository.js)
    - Prisma queries only
    - Returns plain objects
    ↓
Prisma ORM
    ↓
PostgreSQL Database
```

**Key Principles:**
- **Separation of Concerns:** Each layer has a single responsibility
- **No Layer Skipping:** Controllers must call services, services must call repositories
- **No Direct DB Access:** All database queries go through Prisma via repositories
- **No Business Logic in Controllers:** Controllers only handle HTTP concerns

---

## 3. Data Model

### 3.1 Core Entities

```
User
├─ Task (1:N)
│  ├─ Subtask (1:N)
│  │  └─ SubtaskRating (1:1)
│  ├─ TaskTimer (1:1)
│  └─ TaskEmbedding (1:1)
├─ FocusSession (1:N)
│  └─ SrformanceLog (1:N)
├─ Journal (1:N)
├─ DailyInsight (1:N)
├─ WeeklyInsight (1:N)
├─ ReflexiveQuestion (1:N)
│  └─ ReflexiveQuestionResponse (1:1)
├─ DailySummary (1:N)
├─ WeeklySummary (1:N)
├─ SubtaskPatternSummary (1:N)
├─ UserBehaviorProfile (1:1)
└─ TimerTemplate (1:N)
```

### 3.2 Key Tables

**User**
- `id` (UUID, PK)
- `email` (unique, nullable)
- `name` (nullable)
- `apiKey` (unique, indexed) ← **Authentication**
- `timezone` (default: UTC)
- `createdAt`, `updatedAt`

**Task**
- `id` (UUID, PK)
- `userId` (UUID, FK → User)
- `title` (string, max 300)
- `description` (text, nullable)
- `status` (enum: peogress, done, skipped, failed, stuck)
- `category` (string, nullable)
- `plannedMinutes` (int, nullable)
- `tags` (string[], default: [])
- `scheduledStartAt`, `startedAt`, `completedAt` (timestamps)
- `timerTemplateId` (UUID, FK → TimerTemplate, nullable)
- `autoProgressSubtasks` (boolean, default: false)
- `currentSubtaskId` (UUID, FK → Subtask, nullable)
- `deletedAt` (soft delete)
- `createdAt`, `updatedAt`

**Subtask**
- `id` (UUID, PK)
- `taskId` (UUID, FK → Task)
- `title` (string, max 200)
- `status` (enum: pending, in_progress, done, skipped)
- `position` (int, for ordering)
- `plannedMinutes` (int, nullable)
- `startedAt`, `completedAt` (timestamps)
- `createdAt`, `updatedAt`

**FocusSession**
- `id` (UUID, PK)
- `userId` (UUID, FK → User)
- `taskId` (UUID, FK → Task, nullable)
- `subtaskId` (UUID, FK → Subtask, nullable)
- `plannedMinutes` (int)
- `actualMinutes` (int, nullable)
- `status` (enum: active, completed, cancelled, expired)
- `startedAt`, `completedAt`, `cancelledAt` (timestamps)
- `alarmElapsedAt` (timestamp, nullable) ← Timer hit 0:00
- `delayMinutes` (int, nullable) ← Overrun time
- `sessionType` (enum: work, short_break, long_break)
- `createdAt`, `updatedAt`askPatternSummary** (Precomputed)
- `id` (UUID, PK)
- `userId` (UUID, FK → User)
- `groupKey` (string) ← Grouping identifier
- `groupLabel` (string) ← Human-readable label
- `avgRating` (float)
- `avgDelayMinutes` (float)
- `completionRate` (float)
- `totalCount` (int)
- `avoidanceScore` (float, 0-1)
- `trend` (enum: up, down, stable)
- `exampleTitles` (string[])
- `lastComputedAt` (timestamp)
- `createdAt`, `updatedAt`

### 3.3 Indexes

**Critical Indexes:**
- `User.apiKey` (unique, for auth lookups)
- `Task.userId` (for user's tasks)
- `Task.status` (for filtering)
- `Subtask.taskId` (for task's subtasks)
- `FocusSession.userId` (for user's sessions)
- `FocusSession.status` (for active session lookup)
- `DailySummary(userId, date)` (unique, for upsert)
- `WeeklySummary(userId, weekNumber, year)` (unique, for upsert)

---

## 4. API Design

### 4.1 RESTful Principles

**Base URL:** `http://localhost:3000/api/v1`

**Authentication:** All endpoints (except `/health`) require `X-API-Key` header

**Response Format:**
```json
// Success
{
  "success": true,
  "data": { ... }
}

// Error
{
  "error": "Error message",
  "code": "ERROR_CODE"
}
```

### 4.2 Endpoint Categories

**Tasks:** `/tasks`
- `GET /tasks` - List tasks
- `POST /tasks` - Create task
- `GET /tasks/:taskId` - Get task detail
- `PATCH /tasks/:taskId` - Update task
- `DELETE /tasks/:taskId` - Soft delete task
- `POST /tasks/:taskId/breakdown` - AI task breakdown
- `POST /tasks/:taskId/stuck` - AI stuck helper
- `POST /tasks/:taskId/rating` - Rate task

**Subtasks:** `/tasks/:taskId/subtasks`
- `GET /tasks/:taskId/subtasks` - List subtasks
- `POST /tasks/:taskId/subtasks` - Create subtask
- `PATCH /tasks/:taskId/subtasks/:subtaskId` - Update subtask
- `DELETE /tasks/:taskId/subtasks/:subtaskId` - Dte subtask
- `POST /tasks/:taskId/subtasks/:subtaskId/rate` - Rate subtask
- `PUT /tasks/:taskId/subtasks/reorder` - Reorder subtasks

**Timer:** `/timer`
- `POST /timer/sessions` - Start focus session
- `GET /timer/sessions/active` - Get active session
- `GET /timer/sessions` - List sessions
- `POST /timer/sessions/:sessionId/complete` - Complete session
- `POST /timer/sessions/:sessionId/cancel` - Cancel session
- `GET /timer/stats` - Get timer statistics

**Task Timer Workflow:** `/task-timer`
- `POST /task-timer/:taskId/start` - Start task workflow
- `POST /task-timer/:taskId/next` - Move to next subtask
- `POST /task-timer/:taskId/skip/:subtaskId` - Skip subtask
- `GET /task-timer/:taskId/status` - Get workflow status

**Patterns:** `/patterns`
- `GET /patterns/summary` - Get all patterns
- `GET /patterns/avoidance` - Get avoidance patterns
- `GET /patterns/energy` - Get energy/focus patterns

**Insights:** `/insights`
- `GET /insights` - List insights
- `POST /insights/daily` - Generate daily insight
- `GET /insights/journal/:journalId` - Get journal insight

**Journals:** `/journals`
- `GET /journals` - List journals
- `POST /journals` - Create journal

**Reflexive Questions:** `/reflexive-questions`
- `GET /reflexive-questions/pending` - Get pending questions
- `POST /reflexive-questions/:questionId/respond` - Respond to question

**Complete mapping:** See `docs/API_ENDPOINT_AUDIT.md`

---

## 5. Authentication & Security

### 5.1 API Key Authentication

**Flow:**
1. User receives API key (from seed data or admin)
2. User enters API key in Settings page
3. Frontend stores in Zustand → `localStorage["focusflow-app"]`
4. API client reads from Zustand store
5. Axios interceptor adds `X-API-Key` header tots
6. Backend auth middleware validates key against `User.apiKey`
7. If valid: attach `req.userId`, continue
8. If invalid: return 401 UNAUTHORIZED

**Storage Architecture:**
```javascript
// Frontend: Settings.jsx
setApiKey("ff_demo_...") 
  ↓
// Zustand store (lib/store.js)
localStorage["focusflow-app"] = {
  state: {
    apiKey: "ff_demo_1ebe3952b2cd434ba2945e8324f34342",
    user: null,
    ...
  }
}
  ↓
// API client (lib/api.js)
const getApiKeyFromStore = () => {
  const stored = localStorage.getItem("focusflow-app");
  return JSON.parse(stored)?.state?.apiKey || null;
};
  ↓
// Axios interceptor
config.headers["X-API-Key"] = apiKey;
  ↓
// Backend middleware (middleware/auth.js)
const user = await UserRepository.findByApiKey(apiKey);
if (!user) throw new UnauthorizedError();
req.userId = user.id;
```

### 5.2 Security Measures

**Backend:**
- Helmet.js for security headers
- CORS restricted to `http://localhost:5173`
- Input validation with Zod schemas
- SQL injection prevention via Prisma ORM
- No secrets in code (all in `.env`)
- Error messages don't leak sensitive info

**Frontend:**
- API key stored in localStorage (encryptedction)
- No sensitive data in URL params
- HTTPS in production
- XSS prevention via React's built-in escaping

**Database:**
- Unique constraint on `User.apiKey`
- Soft deletes for tasks (preserves history)
- Indexes on frequently queried columns

---

## 6. AI Integration

### 6.1 AI Providers

**Supported Providers:**
1. **adaCODE** (default) - Primary AI provider
2. **Anthropic Claude** - Fallback/alternative
3. **OpenAI GPT** - Fallback/alternative
4. **OpenRouter** - Multi-model gateway

**Configuration:**
```env
AI_PROVIDER=adacode
ADACODE_API_KEY=...
ANTHROPIC_API_KEY=...
OPENAI_API_KEY=...
OPENROUTER_API_KEY=...
```

### 6.2 AI Use Cases

**B.1 Task Breakdown** (`/tasks/:taskId/breakdown`)
- Input: Task title + description
- Output: Array of subtasks + tiny first step
- Prompt: `modules/ai/prompts/taskBreakdown.js`
- Schema: `modules/ai/schemas/taskBreakdown.js`

**B.2 Stuck Helper** (`/tasks/:taskId/stuck`)
- Input: Task context + stuck duration
- Output: 3 options (simplify, skip, break down)
- Prompt: `modules/ai/prompts/stuckHelper.js`
- Schema: `modules/ai/schemas/stuckHelper.js`

**B.3 Daily Insight** (Scheduler job)
- Input: DailySummary + patterns
- Output: Summary, wins, patterns, tomorrow suggestion
- Prompt: `modules/ai/prompts/dailyInsight.js`
- Schema: `modules/ai/schemas/dailyInsight.js`

**B.4 Weekly Insight** (Scheduler job)
- Input: WeeklySummary + patterns
- Output: Weekly reflection + actionable tips
- Prompt: `modules/ai/prompts/weeklyInsight.js`
- Schema: `modules/ai/schemas/weeklyInsight.js`

**B.5 Journal Review** (`/insights/journal/:journalId`)
- Input: Journal entry text
- Output: Reflection + patterns noticed
- Prompt: `modules/ai/prompts/journalReview.js`
- Schema: `modules/ai/schemas/journalReview.js`

**B.6 Reflexive Questions** (Scheduler job)
- Input: UserBehaviorProfile + recent activity
- Output: Personalized reflection question
- Prompt: `modules/ai/prompts/reflexiveQuestion.js`
- Schema: `modules/ai/schemas/reflexiveQuestion.js`

### 6.3 AI Memory & RAG

**Embeddings:**
- Provider: adaCODE embeddings API
- Storage: PostgreSQL JSONB (`TaskEmbedding.embedding`)
- Dimension: 1536 (OpenAI-compatible)
- Normalization: L2-normalized for cosine similarity

**Retrieval:**
- **BM25** (keyword-based) for exact matches
- **Cosine similarity** (ased) for semantic matches
- **Hybrid:** Combine both with weighted scoring
- Cache: SHA-256 hash of normalized input

**No External Vector DB:**
- Embeddings stored in PostgreSQL JSONB
- In-app cosine similarity calculation
- Sufficient for MVP scale (<10k tasks per user)

---

## 7. Scheduler Jobs

### 7.1 Cron Jobs (node-cron)

**Job Schedule:**
```javascript
{
  nightly_summary: "0 23 * * *",      // 11 PM daily
  weekly_summary: "0 6 * * 1",        // 6 AM Monday
  update_behavior_profile: "0 0 * * *", // Midnight daily
  learn_subtask_patterns: "0 1 * * *",  // 1 AM daily
  generate_daily_insight: "0 21 * * *", // 9 PM daily
  generate_weekly_insight: "0 8 * * 1", // 8 AM Monday
  generate_reflexive_questions: "0 */2 * * *" // Every 2 hours
}
```

### 7.2 Job Descriptions

**nightly_summary** (`jobs/computeDailySummary.job.js`)
- Computes `DailySummary` for each active user
- Aggregates: tasks completed, focus minutes, blockers
- Upsert to database (unique: userId + date)

**weekly_summary** (`jobs/computeWeeklySummary.job.js`)
- Computes `WeeklySummary` from 7 `DailySummary` records
- Aggregates: weekly totals, trends, consistency
- Upsert to database (unique: userId + weekNumber + year)

**update_behavior_profile** (`jobs/updateBehaviorProfile.job.js`)
- Updates `UserBehaviorProfile` with recent patterns
- Tracks: high-quality windows, overfocus, blocker frequency
- Used for reflexive question triggers

**learn_subtask_patterns** (`jobs/computeSubtaskPatterns.job.js`)
- Groups subtasks by similarity (keyword/position/semantic)
- Computes: avg rating, delay, completion rate
- Detects avoidance patterns
- Stores in `SubtaskPatternSummary`

**generate_daily_insight** (`jobs/generateDailyInsight.job.js`)
- Calls AI with `DailySummary` + patterns
- Generates personalized daily insight
- Storin `DailyInsight`

**generate_weekly_insight** (`jobs/generateWeeklyInsight.job.js`)
- Calls AI with `WeeklySummary` + patterns
- Generates weekly reflection
- Stores in `WeeklyInsight`

**generate_reflexive_questions** (`jobs/generateReflexiveQuestions.job.js`)
- Checks `UserBehaviorProfile` for triggers
- Generates personalized reflection questions
- Stores in `ReflexiveQuestion`

### 7.3 Idempotency

**All jobs are idempotent:**
- Check `SchedulerRun` status before running
- Use **upsert** for summary tables (unique constraints)
- Skip if already processed
- Log start, completion, errors to `SchedulerRun`

---

## 8. Frontend Architecture

### 8.1 Directory Structure

```
frontend/src/
├─ api/                  ← API call functions
│  ├─ tasks.js
│  ├─ timer.js
│  ├─ patterns.js
│  └─ ...
├─ components/
│  ├─ ui/               ← Primitive components
│  │  ├─ Button.jsx
│  │  ├─ Card.jsx
│  │  └─ ...
│  └─ layout/           ← Layout components
│     └─ Navbar.jsx
├─ features/            ← Feature-scoped components
│  ├─ tasks/
│  ├─ timer/
│  └─ insights/
├─ hooks/               ← Custom React hooks
│  ├─ useTasks.js
│  └─ useInsights.js
├─ li              ← Utilities
│  ├─ api.     ← Axios instance
│  ├─ store.js         ← Zustand stores
│  └─ utils.js
├─ pages/               ← Route-level components
│  ├─ Dashboard.jsx
│  ├─ Tasks.jsx
│  ├─ FocusTimer.jsx
│  ├─ Insights.jsx
│  └─ ...
├─ App.jsx              ← Root + routing
└─ main.jsx             ← Entry point
```

### 8.2 State Management (Zustand)

**App Store** (`useAppStore`)
- `apiKey` - User's API key
- `user` - User profile
- `telegramConnected` - Telegram connection status
- `sidebarOpen` - UI state
- `currentTaskId` - Active task tracking

**Timer Store** (`useTimerStore`)
- `isRunning`, `isPaused` - Timer state
- `totalSeconds`, `remainingSeconds` - Time tracking
- `sonId`, `taskId`, `subtaskId` - Session context
- `alarmFiredAt`, `isExpired` - Alarm state

**Persistence:**
- Zustand middleware: `persist`
- Storage key: `localStorage["focusflow-app"]`
- Partial persistence (only selected fields)

### 8.3 Routing

**React Router v6:**
```jsx
<Routes>
  <Route path="/" element={<Dashboard />} />
  <Route path="/tasks" element={<Tasks />} />
  <Route path="/tasks/:taskId" element={<TaskDetail />} />
  <Route path="/tasks/:taskId/workflow" element={<TaskTimerWorkflow />} />
  <Route path="/focus" element={<FocusTimer />} />
  <Route path="/journal" element={<Journal />} />
  <Route path="/insights" element={<Insights />} />
  <Route path="/insights/patterns" element={<PatternInsights />} />
  <Route path="/settings" element={<Settings />} />
</Routes>
```

---

## 9. Deployment

### 9.1 Development

**Start Backend:**
```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run dev
```

**Start Frontend:**
```bash
cd frontend
npm install
npm run dev
```

**Access:**
- Frontend: http://localhost:5173
- Backend: http://localhost:3000
- Swagger: http://localhost:3000/api-docs

### 9.2 Production (Planned)

**Backend:**
- Deploy to: Railway, Render, or AWS ECS
- Environment: Node.js 20+
- Database: Managed PostgreSQL (Railway, Supabase, AWS RDS)
- Secrets: Environment variables (not in code)

**Frontend:**
- Deploy to: Vercel, Netlify, or Cloudflare Pages
- Build: `npm run build` → static files
- Environment: `VITE_API_BASE_URL` → production API URL

**Database Migrations:**
- Use Prisma Migrate: `npx prisma migrate deploy`
- Never use `db push` in production

---

## 10. Testing Strategy

### 10.1 BackTesting

**Unit Tests:**
- Services: Business logic validation
- Repositories: Data access patterns
- AI Modules: Prompt generation, schema validation

**Integration Tests:**
- API endpoints: Request/response validation
- Database: Prisma queries
- Scheduler jobs: Idempotency, data integrity

**Tools:**
- Jest or Vitest
- Supertest (API testing)
- Prisma test database

### 10.2 Frontend Testing

**Unit Tests:**
- Components: Rendering, props
- Hooks: State management
- Utils: Helper functions

**Integration Tests:**
- API calls: Mock responses
- User flows: Multi-step interactions

**E2E Tests:**
- Playwright or Cypress
- Critical paths: Login → Create task → Start timer → Complete

**Tools:**
- Vitest + React Testing Library
- Playwright (E2E)

---

## 11. Performance Considerations

### 11.1 Database Optimization

**Indexes:**
- All foreign keys indexed
- Frequently queried columns indexed
- Composite indexes for common queries

**Query Optimization:**
- Use `select` to limit fields
- Use `include` sparingly (avoid N+1)
- Paginate large result sets

**Caching:**
- AI embeddings cached by SHA-256 hash
- Pattern summaries precomputed (not on-demand)

### 11.2 API Optimization

**Response Size:**
- Paginate list endpoints (default: 20 items)
- Use field selection where applicable
- Compress responses (gzip)

**Rate Limiting:**
- Removed for development
- Re-add in production with reasonable limits

### 11.3 Frontend Optimization

**Code Splitting:**
- Route-based splitting (React.lazy)
- Component lazy loading

**State Management:**
- Zustand (lightweight, no boilerplate)
- Persist only essential state

**Asset Optimization:**
- Vite build optimization
- Image lazy loading
- Icon tree-shaking (lucide-react)

---

## 12. Monitoring & Logging

### 12.1 Backend Logging

**Morgan:** HTTP request logging
```
::1 - GET /api/v1/tasks HTTP/1.1 200 - 12.345 ms
```

**Custom Logging:**
- `console.log` for info
- `console.error` for errors
- Prefix: `[Module] Message`

**Production:**
- Use structured logging (Winston, Pino)
- Log to file + external service (Datadog, Sentry)

### 12.2 Error Tracking

**Backend:**
- Global error handler (`core/errors.js`)
- Typed errors: `UnauthorizedError`, `ValidationError`, `NotFoundError`
- Stack traces in development only

**Frontend:**
- Error boundaries (React)
- API error interceptor
- User-friendly error messages

**Production:**
- Sentry for error tracking
- Alert on critical errors

---

## 13. Known Issues & Fixes

### 13.1 Fixed Issues

✅ **Storage Mismatch Bug**
- **Issue:** API key saved to Zustand but read from different localStorage key
- **Impact:** All API calls returned 401 UNAUTHORIZED
- **Fix:** Updated `api.js` to read from Zustand store
- **File:** `frontend/src/lib/api.js`
- **Date:** 2026-05-22

✅ **Rate Limiting Too Restrictive**
- **Issue:** 100 requests per 15 minutes blocked development
- **Impact:** "Too many requests" error during testing
- **Fix:** Removed rate limiting middleware
- **File:** `backend/src/app.js`
- **Date:** 2026-05-22

✅ **Pattern Endpoint Mismatch**
- **Issue:** Frontend called `/patterns/subtask-summary`, backend had `/patterns/summary`
- **Impact:** "Gagal memuat data pola" error
- **Fix:** Updated frontend to call correct endpoint
- **File:** `frontend/src/api/patterns.js`
- **Date:** 2026-05-22

### 13.2 Open Issues

None currently.

---

## 14. Future Enhancements

### 14.1 Planned Features

**Phase 2:**
- Telegram bot full integration
- Mobile-responsive improvements
- Dark mode
- Export data (CSV, JSON)

**Phase 3:**
- Team collaboration
- Shared tasks
- Activity feed
- Notifications

**Phase 4:**
- Mobile native app (React Native)
- Offline mode
- Calendar integration
- Third-party integrations (Notion, Todoist)

### 14.2 Technical Debt

**Backend:**
- Add comprehensive test coverage (target: 80%)
- Implement proper logging (Winston/Pino)
- Add API versioning strategy
- Implement database migrations (Prisma Migrate)

**Frontend:**
- Add E2E tests (Playwright)
- Implement error boundaries
- Add loading skeletons
- Optimize bundle size

**Infrastructure:**
- Set up CI/CD pipeline
- Add staging envi- Implement database backups
- Add monitoring/alerting

---

## 15. References

### 15.1 Documentation

- **API Endpoint Audit:** `docs/API_ENDPOINT_AUDIT.md`
- **CLAUDE.md:** Project instructions for AI agents
- **RULES.md:** Coding rules and conventions
- **Swagger UI:** http://localhost:3000/api-docs

### 15.2 External Resources

- **Prisma Docs:** https://www.prisma.io/docs
- **Express.js:** https://expressjs.com
- **React:** https://react.dev
- **Zustand:** https://github.com/pmndrs/zustand
- **Tailwind CSS:** https://tailwindcss.com

---

**Document Version:** 1.0  
**Last Updated:** 202
**Next Review:** When adding major features or architectural changes
