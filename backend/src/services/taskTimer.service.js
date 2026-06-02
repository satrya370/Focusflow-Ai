import { TaskRepository } from "../repositories/task.repository.js";
import { SubtaskRepository } from "../repositories/subtask.repository.js";
import { TimerSessionRepository } from "../repositories/timerSession.repository.js";
import { TimerPlanService } from "./timerPlan.service.js";
import { NotFoundError } from "../core/errors.js";
import { responseEnvelope } from "../core/helpers.js";
import {
  TASK_STATUS,
  TIMER_SESSION_STATUS,
  TIMER_SESSION_TYPE,
  POMODORO_DEFAULTS,
} from "../core/constants.js";
import { detectOverfocus, getOverfocusReasons } from "../core/overfocus.js";
import { BehaviorTrackingService } from "./behaviorTracking.service.js";

const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60 * 1000);

const getTimerConfig = async (userId, subtask, task) => {
  const plan = await TimerPlanService.resolvePlan(userId, task, subtask);
  return {
    timerPlanId: plan.id || null,
    templateId: plan.templateId || null,
    plannedMinutes: subtask.plannedMinutes || plan.workMinutes || task.plannedMinutes || POMODORO_DEFAULTS.WORK,
    shortBreakMinutes: plan.shortBreakMinutes || POMODORO_DEFAULTS.SHORT_BREAK,
    longBreakMinutes: plan.longBreakMinutes || POMODORO_DEFAULTS.LONG_BREAK,
    longBreakInterval: plan.longBreakInterval || POMODORO_DEFAULTS.LONG_BREAK_INTERVAL,
    cyclesPlanned: plan.cyclesPlanned || POMODORO_DEFAULTS.CYCLES,
    bufferMinutes: plan.bufferMinutes ?? POMODORO_DEFAULTS.BUFFER,
    breakBufferMinutes: plan.breakBufferMinutes ?? POMODORO_DEFAULTS.BREAK_BUFFER,
    autoStartBreak: plan.autoStartBreak || false,
    autoStartWork: plan.autoStartWork || false,
    soundEnabled: plan.soundEnabled ?? true,
    notificationEnabled: plan.notificationEnabled ?? true,
  };
};

export const TaskTimerService = {

  async startWorkflow(userId, taskId) {
    const task = await TaskRepository.findById(taskId, userId);
    if (!task) throw new NotFoundError("Task");

    // Check for active session specifically for THIS task that hasn't expired
    // Ignore sessions from other tasks or already-expired sessions
    const activeSession = await TimerSessionRepository.findActive(userId, { taskId });
    const now = new Date();
    const isExpiredSession = activeSession && new Date(activeSession.expectedEndAt) < now;

    if (activeSession && !isExpiredSession) {
      return responseEnvelope({
        hasActiveSession: true,
        session: activeSession,
      });
    }

    const nextSubtask = await SubtaskRepository.getNextIncomplete(taskId);

    if (!nextSubtask) {
      const progress = await SubtaskRepository.getProgress(taskId);
      await TaskRepository.update(taskId, userId, {
        status: TASK_STATUS.DONE,
        currentSubtaskId: null,
      });
      return responseEnvelope({
        message: "All subtasks completed",
        allComplete: true,
        progress,
      });
    }

    const timerConfig = await getTimerConfig(userId, nextSubtask, task);
    const startedAt = new Date();

    const session = await TimerSessionRepository.create(userId, {
      taskId,
      subtaskId: nextSubtask.id,
      templateId: timerConfig.templateId,
      timerPlanId: timerConfig.timerPlanId,
      cycleIndex: 1,
      scheduledStartAt: startedAt,
      startedAt,
      expectedEndAt: minutesFromNow(timerConfig.plannedMinutes),
      bufferUntil: minutesFromNow(timerConfig.plannedMinutes + timerConfig.bufferMinutes),
      plannedMinutes: timerConfig.plannedMinutes,
      sessionType: TIMER_SESSION_TYPE.WORK,
      status: TIMER_SESSION_STATUS.ACTIVE,
      soundEnabled: timerConfig.soundEnabled,
      notificationEnabled: timerConfig.notificationEnabled,
    });

    await TaskRepository.update(taskId, userId, {
      currentSubtaskId: nextSubtask.id,
      status: TASK_STATUS.IN_PROGRESS,
    });

    if (nextSubtask.status === "pending") {
      await SubtaskRepository.update(nextSubtask.id, { status: "in_progress" });
    }

    const progress = await SubtaskRepository.getProgress(taskId);

    return responseEnvelope({
      session,
      subtask: nextSubtask,
      progress,
      timerConfig,
    });
  },

  async completeSubtaskAndProgress(userId, sessionId, data) {
    const existing = await TimerSessionRepository.findById(sessionId, userId);
    if (!existing) throw new NotFoundError("TimerSession");

    const completionDelay = existing.alarmFiredAt
      ? Math.max(0, Math.ceil((Date.now() - new Date(existing.alarmFiredAt).getTime()) / 60000))
      : 0;

    const { isOverfocus } = detectOverfocus(completionDelay, existing.wasExpired);
    const overfocusReasons = isOverfocus
      ? getOverfocusReasons(completionDelay, existing.wasExpired)
      : [];

    const session = await TimerSessionRepository.complete(sessionId, userId, {
      actualMinutes: data.actualMinutes,
      rating: data.rating,
      note: data.note,
      isOverfocus,
      overfocusReasons,
    });

    if (!session) throw new NotFoundError("TimerSession");

    const subtaskId = session.subtaskId;

    if (subtaskId) {
      await SubtaskRepository.updateTimerResults(subtaskId, {
        actualMinutes: data.actualMinutes,
      });
    }

    const taskId = session.taskId;
    if (!taskId) {
      const progress = subtaskId
        ? await SubtaskRepository.getProgress((await SubtaskRepository.findById(subtaskId)).taskId)
        : null;
      return responseEnvelope({
        completed: true,
        allSubtasksComplete: false,
        progress,
      });
    }

    const nextSubtask = await SubtaskRepository.getNextIncomplete(taskId);
    const progress = await SubtaskRepository.getProgress(taskId);
    const task = await TaskRepository.findById(taskId, userId);

    if (!nextSubtask) {
      await TaskRepository.update(taskId, userId, {
        status: TASK_STATUS.DONE,
        currentSubtaskId: null,
      });
      return responseEnvelope({
        completed: true,
        allSubtasksComplete: true,
        progress,
      });
    }

    const timerConfig = task ? await getTimerConfig(userId, nextSubtask, task) : null;

    return responseEnvelope({
      completed: true,
      allSubtasksComplete: false,
      nextSubtask,
      progress,
      shouldAutoProgress: task?.autoProgressSubtasks || false,
      timerConfig,
    });
  },

  async startNextSubtask(userId, taskId) {
    const task = await TaskRepository.findById(taskId, userId);
    if (!task) throw new NotFoundError("Task");

    // Bypass active session check — the previous session was already completed/skipped
    const nextSubtask = await SubtaskRepository.getNextIncomplete(taskId);

    if (!nextSubtask) {
      const progress = await SubtaskRepository.getProgress(taskId);
      await TaskRepository.update(taskId, userId, {
        status: TASK_STATUS.DONE,
        currentSubtaskId: null,
      });
      return responseEnvelope({
        message: "All subtasks completed",
        allComplete: true,
        progress,
      });
    }

    const timerConfig = await getTimerConfig(userId, nextSubtask, task);
    const startedAt = new Date();

    const session = await TimerSessionRepository.create(userId, {
      taskId,
      subtaskId: nextSubtask.id,
      templateId: timerConfig.templateId,
      timerPlanId: timerConfig.timerPlanId,
      cycleIndex: 1,
      scheduledStartAt: startedAt,
      startedAt,
      expectedEndAt: minutesFromNow(timerConfig.plannedMinutes),
      bufferUntil: minutesFromNow(timerConfig.plannedMinutes + timerConfig.bufferMinutes),
      plannedMinutes: timerConfig.plannedMinutes,
      sessionType: TIMER_SESSION_TYPE.WORK,
      status: TIMER_SESSION_STATUS.ACTIVE,
      soundEnabled: timerConfig.soundEnabled,
      notificationEnabled: timerConfig.notificationEnabled,
    });

    await TaskRepository.update(taskId, userId, {
      currentSubtaskId: nextSubtask.id,
      status: TASK_STATUS.IN_PROGRESS,
    });

    if (nextSubtask.status === "pending") {
      await SubtaskRepository.update(nextSubtask.id, { status: "in_progress" });
    }

    const progress = await SubtaskRepository.getProgress(taskId);

    return responseEnvelope({
      session,
      subtask: nextSubtask,
      progress,
      timerConfig,
    });
  },

  async skipSubtask(userId, taskId, subtaskId) {
    const subtask = await SubtaskRepository.findById(subtaskId);
    if (!subtask || subtask.taskId !== taskId) {
      throw new NotFoundError("Subtask");
    }

    // Manual skip = failed status
    await SubtaskRepository.update(subtaskId, { status: "failed" });

    // Bypass active session check — skip means we're intentionally moving on
    return this.startNextSubtask(userId, taskId);
  },

  async getWorkflowStatus(userId, taskId) {
    const task = await TaskRepository.findById(taskId, userId);
    if (!task) throw new NotFoundError("Task");

    const progress = await SubtaskRepository.getProgress(taskId);
    const currentSubtask = task.currentSubtaskId
      ? await SubtaskRepository.findById(task.currentSubtaskId)
      : null;

    return responseEnvelope({
      task,
      progress,
      currentSubtask,
      isActive: !!currentSubtask && currentSubtask.status === "in_progress",
    });
  },
};
