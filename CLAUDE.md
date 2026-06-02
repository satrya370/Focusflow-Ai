# FocusFlow AI — AI Agent Instructions

This file tells future AI coding agents how to work in this repository. Follow these instructions exactly.

---

## Project Summary

**FocusFlow AI** is a productivity and reflection tool — not a medical or clinical tool. It helps users start tasks, break large tasks into manageable pieces, track focus sessions, journal their progress, and receive AI-powered personal productivity insights via a web dashboard and a Telegram bot.

**Important:** The product must never diagnose ADHD, depression, anxiety, or any mental health condition. Always use safe language: "focus pattern", "blocker", "task friction", "reflection", "personal productivity insight".

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Node.js + Express.js |
| Database | PostgreSQL + Prisma |
| AI Text | adaCODE (default), Anthropic, OpenAI, OpenRouter |
| AI Embeddings | adaCODE embeddings API (no external vector DB needed) |
| AI RAG | BM25 (keyword) + in-app cosine similarity (PostgreSQL JSONB) |
| Telegram | Telegraf (webhook mode) |
| Frontend | React + Tailwind CSS |
| API Docs | Swagger UI / OpenAPI |
| Scheduler | node-cron (database-backed) |
| State | Zustand (frontend), Prisma (backend) |

---

## Port & Service Configuration

| Service | Port | URL | Status |
|---------|------|-----|--------|
| **Frontend (Vite)** | 5173 | http://localhost:5173 | Development server |
| **Backend API** | 3000 | http://localhost:3000 | Express REST API |
| **PostgreSQL** | 5432 | localhost:5432/focusflowpg | Database |
| **Swagger Docs** | 3000 | http://localhost:3000/api-docs | API documentation |

**Environment Variables:**

Backend (`.env`):
```env
PORT=3000
DATABASE_URL=postgresql://postgres:password@localhost:5432/focusflowpg
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development
```

Frontend (`.env`):
```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

---

## Authentication & API Configuration

**API Key Storage:**
- Frontend uses **Zustand store** with localStorage persistence
- Storage key: `localStorage["focusflow-app"].state.apiKey`
- API client (`frontend/src/lib/api.js`) reads from Zustand store
- Backend validates via `X-API-Key` header in auth middleware

**Test API Key:**
```
ff_demo_1ebe3952b2cd434ba2945e8324f34342
```

**Critical:** Frontend and backend must use the SAME storage mechanism. The API client reads from Zustand store, NOT from `localStorage["ff_api_key"]` directly.

**API Response Format:**
```json
// Success
{"success": true, "data": {...}}

// Error
{"error": "Error message", "code": "ERROR_CODE"}
```

**ror Codes:**
- `UNAUTHORIZED` - Missing or invalid API key
- `VALIDATION_ERROR` - Request validation failed
- `NOT_FOUND` - Resource not found
- `INTERNAL_ERROR` - Server error

**Middleware Stack (in order):**
1. Helmet (security headers)
2. CORS (origin: http://localhost:5173)
3. Morgan (request logging)
4. express.json() (body parser, limit: 1mb)
5. Auth middleware (per-route, validates X-API-Key)
6. Validator (per-route, Zod schema validation)
7. Error handler (global, always last)

**Note:** Rate limiting has been removed for development. Do not re-add without careful consideration of limits.

---

## Current MVP Scope

**In scope:**
- Task CRUD with subtasks
- AI task breakdown + tiny step generation
- AI stuck helper
- AI memory + RAG (BM25 + vector hybrid retrieval for task context)
- AI reflexive questions (behavior-triggered, based on UserBehaviorProfile)
- Pomodoro/focus sessions (frontend timer, backend records)
- Journal entries + AI review
- Deterministic pattern tracking (high-quality window, overfocus, blocker frequency)
- Precomputed summary pipeline (DailySummary → WeeklySummary → MonthlyReport)
- Nightly AI insight + weekly AI summary
- Telegram bot (commands + reminders)
- Swagger UI for all API endpoints

**Out of scope (not in MVP):**
- Team collaboration
- Mobile native app
- Payment/billing
- Push notifications from web
- Dark mode
- OAuth login

---

## Repository Structure

```
focusflow-ai/
├─ backend/
│  ├─ src/
│  │  ├─ api/v1/
│  │  │  ├─ routes/          ← Express routers
│  │  │  ├─ controllers/     ← req/res handlers only
│  │  │  └─ validators/     ← Zod schemas
│  │  ├─ services/          ← Business logic only
│  │  ├─ repositories/      ← Prisma queries only
│  │  ├─ modules/
│  │  │  ├─ ai/
│  │  │  │  ├─ providers/    ← adacode, anthropic, openai, openrouter
│  │  │  │  ├─ prompts/      ← All AI prompts (B.1–B.9 + new ones)
│  │  │  │  ├─ schemas/      ← Zod output schemas (validated after AI call)
│  │  │  │  └─ memory/       ← vectorStore, cache, reportPipeline, embeddings
│  │  │  ├─ telegram/
│  │  │  ├─ scheduler/       ← All cron jobs + new behavior/question jobs
│  │  │  ├─ analytics/
│  │  │  └─ pomodoro/
│  │  ├─ config/            ← Environment variables only
│  │  ├─ core/              ← Errors, helpers, constants
│  │  ├─ db/                ← Prisma client singleton
│  │  ├─ docs/              ← Swagger setup
│  │  └─ app.js             ← Express app
│  ├─ prisma/schema.prisma  ← 14+ models (incl. AI Memory models)
│  └─ package.json
├─ frontend/
│  ├─ src/
│  │  ├─ pages/             ← Route-level components
│  │  ├─ components/ui/     ← Primitive reusable components
│  │  ├─ features/          ← Feature-scoped components
│  │  │  └─ insights/       ← includes ReflexiveQuestionCard
│  │  ├─ hooks/             ← Custom React hooks
│  │  ├─ api/               ← API call functions
│  │  ├─ lib/               ← API client, utils
│  │  └─ App.jsx            ← Root + routing
│  └─ package.json
├─ docs/                     ← Design documents
├─ CLAUDE.md                ← This file
└─ RULES.md                 ← Coding rules
```

---

## Coding Rules Summary

See `RULES.md` for the full rules. The most important ones:

1. **Controllers → Services → Repositories → Prisma** (never skip layers)
2. **No `process.env` outside `config/`**
3. **Every endpoint needs Swagger JSDoc + Zod validation**
4. **AI output must be validated with Zod before saving**
5. **Never use AI for deterministic decisions (scores, reminders, auth)**
6. **Scheduler jobs must be idempotent**
7. **No mental health diagnosis language**
8. **Keep functions under 40 lines**
9. **No secrets in code — all in `.env`**

---

## How to Add a Backend Endpoint

**Step 1: Add Zod validator**
```
backend/src/api/v1/validators/<resource>.validators.js
```

**Step 2: Add Controller**
```
backend/src/api/v1/controllers/<resource>.controller.js
```
- Only handles req/res/next
- Calls service method
- Uses asyncHandler wrapper

**Step 3: Add Service**
```
backend/src/services/<resource>.service.js
```
- Business logic only, no req/res
- Calls repository methods
- Returns plain JS objects

**Step 4: Add Repository**
```
backend/src/repositories/<resource>.repository.js
```
- Prisma queries only
- Returns plain JS objects (not Prisma proxies)

**Step 5: Add Route with Swagger JSDoc**
```
backend/src/api/v1/routes/<resource>.routes.js
```
- Add JSDoc comment block at the top of the file
- Use `validate(validatorSchema)` middleware
- Use `asyncHandler` wrapper on controller method

**Step 6: Mount in v1 Router**
```
backend/src/api/v1/index.js
```

---

## How to Add a Prisma Model

1. Add the model to `backend/prisma/schema.prisma`
2. Run `npx prisma validate`
3. Run `npx prisma db push` (dev) or `npx prisma migrate dev`
4. Create a repository file: `backend/src/repositories/<model>.repository.js`
5. Use the model in services

**Model naming rules:**
- Model name: `PascalCase` (e.g., `FocusSession`)
- Fields: `snake_case` (e.g., `planned_minutes`)
- Enums: `SCREAMING_SNAKE_CASE` (e.g., `TASK_STATUS`)
- Relations: singular name for one-to-many

**Always add indexes** for columns that are queried frequently (userId, createdAt, status, foreign keys).

---

## How to Add an AI Prompt

1. Create a new file in `backend/src/modules/ai/prompts/`
   - Name it after the use case: `journalReview.js`, `dailyInsight.js`
   - Export a function that builds the prompt string
   - Include the expected JSON schema in the prompt

2. Define the output Zod schema in `backend/src/modules/ai/schemas/` (or in the same file)

3. Create the service method that calls the AI:
   ```javascript
   const raw = await AiService.call(prompt, outputSchema);
   if (!raw) return safeFallback;
   return raw;
   ```

4. Handle invalid output gracefully — return a safe fallback, never throw

**AI prompt rules:**
- All prompts live in `modules/ai/prompts/`, never inlined in services
- Prompts must instruct AI to return valid JSON only
- Prompts must include the output schema in the prompt text
- Prompts must include safety rules (no clinical language)
- Never let AI decide final status changes without deterministic validation

---

## How to Add a Frontend Page/Component

**Adding a new page:**

1. Create the page file: `frontend/src/pages/TaskDetail.jsx`
2. Compose features and components inside it
3. Add route in `frontend/src/App.jsx`:
   ```jsx
   <Route path="/tasks/:taskId" element={<TaskDetail />} />
   ```
4. Add link in Navbar if it should be accessible

**Adding a feature component:**

1. Create folder: `frontend/src/features/tasks/`
2. Create components: `TaskCard.jsx`, `TaskList.jsx`, `TaskForm.jsx`
3. Use primitives from `src/components/ui/` (Button, Card, Input)

**Adding a hook:**

1. Create `frontend/src/hooks/useTasks.js`
2. Encapsulate API calls + state in the hook
3. Import API functions from `src/api/tasks.js`

**Adding API calls:**

1. Create `frontend/src/api/tasks.js`
2. Export functions that call `api.js` (axios instance)
3. Use typed response shapes
4. **IMPORTANT:** Verify endpoint matches backend route exactly
   - Check `backend/src/api/v1/routes/*.routes.js` for correct endpoint
   - Common mistake: `/patterns/subtask-summary` vs `/patterns/summary`
   - See `docs/API_ENDPOINT_AUDIT.md` for complete endpoint mapping

**Frontend rules:**
- No API calls in components — use hooks
- API call functions in `src/api/`
- Hooks in `src/hooks/`
- Components in `src/features/` or `src/components/`
- **Always verify endpoint exists in backend before calling**

---

## How to Document with Swagger

Add JSDoc at the top of each route file (not inside handler functions):

```javascript
/**
 * @swagger
 * /tasks:
 *   post:
 *     summary: Create a new task
 *     tags: [Tasks]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 300
 *     responses:
 *       201:
 *         description: Task created
 *       400:
 *         description: Validation error
 */
router.post("/", validate(createTaskSchema), asyncHandler(taskController.create));
```

Add schemas to `backend/src/docs/swagger.js` under `components.schemas`:

```javascript
Task: {
  type: "object",
  properties: {
    id: { type: "string", format: "uuid" },
    title: { type: "string" },
    status: { type: "string", enum: ["pending", "in_progress", "done"] },
  }
}
```

---

## Safety Language Rules

**Always use:**
- "focus pattern"
- "task friction"
- "blocker"
- "reflection"
- "personal productivity insight"
- "habit tracking"
- "gentle suggestion"
- "pattern noticed over time"
- "CBT/DBT-inspired reflection prompt"

**Never use:**
- "diagnose" / "diagnosis"
- "ADHD" / "ADD" / "attention deficit"
- "depression" / "anxiety" (as a condition label)
- "mental illness" / "mental health condition"
- "clinical" / "symptom" / "disorder"
- "medical advice" / "treatment" / "therapy"

**UI copy must be:**
- Calm and supportive
- Non-judgmental
- Non-clinical

**Example safe copy:**
> "You often get distracted in the afternoon. This is common. Try starting your biggest task in the morning."

**Example unsafe copy (NEVER write this):**
> "Your focus patterns suggest ADHD-like symptoms."

---

## Things the Agent Must Not Do

- **Never** access `process.env` directly in services, controllers, or routes — import from `config/index.js`
- **Never** hardcode API keys, tokens, URLs, or magic numbers — use config/env vars
- **Never** commit `.env` files or any file containing secrets
- **Never** use raw SQL — use Prisma for all database queries
- **Never** use an external vector DB (Pinecone, Weaviate, pgvector) — vectors are stored as PostgreSQL JSONB with in-app cosine similarity
- **Never** write AI prompts inline in service files — keep them in `modules/ai/prompts/`
- **Never** skip Zod validation on any new endpoint
- **Never** skip Swagger JSDoc on any new endpoint
- **Never** return raw Prisma objects directly in API responses — map through services
- **Never** use `console.log` for errors — use `console.error`
- **Never** let AI directly change task status, send reminders, or make final decisions
- **Never** write mental health diagnosis language in any file (code, comments, prompts, UI copy)
- **Never** use functions longer than 40 lines without splitting
- **Never** put business logic in controllers
- **Never** put database queries in services — use repositories
- **Never** compute AI summaries on-demand — they are precomputed by scheduler jobs

---

## Before Marking Work as Done

Run through this checklist before considering any task complete:

### Backend
- [ ] New endpoint has Swagger JSDoc
- [ ] New endpoint has Zod validation
- [ ] New endpoint returns consistent JSON envelope
- [ ] All errors return `{ error, code }` format
- [ ] Controller calls service, not Prisma directly
- [ ] Service has no `req`/`res` access
- [ ] Repository is used for all Prisma queries
- [ ] No magic numbers (all named constants)
- [ ] No `process.env` access in service/controller
- [ ] Function is under 40 lines (or split)
- [ ] AI output is validated with Zod
- [ ] Invalid AI output returns safe fallback
- [ ] No mental health diagnosis language

### Frontend
- [ ] No API calls in React components
- [ ] API calls go through `src/api/` files
- [ ] Custom hook used for state + API calls
- [ ] Loading state shown during API calls
- [ ] Error state handled with friendly message
- [ ] Component is small and focused (under 100 lines)
- [ ] Page is linked in Navbar

### Database
- [ ] New model has indexes on frequently queried columns
- [ ] Repository functions return plain objects
- [ ] Timestamps (`createdAt`, `updatedAt`) present

### Safety
- [ ] No clinical or diagnostic language in code or copy
- [ ] No secrets in committed files
- [ ] Comments explain "why", not "what"

---

## Quick Reference: Common Patterns

### Adding a new task status event:
1. Prisma: Add `stuck` to `TaskStatus` enum (if new)
2. Repository: Add method to log event
3. Service: Call repository, then call AnalyticsService if needed
4. Controller: Call service, return result

### Adding a new AI use case:
1. Create `modules/ai/prompts/<useCase>.js` (prompt text builder)
2. Create `modules/ai/schemas/<useCase>.js` (Zod output schema)
3. Create service method that calls `AiService.call(prompt, schema)`
4. Handle invalid output with safe fallback
5. Validate output with Zod before saving

### Adding a scheduler job:
1. Create `modules/scheduler/<jobName>.js`
2. Implement idempotent logic (check `SchedulerRun` status first)
3. Use **upsert** on `DailySummary`/`WeeklySummary` (unique constraint on date + userId)
4. Register in `modules/scheduler/index.js` with `node-cron`
5. Log start, completion, errors to `SchedulerRun`
6. Add manual trigger endpoint in `scheduler.routes.js`

### Adding an AI Memory / RAG retrieval:
1. Create `modules/ai/memory/vectorStore.js` (BM25 + cosine similarity)
2. Use SHA-256 of `normalized(title + description)` as cache key
3. Store embeddings in `TaskEmbedding` model (JSONB, L2-normalized)
4. If embeddings fail, fall back to BM25-only retrieval
5. Never call the AI for data you can compute deterministically

### Adding a Telegram command:
1. Add handler in `modules/telegram/handlers/commands.js`
2. Register command in `modules/telegram/bot.js`
3. If it needs to persist data, add service call
4. Log command usage (optional)

---

## Getting Help

If you're unsure about the correct approach:
1. Read the relevant design document in `docs/`
2. Check `RULES.md` for specific rules
3. Look at similar existing code for the pattern
4. When in doubt, prefer: simpler, more explicit, fewer layers