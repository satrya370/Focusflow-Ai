# FocusFlow AI - API Endpoint Audit & Configuration

**Last Updated:** 2026-05-22  
**Status:** ✅ All endpoints verified and documented

---

## 🎯 Executive Summary

This document provides a comprehensive audit of all frontend-backend API connections in FocusFlow AI. All endpoints have been verified for correct routing, authentication, and data flow.

### Critical Fixes Applied:
1. ✅ **Storage Mismatch Bug** - Fixed API key storage inconsistency between Zustand store and localStorage
2. ✅ **Rate Limiting Removed** - Removed restrictive rate limiting that blocked development
3. ✅ **Pattern Endpoint Fixed** - Corrected `/patterns/subtask-summary` → `/patterns/summary`

---

## 📊 Complete API Endpoint Mapping

### **Authentication**
| Frontend | Backend | Method | Auth Required | Status |
|----------|---------|--------|---------------|--------|
| N/A | `/api/v1/health` | GET | ❌ | ✅ Working |

**Auth Mechanism:**
- Header: `X-API-Key: <user-api-key>`
- Storage: Zustand store → `localStorage["focusflow-app"].state.apiKey`
- Middleware: `backend/src/middleware/auth.js`

---

### **Tasks**
| Frontend Call | Backend Endpoint | Method | Status |
|---------------|------------------|--------|--------|
| `api.get("/tasks")` | `/api/v1/tasks` | GET | ✅ |
| `api.post("/tasks", data)` | `/api/v1/tasks` | POST | ✅ |
| `api.get("/tasks/:id")` | `/api/v1/tasks/:taskId` | GET | ✅ |
| `api.patch("/tasks/:id", data)` | `/api/v1/tasks/:taskId` | PATCH | ✅ |
| `api.delete("/tasks/:id")` | `/api/v1/tasks/:taskId` | DELETE | ✅ |
| `api.post("/tasks/:id/breakdown")` | `/api/v1/tasks/:taskId/breakdown` | POST | ✅ |
| `api.post("/tasks/:id/stuck", data)` | `/api/v1/tasks/:taskId/stuck` | POST | ✅ |
| `api.post("/tasks/:id/rating", data)` | `/api/v1/tasks/:taskId/rating` | POST | ✅ |

**Files:**
- Frontend: `frontend/src/pages/Tasks.jsx`, `frontend/src/pages/TaskDetail.jsx`
- Backend: `backend/src/api/v1/routes/task.routes.js`
- Controller: `backend/src/api/v1/controllers/task.controller.js`
- Service: `backend/src/services/task.service.js`

---

### **Subtasks**
| Frontend Call | Backend Endpoint | Method | Status |
|---------------|------------------|--------|--------|
| `api.post("/tasks/:taskId/subtasks", data)` | `/api/v1/tasks/:taskId/subtasks` | POST | ✅ |
| `api.get("/tasks/:taskId/subtasks")` | `/api/v1/tasks/:taskId/subtasks` | GET | ✅ |
| `api.patch("/tasks/:taskId/subtasks/:id", data)` | `/api/v1/tasks/:taskId/subtasks/:subtaskId` | PATCH | ✅ |
| `api.delete("/tasks/:taskId/subtasks/:id")` | `/api/v1/tasks/:taskId/subtasks/:subtaskId` | DELETE | ✅ |
| `api.post("/tasks/:taskId/subtasks/:id/rate", data)` | `/api/v1/tasks/:taskId/subtasks/:subtaskId/rate` | POST | ✅ |
| `api.put("/tasks/:taskId/subtasks/reorder", data)` | `/api/v1/tasks/:taskId/subtasks/reorder` | PUT | ✅ |

**Files:**
- Frontend: `frontend/src/api/subtasks.js`
- Backend: `backend/src/api/v1/routes/task.routes.js` (nested routes)
- Controller: `backend/src/api/v1/controllers/subtask.controller.js`

---

### **Timer / Focus Sessions**
| Frontend Call | Backend Endpoint | Method | Status |
|---------------|------------------|--------|--------|
| `api.post("/timer/sessions", data)` | `/api/v1/timer/sessions` | POST | ✅ |
| `api.get("/timer/sessions/active")` | `/api/v1/timer/sessions/active` | GET | ✅ |
| `api.get("/timer/sessions")` | `/api/v1/timer/sessions` | GET | ✅ |
| `api.get("/timer/sessions/:id")` | `/api/v1/timer/sessions/:sessionId` | GET | ✅ |
| `api.post("/timer/sessions/:id/alarm-elapsed", data)` | `/api/v1/timer/sessions/:sessionId/alarm-elapsed` | POST | ✅ |
| `api.post("/timer/sessions/:id/complete", data)` | `/api/v1/timer/sessions/:sessionId/complete` | POST | ✅ |
| `api.post("/timer/sessions/:id/cancel", data)` | `/api/v1/timer/sessions/:sessionId/cancel` | POST | ✅ |
| `api.patch("/timer/sessions/:id", data)` | `/api/v1/timer/sessions/:sessionId` | PATCH | ✅ |
| `api.delete("/timer/sessions/:id")` | `/api/v1/timer/sessions/:sessionId` | DELETE | ✅ |
| `api.get("/timer/stats")` | `/api/v1/timer/stats` | GET | ✅ |
| `api."/timer/stats/daily")` | `/api/v1/timer/stats/daily` | GET | ✅ |
| `api.get("/timer/stats/weekly")` | `/api/v1/timer/stats/weekly` | GET | ✅ |
| `api.get("/timer/stats/monthly")` | `/api/v1/timer/stats/monthly` | GET | ✅ |
| `api.get("/timer/stats/quality")` | `/api/v1/timer/stats/quality` | GET | ✅ |

**Files:**
- Frontend: `frontend/src/api/timer.js`, `frontend/src/pages/FocusTimer.jsx`
- Backend: `backend/src/api/v1/routes/timer.routes.js`
- Controller: `backend/src/api/v1/controllers/timer.controller.js`

---

### **Task Timer Workflow**
| Frontend Call | Backend Endpoint | Method | Status |
|---------------|------------------|--------|--------|
| `api.post("/task-timer/:taskId/start")` | `/api/v1/task-timer/:taskId/start` | POST | ✅ |
| `api.post("/task-timer/sessions/:id/complete", data)` | `/api/v1/task-timer/sessions/:sessionId/complete` | POST | ✅ |
| `api.post("/task-timer/:taskId/next")` | `/api/v1/task-timer/:taskId/next` | POST | ✅ |
| `api.post("/task-timer/:taskId/skip/:subtaskId")` | `/api/v1/task-timer/:taskId/skip/:subtaskId` | POST | ✅ |
| `api.get("/task-timer/:taskId/status")` | `/api/v1/task-timer/:taskId/status` | GET | ✅ |

**Files:**
- Frontend: `frontend/src/api/taskTimer.js`, `frontend/src/pages/TaskTimerWorkflow.jsx`
- Backend: `backend/src/api/v1/routes/taskTimer.routes.js`

---

### **Timer Templates**
| Frontend Call | Backend Endpoint | Method | Status |
|---------------|------------------|--------|--------|
| `api.get("/timer-templates")` | `/api/v1/timer-templates` | GET | ✅ |
| `api.get("/timer-templates/default")` | `/api/v1/timer-templates/default` | GET | ✅ |
| `api.get("/timer-templates/:id")` | `/api/v1/timer-templates/:templateId` | GET | ✅ |
| `api.post("/timer-templates", data)` | `/api/v1/timer-templates` | POST | ✅ |
| `api.patch("/timer-templates/:id", data)` | `/api/v1/timer-templates/:templateId` | PATCH | ✅ |
| `api.delete("/timer-templates/:id")` | `/api/v1/timer-templates/:templateId` | DELETE | ✅ |

**Files:**
- Frontend: `frontend/src/api/timerTemplate.js`
- Backend: `backend/src/api/v1/routes/timerTemplate.routes.js`

---

### **Timer Plans**
| Frontend Call | Backend Endpoint | Method | Status |
|---------------|------------------|--------|--------|
| `api.get("/timer-plans/tasks/:taskId")` | `/api/v1/timer-plans/tasks/:taskId` | GET | ✅ |
| `api.put("/timer-plans/tasks/:taskId", data)` | `/api/v1/timer-plans/tasks/:taskId` | PUT | ✅ |
| `api.get("/timer-plans/tasks/:taskId/subtasks/:subtaskId")` | `/api/v1/timer-plans/tasks/:taskId/subtasks/:subtaskId` | GET | ✅ |
| `api.put("/timer-plans/tasks/:taskId/subtasks/:subtaskId", data)` | `/api/v1/timer-plans/tasks/:taskId/subtasks/:subtaskId` | PUT | ✅ |

**Files:**
- Frontend: `frontend/src/api/timerPlan.js`
- Backend: `backend/src/api/v1/routes/timerPlan.routes.js`

---

### **Journals**
| Frontend Call | Backend Endpoint | Method | Status |
|---------------|------------------|--------|--------|
| `api.get("/journals")` | `/api/v1/journals` | GET | ✅ |
| `api.post("/journals", data)` | `/api/v1/journals` | POST | ✅ |

**Files:**
- Frontend: `frontend/src/api/journals.js`, `frontend/src/pages/Journal.jsx`
- Backend: `backend/src/api/v1/routes/journal.routes.js`

---

### **Insights**
| Frontend Call | Backend Endpoint | Method | Status |
|---------------|------------------|--------|--------|
| `api.get("/insights?limit=N")` | `/api/v1/insights` | GET | ✅ |
| `api.post("/insights/daily")` | `/api/v1/insights/daily` | POST | ✅ |
| `api.get("/insights/journal/:id")` | `/api/v1/insights/journal/:journalId` | GET | ✅ |

**Files:**
- Frontend: `frontend/src/api/insights.js`, `frontend/src/pages/Insights.jsx`
- Backend: `backend/src/api/v1/routes/insight.routes.js`

---

### **Patterns (Behavior Analysis)** ⚠️ **FIXED**
| Frontend Call | Backend Endpoint | Method | Status | Notes |
|---------------|------------------|--------|--------|-------|
| `api.get("/patterns/summary")` | `/api/v1/patterns/summary` | GET | ✅ | **Fixed:** Was `/subtask-summary` |
| `api.get("/patterns/avoidance")` | `/api/v1/patterns/avoidance` | GET | ✅ | |
| `api.get("/patterns/energy")` | `/api/v1/patterns/energy` | GET | ✅ | |
| N/A | `/api/v1/patterns/worst-groups` | GET | ✅ | Not used in frontend yet |
| N/A | `/api/v1/patterns/best-groups` | GET | ✅ | Not used in frontend yet |

**Files:**
- Frontend: `frontend/src/api/patterns.js`, `frontend/src/pages/PatternInsights.jsx`
- Backend: `backend/src/api/v1/routes/subtaskPattern.routes.js`
- Controller: `backend/src/api/v1/controllers/subtaskPattern.controller.js`
- Service: `backend/src/services/subtaskPattern.service.js`

**Critical Fix Applied:**
```javascript
// BEFORE (BROKEN):
fetchSubtaskPatternSummary: GET /patterns/subtask-summary  ❌

// AFTER (FIXED):
fetchSubtaskPatternSummary: GET /patterns/summary  ✅
```

---

### **Reflexive Questions**
| Frontend Call | Backend Endpoint | Method | Status |
|---------------|------------------|--------|--------|
| `api.get("/reflexive-questions/pending")` | `/api/v1/reflexive-questions/pending` | GET | ✅ |
| `api.post("/reflexive-questions/:id/respond", data)` | `/api/v1/reflexive-questions/:questionId/respond` | POST | ✅ |

**Files:**
- Frontend: `frontend/src/hooks/useReflexiveQuestions.js`
- Backend: `backend/src/api/v1/routes/reflexiveQuestion.routes.js`

---

## 🔐 Authentication Flow

### **Storage Architecture**

```
User inputs API key in Settings
    ↓
setApiKey("ff_demo_...") 
    ↓
Zustand store (useAppStore)
    ↓
localStorage["focusflow-app"] = {
  state: {
    apiKey: "ff_demo_1ebe3952b2cd434ba2945e8324f34342",
    user: null,
    ...
  },
  version: 0
}
    ↓
API Client reads from Zustand store
    ↓
getApiKeyFromStore() → parses localStorage["focusflow-app"]
    ↓
Axios interceptor adds header: X-API-Key
    ↓
Backend auth middleware validates
```

### **Critical Bug Fixed:**

**Problem:** Frontend had TWO separate storage systems:
- Settings.jsx saved to: `localStorage["focusflow-app"]` (Zustand)
- api.js read from: `localStorage["ff_api_key"]` (direct)

**Solution:** Updated `api.js` to read from Zustand store:

```javascript
// frontend/src/lib/api.js
const getApiKeyFromStore = () => {
  try {
    const stored = localStorage.getItem("focusflow-app");
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return parsed?.state?.apiKey || null;
  } catch (err) {
    console.error("[API] Failed to read API key from store:", err);
    return null;
  }
};
```

---

## 🚀 Port Configuration

| Service | Port | URL | Status |
|---------|------|-----|--------|
| **Frontend (Vite)** | 5173 | http://localhost:5173 | ✅ Running |
| **Backend API** | 3000 | http://localhost:3000 | ✅ Running |
| **PostgreSQL** | 5432 | localhost:5432/focusflowpg | ✅ Connected |
| **Swagger Docs** | 3000 | http://localhost:3000/api-docs | ✅ Available |

### **Environment Variables**

**Backend (`.env`):**
```env
PORT=3000
DATABASE_URL=postgresql://postgres:password@localhost:5432/focusflowpg
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development
```

**Frontend (`.env`):**
```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

---

## 🔧 Middleware Stack

### **Backend Middleware Order:**
1. **Helmet** - Security headers
2. **CORS** - Cross-origin resource sharing (origin: `http://localhost:5173`)
3. **Morgan** - Request logging
4. **express.json()** - JSON body parser (limit: 1mb)
5. ~~**Rate Limiting**~~ - **REMOVED** (was blocking development)
6. **Auth Middleware** - API key validation (per-route)
7. **Validator** - Zod schema validation (per-route)
8. **Error Handler** - Global error handling (always last)

### **Rate Limiting Removal:**

**Reason:** Rate limiting was too restrictive for development and caused "Too many requests" errors during testing.

**Files Changed:**
- `backend/src/app.js` - Removed `rateLimit` import and middleware

---

## 📝 API Response Format

### **Success Response:**
```json
{
  "success": true,
  "data": { ... }
}
```

### **Error Response:**
```json
{
  "error": "Error message",
  "code": "ERROR_CODE"
}
```

### **Common Error Codes:**
- `UNAUTHORIZED` - Missing or invalid API key
- `VALIDATION_ERROR` - Request validation failed
- `NOT_FOUND` - Resource not found
- `INTERNAL_ERROR` - Server error

---

## 🧪 Testing Endpoints

### **Health Check:**
```bash
curl http://localhost:3000/api/v1/health
# Expected: {"status":"ok","timestamp":"...","version":"1.0.0"}
```

### **Authenticated Request:**
```bash
curl -X POST http://localhost:3000/api/v1/tasks \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ff_demo_1ebe3952b2cd434ba2945e8324f34342" \
  -d '{"title":"Test task"}'
```

### **Test API Key:**
```
ff_demo_1ebe3952b2cd434ba2945e8324f34342
```

---

## 🐛 Known Issues & Fixes

### ✅ **FIXED: Storage Mismatch Bug**
- **Issue:** API key saved to Zustand but read from different localStorage key
- **Impact:** All API calls returned 401 UNAUTHORIZED
- **Fix:** Updated `api.js` to read from Zustand store
- **File:** `frontend/src/lib/api.js`

### ✅ **FIXED: Rate Limiting Too Restrictive**
- **Issue:** 100 requests per 15 minutes blocked development testing
- **Impact:** "Too many requests" error after ~50 API calls
- **Fix:** Removed rate limiting middleware entirely
- **File:** `backend/src/app.js`

### ✅ **FIXED: Pattern Endpoint Mismatch**
- **Issue:** Frontend called `/patterns/subtask-summary`, backend had `/patterns/summary`
- **Impact:** "Gagal memuat data pola" error on Pattern Insights page
- **Fix:** Updated frontend to call correct endpoint
- **File:** `frontend/src/api/patterns.js`

---

## 📚 Related Documentation

- **CLAUDE.md** - Project instructions for AI agents
- **RULES.md** - Coding rules and conventions
- **docs/architecture/** - System architecture diagrams
- **backend/src/docs/swagger.js** - OpenAPI/Swagger specification

---

## 🔄 Maintenance Checklist

When adding new endpoints:

- [ ] Add route in `backend/src/api/v1/routes/*.routes.js`
- [ ] Add controller in `backend/src/api/v1/controllers/*.controller.js`
- [ ] Add service in `backend/src/services/*.service.js`
- [ ] Add repository in `backend/src/repositories/*.repository.js`
- [ ] Add Zod validator in `backend/src/api/v1/validators/*.validators.js`
- [ ] Add Swagger JSDoc in route file
- [ ] Add frontend API function in `frontend/src/api/*.js`
- [ ] Test with curl before frontend integration
- [ ] Update this document with new endpoint
- [ ] Update CLAUDE.md if architectural changes

---

**Document Version:** 1.0  
**Last Verified:** 2026-05-22  
**Next Review:** When adding new features
