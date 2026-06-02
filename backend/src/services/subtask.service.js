import { SubtaskRepository } from "../repositories/subtask.repository.js";
import { SubtaskPerformanceRepository } from "../repositories/subtaskPerformance.repository.js";
import { TaskRepository } from "../repositories/task.repository.js";
import { TaskEventRepository } from "../repositories/taskEvent.repository.js";
import { NotFoundError } from "../core/errors.js";
import { responseEnvelope } from "../core/helpers.js";
import { TASK_EVENT_TYPE } from "../core/constants.js";
import { BehaviorTrackingService } from "./behaviorTracking.service.js";
import prisma from "../db/index.js";

/**
 * Create a new subtask
 */
const create = async (userId, taskId, data) => {
  const task = await TaskRepository.findById(taskId, userId);
  if (!task) {
    throw new NotFoundError("Task");
  }

  // Validate: adding this subtask should not exceed task total time
  if (task.plannedMinutes && data.estimatedMinutes) {
    const allSubtasks = await SubtaskRepository.findByTaskId(taskId);
    const totalSubtaskMinutes = allSubtasks.reduce(
      (sum, st) => sum + (st.plannedMinutes || 0),
      0
    ) + data.estimatedMinutes;

    if (totalSubtaskMinutes > task.plannedMinutes) {
      throw new Error(
        `Total subtask time (${totalSubtaskMinutes} min) exceeds task time (${task.plannedMinutes} min). ` +
        `Please reduce estimated minutes or increase task duration.`
      );
    }
  }

  const subtask = await SubtaskRepository.create(taskId, userId, data);

  await TaskEventRepository.create({
    userId,
    taskId,
    subtaskId: subtask.id,
    eventType: TASK_EVENT_TYPE.CREATED,
  });

  return responseEnvelope(subtask);
};

/**
 * List all subtasks for a task
 */
const listByTask = async (userId, taskId) => {
  const task = await TaskRepository.findById(taskId, userId);
  if (!task) {
    throw new NotFoundError("Task");
  }

  const subtasks = await SubtaskRepository.findByTaskId(taskId);
  return responseEnvelope(subtasks);
};

/**
 * Get a single subtask
 */
const findById = async (subtaskId, userId) => {
  const subtask = await SubtaskRepository.findById(subtaskId);

  if (!subtask || subtask.task.userId !== userId) {
    throw new NotFoundError("Subtask");
  }

  return responseEnvelope(subtask);
};

/**
 * Update a subtask
 */
const update = async (subtaskId, userId, data) => {
  const subtask = await SubtaskRepository.findById(subtaskId);

  if (!subtask || subtask.task.userId !== userId) {
    throw new NotFoundError("Subtask");
  }

  // Validate: total subtask time should not exceed task total time
  if (data.estimatedMinutes && subtask.task.plannedMinutes) {
    const allSubtasks = await SubtaskRepository.findByTaskId(subtask.taskId);
    const totalSubtaskMinutes = allSubtasks.reduce((sum, st) => {
      if (st.id === subtaskId) {
        return sum + data.estimatedMinutes;
      }
      return sum + (st.plannedMinutes || 0);
    }, 0);

    if (totalSubtaskMinutes > subtask.task.plannedMinutes) {
      throw new Error(
        `Total subtask time (${totalSubtaskMinutes} min) exceeds task time (${subtask.task.plannedMinutes} min). ` +
        `Please reduce estimated minutes or increase task duration.`
      );
    }
  }

  // Log status change if status is being updated
  if (data.status && data.status !== subtask.status) {
    await TaskEventRepository.logStatusChange(
      userId,
      subtask.taskId,
      subtask.id,
      subtask.status,
      data.status,
      null
    );
  }

  const updated = await SubtaskRepository.update(subtaskId, data);

  if (!updated) {
    throw new NotFoundError("Subtask");
  }

  return responseEnvelope(updated);
};

/**
 * Delete a subtask
 */
const deleteSubtask = async (subtaskId, userId) => {
  const subtask = await SubtaskRepository.findById(subtaskId);

  if (!subtask || subtask.task.userId !== userId) {
    throw new NotFoundError("Subtask");
  }

  await SubtaskRepository.delete(subtaskId);

  return { success: true };
};

/**
 * Reorder subtasks within a task
 */
const reorder = async (userId, taskId, orderedIds) => {
  const task = await TaskRepository.findById(taskId, userId);
  if (!task) {
    throw new NotFoundError("Task");
  }

  await SubtaskRepository.reorder(taskId, orderedIds);
  const subtasks = await SubtaskRepository.findByTaskId(taskId);

  return responseEnvelope(subtasks);
};

/**
 * Rate a subtask (post-completion satisfaction rating)
 * Stores rating + ratedAt + ratedAfterDelayMinutes on the subtask.
 * Also updates the SubtaskPerformanceLog if a timer session exists.
 */
const rateSubtask = async (subtaskId, userId, data) => {
  const subtask = await SubtaskRepository.findById(subtaskId);

  if (!subtask || subtask.task.userId !== userId) {
    throw new NotFoundError("Subtask");
  }

  // Compute ratedAfterDelayMinutes if a completion time is provided
  let ratedAfterDelayMinutes = null;
  if (subtask.completedAt && subtask.startedAt) {
    const delays = BehaviorTrackingService.computeDelays({
      ...subtask,
      expectedEndAt: subtask.scheduledStartAt
        ? new Date(subtask.scheduledStartAt.getTime() + (subtask.plannedMinutes ?? 25) * 60000)
        : null,
      completedAt: subtask.completedAt,
    });
    ratedAfterDelayMinutes = delays.completionDelay ?? 0;
  }

  const updated = await SubtaskRepository.update(subtaskId, {
    rating: data.rating,
    ratedAt: new Date(),
    ratedAfterDelayMinutes: data.ratedAfterDelayMinutes ?? ratedAfterDelayMinutes,
  });

  // Update any existing SubtaskPerformanceLog for this subtask
  // Find the most recent timer session for this subtask
  const recentSession = await prisma.timerSession.findFirst({
    where: { subtaskId, status: "completed" },
    orderBy: { completedAt: "desc" },
  });

  if (recentSession) {
    await SubtaskPerformanceRepository.updateRating(
      recentSession.id,
      data.rating,
      new Date()
    );
  }

  return responseEnvelope(updated);
};

export const SubtaskService = {
  create,
  listByTask,
  findById,
  update,
  delete: deleteSubtask,
  reorder,
  rateSubtask,
};