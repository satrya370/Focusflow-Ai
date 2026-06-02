# Testing Plan - FocusFlow AI Timer System

## 🧪 Testing Strategy

### Testing Levels
1. **Unit Tests** - Individual functions and components
2. **Integration Tests** - API endpoints and data flow
3. **E2E Tests** - Complete user workflows
4. **Manual Tests** - Real-world scenarios

---

## 📋 PART 1: Backend API Testing

### 1.1 Timer Template Endpoints

#### Test: Create Template
```bash
# POST /api/v1/timer-templates
curl -X POST http://localhost:3000/api/v1/timer-templates \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key" \
  -d '{
    "name": "Deep Work",
    "type": "custom",
    "workMinutes": 90,
    "shortBreakMinutes": 20,
    "longBreakMinutes": 30,
    "longBreakInterval": 2,
    "soundEnabled": true,
    "notificationEnabled": true
  }'

# Expected: 201 Created
# Response: { data: { id, name, workMinutes, ... } }
```

**Test Cases:**
- [ ] Valid data → 201 Created
- [ ] Missing required fields → 400 Bad Request
- [ ] Invalid workMinutes (0, -1, 200) → 400 Bad Request
- [ ] Duplicate name → Should allow (not unique)
- [ ] Without API key → 401 Unauthorized

---

#### Test: Get Default Template
```bash
# GET /api/v1/timer-templates/default
curl http://localhost:3000/api/v1/timer-templates/default \
  -H "X-API-Key: your-api-key"

# Expected: 200 OK
# Response: { data: { id, name: "Pomodoro", workMinutes: 25, ... } }
```

**Test Cases:**
- [ ] First call → Creates default Pomodoro template
- [ ] Second call → Returns existing default
- [ ] User has custom default → Returns user's default

---

### 1.2 Timer Session Endpoints

#### Test: Start Session
```bash
# POST /api/v1/timer/sessions
curl -X POST http://localhost:3000/api/v1/timer/sessions \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key" \
  -d '{
    "templateId": "template-uuid",
    "taskId": "task-uuid",
    "subtaskId": "subtask-uuid",
    "plannedMinutes": 25,
    "sessionType": "work"
  }'

# Expected: 201 Created
# Response: { data: { id, status: "active", st, ... } }
```

**Test Cases:**
- [ ] Valid data → 201 Created, session is active
- [ ] Without templateId → Uses plannedMinutes
- [ ] With existing active session → Returns existing session
- [ ] Invalid sessionType → 400 Bad Request
- [ ] plannedMinutes = 0 → 400 Bad Request

---

#### Test: Complete Session
```bash
# POST /api/v1/timer/sessions/:id/complete
curl -X POST http://localhost:3000/api/v1/timer/sessions/session-uuid/complete \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key" \
  -d '{
    "actualMinutes": 27,
    "rating": 8,
    "note": "Good focus session"
  }'

# Expected: 200 OK
# Response: { data: { id, status: "completed", completedAt, isOverfocus, ... } }
```

**Test Cases:**
- [ ] actualMinutes = 27, planned = 25 → isOverfocus = false
- [ ] actualMinutes = 100, planned = 50 → isOverfocus = true (2.0x, ≥90 min)
- [ ] actualMinutes = 40, planned = 25 → isOverfocus = false (< 90 min)
- [ ] Complete already completed session → 404 Not Found
- [ ] Complete non-existent session → 404 Not Found
- [ ] Complete other user's session → 404 Not Found

---

#### Test: Get Active Session
```bash
# GET /api/v1/timer/sessions/active
curl http://localhost:3000/api/v1/timer/sessions/active \
  -H "X-API-Key: your-api-key"

# Expected: 200 OK
# Response: { data: { hasActiveSession: true/false, session: {...} } }
```

**Test Cases:**
- [ ] No active session → hasActiveSession = false
- [ ] Has active session → Returns session data
- [ ] Session from other user → hasActiveSession = false

---

### 1.3 Analytics Endpoints

#### Test: Focus Quality Score
```bash
# GET /api/v1/timer/stats/quality?days=7
curl http://localhost:3000/api/v1/timer/stats/quality?days=7 \
  -H "X-API-Key: your-api-key"

# Expected: 200 OK
# Response: { 
#   data: { 
#     score: 85, 
#     factors: { rating: 32, overfocus: 18, efficiency: 20, consistency: 15 },
#     details: { avgRating: 8, overfocusRatio: 0.1, ... }
#   } 
# }
```

**Test Cases:**
- [ ] No sessions → score = 0
- [ ] Perfect sessions → score = 100
- [ ] Mixed sessions → score = 50-80
- [ ] High overfocus → overfocusFactor penalty applied

---

## 📋 PART 2: Frontend Component Testing

### 2.1 Timer Engine Hook

**File:** `frontend/src/features/timer/hooks/useTimerEngine.js`

```javascript
// Test: Timer countdown
describe('useTimerEngine', () => {
  test('should countdown from 60 to 0', async () => {
    const { result } = renderHook(() => useTimerEngine());
    
    // Start timer with 60 seconds
    act(() => {
      useTimerStore.getState().startTimer({ minutes: 1, sessionId: 'test' });
    });
    
    // Wait 5 seconds
    await waitFor(() => {
      expect(useTimerStore.getState().remainingSeconds).toBe(55);
    }, { timeout: 5500 });
    
    // Check accuracy
    const remaining = useTimerStore.getState().remainingSeconds;
    expect(remaining).toBeGreaterThanOrEqual(54);
    expect(remaining).toBeLessThanOrEqual(56);
  });
  
  test('should call onComplete when timer reaches 0', async () => {
    const onComplete = jest.fn();
    renderHook(() => useTimerEngine({ onComplete }));
    
    act(() => {
      useTimerStore.getState().startTimer({ minutes: 0.1, sessionId: 'test' }); // 6 seconds
    });
    
    await waitFor(() => {
      expect(onComplete).toHaveBeenCalled();
    }, { timeout: 7000 });
  });
});
```

**Manual Test Cases:**
- [ ] Start 1-minute timer → Counts down accurately
- [ ] Pause at 30 seconds → Stops counting
- [ ]e → Continues from 30 seconds
- [ ] Stop → Resets to 0
- [ ] Complete manually → Calls onComplete

---

### 2.2 Timer Controls Component

**File:** `frontend/src/features/timer/components/TimerControls.jsx`

```javascript
describe('TimerControls', () => {
  test('should show Start button when not running', () => {
    render(<TimerControls isRunning={false} onStart={jest.fn()} />);
    expect(screen.getByText('Mulai Timer')).toBeInTheDocument();
  });
  
  test('should show Pause button when running', () => {
    render(<TimerControls isRunning={true} onPause={jest.fn()} />);
    expect(screen.getByText('Jeda')).toBeInTheDocument()});
  
  test('should call onPause when Space key pressed', () => {
    const onPause = jest.fn();
    render(<TimerControls isRunning={true} onPause={onPause} />);
    
    fireEvent.keyDown(window, { code: 'Space' });
    expect(onPause).toHaveBeenCalled();
  });
});
```

**Manual Test Cases:**
- [ ] Click "Mulai Timer" → Calls onStart
- [ ] Press Space → Pauses/resumes
- [ ] Press Enter → Completes
- [ ] Press Escape → Stops (with confirmation)
- [ ] Buttons disabled when loading

---

### 2.3 Break Prompt Modal

**File:** `frontend/src/features/timer/components/BreakPrompt.jsx`

**Manual Test Cases:**
- [ ] Modal opens when timer completes
- [ ] Shows actual vs planned time
- [ ] Shows overtime indicator if applicable
- [ ] "Mulai Istirahat" → Starts break timer
- [ ] "Lewati Istirahat" → Closes modal, stops timer
- [ ] Escape key → Closes modal

---

## 📋 PART 3: Integration Testing

### 3.1 Complete Timer Flow

**Scenario:** User completes a full Pomodoro cycle

```
1. User opens /focus page
2. Select "Pomodoro" template
3. Click "Mulai Timer"
   → POST /timer/sessions (backend)
   → Zustand state updated)
   → Timer starts counting down from 25:00
4. Wait 25 minutes (or fast-forward in test)
   → Timer reaches 00:00
   → Sound plays
   → Browser notification shows
   → POST /timer/sessions/:id/complete (backend)
   → Break prompt modal opens
5. Click "Mulai Istirahat 5m"
   → Timer starts counting down from 05:00
6. Wait 5 minutes
   → Timer reaches 00:00
   → Sound plays
   → Modal closes
```

**Assertions:**
- [ ] Backend session created with correct data
- [ ] Frontend state matches backend state
- [ ] Timer countdown is accurate (±2 seconds)
- [ ] Completion triggers all side effects
- [ ] Break timer works independently

---

### 3.2 Error Handling Flow

**Scenario:** Network error during timer start

```
1. Disconnect network
2. Click "Mulai Timer"
   → POST /timer/sessions fails
   → Error toast shows
   → Timer does NOT start
   → Zustand state remains clean
3. Reconnect network
4. Click "Mulai Timer" again
   → Should work normally
```

**Assertions:**
- [ ] Error message is user-friendly
- [ ] State is not corrupted
- [ ] Retry works after error

---

### 3.3 Browser Close Recovery

**Scenario:** User closes browser mid-timer

```
1. Start 25-minute timer
2. Wait 10 minutes
3. Close browser tab
   → beforeunload event fires
   → Confirmation dialog shows
4. Confirm close
   → Session progress saved to backend
5. Reopen /focus page
   → GET /timer/sessions/active
   → Recovery prompt shows: "Lanjutkan sesi 15 menit?"
6. Click "Lanjutkan"
   → Timer resumes from 15:00
```

**Assertions:**
- [ ] Confirmation dialog appears
- [ ] Progress is saved
- [ ] Recovery prompt shows correct remaining time
- [ ] Resumed timer is accurate

---

## 📋 PART 4: Manual Testing Checklist

### 4.1 Happy Path

- [ ] **Start timer with Pomodoro**
  - Select Pomodoro template
  - Click "Mulai Timer"
  - Timer counts down from 25:00
  - Progress ring animates smoothly

- [ ] **Pause and resume**
  - Click "Jeda" at 20:00
  - Timer stops
  - Click "Lanjutkan"
  - Timer continues from 20:00

- [ ] **Complete timer**
  - Wait until 00:00 OR click "Selesai"
  - Sound plays
  - Browser notification shows
  - Break prompt modal opens

- [ ] **Start break**
  - Click "Mulai Istirahat 5m"
  - Break timer starts from 05:00
  - Progress ring is green

- [ ] **Skip break**
  - Click "Lewati Istirahat"
  - Modal closes
  - Timer resets

- [ ] **Create custom template**
  - Click "+ Custom"
  - Set work: 50 min, break: 10 min
  - Save template
  - Template appears in selector

---

### 4.2 Edge Cases

- [ ] **Start timer twice**
  - Start timer
  - Try to start another timer
  - Should show error: "Sesi aktif sudah ada"

- [ ] **Cancel timer**
  - Start timer
  - Click "Batal"
  - Confirmation dialog shows
  - Confirm → Timer stops, session cancelled

- [ ] **Network error during start**
  - Disconnect network
  - Try to start timer
  - Error toast shows
  - State remains clean

- [ ] **Browser close mid-timer**
  - Start timer
  - Close browser
  - Confirmation dialog shows
  - Reopen → Recovery prompt shows

- [ ] **Timer with task ID**
  - Navigate to `/focus?taskId=xxx`
  - Start timer
  - Session linked to task

- [ ] **Overfocus detection**
  - Start 25-minute timer
  - Complete after 100 minutes
  - Backend marks as overfocus
  - Analytics show overfocus count

---

### 4.3 Keyboard Shortcuts

- [ ] **Space** → Pause/Resume
- [ ] **Enter** → Complete
- [ ] **Escape** → Cancel (with confirmation)
- [ ] Shortcuts work when modal is closed
- [ ] Shortcuts don't work when typing in input

---

### 4.4 Notifications

- [ ] **Sound notification**
  - Enable sound in template
  - Complete timer
  - Sound plays

- [ ] **Browser notification**
  - Grant notification permission
  - Complete timer
  - Browser notification shows
  - Notification has correct text

- [ ] **Warning sound at 1 minute**
  - Start timer
  - Wait until 01:00
  - Warning sound plays

---

### 4.5 Analytics

- [ ] **Daily stats**
  - Complete 3 sessions today
  - Check `/timer/stats/daily`
  - Shows 3 sessions, total minutes, avg rating

- [ ] **Focus quality score**
  - Complete sessions with ratings
  - Check `/timer/stats/quality`
  - Score calculated correctly (0-100)

- [ ] **Overfocus tracking**
  - Complete 100-minute session (planned: 50)
  - Check stats
  - Overfocus count incremented

---

## 📋 PART 5: Performance Testing

### 5.1 Timer Accuracy

**Test:** Run timer for 60 minutes, measure drift

```
Expected: 60:00 (3600 seconds)
Acceptable: 59:57 - 60:03 (±3 seconds)
```

**Test Cases:**
- [ ] 5-minute timer → ±1 second
- [ ] 25-minute timer → ±2 seconds
- [ ] 90-minute timer → ±5 seconds

---

### 5.ry Leaks

**Test:** Run timer for 8 hours, check memory usage

```
1. Start timer
2. Let it run for 8 hours (multiple cycles)
3. Check browser memory usage
4. Should not exceed 100 MB
```

---

### 5.3 CPU Usage

**Test:** Timer should not consume excessive CPU

```
1. Start timer
2. Check CPU usage in browser task manager
3. Should be < 5% CPU
```

---

## 📋 PART 6: Accessibility Testing

### 6.1 Keyboard Navigation

- [ ] Tab through all controls
- [ ] Focus indicators visible
- [ ] All buttons reachable via keyboard
- [ ] Modal can be closed with Escape

### 6.2 Screen Reader

- [ ] Timer announces time at intervals
- [ ] Button labels are descriptive
- [ ] Modal has proper ARIA labels
- [ ] Progress ring has aria-valuenow

### 6.3 Color Contrast

- [ ] All text meets WCAG AA (4.5:1)
- [ ] Progress ring colors distinguishable
- [ ] Focus indicators visible

---

## 📋 PART 7: Cross-Browser Testing

### 7.1 Desktop Browsers

- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Edge (latest)

### 7.2 Mobile Browsers

- [ ] Chrome Mobile (Android)
- [ ] Safari Mobile (iOS)
- [ ] Firefox Mobile

### 7.3 Browser-Specific Features

- [ ] Notifications work in all browsers
- [ ] Sound plays in all browsers
- [ ] LocalStorage persists in all browsers

---

## 🐛 Bug Tracking Template

```markdown
### Bug Report

**Title:** [Short description]

**Severity:** Critical / High / Medium / Low

**Steps to Reproduce:**
1. 
2. 
3. 

**Expected Behavior:**


**Actual Behavior:**


**Environment:**
- Browser: 
- OS: 
- Version: 

**Screenshots:**


**Logs:**
```

---

## ✅ Testing Sign-Off Checklist

Before marking testing as complete:

- [ ] All critical bugs fixed
- [ ] All high-priority bugs fixed or documented
- [ ] 90%+ test cases passed
- [ ] Performance benchmarks met
- [ ] Accessibility audit passed
- [ ] Cross-browser testing completed
- [ ] Documentation updated
- [ ] Deployment guide ready
