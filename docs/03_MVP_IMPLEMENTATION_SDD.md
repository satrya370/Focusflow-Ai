# FocusFlow AI — MVP Implementation Design

This document describes how to organize and build the FocusFlow AI MVP codebases.

---

## 1. Repository Structure

```
focusflow-ai/
├─ backend/           # Node.js + Express API
├─ frontend/          # React + Tailwind web app
├─ docs/              # Design documents
├─ CLAUDE.md          # AI agent instructions
└─ RULES.md           # Coding rules
```

---

## 2. Backend Folder Structure

```
backend/
├─ src/
│  ├─ api/
│  │  └─ v1/
│  │     ├─ routes/         # Express Router files
│  │     ├─ controllers/     # req/res handlers
│  │     └─ validators/     # Zod input schemas
│  ├─ services/             # Business logic (pure functions/classes)
│  ├─ repositories/         # Prisma query wrappers
│  ├─ modules/
│  │  ├─ ai/
│  │  │  ├─ index.js         # Main AI service export + factory
│  │  │  ├─ providers/      # AI provider implementations
│  │  │  │  ├─ adacode.js   # adaCODE (default for this project)
│  │  │  │  ├─ anthropic.js
│  │  │  │  ├─ openai.js
│  │  │  │  └─ openrouter.js
│  │  │  ├─ schemas/        # Zod output schemas (validated after AI call)
│  │  │  │  ├─ taskBreakdown.js
│  │  │  │  ├─ stuckHelper.js
│  │  │  │  ├─ journalReview.js
│  │  │  │  ├─ dailyInsight.js
│  │  │  │  ├─ weeklySummary.js
│  │  │  │  ├─ reflexiveQuestion.js
│  │  │  │  └─ monthlyReport.js
│  │  │  ├─ prompts/        # All AI prompts
│  │  │  │  ├─ taskBreakdown.js
│  │  │  │  ├─ taskClassification.js
│  │  │  │  ├─ tinyStep.js
│  │  │  │  ├─ stuckHelper.js
│  │  │  │  ├─ journalReview.js
│  │  │  │  ├─ blockerClassification.js
│  │  │  │  ├─ dailyInsight.js
│  │  │  │  ├─ weeklySummary.js
│  │  │  │  ├─ monthlyReport.js
│  │  │  │  ├─ telegramResponse.js
│  │  │  │  └─ reflexiveQuestion.js
│  │  │  └─ memory/        # AI Memory + RAG layer
│  │  │     ├─ vectorStore.js   # BM25 + cosine similarity + hybrid retrieval
│  │  │     ├─ cache.js        # L1 (in-memory), L2 (PostgreSQL) cache helpers
│  │  │     ├─ reportPipeline.js # DailySummary → WeeklySummary → Monthly pipeline
│  │  │     └─ embeddings.js   # adaCODE embeddings provider + normalization
│  │  ├─ telegram/
│  │  │  ├─ index.js         # Telegram module export
│  │  │  ├─ bot.js            # Bot initialization
│  │  │  ├─ handlers/         # Command and message handlers
│  │  │  ├─ keyboard.js      # Inline keyboard layouts
│  │  │  └─ sender.js        # Outbound message helper (for reminders, insights)
│  │  ├─ scheduler/
│  │  │  ├─ index.js          # Registers all cron jobs
│  │  │  ├─ reminderCheckJob.js
│  │  │  ├─ nightlyInsightJob.js   # Computes DailySummary + AI daily insight
│  │  │  ├─ weeklyInsightJob.js    # Computes WeeklySummary + AI weekly summary
│  │  │  ├─ nightlyBehaviorJob.js   # Computes UserBehaviorProfile (11 PM)
│  │  │  ├─ reflexiveQuestionJob.js # Sends behavior-triggered questions
│  │  │  └─ monthlyReportJob.js    # Sequential AI calls on 1st of month
│  │  ├─ analytics/
│  │  │  ├─ index.js           # Analytics module export
│  │  │  ├─ focusPatterns.js   # High-quality window, overfocus detection
│  │  │  ├─ taskMetrics.js     # Completion rates, failures
│  │  │  ├─ blockerAnalysis.js # Blocker frequency analysis
│  │  │  └─ behaviorPatterns.js # UserBehaviorProfile computation (A.12)
│  │  └─ pomodoro/
│  │     └─ index.js           # Pomodoro state helpers
│  ├─ config/
│  │  └─ index.js             # Parses .env, exports typed config
│  ├─ core/
│  │  ├─ errors.js            # Custom error classes
│  │  ├─ constants.js         # Named constants (TASK_EVENT_TYPE, etc.)
│  │  └─ helpers.js           # asyncHandler, validate, responseEnvelope
│  ├─ db/
│  │  └─ index.js             # Prisma client singleton
│  ├─ docs/
│  │  └─ swagger.js           # Swagger JSDoc setup
│  ├─ middleware/
│  │  └─ auth.js              # API key authentication
│  └─ app.js                  # Express app entry point
├─ prisma/
│  ├─ schema.prisma
│  └─ seed.js                 # Demo data + QuestionTemplate seed data
└─ package.json
```

---

## 3. Frontend Folder Structure

```
frontend/
├─ src/
│  ├─ pages/                  # Route-level components
│  │  ├─ Dashboard.jsx
│  │  ├─ Tasks.jsx
│  │  ├─ TaskDetail.jsx
│  │  ├─ FocusTimer.jsx
│  │  ├─ Journal.jsx
│  │  ├─ Insights.jsx
│  │  └─ Settings.jsx
│  ├─ components/             # Shared reusable components
│  │  ├─ ui/                  # Primitive UI (Button, Input, Card, Badge)
│  │  └─ layout/              # Layout components (Navbar, PageWrapper)
│  ├─ features/               # Feature-scoped components
│  │  ├─ tasks/
│  │  │  ├─ TaskList.jsx
│  │  │  ├─ TaskCard.jsx
│  │  │  ├─ TaskForm.jsx
│  │  │  ├─ SubtaskList.jsx
│  │  │  └─ StatusButtons.jsx
│  │  ├─ focus/
│  │  │  ├─ PomodoroTimer.jsx
│  │  │  └─ SessionHistory.jsx
│  │  ├─ journal/
│  │  │  ├─ JournalEntry.jsx
│  │  │  └─ JournalReview.jsx
│  │  ├─ insights/
│  │  │  ├─ DailyInsightCard.jsx
│  │  │  ├─ WeeklySummaryCard.jsx
│  │  │  └─ ReflexiveQuestionCard.jsx  # Behavior-triggered questions
│  │  └─ settings/
│  │     └─ TelegramConnect.jsx
│  ├─ lib/
│  │  ├─ api.js               # Axios/fetch wrapper
│  │  ├─ utils.js             # Date formatting, helpers
│  │  └─ constants.js         # UI constants
│  ├─ hooks/
│  │  ├─ useTasks.js
│  │  ├─ useFocusSessions.js
│  │  ├─ useJournals.js
│  │  ├─ useInsights.js
│  │  ├─ useReflexiveQuestions.js
│  │  └─ useTimer.js
│  ├─ api/                    # Typed API call functions
│  │  ├─ tasks.js
│  │  ├─ focusSessions.js
│  │  ├─ journals.js
│  │  ├─ insights.js
│  │  ├─ reflexiveQuestions.js
│  │  └─ habits.js
│  └─ App.jsx                 # Root component + routing
├─ index.html
├─ vite.config.js
├─ tailwind.config.js
└─ package.json
```

---

## 4. Shared Naming Conventions

### Database / API Fields

- Use `snake_case` for all database column names (enforced by Prisma)
- Use `camelCase` for all TypeScript/JavaScript variables and API request/response bodies
- Use `PascalCase` for React components and class names
- Use `SCREAMING_SNAKE_CASE` for environment variable names
- Use `kebab-case` for file and folder names

### File Naming

| Type | Convention | Example |
|---|---|---|
| Services | `PascalCase` | `TaskService.js` |
| Repositories | `PascalCase` | `TaskRepository.js` |
| Controllers | `PascalCase` | `TaskController.js` |
| Routes | `kebab-case` | `task.routes.js` |
| Validators (Zod) | `kebab-case` | `task.validators.js` |
| React pages | `PascalCase` | `Tasks.jsx` |
| React components | `PascalCase` | `TaskCard.jsx` |
| React hooks | `camelCase` | `useTasks.js` |
| AI prompts | `camelCase` | `taskBreakdown.js` |
| AI memory modules | `camelCase` | `vectorStore.js` |
| Config | `kebab-case` | `app.config.js` |

---

## 5. Express App Architecture

### app.js Structure

```javascript
// backend/src/app.js
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { errorHandler } from "./core/errors.js";
import { asyncHandler } from "./core/helpers.js";
import swaggerUi from "swagger-ui-express";
import { specs } from "./docs/swagger.js";

// Routes
import v1Router from "./api/v1/index.js";

const app = express();

// Middleware
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN }));
app.use(morgan("short"));
app.use(express.json());

// Swagger
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(specs));

// API Routes
app.use("/api/v1", v1Router);

// Health check
app.get("/api/v1/health", (req, res) => res.json({ status: "ok" }));

// Error handler (always last)
app.use(errorHandler);

export default app;
```

### API v1 Router (routes entry point)

```javascript
// backend/src/api/v1/index.js
import { Router } from "express";
import taskRoutes from "./routes/task.routes.js";
import focusSessionRoutes from "./routes/focus-session.routes.js";
import journalRoutes from "./routes/journal.routes.js";
import habitRoutes from "./routes/habit.routes.js";
import insightRoutes from "./routes/insight.routes.js";
import telegramRoutes from "./routes/telegram.routes.js";
import reminderRoutes from "./routes/reminder.routes.js";
import schedulerRoutes from "./routes/scheduler.routes.js";
import reflexiveQuestionRoutes from "./routes/reflexive-question.routes.js";

const router = Router();

router.use("/tasks", taskRoutes);
router.use("/focus-sessions", focusSessionRoutes);
router.use("/journals", journalRoutes);
router.use("/habits", habitRoutes);
router.use("/insights", insightRoutes);
router.use("/telegram", telegramRoutes);
router.use("/reminders", reminderRoutes);
router.use("/scheduler", schedulerRoutes);
router.use("/reflexive-questions", reflexiveQuestionRoutes);

export default router;
```

---

## 6. API Versioning Strategy

- Base path: `/api/v1`
- All endpoints documented in Swagger
- Breaking changes require a new version (`/api/v2`)
- Non-breaking additions are allowed in v1

---

## 7. Swagger UI Strategy

### Setup

```javascript
// backend/src/docs/swagger.js
import swaggerJsdoc from "swagger-jsdoc";

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "FocusFlow AI API",
      version: "1.0.0",
      description: "AI-powered focus and productivity assistant",
    },
    servers: [{ url: "/api/v1" }],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
        },
      },
    },
  },
  // Only include stable route files — avoid globbing unstable ones
  apis: ["./src/api/v1/routes/task.routes.js"],
};

export const specs = swaggerJsdoc(options);
```

> **Note:** The `apis` array uses explicit file paths rather than a glob pattern to prevent swagger-jsdoc crashes from parsing files with certain syntax. Add new route files to this array only after they are stable.

### Swagger JSDoc per Route File

Add JSDoc comments at the top of each route file. Example:

```javascript
/**
 * @swagger
 * /tasks:
 *   post:
 *     summary: Create a new task
 *     tags: [Tasks]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateTask'
 *     responses:
 *       201:
 *         description: Task created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Task'
 *       400:
 *         description: Validation error
 */
router.post("/", validate(taskValidators.create), taskController.create);
```

### Basic Auth Protection (Production)

In production, protect `/api-docs` with basic auth middleware:

```javascript
// Conditionally apply basic auth for Swagger in production
if (process.env.NODE_ENV === "production") {
  app.use("/api-docs", basicAuth({
    users: { [process.env.SWAGGER_USER]: process.env.SWAGGER_PASSWORD },
  }));
}
```

---

## 8. Zod Validation Strategy

### Validator File Pattern

```javascript
// backend/src/api/v1/validators/task.validators.js
import { z } from "zod";

export const createTaskSchema = z.object({
  title: z.string().min(1).max(300),
  description: z.string().max(2000).optional(),
  plannedMinutes: z.number().int().min(1).max(1440).optional(),
  category: z.string().optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(["pending", "in_progress", "done", "skipped", "failed", "stuck"]).optional(),
  plannedMinutes: z.number().int().min(1).max(1440).optional(),
  category: z.string().optional(),
});

export const rateTaskSchema = z.object({
  rating: z.number().int().min(1).max(10),
});
```

### Middleware

```javascript
// backend/src/core/helpers.js
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({
      error: "Validation failed",
      details: result.error.flatten(),
    });
  }
  req.validated = result.data;
  next();
};
```

### Usage in Routes

```javascript
import { validate } from "../../../core/helpers.js";
import { createTaskSchema } from "../validators/task.validators.js";

router.post("/", validate(createTaskSchema), taskController.create);
```

---

## 9. Prisma Strategy

### Client Singleton

```javascript
// backend/src/db/index.js
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

prisma.$connect().then(() => console.log("Database connected"));

export default prisma;
```

### Repository Pattern

Every model has its own repository file:

```javascript
// backend/src/repositories/task.repository.js
import prisma from "../db/index.js";

export const TaskRepository = {
  findAll(userId, filters = {}) {
    return prisma.task.findMany({
      where: { userId, ...filters },
      include: { subtasks: true },
      orderBy: { createdAt: "desc" },
    });
  },

  findById(id, userId) {
    return prisma.task.findFirst({
      where: { id, userId },
      include: { subtasks: true, events: true, ratings: true },
    });
  },

  create(userId, data) {
    return prisma.task.create({
      data: { ...data, userId },
    });
  },

  update(id, userId, data) {
    return prisma.task.updateMany({
      where: { id, userId },
      data,
    });
  },

  delete(id, userId) {
    return prisma.task.deleteMany({ where: { id, userId } });
  },
};
```

### Naming Conventions in Schema

- Models: `PascalCase` (e.g., `FocusSession`)
- Fields: `snake_case` (e.g., `planned_minutes`)
- Relations: singular name for one-to-many, plural for many-to-many
- Enums: `SCREAMING_SNAKE_CASE`

---

## 10. Error Handling Strategy

### Custom Error Classes

```javascript
// backend/src/core/errors.js
export class AppError extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class NotFoundError extends AppError {
  constructor(resource = "Resource") {
    super(`${resource} not found`, 404, "NOT_FOUND");
  }
}

export class ValidationError extends AppError {
  constructor(message) {
    super(message, 400, "VALIDATION_ERROR");
  }
}

export class AIError extends AppError {
  constructor(message) {
    super(message, 502, "AI_ERROR");
  }
}
```

### Error Handler Middleware

```javascript
// backend/src/core/errors.js
export const errorHandler = (err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
  }

  // Unknown error
  console.error("Unhandled error:", err);
  return res.status(500).json({
    error: "Internal server error",
    code: "INTERNAL_ERROR",
  });
};
```

### asyncHandler Helper

```javascript
// backend/src/core/helpers.js
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
```

Usage:
```javascript
router.post("/", asyncHandler(taskController.create));
```

---

## 11. Logging Strategy

- Use `console.log` / `console.error` for MVP (no external logger needed yet)
- Log all incoming requests with morgan
- Log all AI calls with: prompt type, duration, success/failure
- Log all scheduler runs: job name, duration, results
- Never log sensitive data (API keys, tokens, passwords)
- In production, consider swapping to `pino` for structured JSON logging

---

## 12. Telegram Webhook Strategy

### Setup

```javascript
// backend/src/modules/telegram/bot.js
import { Telegraf } from "telegraf";
import { setupCommandHandlers } from "./handlers/commands.js";
import { setupMessageHandlers } from "./handlers/messages.js";

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

setupCommandHandlers(bot);
setupMessageHandlers(bot);

export default bot;
```

### Webhook Route

```javascript
// backend/src/api/v1/routes/telegram.routes.js
/**
 * @swagger
 * /telegram/webhook:
 *   post:
 *     summary: Receive Telegram webhook updates
 *     tags: [Telegram]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: OK
 */
router.post("/webhook", telegramController.processUpdate);
```

### Bot Startup (sets webhook)

```javascript
// backend/src/modules/telegram/index.js
import bot from "./bot.js";

export const startBot = async () => {
  // Set webhook URL
  await bot.telegram.setWebhook(
    `${process.env.BACKEND_URL}/api/v1/telegram/webhook`
  );
  console.log("Telegram webhook set");
  await bot.launch();
  console.log("Telegram bot started");
};
```

Call `startBot()` once in `server.js` on startup.

---

## 13. Scheduler Strategy

### Setup with node-cron

```javascript
// backend/src/modules/scheduler/index.js
import cron from "node-cron";
import { runNightlyInsight } from "./nightlyInsightJob.js";
import { runWeeklyInsight } from "./weeklyInsightJob.js";
import { runNightlyBehavior } from "./nightlyBehaviorJob.js";
import { runReflexiveQuestions } from "./reflexiveQuestionJob.js";
import { checkDueReminders } from "./reminderCheckJob.js";
import { SchedulerRunRepository } from "../../repositories/schedulerRun.repository.js";

export const startScheduler = () => {
  // Reminder check: every 5 minutes
  cron.schedule("*/5 * * * *", async () => {
    await runSafely("reminder_check", checkDueReminders);
  });

  // Nightly behavior profile + reflexive questions: 11 PM
  cron.schedule("0 23 * * *", async () => {
    await runSafely("nightly_behavior", runNightlyBehavior);
    await runSafely("reflexive_questions", runReflexiveQuestions);
  });

  // Nightly AI daily insight: 11 PM (after behavior profile)
  cron.schedule("0 23 * * *", async () => {
    await runSafely("nightly_insight", runNightlyInsight);
  });

  // Weekly summary: Monday at 6 AM
  cron.schedule("0 6 * * 1", async () => {
    await runSafely("weekly_insight", runWeeklyInsight);
  });

  // Monthly report: 1st of each month at 7 AM
  cron.schedule("0 7 1 * *", async () => {
    await runSafely("monthly_report", runMonthlyReport);
  });

  console.log("Scheduler started");
};

async function runSafely(jobName, fn) {
  try {
    const running = await SchedulerRunRepository.findRunning(jobName);
    if (running) {
      console.log(`[Scheduler] ${jobName} already running, skipping`);
      return;
    }

    const run = await SchedulerRunRepository.create(jobName);
    await fn();
    await SchedulerRunRepository.complete(run.id);
    console.log(`[Scheduler] ${jobName} completed`);
  } catch (err) {
    console.error(`[Scheduler] ${jobName} failed:`, err);
    await SchedulerRunRepository.fail(jobName);
  }
}
```

### Idempotency Rules

- Every job checks if a previous run is still in progress
- DailySummary uses `date` + `userId` unique constraint — upsert
- WeeklySummary uses `year` + `weekNumber` + `userId` unique constraint — upsert
- Reflexive questions use `userId` + `trigger` + `date` unique constraint — upsert
- Reminders use `sent = false` flag to prevent duplicates
- Scheduler runs are logged with status and timestamp

---

## 14. Pomodoro Timer Strategy

The backend does NOT run a timer loop. The frontend runs the timer locally.

```
Frontend Timer Logic:
1. POST /api/v1/focus-sessions { plannedMinutes: 25 }
   → Backend stores session with startedAt = now

2. Frontend starts a setInterval that:
   - Reads startedAt and plannedMinutes from session
   - Calculates remaining time: plannedMinutes - (now - startedAt)
   - Displays countdown

3. When timer ends or user clicks "Complete":
   → PATCH /api/v1/focus-sessions/:id/complete { actualMinutes, rating? }

4. Backend:
   → Updates FocusSession with actualMinutes
   → AnalyticsService.scoreSession(sessionId)
   → AnalyticsService.detectOverfocus(sessionId)
   → Return scored session
```

### Backend Session Storage

```javascript
// On start
await prisma.focusSession.create({
  data: {
    userId,
    taskId: optional,
    plannedMinutes,
    startedAt: new Date(),
    status: "active",
  },
});

// On complete
await prisma.focusSession.update({
  where: { id: sessionId },
  data: {
    status: "completed",
    actualMinutes,
    completedAt: new Date(),
  },
});
```

---

## 15. AI Service Abstraction

```javascript
// backend/src/modules/ai/index.js
import { getAdacodeProvider } from "./providers/adacode.js";
import { getAnthropicProvider } from "./providers/anthropic.js";
import { getOpenAIProvider } from "./providers/openai.js";
import { getOpenRouterProvider } from "./providers/openrouter.js";

const PROVIDERS = {
  adacode: getAdacodeProvider,
  anthropic: getAnthropicProvider,
  openai: getOpenAIProvider,
  openrouter: getOpenRouterProvider,
};

export const getAiProvider = () => {
  const name = process.env.AI_PROVIDER || "adacode";
  const factory = PROVIDERS[name];
  if (!factory) throw new Error(`Unknown AI provider: ${name}`);
  return factory();
};

// Main functions exported
export const generateTaskBreakdown = async (task) => {
  const provider = getAiProvider();
  const prompt = buildTaskBreakdownPrompt(task);
  const schema = taskBreakdownSchema;
  return aiCall(provider, prompt, schema);
};
```

---

## 16. AI Memory Architecture ✅ IMPLEMENTED

### Files Created
```
backend/src/modules/ai/memory/
├─ embeddings.js      # KoboILM embeddings provider (OpenAI-compatible)
├─ bm25.js            # BM25 keyword search implementation (pure JS, no npm deps)
├─ cache.js           # L1 in-memory Map (5-min TTL)
└─ vectorStore.js     # Hybrid retrieval engine

backend/src/services/
└─ vectorSearch.service.js  # RAG orchestrator (retrieve + index)

backend/src/repositories/
└─ taskEmbedding.repository.js  # Prisma queries for TaskEmbedding model
```

### Embeddings Provider
| Config | Value |
|---|---|
| Provider | KoboILM (`https://api.koboillm.com/v1`) |
| Model | `text-embedding-3-small` (OpenAI, 1536 dimensions) |
| API Format | OpenAI-compatible `POST /embeddings` |
| Chat AI | adaCODE (unchanged, separate from embeddings) |

### Hybrid Retrieval (BM25 + Vector)

```
User queries task breakdown/stuck helper
  → Get all user tasks (TaskRepository.findAll)
  → Get all embeddings (TaskEmbeddingRepository.findAllByUserId)
  → Generate query embedding via KoboILM API
  → BM25 keyword search (top 20 candidates, no API cost)
  → Vector cosine similarity on candidates (dot product, L2-normalized)
  → Min-max normalize both score sets
  → Combine: 0.4*BM25 + 0.6*vector
  → Top 3 tasks → inject as context into AI prompt
```

### Cache Strategy
```
L1 (in-memory Map):   RAG retrieval results, 5-min TTL
L2 (PostgreSQL JSONB): TaskEmbedding table (normalizedEmbedding, inputHash)
```

### Task Indexing Flow
```
POST /tasks (create)
  → Task saved to DB
  → Response sent IMMEDIATELY (non-blocking)
  → Background: generate embedding → L2-normalize → store in TaskEmbedding
  → Fail silently on error (task exists, RAG unavailable for this task)
```

### Cold Start Handling
```
0 tasks: RAG returns { tasks: [], method: "none" } → AI pure generation
N tasks: RAG retrieves similar tasks → injects into AI prompt → personalized suggestion
Embedding API failure: falls back to BM25-only search
```

### Forgetting Mechanism (30-Day Sliding Window)
```
RAG_RETENTION_DAYS = 30
→ Only tasks created within the last 30 days are included in BM25 corpus + vector search
→ Older tasks are excluded from retrieval (but embeddings remain in DB)
→ Keeps suggestions relevant to user's current workflow patterns
→ Configurable via RAG_RETENTION constant in core/constants.js
```

### Prisma Changes
- **New model**: `TaskEmbedding` (userId, taskId, inputHash, embedding, normalizedEmbedding, similarTaskIds, similarityScores)
- **Task relation**: `embedding TaskEmbedding?` added to Task model
- **Indexes**: `[userId]`, `[userId, inputHash]`

---

## 17. MVP Implementation Milestones

| Milestone | Description |
|---|---|
| **M1: Foundation** | Project setup, Prisma schema, Express skeleton, Swagger UI | ✅ DONE |
| **M2: Task CRUD** | Tasks + Subtasks API, React task list page | ✅ DONE |
| **M3: AI Integration** | AI service layer, task breakdown, tiny step | ✅ DONE |
| **M4: Pomodoro** | Focus sessions API, React timer page | ⬜ PENDING |
| **M5: Journal** | Journal API, React journal page, AI review | ⬜ PENDING |
| **M6: Telegram** | Telegram bot, webhook, commands | ⬜ PENDING |
| **M7: Scheduler** | Reminder check, nightly insight, weekly summary | ⬜ PENDING |
| **M8: AI Memory** | RAG (BM25 + vector), L1/L2 cache, TaskEmbedding | ✅ DONE |
| **M9: Insights** | Insights API, React insights page, reflexive questions | ⬜ PENDING |
| **M10: Polish** | Error handling, Zod validation, testing, README | ⬜ PENDING |

---

## 18. Recommended File Order for Implementation

When building the MVP, create files in this approximate order:

### Backend First

```
1. package.json + dependencies
2. .env.example
3. src/config/index.js
4. src/core/errors.js + helpers.js
5. src/db/index.js
6. prisma/schema.prisma → prisma migrate dev
7. src/repositories/*.js
8. src/services/*.js
9. src/modules/ai/providers/* + prompts/* + schemas/*
10. src/modules/ai/memory/* (BM25, vectorStore, cache, embeddings)
11. src/modules/analytics/*.js + behaviorPatterns.js
12. src/modules/pomodoro/*.js
13. src/api/v1/validators/*.js
14. src/api/v1/controllers/*.js
15. src/api/v1/routes/*.js
16. src/api/v1/index.js
17. src/docs/swagger.js
18. src/modules/telegram/* + bot.js
19. src/modules/scheduler/*.js (including new behavior + monthly jobs)
20. src/app.js
21. server.js (entry point)
```

### Frontend Second

```
1. package.json + dependencies
2. vite.config.js + tailwind.config.js
3. src/lib/api.js
4. src/lib/utils.js + constants.js
5. src/components/ui/* (Button, Card, Input, Badge)
6. src/components/layout/* (Navbar, PageWrapper)
7. src/hooks/useTasks.js
8. src/features/tasks/*
9. src/features/focus/PomodoroTimer.jsx
10. src/features/journal/*
11. src/features/insights/* (including ReflexiveQuestionCard)
12. src/features/settings/TelegramConnect.jsx
13. src/pages/* (compose features)
14. src/App.jsx + routing
15. index.html
```