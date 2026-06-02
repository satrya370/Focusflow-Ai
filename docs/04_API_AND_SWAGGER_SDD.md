# FocusFlow AI — API and Swagger Design

**Base URL:** `/api/v1`
**Swagger UI:** `/api-docs`
**API Version:** 1.0.0

---

## 1. Documentation Setup

### swagger.js

```javascript
// backend/src/docs/swagger.js
import swaggerJsdoc from "swagger-jsdoc";

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "FocusFlow AI API",
      version: "1.0.0",
      description:
        "AI-powered focus and productivity assistant. " +
        "Use this API to manage tasks, subtasks, focus sessions, " +
        "journals, habits, reminders, and AI insights.",
    },
    servers: [{ url: "/api/v1" }],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
          description: "User API key",
        },
      },
      schemas: {
        Error: {
          type: "object",
          properties: {
            error: { type: "string" },
            code: { type: "string" },
            details: { type: "object" },
          },
        },
        PaginationMeta: {
          type: "object",
          properties: {
            page: { type: "integer" },
            limit: { type: "integer" },
            total: { type: "integer" },
            totalPages: { type: "integer" },
          },
        },
      },
    },
  },
  apis: ["./src/api/v1/routes/*.js"],
};

export const specs = swaggerJsdoc(options);
```

### Swagger Protection (Production)

```javascript
// In app.js — protect Swagger UI in production
if (process.env.NODE_ENV === "production") {
  app.use("/api-docs", basicAuth({
    users: {
      [process.env.SWAGGER_USER]: process.env.SWAGGER_PASSWORD,
    },
  }));
}
```

---

## 2. Error Response Format

Every error follows this structure:

```json
{
  "error": "Human-readable message",
  "code": "MACHINE_CODE",
  "details": {}
}
```

| Status Code | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Zod validation failed |
| 401 | `UNAUTHORIZED` | Missing or invalid API key |
| 403 | `FORBIDDEN` | Access denied |
| 404 | `NOT_FOUND` | Resource not found |
| 409 | `CONFLICT` | Duplicate or state conflict |
| 422 | `UNPROCESSABLE` | Valid but cannot be processed |
| 502 | `AI_ERROR` | AI provider returned invalid response |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

---

## 3. Pagination Format

All list endpoints support pagination:

**Request query params:**
```
?page=1&limit=20
```

**Response envelope:**
```json
{
  "data": [...],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

Default `page = 1`, default `limit = 20`, max `limit = 100`.

---

## 4. Authentication (MVP Assumption)

For MVP, use a simple API key header:

```
X-API-Key: <user-api-key>
```

The middleware extracts the key, looks up the user, and attaches `req.userId` to the request.

```javascript
// backend/src/core/helpers.js (auth middleware)
export const requireAuth = (req, res, next) => {
  const key = req.headers["x-api-key"];
  if (!key) return res.status(401).json({ error: "Missing API key", code: "UNAUTHORIZED" });

  const user = await UserRepository.findByApiKey(key);
  if (!user) return res.status(401).json({ error: "Invalid API key", code: "UNAUTHORIZED" });

  req.userId = user.id;
  next();
};
```

Apply `requireAuth` globally in `app.js` for all `/api/v1/*` routes except health check.

---

## 5. Endpoint List

### 5.1. Health

| Method | Path | Tag | Summary |
|---|---|---|---|
| GET | `/api/v1/health` | Health | Server health check |

#### GET /api/v1/health

**Summary:** Check if the server is running.

**Responses:**
- `200` — `{ "status": "ok", "timestamp": "..." }`

---

### 5.2. Tasks

| Method | Path | Tag | Summary |
|---|---|---|---|
| POST | `/api/v1/tasks` | Tasks | Create a new task |
| GET | `/api/v1/tasks` | Tasks | List all tasks |
| GET | `/api/v1/tasks/:taskId` | Tasks | Get one task |
| PATCH | `/api/v1/tasks/:taskId` | Tasks | Update a task |
| DELETE | `/api/v1/tasks/:taskId` | Tasks | Delete a task |
| POST | `/api/v1/tasks/:taskId/breakdown` | Tasks | Break task into subtasks |
| POST | `/api/v1/tasks/:taskId/stuck` | Tasks | Get stuck helper options |
| POST | `/api/v1/tasks/:taskId/rating` | Tasks | Rate a task |

#### POST /api/v1/tasks

**Summary:** Create a new task.

**Request body:**
```json
{
  "title": "string (required, max 300)",
  "description": "string (optional, max 2000)",
  "plannedMinutes": "integer (optional, 1-1440)",
  "category": "string (optional)"
}
```

**Response:** `201`
```json
{
  "data": {
    "id": "uuid",
    "title": "string",
    "description": "string",
    "status": "pending",
    "plannedMinutes": 60,
    "category": "coding",
    "createdAt": "ISO date"
  }
}
```

**Service:** `TaskService.create(userId, data)`
**Validator:** `createTaskSchema`
**Controller:** `TaskController.create`

---

#### GET /api/v1/tasks

**Summary:** List all tasks for the user.

**Query params:**
```
?status=pending|in_progress|done|skipped|failed|stuck
&category=coding
&page=1
&limit=20
```

**Response:** `200`
```json
{
  "data": [
    {
      "id": "uuid",
      "title": "string",
      "status": "pending",
      "plannedMinutes": 60,
      "category": "coding",
      "createdAt": "ISO date",
      "subtasks": [
        { "id": "uuid", "title": "string", "status": "pending" }
      ]
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 50, "totalPages": 3 }
}
```

**Service:** `TaskService.list(userId, filters, pagination)`
**Controller:** `TaskController.list`

---

#### GET /api/v1/tasks/:taskId

**Summary:** Get a single task with subtasks and events.

**Response:** `200`
```json
{
  "data": {
    "id": "uuid",
    "title": "string",
    "description": "string",
    "status": "pending",
    "subtasks": [...],
    "events": [...],
    "ratings": [...]
  }
}
```

**Errors:** `404` if not found

**Service:** `TaskService.findById(taskId, userId)`
**Controller:** `TaskController.getOne`

---

#### PATCH /api/v1/tasks/:taskId

**Summary:** Update a task (title, description, status, plannedMinutes).

**Request body:**
```json
{
  "title": "string (optional)",
  "description": "string (optional)",
  "status": "pending|in_progress|done|skipped|failed|stuck",
  "plannedMinutes": "integer (optional)"
}
```

**Response:** `200` (updated task)
**Errors:** `404`

**Service:** `TaskService.update(taskId, userId, data)`
**Validator:** `updateTaskSchema`
**Controller:** `TaskController.update`

---

#### DELETE /api/v1/tasks/:taskId

**Summary:** Soft delete or hard delete a task.

**Response:** `204` (no body)
**Errors:** `404`

**Service:** `TaskService.delete(taskId, userId)`
**Controller:** `TaskController.delete`

---

#### POST /api/v1/tasks/:taskId/breakdown

**Summary:** Use AI to break the task into subtasks and generate a tiny step.

**Request body:** `{}` (no body needed, uses task from URL)

**Response:** `200`
```json
{
  "data": {
    "task": { "id": "uuid", "title": "string" },
    "subtasks": [
      { "title": "string", "estimatedMinutes": 5 }
    ],
    "tinyStep": {
      "title": "string",
      "description": "string",
      "estimatedMinutes": 2
    }
  }
}
```

**Service:** `TaskService.breakdownTask(taskId, userId)`
**Validator:** none (empty body)
**Controller:** `TaskController.breakdown`

---

#### POST /api/v1/tasks/:taskId/stuck

**Summary:** Get AI-powered options when the user is stuck on a task.

**Request body:**
```json
{
  "subtaskTitle": "string (optional)",
  "stuckDurationMinutes": "integer (optional)"
}
```

**Response:** `200`
```json
{
  "data": {
    "options": [
      {
        "type": "tiny_step|break|reframe|skip|ask_help",
        "title": "string",
        "description": "string",
        "estimatedMinutes": 5
      }
    ],
    "encouragingNote": "string"
  }
}
```

**Service:** `TaskService.getStuckHelper(taskId, userId, body)`
**Controller:** `TaskController.stuck`

---

#### POST /api/v1/tasks/:taskId/rating

**Summary:** Rate a task (1–10).

**Request body:**
```json
{
  "rating": "integer (1-10)",
  "note": "string (optional, max 500)"
}
```

**Response:** `201`
```json
{
  "data": {
    "id": "uuid",
    "taskId": "uuid",
    "rating": 7,
    "note": "string"
  }
}
```

**Service:** `TaskService.rateTask(taskId, userId, data)`
**Validator:** `rateTaskSchema`
**Controller:** `TaskController.rate`

---

### 5.3. Subtasks

| Method | Path | Tag | Summary |
|---|---|---|---|
| PATCH | `/api/v1/subtasks/:subtaskId` | Subtasks | Update a subtask |
| POST | `/api/v1/subtasks/:subtaskId/events` | Subtasks | Add event to subtask |

#### PATCH /api/v1/subtasks/:subtaskId

**Summary:** Update a subtask (title, status, estimatedMinutes).

**Request body:**
```json
{
  "title": "string (optional)",
  "status": "pending|in_progress|done|skipped|failed|stuck (optional)",
  "estimatedMinutes": "integer (optional)"
}
```

**Response:** `200` (updated subtask)

**Service:** `SubtaskService.update(subtaskId, userId, data)`
**Controller:** `SubtaskController.update`

---

#### POST /api/v1/subtasks/:subtaskId/events

**Summary:** Log an event (done, skipped, failed, stuck) for a subtask.

**Request body:**
```json
{
  "eventType": "done|skipped|failed|stuck",
  "note": "string (optional, max 500)"
}
```

**Response:** `201`
```json
{
  "data": {
    "id": "uuid",
    "subtaskId": "uuid",
    "eventType": "done",
    "createdAt": "ISO date"
  }
}
```

**Service:** `SubtaskService.addEvent(subtaskId, userId, data)`
**Validator:** `subtaskEventSchema`
**Controller:** `SubtaskController.addEvent`

---

### 5.4. Focus Sessions

| Method | Path | Tag | Summary |
|---|---|---|---|
| POST | `/api/v1/focus-sessions` | Focus Sessions | Start a focus session |
| PATCH | `/api/v1/focus-sessions/:sessionId/complete` | Focus Sessions | Complete a session |
| PATCH | `/api/v1/focus-sessions/:sessionId/cancel` | Focus Sessions | Cancel a session |

#### POST /api/v1/focus-sessions

**Summary:** Start a new Pomodoro/focus session.

**Request body:**
```json
{
  "plannedMinutes": "integer (default: 25, max: 120)",
  "taskId": "uuid (optional, must belong to user)"
}
```

**Response:** `201`
```json
{
  "data": {
    "id": "uuid",
    "plannedMinutes": 25,
    "startedAt": "ISO date",
    "status": "active"
  }
}
```

**Service:** `FocusSessionService.startSession(userId, data)`
**Validator:** `startSessionSchema`
**Controller:** `FocusSessionController.start`

---

#### PATCH /api/v1/focus-sessions/:sessionId/complete

**Summary:** Mark a focus session as completed.

**Request body:**
```json
{
  "actualMinutes": "integer (optional, defaults to diff from startedAt)",
  "rating": "integer (optional, 1-10)",
  "note": "string (optional)"
}
```

**Response:** `200`
```json
{
  "data": {
    "id": "uuid",
    "plannedMinutes": 25,
    "actualMinutes": 27,
    "startedAt": "ISO date",
    "completedAt": "ISO date",
    "status": "completed",
    "rating": 8,
    "isOverfocus": false,
    "overfocusReasons": []
  }
}
```

**Service:** `FocusSessionService.completeSession(sessionId, userId, data)`
**Controller:** `FocusSessionController.complete`

---

#### PATCH /api/v1/focus-sessions/:sessionId/cancel

**Summary:** Cancel an active focus session.

**Request body:** `{}`

**Response:** `200`
```json
{
  "data": {
    "id": "uuid",
    "status": "cancelled",
    "cancelledAt": "ISO date"
  }
}
```

**Service:** `FocusSessionService.cancelSession(sessionId, userId)`
**Controller:** `FocusSessionController.cancel`

---

### 5.5. Journals

| Method | Path | Tag | Summary |
|---|---|---|---|
| POST | `/api/v1/journals` | Journals | Submit a journal entry |
| GET | `/api/v1/journals` | Journals | List journal entries |
| POST | `/api/v1/journals/:journalId/review` | Journals | AI review of a journal |

#### POST /api/v1/journals

**Summary:** Submit a new journal entry.

**Request body:**
```json
{
  "content": "string (required, max 3000)",
  "mood": "positive|neutral|mixed (optional)",
  "tags": ["string"] (optional)
}
```

**Response:** `201`
```json
{
  "data": {
    "id": "uuid",
    "content": "string",
    "mood": "neutral",
    "tags": ["morning"],
    "createdAt": "ISO date",
    "reviewedAt": null
  }
}
```

**Service:** `JournalService.create(userId, data)`
**Validator:** `createJournalSchema`
**Controller:** `JournalController.create`

---

#### GET /api/v1/journals

**Summary:** List journal entries with pagination.

**Query params:** `?page=1&limit=20`

**Response:** `200`
```json
{
  "data": [
    {
      "id": "uuid",
      "content": "string",
      "mood": "neutral",
      "reviewedAt": "ISO date | null",
      "createdAt": "ISO date"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 30, "totalPages": 2 }
}
```

**Service:** `JournalService.list(userId, pagination)`
**Controller:** `JournalController.list`

---

#### POST /api/v1/journals/:journalId/review

**Summary:** Request AI review of a journal entry.

**Request body:** `{}` (no body needed)

**Response:** `200`
```json
{
  "data": {
    "journalId": "uuid",
    "reflectionPrompt": "string",
    "detectedBlockers": [
      {
        "type": "distraction|fatigue|perfectionism|...",
        "description": "string",
        "severity": "minor|moderate|significant"
      }
    ],
    "mood": "positive|neutral|mixed"
  }
}
```

**Service:** `JournalService.reviewJournal(journalId, userId)`
**Controller:** `JournalController.review`

---

### 5.6. Habits

| Method | Path | Tag | Summary |
|---|---|---|---|
| POST | `/api/v1/habits` | Habits | Create a habit |
| GET | `/api/v1/habits` | Habits | List habits with completion stats |
| POST | `/api/v1/habit-logs` | Habits | Log a habit completion |

#### POST /api/v1/habits

**Summary:** Create a new habit.

**Request body:**
```json
{
  "name": "string (required, max 100)",
  "frequency": "daily|weekly",
  "targetDays": ["monday","tuesday",...] (optional)
}
```

**Response:** `201`

**Service:** `HabitService.create(userId, data)`
**Controller:** `HabitController.create`

---

#### GET /api/v1/habits

**Summary:** List habits with this-week completion stats.

**Response:** `200`
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Morning planning",
      "frequency": "daily",
      "completionRate": 80,
      "currentStreak": 5,
      "longestStreak": 12,
      "completedToday": true
    }
  ]
}
```

**Service:** `HabitService.listWithStats(userId)`
**Controller:** `HabitController.list`

---

#### POST /api/v1/habit-logs

**Summary:** Log that a habit was completed today.

**Request body:**
```json
{
  "habitId": "uuid (required)"
}
```

**Response:** `201`

**Service:** `HabitService.logCompletion(habitId, userId)`
**Controller:** `HabitController.log`

---

### 5.7. Insights

| Method | Path | Tag | Summary |
|---|---|---|---|
| GET | `/api/v1/insights/daily` | Insights | Get today's AI insight |
| GET | `/api/v1/insights/weekly` | Insights | Get current week's AI summary |
| POST | `/api/v1/insights/generate-daily` | Insights | Manually trigger daily insight |
| POST | `/api/v1/insights/generate-weekly` | Insights | Manually trigger weekly summary |

#### GET /api/v1/insights/daily

**Summary:** Get today's AI insight (created by nightly scheduler).

**Response:** `200` or `404`
```json
{
  "data": {
    "id": "uuid",
    "date": "2026-05-17",
    "summary": "string",
    "wins": ["string"],
    "patterns": [{ "observation": "string", "suggestion": "string" }],
    "tomorrowSuggestion": "string",
    "createdAt": "ISO date"
  }
}
```

**Service:** `InsightService.getDailyInsight(userId)`
**Controller:** `InsightController.getDaily`

---

#### GET /api/v1/insights/weekly

**Summary:** Get the current week's AI summary.

**Response:** `200` or `404`

```json
{
  "data": {
    "id": "uuid",
    "weekStartDate": "2026-05-11",
    "weekEndDate": "2026-05-17",
    "weekSummary": "string",
    "wins": ["string"],
    "patterns": [...],
    "habitInsights": [{ "habitName": "string", "insight": "string" }],
    "nextWeekSuggestion": "string",
    "createdAt": "ISO date"
  }
}
```

**Service:** `InsightService.getWeeklySummary(userId)`
**Controller:** `InsightController.getWeekly`

---

#### POST /api/v1/insights/generate-daily

**Summary:** Manually trigger daily insight generation (for testing/demo).

**Response:** `200`

```json
{
  "data": { "id": "uuid", "status": "generated" }
}
```

**Service:** `InsightService.generateDailyInsight(userId)`
**Controller:** `InsightController.generateDaily`

---

#### POST /api/v1/insights/generate-weekly

**Summary:** Manually trigger weekly summary generation.

**Response:** `200`

**Service:** `InsightService.generateWeeklySummary(userId)`
**Controller:** `InsightController.generateWeekly`

---

### 5.8. Telegram

| Method | Path | Tag | Summary |
|---|---|---|---|
| POST | `/api/v1/telegram/webhook` | Telegram | Receive Telegram updates |
| POST | `/api/v1/telegram/connect` | Telegram | Connect Telegram account |
| DELETE | `/api/v1/telegram/disconnect` | Telegram | Disconnect Telegram account |

#### POST /api/v1/telegram/webhook

**Summary:** Receive incoming updates from Telegram.

**Request body:** Telegram `Update` object (raw JSON)

**Response:** `200` — `{ "ok": true }`

**Controller:** `TelegramController.processUpdate`

---

#### POST /api/v1/telegram/connect

**Summary:** Connect a Telegram account to the current user.

**Request body:**
```json
{
  "chatId": "string (required)"
}
```

**Response:** `200`
```json
{
  "data": {
    "connected": true,
    "chatId": "123456789",
    "username": "string"
  }
}
```

**Service:** `TelegramService.connectAccount(userId, chatId)`
**Controller:** `TelegramController.connect`

---

#### DELETE /api/v1/telegram/disconnect

**Summary:** Disconnect the Telegram account.

**Response:** `200`
```json
{
  "data": { "connected": false }
}
```

**Service:** `TelegramService.disconnectAccount(userId)`
**Controller:** `TelegramController.disconnect`

---

### 5.9. Reminders

| Method | Path | Tag | Summary |
|---|---|---|---|
| POST | `/api/v1/reminders` | Reminders | Create a reminder |
| GET | `/api/v1/reminders` | Reminders | List reminders |
| PATCH | `/api/v1/reminders/:reminderId` | Reminders | Update a reminder |
| POST | `/api/v1/reminders/run-due-check` | Reminders | Manually trigger reminder check |

#### POST /api/v1/reminders

**Summary:** Create a new reminder.

**Request body:**
```json
{
  "message": "string (required, max 500)",
  "remindAt": "ISO datetime string (required)",
  "taskId": "uuid (optional)",
  "isRecurring": "boolean (default: false)",
  "recurringPattern": "daily|weekly (optional)"
}
```

**Response:** `201`

**Service:** `ReminderService.create(userId, data)`
**Validator:** `createReminderSchema`
**Controller:** `ReminderController.create`

---

#### GET /api/v1/reminders

**Summary:** List all reminders for the user.

**Response:** `200`

```json
{
  "data": [
    {
      "id": "uuid",
      "message": "string",
      "remindAt": "ISO datetime",
      "taskId": "uuid | null",
      "isActive": true,
      "sent": false,
      "sentAt": null
    }
  ]
}
```

**Service:** `ReminderService.list(userId)`
**Controller:** `ReminderController.list`

---

#### PATCH /api/v1/reminders/:reminderId

**Summary:** Update a reminder (message, remindAt, isActive).

**Request body:**
```json
{
  "message": "string (optional)",
  "remindAt": "ISO datetime (optional)",
  "isActive": "boolean (optional)"
}
```

**Response:** `200` (updated reminder)

**Service:** `ReminderService.update(reminderId, userId, data)`
**Controller:** `ReminderController.update`

---

#### POST /api/v1/reminders/run-due-check

**Summary:** Manually trigger the reminder due check (for testing).

**Response:** `200`
```json
{
  "data": {
    "processed": 3,
    "sent": 3,
    "skipped": 0
  }
}
```

**Service:** `ReminderService.runDueCheck()`
**Controller:** `ReminderController.runDueCheck`

---

### 5.10. Scheduler (Admin / Debug)

| Method | Path | Tag | Summary |
|---|---|---|---|
| POST | `/api/v1/scheduler/nightly-insight` | Scheduler | Manually trigger nightly insight |
| POST | `/api/v1/scheduler/weekly-insight` | Scheduler | Manually trigger weekly insight |

#### POST /api/v1/scheduler/nightly-insight

**Summary:** Manually run the nightly insight job for all active users.

**Response:** `200`
```json
{
  "data": {
    "usersProcessed": 12,
    "insightsGenerated": 12,
    "errors": []
  }
}
```

**Service:** `SchedulerService.runNightlyInsight()`
**Controller:** `SchedulerController.runNightlyInsight`

---

#### POST /api/v1/scheduler/weekly-insight

**Summary:** Manually run the weekly insight job for all active users.

**Response:** `200`
```json
{
  "data": {
    "usersProcessed": 10,
    "summariesGenerated": 10,
    "errors": []
  }
}
```

**Service:** `SchedulerService.runWeeklyInsight()`
**Controller:** `SchedulerController.runWeeklyInsight`

---

## 6. Complete Swagger JSDoc Example

Here is one fully documented route as a reference for all other routes:

```javascript
// backend/src/api/v1/routes/task.routes.js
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
 *                 example: Prepare AI competition pitch
 *               description:
 *                 type: string
 *                 maxLength: 2000
 *                 example: Create slides, demos, and practice delivery
 *               plannedMinutes:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 1440
 *                 example: 120
 *               category:
 *                 type: string
 *                 example: planning
 *     responses:
 *       201:
 *         description: Task created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Task'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  "/",
  validate(createTaskSchema),
  asyncHandler(taskController.create)
);
```

Add the `Task` schema to `swagger.js` components:

```javascript
// In swagger.js — add to specs.definition.components.schemas
schemas: {
  Task: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      title: { type: "string" },
      description: { type: "string" },
      status: {
        type: "string",
        enum: ["pending", "in_progress", "done", "skipped", "failed", "stuck"],
      },
      plannedMinutes: { type: "integer" },
      category: { type: "string" },
      createdAt: { type: "string", format: "date-time" },
      updatedAt: { type: "string", format: "date-time" },
    },
  },
}
```