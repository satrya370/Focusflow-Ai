# FocusFlow AI — Comprehensive Code Review Report

**Date:** 2026-05-21
**Reviewers:** 5 specialized sub-agents (Security, Performance, Code Quality, Test Coverage, Architecture)
**Overall Health Score: 5.5 / 10**

---

## 1. Executive Summary

FocusFlow AI has a solid architectural foundation with clean layering (Routes → Controllers → Services → Repositories → Prisma), good Prisma index coverage, and consistent Zod validation on active endpoints. However, the codebase has **critical runtime bugs** (missing imports, wrong repository references) that will cause crashes in production scheduler jobs, **exposed API keys** in the repository, and **extremely low test coverage** (~12-15% lines, zero frontend tests). The AI module and auth middleware — the product's core differentiator and security boundary — are completely untested. Four unused dependencies bloat the attack surface, and 4 of 5 route files with Swagger JSDoc are not registered to appear in API docs. The codebase is functional for the active feature set but needs immediate remediation on security, test coverage, and the critical bugs before progressing further.

---

## 2. Critical Issues (Must Fix Before Next Deployment)

### 2.1 Exposed API Keys in Repository — No .gitignore
- **File:** `backend/.env`, project root
- **Severity:** CRITICAL (Security)
- **Description:** Three real API keys (`ADACODE_API_KEY`, `OPENROUTER_API_KEY`, `KOBOILLM_API_KEY`) and a PostgreSQL connection string with `postgres:postgres` are committed to the repository. No `.gitignore` exists at the project root or in `backend/` to exclude `.env` files.
- **Action:** Rotate all keys immediately. Create `.gitignore` with `.env`, `.env.*`, `node_modules/`, `dist/`. Change PostgreSQL password.

### 2.2 Runtime Crash: Missing `prisma` Import in weeklySummary.job.js
- **File:** `backend/src/modules/scheduler/jobs/weeklySummary.job.js:38`
- **Severity:** CRITICAL (Bug)
- **Description:** `prisma.user.findMany()` is called but `prisma` is never imported. This will throw `ReferenceError: prisma is not defined` at runtime. Contrast with `nightlySummary.job.js` and `updateBehaviorProfile.job.js` which correctly import prisma.
- **Action:** Add `import prisma from "../../../db/index.js";` at the top of the file.

### 2.3 Runtime Crash: Wrong Repository in behaviorProfile.service.js
- **File:** `backend/src/services/behaviorProfile.service.js:57`
- **Severity:** CRITICAL (Bug)
- **Description:** Calls `HabitLogRepository.findByUserAndDateRange()` but `HabitLogRepository` is never imported and doesn't exist as a file. The method lives on `HabitRepository` (already imported on line 8). This causes `ReferenceError` at runtime.
- **Action:** Change `HabitLogRepository` to `HabitRepository` on line 57.

### 2.4 Swagger JSDoc Formatting Error in timer.routes.js
- **File:** `backend/src/api/v1/routes/timer.routes.js:410-414`
- **Severity:** CRITICAL (Bug)
- **Description:** Malformed YAML indentation in Swagger docs — `schema:` and `type: object` lines are missing the required `* ` prefix, which will break the Swagger parser.
- **Action:** Fix indentation to include the `* ` prefix on lines 412-414.

### 2.5 Data Bug: "done" vs "completed" Subtask Status
- **File:** `backend/src/services/summary.service.js:67`
- **Severity:** CRITICAL (Bug)
- **Description:** Filters subtasks with `st.status === "done"` but the Prisma enum value is `"completed"`, not `"done"`. The subtask count for daily summaries will always be 0.
- **Action:** Change `"done"` to `"completed"`.

---

## 3. High Priority (Fix This Sprint)

### 3.1 Database URL Logged on Every Startup
- **File:** `backend/src/server.js:13`
- **Severity:** HIGH (Security)
- **Description:** `logger.info(`Database connected at: ${config.databaseUrl}`)` writes the full connection string (including credentials) to logs on every server start.
- **Action:** Parse the URL and log only hostname, port, and database name.

### 3.2 No Rate Limiting
- **File:** `backend/src/app.js` (missing)
- **Severity:** HIGH (Security)
- **Description:** Zero rate limiting middleware. Expensive AI endpoints are vulnerable to resource exhaustion.
- **Action:** Install `express-rate-limit` and apply global + AI-specific limits.

### 3.3 Swagger Docs Missing 4 Route Files
- **File:** `backend/src/docs/swagger.js:182-184`
- **Severity:** HIGH (Documentation)
- **Description:** Only `task.routes.js` is listed in the `apis` array. Four other route files (`timer.routes.js`, `timerTemplate.routes.js`, `timerPlan.routes.js`, `taskTimer.routes.js`) have full Swagger JSDoc annotations that are never scanned or displayed.
- **Action:** Add all route files to the `apis` array or use a glob pattern.

### 3.4 Hardcoded Swagger Credentials (admin/admin)
- **File:** `backend/.env:39-40`, `backend/src/config/index.js:49-50`
- **Severity:** HIGH (Security)
- **Description:** Swagger UI basic-auth defaults to `admin`/`admin`. These are explicitly set in `.env`. In production, an attacker could access `/api-docs` with these well-known credentials.
- **Action:** Change to strong random passwords. Remove hardcoded defaults from config.

### 3.5 API Key Stored in localStorage
- **File:** `frontend/src/lib/api.js:20`, `frontend/src/lib/store.js:12,54-59`
- **Severity:** HIGH (Security)
- **Description:** API key persisted in localStorage via Zustand middleware. Any XSS vulnerability could exfiltrate the key.
- **Action:** Short-term: add CSP headers via Helmet. Medium-term: migrate to HttpOnly cookies with short-lived JWT.

### 3.6 Duplicated Functions Across Services
- **Files:** `backend/src/services/timer.service.js` and `backend/src/services/taskTimer.service.js`
- **Severity:** HIGH (Code Quality)
- **Description:** Three functions (`detectOverfocus`, `getOverfocusReasons`, `minutesFromNow`) are identically duplicated across two service files.
- **Action:** Extract to a shared module (e.g., `core/overfocus.js`).

### 3.7 Scheduler Jobs Bypass Repository Layer
- **Files:** `nightlySummary.job.js:31-39`, `weeklySummary.job.js:38-46`, `updateBehaviorProfile.job.js:30-39`
- **Severity:** HIGH (Architecture)
- **Description:** All three scheduler jobs import and use `prisma` directly for user queries instead of going through UserRepository. Violates CLAUDE.md layering rules.
- **Action:** Add `findAll()` method to UserRepository and route scheduler queries through it.

### 3.8 `process.env` Outside Config Module
- **File:** `backend/src/db/index.js:5`
- **Severity:** HIGH (Architecture)
- **Description:** Uses `process.env.NODE_ENV` directly instead of importing from `config/index.js`. Violates CLAUDE.md Rule 13.
- **Action:** Replace with `config.env` from the config module.

---

## 4. Medium Priority (Add to Backlog)

### 4.1 Missing Zod Validation on taskTimer Routes
- **File:** `backend/src/api/v1/routes/taskTimer.routes.js:51,140,170`
- **Description:** Three endpoints (`POST /:taskId/start`, `POST /:taskId/next`, `POST /:taskId/skip/:subtaskId`) have schemas defined in validators but no `validate()` middleware applied. Unvalidated body data can reach these endpoints.

### 4.2 Unused Dependencies (Security Bloat)
- **Packages:** `bcryptjs`, `jsonwebtoken`, `uuid`, `telegraf`
- **Description:** All four are declared in `backend/package.json` but never imported in source code. Remove them to reduce `node_modules` size and CVE audit surface.

### 4.3 `prisma` Package Duplicated
- **File:** `backend/package.json`
- **Description:** `prisma` appears in both `dependencies` and `devDependencies`. Should only be in `devDependencies`.

### 4.4 ESLint Version Mismatch
- **Backend:** ESLint `^9.18.0` (flat config)
- **Frontend:** ESLint `^8.57.0` (legacy config)
- **Description:** Incompatible major versions with different config formats. Unify on ESLint v9 flat config.

### 4.5 Swagger `/swagger.json` Endpoint Unauthenticated
- **File:** `backend/src/app.js:51-54`
- **Description:** The raw OpenAPI spec is served at `/swagger.json` without authentication, revealing all endpoint paths, parameters, and schema structures.
- **Action:** Apply same basic-auth guard as used on `/api-docs`.

### 4.6 Zod Validation Errors Return Details in Production
- **File:** `backend/src/core/errors.js:71-72`
- **Description:** `details: err.flatten()` returns field-level validation errors to clients in all environments. In production, this should be omitted.
- **Action:** Gate with `config.env === "production" ? undefined : err.flatten()`.

### 4.7 Nested Ternary in timer.service.js
- **File:** `backend/src/services/timer.service.js:37-41`
- **Description:** 3-level deep nested ternary to determine `plannedMinutes`. Hard to read and maintain.
- **Action:** Replace with if/else or a lookup table.

### 4.8 Magic Numbers in timerTemplate.service.js
- **File:** `backend/src/services/timerTemplate.service.js:80-84`
- **Description:** Default template values hardcoded as magic numbers (`25, 5, 15, 4`) instead of using `POMODORO_DEFAULTS` constants from `core/constants.js`.

### 4.9 `my-clone` Directory in Project Root
- **Description:** A completely unrelated Next.js project exists at the repo root. Should be removed or moved outside the repository.

### 4.10 Missing `.env.example`
- **Description:** Required by RULES.md Rule 13. Developers don't know which environment variables are needed to run the project.

---

## 5. Low Priority (Polish)

### 5.1 Dead/Unused Imports in Controllers
- **Files:** `task.controller.js:2`, `timer.controller.js:3`, `timerTemplate.controller.js:2`
- **Description:** All three import `responseEnvelope` but never use it.

### 5.2 `console.log`/`console.error` Instead of Logger
- **Files:** `db/index.js:11`, `core/errors.js:53,55,77`, `task.service.js:37,243`
- **Description:** Uses raw console methods instead of the project's `logger` from `core/helpers.js`. Bypasses future log aggregation.

### 5.3 ReflexiveQuestions Job Never Scheduled
- **File:** `backend/src/modules/scheduler/index.js:24-43`
- **Description:** The `generate_reflexive_questions` job exists as a constant and has a full service implementation but is never added to the cron schedule.

### 5.4 Commented-Out Routes in v1/index.js
- **File:** `backend/src/api/v1/index.js:9-15,55-62`
- **Description:** 14 lines of commented-out route imports. Either implement them or remove the dead comments.

### 5.5 Production Sourcemaps Enabled
- **File:** `frontend/vite.config.js:13`
- **Description:** `sourcemap: true` exposes readable source code in production bundles.
- **Action:** Change to `sourcemap: process.env.NODE_ENV !== "production"`.

### 5.6 Hardcoded Future Dates in Tests
- **Files:** All 7 test files
- **Description:** Dates like `new Date("2026-05-17")` are hardcoded. Tests will make no sense as "historical data" when run significantly before/after May 2026.

### 5.7 Frontend Labels in Indonesian
- **File:** `frontend/src/lib/constants.js:4-10,13-16`
- **Description:** UI labels mixed between Indonesian ("Sedang Dikerjakan") and English (rest of codebase).

---

## 6. Test Coverage Assessment

**Overall Test Health: 3 / 10**

| Category | Tested / Total | Coverage |
|----------|---------------|----------|
| Backend Controllers | 0 / 6 | 0% |
| Backend Services | 2 / 12 | 17% |
| Backend Repositories | 3 / 22 | 14% |
| AI Modules | 0 / 10 | 0% |
| Scheduler Jobs | 1 / 3 | 33% |
| Validators | 0 / 4 | 0% |
| Core (errors, helpers) | 0 / 3 | 0% |
| Frontend (all) | 0 / ~30 | 0% |
| **Combined Line Coverage** | | **~12-15%** |

**Only 7 test files exist** (all backend). Frontend has zero test infrastructure — no `@testing-library/react`, no `vitest`, no `jest` configured. The existing tests are well-structured but cover only the summary pipeline and behavior profile.

### Top 10 Missing Tests:
1. **Auth middleware** — API key validation, missing header, invalid key
2. **AiService.generateJSON** — JSON parsing, markdown fence stripping, Zod failure, provider throws
3. **TaskService CRUD** — create, update, delete, list (8 methods, 0 tests)
4. **ReflexiveQuestionService** — trigger detection, AI generation, placeholder injection
5. **Error handler** — AppError, ZodError, PrismaError, unknown error paths
6. **WeeklySummaryJob** — ISO week computation, idempotency, batch processing
7. **TaskService.breakdownTask** — AI subtask generation, fallback on failure
8. **VectorSearchService** — hybrid search, BM25 fallback, empty results
9. **embeddings.js** — normalizeL2, computeHash, zero-vector handling
10. **Task controller** — status codes, response envelope shape

---

## 7. Quick Wins (<30 Minutes Each)

| # | Fix | Effort |
|---|-----|--------|
| 1 | Create `.gitignore` with `.env` exclusion | 5 min |
| 2 | Redact database URL from startup log | 1 line |
| 3 | Fix `done` → `completed` in summary.service.js:67 | 1 line |
| 4 | Add missing `import prisma` to weeklySummary.job.js | 1 line |
| 5 | Fix `HabitLogRepository` → `HabitRepository` in behaviorProfile.service.js | 1 line |
| 6 | Fix Swagger YAML formatting in timer.routes.js | 3 lines |
| 7 | Remove `prisma` from `dependencies` in package.json | 1 line |
| 8 | Replace `process.env.NODE_ENV` with `config.env` in db/index.js | 2 lines |
| 9 | Add 4 route files to swagger.js `apis` array | 4 lines |
| 10 | Change Swagger credentials from `admin/admin` | 2 lines in .env |
| 11 | Disable sourcemaps in production Vite build | 1 line |

---

## 8. Positive Observations

- Clean layered architecture (Controllers → Services → Repositories → Prisma) with no circular dependencies
- Consistent Zod validation on all active POST/PATCH endpoints
- AI prompts properly separated into dedicated files with output Zod schemas
- Well-designed AI provider abstraction with factory pattern
- Idempotent scheduler jobs with `SchedulerRun` audit trail
- Thorough Prisma index coverage on all frequently queried columns
- Authentication middleware applied consistently to all feature routes
- Repositories include `userId` in all `where` clauses — no cross-tenant data leakage
- Good use of Prisma's parameterized queries — no raw SQL injection surface
- RAG implementation (BM25 + vector hybrid) is well-designed with SHA-256 hash caching
- No `dangerouslySetInnerHTML`, `eval()`, or dynamic code execution in source
- CORS configured with explicit origin (not wildcard `*`)

---

## 9. Recommended Action Plan (Ordered)

### Week 1 — Security & Stability
1. **Rotate all exposed API keys** and change PostgreSQL password
2. **Create `.gitignore`** at project root
3. **Fix 3 critical runtime bugs** (weeklySummary.job import, HabitLogRepository, "done" → "completed")
4. **Remove database URL from log output**
5. **Change Swagger credentials** from admin/admin
6. **Install `express-rate-limit`** and configure global + AI limits

### Week 2 — Test Foundation
7. **Write auth middleware tests** (security boundary)
8. **Write AiService.generateJSON tests** (core AI pipeline)
9. **Write TaskService CRUD tests** (most-used service)
10. **Write error handler tests** (every error flows through this)
11. **Add `@testing-library/react` + `vitest`** to frontend and write first component test

### Week 3 — Code Quality & Documentation
12. **Extract duplicated functions** (detectOverfocus, getOverfocusReasons, minutesFromNow)
13. **Fix Swagger registration** — add all 5 route files to swagger.js
14. **Add Zod validation** to taskTimer endpoints
15. **Replace `process.env.NODE_ENV`** with config import
16. **Route scheduler job DB queries** through UserRepository
17. **Remove 4 unused dependencies** (bcryptjs, jsonwebtoken, uuid, telegraf)
18. **Remove `my-clone` directory** from repo

### Week 4+ — Polish & Extend
19. **Write ReflexiveQuestionService tests** and enable the cron job
20. **Implement missing API endpoints** (focus sessions, journals, habits, insights)
21. **Create `.env.example`** documentation
22. **Unify ESLint versions** across backend and frontend
23. **Set coverage thresholds** in jest config (branches: 60, functions: 60, lines: 60)
24. **Fix frontend labels** to consistent English

---

## 10. Performance Analysis

> **Note:** The Performance Analyst sub-agent encountered an issue and did not return a detailed report. The following is based on structural analysis from the other agents.

- **Index coverage is strong** — the Prisma schema has thorough indexing on all frequently queried columns (userId, status, foreign keys, compound indexes)
- **Scheduler jobs process users in batches** using `Promise.allSettled` — good pattern for concurrency
- **AI calls are batched in scheduler jobs** — no on-demand AI summary computation (correct per CLAUDE.md)
- **No synchronous I/O found** in scanned source files
- **Concerns to investigate:** Missing pagination on task list, React.memo/useMemo usage in frontend, connection pooling configuration in Prisma, and potential N+1 queries in task-with-subtasks fetching.

---

*Generated by Code Review Orchestrator with 5 specialized sub-agents on 2026-05-21*
