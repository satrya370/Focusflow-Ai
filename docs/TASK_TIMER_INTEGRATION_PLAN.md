# Task & Subtask Timer Integration Plan

## 🎯 Feature Overview

**Goal:** Integrate timer system with task & subtask management where each subtask has its own timer with automatic progression.

**User Story:**
> As a user, I want to create a task with 6 subtasks, assign individual timers to each subtask, and have the system automatically progress through each subtask with breaks in between.

---

## 📊 Current State vs Target State

### Current State
- ✅ Timer works independently
- ✅ Can link timer to taskId via URL parameter
- ❌ No subtask-specific timers
- ❌ No automatic progression
- ❌ No per-subtask time tracking

### Target State
- ✅ Each subtask has individual timer duration
- ✅ Automatic progression: Subtask 1 → Break → Subtask 2 → Break → ...
- ✅ Track actual time per subtask
- ✅ Visual progress indicator (2/6 subtasks completed)
- ✅ Pause entire workflow or skip subtasks
- ✅ Resume workflow from last incomplete subtask

---

## 🗄️ Database Schema Changes

### 1. Extend `Subtask` Model

```prisma
model Subtask {
  id          String   @id @default(uuid())
  taskId      String
  task        Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)
  
  title       String
  description String?
  order       Int
  status      SubtaskStatus @default(PENDING)
  
  // NEW: Timer fields
  plannedMinutes  Int?     // Individual timer duration for this subtask
  actualMinutes   Int?     // Actual time spent (from completed session)
  timerTemplateId String?  // Optional: Use specific template for this subtask
  
  // Existing fields
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  completedAt DateTime?
  
  // Relations
  timerSessions TimerSession[] // NEW: Link to timer sessions
  
  @@index([taskId, order])
  @@index([status])
}

enum SubtaskStatus {
  PENDING
  IN_PROGRESS
  COMPLETED
  SKIPPED
}
```

### 2. Extend `Task` Model

```prisma
model Task {
  id          String   @id @default(uuid())
  userId      String
  title       String
  description String?
  status      TaskStatus @default(PENDING)
  
  // NEW: Timer workflow fields
  timerTemplateId     String?  // Deflate for all subtasks
  autoProgressSubtasks Boolean @default(false) // Auto-start next subtask after break
  currentSubtaskId    String?  // Track which subtask is active
  
  // Existing fields
  subtasks    Subtask[]
  timerSessions TimerSession[]
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  @@index([userId, status])
}
```

### 3. Extend `TimerSession` Model

```prisma
model TimerSession {
  id              String   @id @default(uuid())
  userId          String
  templateId      String?
  taskId          String?
  subtaskId       String?  // ALREADY EXISTS
  
  // Link to task and subtask
  task            Task?     @relation(fields: [taskId], references: [id])
  subtask         Subtask?  @relation(fields: [subtaskId], references: [id])
  
  // ... existing fields
  
  @@index([userId, taskId, subtaskId])
}
```

---

## 🔧 Backend Implementation

### 1. New Repository Methods

**File:** `backend/src/repositories/subtask.repository.js`

```javascript
/**
 * Get next incomplete subtask in a task
 */
async getNextIncomplete(taskId) {
  return prisma.subtask.findFirst({
    where: {
      taskId,
      status: { in: ['PENDING', 'IN_PROGRESS'] }
     orderBy: { order: 'asc' }
  });
}

/**
 * Update subtask with timer results
 */
async updateTimerResults(subtaskId, data) {
  return prisma.subtask.update({
    where: { id: subtaskId },
    data: {
      actualMinutes: data.actualMinutes,
      status: 'COMPLETED',
      completedAt: new Date()
    }
  });
}

/**
 * Get subtask progress for a task
 */
async getProgress(taskId) {
  const [total, completed] = await Promise.all([
    prisma.subtask.count({ where: { taskId } }),
    prisma.subtask.count({ where: { taskId, status: 'COMPLETED' } })
  ]);
  
  return { total, completed, percentage: (completed / total) * 100 };
}
```

---

### 2. New Service Methods

**File:** `backend/src/services/taskTimer.service.js` (NEW)

```javascript
import { SubtaskRepository } from '../repositories/subtask.repository.js';
import { TaskRepository } from '../repositories/task.repository.js';
import { TimerService } from './timer.service.js';
import { responseEnvelope } from '../core/helpers.js';

/**
 * TaskTimer Service - Manages timer workflow for tasks with subtasks
 */
export const TaskTimerService = {
  /**
   * Start timer workflow for a task
   * Automatically starts timer for first incomplete subtask
   */
  async startWorkflow(userId, taskId) {
    const task = await TaskRepository.findById(taskId, userId);
    if (!task) {
      throw new NotFoundError('Task');
    }

    // Get first incomplete subtask
    const nextSubtask = await SubtaskRepository.getNextIncomplete(taskId);
    if (!nextSubtask) {
      return responseEnvelope({
        message: 'All subtasks completed',
        allComplete: true
      });
    }

    // Start timer for this subtask
    const plannedMinutes = nextSubtask.plannedMinutes || 
                          task.timerTemplateId ? 
                          (await getTemplateWorkMinutes(task.timerTemplateId)) : 
                          25; // Default Pomodoro

    const session = await TimerService.start(userId, {
      taskId,
      subtaskId: nextSubtask.id,
      templateId: nextSubtask.timerTemplak.timerTemplateId,
      plannedMinutes,
      sessionType: 'work'
    });

    // Update task's current subtask
    await TaskRepository.update(taskId, userId, {
      currentSubtaskId: nextSubtask.id,
      status: 'IN_PROGRESS'
    });

    return responseEnvelope({
      session: session.data,
      subtask: nextSubtask,
      progress: await SubtaskRepository.getProgress(taskId)
    });
  },

  /**
   * Complete current subtask and progress to next
   */
  async completeSubtaskAndProgress(userId, sessionId, data) {
    const session = await TimerService.complete(sessionId, userId, data);
    const subtaskId = session.data.subtaskId;

    if (!subtaskId) {
      return session; // Not a subtask session
    }

    // Update subtask with actual time
    await SubtaskRepository.updateTimerResults(subtaskId, {
      actualMinutes: data.actualMinutes
    });

    const subtask = await SubtaskRepository.findById(subtaskId);
    const task = await TaskRepository.findById(subtask.taskId, userId);

    // Get next subtask
    const nextSubtask = await SubtaskRepository.getNextIncomplete(subtask.taskId);
    const progress = await SubtaskRepository.getProgress(subtask.taskId);

    if (!nextSubtask) / All subtasks completed
      await TaskRepository.update(subtask.taskId, userId, {
        status: 'DONE',
        currentSubtaskId: null,
        completedAt: new Date()
      });

      return responseEnvelope({
        completed: true,
        allSubtasksComplete: true,
        progress
      });
    }

    // Return next subtask info for break prompt
    return responseEnvelope({
      completed: true,
      nextSubtask,
      progress,
      shouldAutoProgress: task.autoProgressSubtasks
    });
  },

  /**
   * Start next subtask after break
   */
  async startNextSubtask(userId, taskId) {
    return this.startWorkflow(userId, taskId);
  },

  /**
   * Skip current subtask
   */
  async skipSubtask(userId, taskId, subtaskId) {
    await SubtaskRepository.update(subtaskId, {
      status: 'SKIPPED'
    });

    // Start next subtask
    return this.startWorkflow(userId, taskId);
  },

  /**
   * Get workflow status
   */
  async getWorkflowStatus(userId, taskId) {
    const task = await TaskRepository.findById(taskId, userId);
    const progress = await SubtaskRepository.getProgress(taskId);
    const currentSubtask = task.currentSubtaskId ? 
      await SubtaskRepository.findById(task.currentSubtaskId) : 
      null;

    return responseEnvelope({
      task,
      progress,
      currentSubtask,
      isActive: !!currentSubtask
    });
  }
};
```

---

### 3. New API Endpoints

**File:** `backend/src/api/v1/routes/taskTimer.routes.js` (NEW)

```javascript
import express from 'express';
import { TaskTimerController } from '../controllers/taskTimer.controller.js';
import { asyncHandler } from '../../../core/helpers.js';
import { validate } from '../../../core/middleware.js';
import { taskTimerValidators } from '../validators/taskTimer.validators.js';

const router = express.Router();

/**
 * @swagger
 * /task-timer/{taskId}/start:
 *   post:
 *     summary: Start timer workflow for a task
 *     description: Starts timer for first incomplete subtask
 *     tags: [Task Timer]
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Timer started for first subtask
 */
router.post(
  '/:taskId/start',
  asyncHandler(TaskTimerController.startWorkfn
/**
 * @swagger
 * /task-timer/{taskId}/next:
 *   post:
 *     summary: Start next subtask after break
 *     tags: [Task Timer]
 */
router.post(
  '/:taskId/next',
  asyncHandler(TaskTimerController.startNext)
);

/**
 * @swagger
 * /task-timer/{taskId}/skip/{subtaskId}:
 *   post:
 *     summary: Skip current subtask and move to next
 *     tags: [Task Timer]
 */
router.post(
  '/:taskId/skip/:subtaskId',
  asyncHandler(TaskTimerController.skipSubtask)
);

/**
 * @swagger
 * /task-timer/{taskId}/status:
 *   get:
 *     summary: Get workflow status
 *     tags: [Task Timer]
 */
router.get(
  '/:taskId/status',
  asyncHandler(TaskTimerController.getStatus)
);

export default router;
```

---

## 🎨 Frontend Implementation

### 1. New Components

#### **SubtaskTimerList.jsx**

```jsx
import React from 'react';
import { Clock, CheckCircle, Circle, Play } from 'lucide-react';
import { Badge, ProgressBar } from '../../../components/ui';

/**
 * Shows list of subtasks with timer status
 */
export function SubtaskTimerList({ 
  subtasks, 
  currentSubtaskId, 
  onStartSubtask 
}) {
  const completed = subtasks.filter(s => s.status === 'COMPLETED').length;
  const total = subtasks.length;

  return (
    <div className="space-y-4">
      {/* Progress Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          Subtasks ({completed}/{total})
        </h3>
        <ProgressBar 
          value={completed} 
          max={total} 
          className="w-32" 
          showPercent={false}
        />
      </div>

      {/* Subtask List */}
      <div className="space-y-2">
        {subtasks.map((subtask, index) => (
          <Subtaskn            key={subtask.id}
            subtask={subtask}
            index={index}
            isActive={subtask.id === currentSubtaskId}
            onStart={() => onStartSubtask(subtask.id)}
          />
        ))}
      </div>
    </div>
  );
}

function SubtaskTimerItem({ subtask, index, isActive, onStart }) {
  const statusIcons = {
    COMPLETED: <CheckCircle className="w-4 h-4 text-green-600" />,
    IN_PROGRESS: <Play className="w-4 h-4 text-blue-600 animate-pulse" />,
    PENDING: <Circle className="w-4 h-4 text-gray-400" />,
    SKIPPED: <Circle className="w-4 h-4 text-gray-300" />
  };

  return (
    <div
      className={`flex items-center gap-3 p-3 rounded-lg border-2 transition-all ${
        isActive
          ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20'
          : 'border-gray-200 dark:border-gray-700'
      }`}
    >
      {/* Status Icon */}
      <div className="flex-shrink-0">
        {statusIcons[subtask.status]}
      </div>

      {/* Subtask Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-gray-500">
            #{index + 1}
          </span>
          <span className="text-sm font-medium text-gray-900 dark:text-white truncate">
            {subtask.title}
          </span>
        </div>
        
        {/* Timer Info */}
        <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
          <Clock className="w-3 h-3" />
          <span>
            {subtask.plannedMinutes || 25} min
            {subtask.actualMinutes && (
              <span className="ml-1 text-gray-400">
                (actual: {subtask.actualMinutes} min)
              </span>
            )}
          </span>
        </div>
      </div>

      {/* e */}
      <Badge
        variant={
          subtask.status === 'COMPLETED' ? 'green' :
          subtask.status === 'IN_PROGRESS' ? 'blue' :
          subtask.status === 'SKIPPED' ? 'gray' :
          'default'
        }
        className="text-xs"
      >
        {subtask.status}
      </Badge>
    </div>
  );
}
```

---

#### **TaskTimerWorkflow.jsx**

```jsx
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { PageWrapper, Card, Button } from '../../../components/ui';
import { useToast } from '../../../components/ui/Toast';
import { TimerRing } from '../features/timer/components/TimerRing';
import { TimerDisplay } from '../features/timer/components/TimerDisplay';
import { TimerControls } from '../features/timer/components/TimerControls';
import { SubtaskTimerList } from '../features/tasks/components/SubtaskTimerList';
import { SubtaskBreakPrompt } from '../features/tasks/components/SubtaskBreakPrompt';
import { useTimerStore } from '../lib/store';
import { useTimerEngine } from '../features/timer/hooks/useTimerEngine';
import { 
  startTaskTimerWorkflow, 
  Subtask,
  skipSubtask,
  getWorkn} from '../api/taskTimer';
import { completeTimerSession } from '../api/timer';

/**
 * Task timer workflow page - manages sequential subtask timers
 */
export default function TaskTimerWorkflow() {
  const { taskId } = useParams();
  const toast = useToast();

  // State
  const [task, setTask] = useState(null);
  const [subtasks, setSubtasks] = useState([]);
  const [currentSubtask, setCurrentSubtask] = useState(null);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [showBreakPrompt, setShowBreakPrompt] = useState(false);
  const [nextSubtask, setNextSubtask] = useState(null);
  const [loading, setLoading] = useState(false);

  // Timer store
  const {
    isRunning,
    isPaused,
    remainingSeconds,
    sessionId,
    subtaskId,
    startTimer,
    pauseTimer,
    resumeTimer,
    stopTimer,
    getProgress: getTimerProgress,
    getElapsedMinutes
  } = useTimerStore();

  // Timer engine
  useTimerEngine({
    onComplete: handleTimerComplete
  });

  // Load workflow status
  useEffect(() => {
    loadWorkflowStatus();
  }, [taskId]);

  async function loadWorkflowStatus()     try {
      const response = await getWorkflowStatus(taskId);
      setTask(response.data.task);
      setSubtasks(response.data.task.subtasks || []);
      setCurrentSubtask(response.data.currentSubtask);
      setProgress(response.data.progress);
    } catch (error) {
      console.error('Failed to load workflow:', error);
      toast.error('Gagal memuat workflow');
    }
  }

  // Start workflow
  async function handleStartWorkflow() {
    setLoading(true);
    try {
      const response = await startTaskTimerWorkflow(taskId);

      if (response.data.allComplete) {
        toast.info('Semua subtask sudah selesai!');
        return;
      }

      const { session, subtask, progress: newProgress } = response.data;

      // Start timer in store
      startTimer({
        minutes: session.plannedMinutes,
        sessionId: session.id,
        taskId,
        subtaskId: subtask.id,
        templateId: session.templateId,
        sessionType: 'work'
      });

      setCurrentSubtask(subtask);
      setProgress(newProgress);
      toast.success(`Timer dimulai untuk: ${subtask.title}`);
    } catch (error) {
      console.error('Failed to start workflow:', error);
      toast.er('Gagal memulai workflow');
    } finally {
      setLoading(false);
    }
  }

  // Timer completion
  async function handleTimerComplete() {
    try {
      const response = await completeTimerSession(sessionId, {
        actualMinutes: getElapsedMinutes()
      });

      const { nextSubtask: next, progress: newProgress, allSubtasksComplete } = response.data;

      setProgress(newProgress);

      if (allSubtasksComplete) {
        toast.success('🎉 Semua subtask selesai!');
        stopTimer();
        await loadWorkflowStatus();
        return;
      }

      // Show break prompt with next subtask info
      setNextSubtask(next);
      setShowBreakPrompt(true);
    } catch (error) {
      console.error('Failed to complete subtask:', error);
      toast.error('Gagal menyelesaikan subtask');
    }
  }

  // Start next subtask after break
  async function handleStartNext() {
    setShowBreakPrompt(false);
    setLoading(true);

    try {
      const response = await startNextSubtask(taskId);
      const { session, subtask, progress: newProgress } = response.data;

      startTimer({
        minutes: session.plannedMinutes,
        sessionId: session.id,
        taskId,
        subtaskId: subtask.id,
        templateId: session.templateId,
        sessionType: 'work'
      });

      setCurrentSubtask(subtask);
      setProgress(newProgress);
      toast.success(`Lanjut ke: ${subtask.title}`);
    } catch (error) {
      console.error('Failed to start next:', error);
      toast.error('Gagal memulai subtask berikutnya');
    } finally {
      setLoading(false);
    }
  }

  // Skip subtask
  async function handleSkipSubtask(subtaskId) {
    if (!confirm('Yakin ingin skip subtask ini?')) return;

    try {
      await skipSubtask(taskId, subtaskId);
      await loadWorkflowStatus();
      toao('Subtask di-skip');
    } catch (error) {
      console.error('Failed to skip:', error);
      toast.error('Gagal skip subtask');
    }
  }

  const timerProgress = getTimerProgress();

  return (
    <PageWrapper
      title={task?.title || 'Task Timer Workflow'}
      description={`${progress.completed}/${progress.total} subtasks selesai`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Timer */}
        <div className="lg:col-span-2">
          <Card className="p-8">
         ning && !isPaused ? (
              <div className="text-center space-y-6">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Siap Mulai?
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                  Klik tombol di bawah untuk memulai timer subtask pertama
                </p>
                <Button
                  onClick={handleStartWorkflow}
                  disabled={loading || progress.completed === progress.total}
                  size="lg"
                >
                  {progress.completed === progress.total
                    ? 'Semua Subtask Selesai'
                    : 'Mulai Workflow'}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center space-y-8">
                {/* Timer Ring */}
                <TimerRing
                  progress={timerProgress}
                  size={280}
                  strokeWidth={12}
                  color="blue"
                >
                  <TimerDisplay
                    seconds={remainingSeconds}
             status={currentSubtask?.title || 'Sedang Fokus'}
                    progress={timerProgress}
                  />
                </TimerRing>

                {/* Controls */}
                <TimerControls
                  isRunning={isRunning}
                  isPaused={isPaused}
                  onPause={pauseTimer}
                  onResume={resumeTimer}
                  onStop={stopTimer}
                  onComplete={handleTimerComplete}
                />
              </div>
            )}
          </Card>
        </div>

        {/* Subtask List */}
        <div>
          <Card>
            <SubtaskTimerList
              subtasks={subtasks}
              currentSubtaskId={currentSubtask?.id}
              onStartSubtask={handleSkipSubtask}
            />
          </Card>
        </div>
      </div>

      {/* Break Prompt */}
      <SubtaskBreakPrompt
        isOpen={showBreakPrompt}
        onClose={() => setShowBreakPrompt(false)}
        completedSubtask={currentSubtask}
        nextSubtask={nextSubtask}
        actualMinutes={getElapsedMinutes()}
        onStartNext={handleStartNext}
        onFinish={() => {
        reakPrompt(false);
          stopTimer();
        }}
      />
    </PageWrapper>
  );
}
```

---

## 📋 Implementation Roadmap

### Phase 1: Database & Backend (2-3 hours)
1. ✅ Update Prisma schema
2. ✅ Run migration
3. ✅ Create SubtaskRepository methods
4. ✅ Create TaskTimerService
5. ✅ Create API endpoints
6. ✅ Add Swagger docs
7. ✅ Test with Postman

### Phase 2: Frontend Components (3-4 hours)
1. ✅ Create SubtaskTimerList component
2. ✅ Create SubtaskBreakPrompt component
3. ✅ Create TaskTimerWorkflow page
4. ✅ Add API integration functions
5. ✅ Test UI flows

### Phase 3: Integration & Testing (2-3 hours)
1.plete workflow
2. ✅ Fix bugs
3. ✅ Add error handling
4. ✅ Test edge cases
5. ✅ Performance testing

### Phase 4: Polish & Documentation (1-2 hours)
1. ✅ Add loading states
2. ✅ Improve UX
3. ✅ Update documentation
4. ✅ Create user guide

**Total Estimated Time:** 8-12 hours

---

## ✅ Success Criteria

- [ ] User can create task with 6 subtasks
- [ ] Each subtask can have individual timer duration
- [ ] Timer automatically progresses through subtasks
- [ ] Break prompt shows after each subtask
- [ ] Progress indicator shows X/6 completed
- [ ] Can pause/resume entire workflow
- [ ] Can skip subtasks
- [ ] Actual time tracked per subtask
- [ ] All subtasks complete → Task marked as DONE
- [ ] Works with custom templates
- [ ] Mobile responsive

---

## 🎯 User Flow Example

```
1. User creates task: "Prepare Presentation"
   - Subtask 1: Research (25 min)
   - Subtask 2: Outline (15 min)
   - Subtask 3: Slides (50 min)
   - Subtask 4: Practice (20 min)
   - Subtask 5: Review (10 min)
   - Subtask 6: Final touches (15 min)

2. User clicks "Mulai Workflow"
   → Timer starts for Subtask 1 (25 min)

3. Timer reaches 00:00
   → Break prompt: "Subtask 1 selesai! Istirahat 5 menit?"
   → User clicks "Mulai Istirahat"
   → Break timer starts (5 min)

4. Break ends
   → Prompt: "Lanjut ke Subtask 2: Outline (15 min)?"
   → User clicks "Mulai"
   → Timer starts for Subtask 2

5. Repeat for all 6 subtasks

6. After Subtask 6 completes
   → "🎉 Semua subtask selesai!"
   → Task marked as DONE
   → Show summary: Total time, overfocus count, etc.
```

---

## 📊 Analytics Enhancement

### New Metrics
- **Subtask completion rate** - % of subtasks completed vs skipped
- **Average time per subtask** - Actual vs planned
- **Workflow efficiency** - Total time vs sum of planned times
- **Break adherence** - % of breaks taken vs skipped

### New Endpoints
```
GET /api/v1/task-timer/{taskId}/analytics
→ Returns workflow analytics for a specific task

GET /api/v1/task-timer/stats
→ Returns overall task timer statistics
```

---

This plan provides a comprehensive roadmap for integrating timer functionality with task & subtask management, enabling sequential workflow automation with automatic progression and detailed tracking.
