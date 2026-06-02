# Critical Bug Fixes

## Fix 1: State Synchronization in Timer Start

### Location
`frontend/src/pages/FocusTimer.jsx` - `handleStart()` function

### Current Code (BUGGY)
```javascript
async function handleStart() {
  setLoading(true);
  try {
    const response = await startTimerSession({ ... });
    
    // ❌ BAG: Updates state immediately, even if API fails
    startTimer({ ... });
    
    toast.success("Timer dimulai!");
  } catch (error) {
    toast.error("Gagal memulai timer");
  }
}
```

### Fixed Code
```javascript
async function handleStart() {
  if (!selectedTemplate) {
    toast.error("Pilih template terlebih dahulu");
    return;
  }

  setLoading(true);
  try {
    // 1. Create session in backend FIRST
    const response = await startTimerSession({
      templateId: selectedTemplate.id,
      taskId: searchParams.get("taskId") || null,
      subtaskId: searchParams.get("subtaskId") || null, // NEW
      plannedMinutes: selectedTemplate.workMinutes,
      sessionType: "work",
    });

    // 2. Only update state if backend succeeds
    if (response?.data?.id) {
      startTimer({
        minutes: selectedTemplate.workMinutes,
        sessionId: response.data.id,
        taskId: searchParams.get("taskId") || null,
        subtaskId: searchParams.get("subtaskId") || null, // NEW
        templateId: selectedTemplate.id,
        sessionType: "work",
      });

      toast.success("Timer dimulai!");
    } else {
      throw new Error("Invalid response from server");
    }
  } catch (error) {
    console.error("Failed to start timer:", error);
    
    // 3. Show specific error message
    const errorMsg = error.response?.data?.error || 
                     error.message || 
                     "Gagal memulai timer";
    toast.error(errorMsg);
    
    // 4. Ensure state is clean
    stopTimer();
  } finally {
    setLoading(false);
  }
}
```

### Testing
- [ ] Start timer with valid template → Should work
- [ ] Start timer with network error → Should show error, state stays clean
- [ ] Start timer with invalid template → Should show error
- [ ] Start timer twice → Second call should fail gracefully

---

## Fix 2: Browser Close Handling

### Location
`frontend/src/pages/FocusTimer.jsx` - Add `useEffect` hook

### Implementation
```javascript
// Add this useEffect in FocusTimer component
useEffect(() => {
  // Handle browser close/refresh
  const handleBeforeUnload = async (e) => {
    if (isRunning && sessionId) {
      e.preventDefault();
      e.returnValue = "Timer sedang berjalan. Yakin ingin keluar?";
      
      // Try to save current progress
      try {
        const elapsed = getElapsedMinutes();
        await updateTimerSession(sessionId, {
          actualMinutes: elapsed,
          note: "Browser closed mid-session",
        });
      } catch (error) {
        console.error("Failed to save progress:", error);
      }
    }
  };

  window.addEventListener("beforeunload", handleBeforeUnload);
  return () => window.removeEventListener("beforeunload", handleBeforeUnload);
}, [isRunning, sessionId, getElapsedMinutes]);

// Add session recovery on mount
useEffect(() => {
  async function recoverSession() {
    try {
      const response = await getActiveSession();
      if (response.data?.hasActiveSession) {
        const session = response.data.session;
        
        // Show recovery prompt
        const shouldResume = confirm(
          `Anda memiliki sesi aktif (${session.plannedMinutes} menit). Lanjutkan?`
        );
        
        if (shouldResume) {
          // Calculate remaining time
          const elapsed = Math.floor(
            (Date.now() - new Date(session.startedAt).getTime()) / 60000
          );
          const remaining = Math.max(0, session.plannedMinutes - elapsed);
          
          if (remaining > 0) {
            startTimer({
              minutes: remaining,
              sessionId: session.id,
              taskId: session.taskId,
              subtaskId: session.subtaskId,
              templateId: session.templateId,
              sessionType: session.sessionType,
            });
            toast.success("Sesi dila");
          } else {
            // Session expired, mark as completed
            await completeTimerSession(session.id, {
              actualMinutes: session.plannedMinutes,
            });
            toast.info("Sesi sebelumnya sudah selesai");
          }
        } else {
          // User chose not to resume, cancel the session
          await cancelTimerSession(session.id, {
            reason: "user_declined_resume",
          });
        }
      }
    } catch (error) {
      console.error("Failed to recover session:", error);
    }
  }

  recoverSession();
}, []); // Rumount
```

### Testing
- [ ] Close browser mid-timer → Confirmation dialog appears
- [ ] Refresh page mid-timer → Recovery prompt appears
- [ ] Choose "Resume" → Timer continues from where it left off
- [ ] Choose "Cancel" → Session is cancelled
- [ ] Session expired (>planned time) → Auto-complete

---

## Fix 3: Timer Accuracy Improvement

### Location
`frontend/src/features/timer/hooks/useTimerEngine.js`

### Current Code (Drift-prone)
```javascript
useEffect(() => {
  if (isRunning && remainingSeconds > 0) {
    intervalRef.current = setInterval(() => tick(), 1000);
  }
}, [isRunning, remainingSeconds]);
```

### Fixed Code (Timestamp-based)
```javascript
export function useTimerEngine({ onComplete, onTick } = {}) {
  const intervalRef = useRef(null);
  const startTimeRef = useRef(null);
  const { 
    isRunning, 
    remainingSeconds, 
    totalSeconds,
    startedAt,
    tick, 
    stopTimer,
    setRemainingSeconds // NEW: Add setter to store
  } = useTimerStore();

  // Initialize start time
  useEffect(() => {
    if (isRunning && !startTimeRef.current) {
      startTimeRef.current = Date.now();
    } else if (!isRunning) {
      startTimeRef.current = null;
    }
  }, [isRunning]);

  // Timestamp-based tick
  useEffect(() => {
    if (isRunning && remainingSeconds > 0) {
      intervalRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        const newRemaining = Math.max(0, totalSeconds - elapsed);
        
        setRemainingSeconds(newRemaining);
        
        if (onTick) onTick();
      }, 100); // Check every 100ms for smoother updates
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
     n    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning, remainingSeconds, totalSeconds, onTick]);

  // Completion detection
  const prevRemaining = useRef(remainingSeconds);
  useEffect(() => {
    if (prevRemaining.current > 0 && remainingSeconds === 0) {
      if (onComplete) {
        onComplete();
      }
    }
    prevRemaining.current = remainingSeconds;
  }, [remainingSeconds, onComplete]);

  return {
    isComplete: remainingSeconds === 0 && prevRemaining.curren0,
  };
}
```

### Update Store
```javascript
// Add to useTimerStore in lib/store.js
setRemainingSeconds: (seconds) => set({ remainingSeconds: seconds }),
```

### Testing
- [ ] Run 25-minute timer → Should be accurate within 1 second
- [ ] Run 90-minute timer → Should not drift more than 2-3 seconds
- [ ] Pause and resume → Time should be accurate
- [ ] Switch tabs → Timer should continue accurately

---

## Fix 4: Notification Race Condition

### Location
`frontend/src/pages/FocusTimer.jsx` - `handleTimerComplete()`

### Current Code (Race condition)
```javascript
async function handleTimerComplete() {
  if (soundEnabled) playSound("complete");
  if (notificationEnabled) sendNotification(...);
  
  // ❌ BAD: Shows UI before backend completes
  setShowBreakPrompt(true);
  
  // Backend call happens after UI update
  if (sessionId) {
    await completeTimerSession(sessionId, { ... });
  }
}
```

### Fixed Code
```javascript
async function handleTimerComplete() {
  try {
    // 1. Complete session in backend FIRST
    if (sessionId) {
      await completeTimerSession(sessionId, {
        actualMinutes: getElapsedMinutes(),
      });
    }

    // 2. Only show completion UI after backend succeeds
    if (soundEnabled) {
      playSound("complete");
    }

    if (notificationEnabled) {
      sendNotification("🎉 Sesi Selesai!", {
        body: `Kamu fokus selama ${getElapsedMinutes()} menit. Istirahat sebentar?`,
        tag: "timer-complete",
      });
    }

    // 3. Show break prompt
    setShowBreakPrompt(true);
    
  } catch (error) {
    console.error("Failed to complete session:", error);
    toast.error("Gagal menyelesaikan sesi, tapi timer sudah selesai");
    
    // Still show break prompt even if backend fails
    setShowBreakPrompt(true);
  }
}
```

### Testing
- [ ] Timer completes normally → nd updates, then UI shows
- [ ] Timer completes with network error → UI still shows, error logged
- [ ] Complete manually → Same flow as auto-complete

