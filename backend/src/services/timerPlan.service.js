import { TimerPlanRepository } from "../repositories/timerPlan.repository.js";
import { TimerTemplateRepository } from "../repositories/timerTemplate.repository.js";
import { TaskRepository } from "../repositories/task.repository.js";
import { SubtaskRepository } from "../repositories/subtask.repository.js";
import { NotFoundError } from "../core/errors.js";
import { responseEnvelope } from "../core/helpers.js";
import { POMODORO_DEFAULTS } from "../core/constants.js";

const buildPlanData = async (userId, data = {}) => {
  const template = data.templateId
    ? await TimerTemplateRepository.findById(data.templateId, userId)
    : null;

  return {
    templateId: data.templateId || null,
    totalPlannedMinutes: data.totalPlannedMinutes || null,
    workMinutes: data.workMinutes || template?.workMinutes || POMODORO_DEFAULTS.WORK,
    shortBreakMinutes: data.shortBreakMinutes || template?.shortBreakMinutes || POMODORO_DEFAULTS.SHORT_BREAK,
    longBreakMinutes: data.longBreakMinutes || template?.longBreakMinutes || POMODORO_DEFAULTS.LONG_BREAK,
    longBreakInterval: data.longBreakInterval || template?.longBreakInterval || POMODORO_DEFAULTS.LONG_BREAK_INTERVAL,
    cyclesPlanned: data.cyclesPlanned || POMODORO_DEFAULTS.CYCLES,
    bufferMinutes: POMODORO_DEFAULTS.BUFFER,
    breakBufferMinutes: POMODORO_DEFAULTS.BREAK_BUFFER,
    autoStartBreak: data.autoStartBreak ?? template?.autoStartBreak ?? false,
    autoStartWork: data.autoStartWork ?? template?.autoStartWork ?? false,
    soundEnabled: data.soundEnabled ?? true,
    notificationEnabled: data.notificationEnabled ?? true,
    isManualOverride: data.isManualOverride ?? !data.templateId,
  };
};

const templateToPlan = (template) => ({
  id: null,
  templateId: template?.id || null,
  totalPlannedMinutes: null,
  workMinutes: template?.workMinutes || POMODORO_DEFAULTS.WORK,
  shortBreakMinutes: template?.shortBreakMinutes || POMODORO_DEFAULTS.SHORT_BREAK,
  longBreakMinutes: template?.longBreakMinutes || POMODORO_DEFAULTS.LONG_BREAK,
  longBreakInterval: template?.longBreakInterval || POMODORO_DEFAULTS.LONG_BREAK_INTERVAL,
  cyclesPlanned: POMODORO_DEFAULTS.CYCLES,
  bufferMinutes: POMODORO_DEFAULTS.BUFFER,
  breakBufferMinutes: POMODORO_DEFAULTS.BREAK_BUFFER,
  autoStartBreak: template?.autoStartBreak || false,
  autoStartWork: template?.autoStartWork || false,
  soundEnabled: true,
  notificationEnabled: true,
});

const setTaskPlan = async (userId, taskId, data) => {
  const task = await TaskRepository.findById(taskId, userId);
  if (!task) throw new NotFoundError("Task");

  const plan = await TimerPlanRepository.upsertForTask(
    userId,
    taskId,
    await buildPlanData(userId, data)
  );

  return responseEnvelope(plan);
};

const setSubtaskPlan = async (userId, taskId, subtaskId, data) => {
  const subtask = await SubtaskRepository.findById(subtaskId);
  if (!subtask || subtask.taskId !== taskId || subtask.task.userId !== userId) {
    throw new NotFoundError("Subtask");
  }

  // Validate: total subtask work + break time should not exceed task total time
  const task = await TaskRepository.findById(taskId, userId);
  if (task.plannedMinutes) {
    const allSubtasks = await SubtaskRepository.findByTaskId(taskId);
    const allPlans = await Promise.all(
      allSubtasks.map(st => TimerPlanRepository.findForSubtask(userId, st.id))
    );

    // Calculate total work + break time for all subtasks
    let totalWorkAndBreakMinutes = 0;

    for (let i = 0; i < allSubtasks.length; i++) {
      const st = allSubtasks[i];
      const existingPlan = allPlans[i];

      if (st.id === subtaskId) {
        // Use new plan data for this subtask
        const workMin = data.workMinutes || 25;
        const cycles = data.cyclesPlanned || 1;
        const shortBreak = data.shortBreakMinutes || 5;
        const longBreak = data.longBreakMinutes || 15;
        const longBreakInterval = data.longBreakInterval || 4;

        // Calculate total: work time + break time
        const totalWork = workMin * cycles;
        const numShortBreaks = Math.max(0, cycles - 1 - Math.floor((cycles - 1) / longBreakInterval));
        const numLongBreaks = Math.floor((cycles - 1) / longBreakInterval);
        const totalBreaks = (numShortBreaks * shortBreak) + (numLongBreaks * longBreak);

        totalWorkAndBreakMinutes += totalWork + totalBreaks;
      } else if (existingPlan) {
        // Use existing plan
        const workMin = existingPlan.workMinutes || 25;
        const cycles = existingPlan.cyclesPlanned || 1;
        const shortBreak = existingPlan.shortBreakMinutes || 5;
        const longBreak = existingPlan.longBreakMinutes || 15;
        const longBreakInterval = existingPlan.longBreakInterval || 4;

        const totalWork = workMin * cycles;
        const numShortBreaks = Math.max(0, cycles - 1 - Math.floor((cycles - 1) / longBreakInterval));
        const numLongBreaks = Math.floor((cycles - 1) / longBreakInterval);
        const totalBreaks = (numShortBreaks * shortBreak) + (numLongBreaks * longBreak);

        totalWorkAndBreakMinutes += totalWork + totalBreaks;
      } else {
        // Use subtask plannedMinutes or default
        totalWorkAndBreakMinutes += st.plannedMinutes || 25;
      }
    }

    if (totalWorkAndBreakMinutes > task.plannedMinutes) {
      throw new Error(
        `Total subtask work + break time (${totalWorkAndBreakMinutes} min) exceeds task time (${task.plannedMinutes} min). ` +
        `Please reduce work minutes, cycles, or break duration.`
      );
    }
  }

  const plan = await TimerPlanRepository.upsertForSubtask(
    userId,
    taskId,
    subtaskId,
    await buildPlanData(userId, data)
  );

  return responseEnvelope(plan);
};

const getTaskPlan = async (userId, taskId) => {
  const task = await TaskRepository.findById(taskId, userId);
  if (!task) throw new NotFoundError("Task");

  const plan = await TimerPlanRepository.findForTask(userId, taskId);
  return responseEnvelope(plan);
};

const getSubtaskPlan = async (userId, taskId, subtaskId) => {
  const subtask = await SubtaskRepository.findById(subtaskId);
  if (!subtask || subtask.taskId !== taskId || subtask.task.userId !== userId) {
    throw new NotFoundError("Subtask");
  }

  const plan = await TimerPlanRepository.findForSubtask(userId, subtaskId);
  return responseEnvelope(plan);
};

const resolvePlan = async (userId, task, subtask = null) => {
  const subtaskPlan = subtask
    ? await TimerPlanRepository.findForSubtask(userId, subtask.id)
    : null;
  if (subtaskPlan) return subtaskPlan;

  const taskPlan = await TimerPlanRepository.findForTask(userId, task.id);
  if (taskPlan) return taskPlan;

  const templateId = subtask?.timerTemplateId || task.timerTemplateId;
  const template = templateId
    ? await TimerTemplateRepository.findById(templateId, userId)
    : await TimerTemplateRepository.findDefault(userId);

  return templateToPlan(template);
};

export const TimerPlanService = {
  setTaskPlan,
  setSubtaskPlan,
  getTaskPlan,
  getSubtaskPlan,
  resolvePlan,
};
