import { TaskRepository } from "../repositories/task.repository.js";
import { SubtaskRepository } from "../repositories/subtask.repository.js";
import { TaskEventRepository } from "../repositories/taskEvent.repository.js";
import { TaskRatingRepository } from "../repositories/taskRating.repository.js";
import { generateJSON } from "../modules/ai/index.js";
import {
  buildTaskBreakdownPrompt,
  taskBreakdownOutputSchema,
} from "../modules/ai/prompts/taskBreakdown.js";
import {
  buildStuckHelperPrompt,
  stuckHelperOutputSchema,
} from "../modules/ai/prompts/stuckHelper.js";
import { VectorSearchService } from "./vectorSearch.service.js";
import { NotFoundError } from "../core/errors.js";
import { responseEnvelope } from "../core/helpers.js";
import { TASK_EVENT_TYPE } from "../core/constants.js";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Create a new task
 */
const create = async (userId, data) => {
  const task = await TaskRepository.create(userId, data);

  await TaskEventRepository.create({
    userId,
    taskId: task.id,
    eventType: TASK_EVENT_TYPE.CREATED,
  });

  // Background: index task for RAG (fire-and-forget, non-blocking)
  indexTaskForRAG(userId, task).catch((err) => {
    console.error("[TaskService] Failed to index task for RAG:", err.message);
  });

  return responseEnvelope(task);
};

/**
 * List tasks with pagination and filters
 */
const list = async (userId, query = {}) => {
  const { status, category, page = DEFAULT_PAGE, limit = DEFAULT_LIMIT } = query;

  const parsedPage = Math.max(1, parseInt(page, 10) || DEFAULT_PAGE);
  const parsedLimit = Math.min(MAX_LIMIT, Math.max(1, parseInt(limit, 10) || DEFAULT_LIMIT));
  const skip = (parsedPage - 1) * parsedLimit;

  const filters = {};
  if (status) filters.status = status;
  if (category) filters.category = category;

  const [tasks, total] = await Promise.all([
    TaskRepository.findAll(userId, filters, { skip, take: parsedLimit }),
    TaskRepository.count(userId, filters),
  ]);

  const totalPages = Math.ceil(total / parsedLimit);

  return responseEnvelope(tasks, {
    meta: {
      page: parsedPage,
      limit: parsedLimit,
      total,
      totalPages,
    },
  });
};

/**
 * Get a single task by ID
 */
const findById = async (taskId, userId) => {
  const task = await TaskRepository.findById(taskId, userId);

  if (!task) {
    throw new NotFoundError("Task");
  }

  return responseEnvelope(task);
};

/**
 * Update a task
 */
const update = async (taskId, userId, data) => {
  const existing = await TaskRepository.findById(taskId, userId);

  if (!existing) {
    throw new NotFoundError("Task");
  }

  // Log status change if status is being updated
  if (data.status && data.status !== existing.status) {
    await TaskEventRepository.logStatusChange(
      userId,
      taskId,
      existing.status,
      data.status,
      data.note || null
    );
  }

  const updated = await TaskRepository.update(taskId, userId, data);

  if (!updated) {
    throw new NotFoundError("Task");
  }

  return responseEnvelope(updated);
};

/**
 * Soft delete a task
 */
const deleteTask = async (taskId, userId) => {
  const existing = await TaskRepository.findById(taskId, userId);

  if (!existing) {
    throw new NotFoundError("Task");
  }

  await TaskRepository.softDelete(taskId, userId);

  return { success: true };
};

/**
 * Break down a task into subtasks using AI
 */
const breakdownTask = async (taskId, userId) => {
  const task = await TaskRepository.findById(taskId, userId);

  if (!task) {
    throw new NotFoundError("Task");
  }

  // Get RAG context: similar tasks from user's history
  const ragContext = await VectorSearchService.findRelevantTasks(
    userId,
    task.title,
    3
  );

  const prompt = buildTaskBreakdownPrompt({
    title: task.title,
    description: task.description,
    similarTasks: ragContext?.tasks || [],
  });

  const result = await generateJSON(prompt, taskBreakdownOutputSchema, {
    temperature: 0.3,
    max_tokens: 2048,
  });

  const { subtasks, tinyStep } = result;

  // Create subtasks
  if (subtasks && subtasks.length > 0) {
    await SubtaskRepository.createMany(
      taskId,
      subtasks.map((s, i) => ({
        title: s.title,
        estimatedMinutes: s.estimatedMinutes || null,
        position: i,
      }))
    );
  }

  // Fetch created subtasks to return them
  const createdSubtasks = await SubtaskRepository.findByTaskId(taskId);

  return responseEnvelope({
    task: { id: task.id, title: task.title },
    subtasks: createdSubtasks,
    tinyStep,
  });
};

/**
 * Get stuck helper options from AI
 */
const getStuckHelper = async (taskId, userId, body = {}) => {
  const task = await TaskRepository.findById(taskId, userId);

  if (!task) {
    throw new NotFoundError("Task");
  }

  // Get RAG context: similar tasks from user's history
  const ragContext = await VectorSearchService.findRelevantTasks(
    userId,
    task.title,
    3
  );

  const prompt = buildStuckHelperPrompt(
    task.title,
    body.subtaskTitle || null,
    body.stuckDurationMinutes || null,
    ragContext?.tasks || []
  );

  const result = await generateJSON(prompt, stuckHelperOutputSchema, {
    temperature: 0.4,
    max_tokens: 2048,
  });

  return responseEnvelope(result);
};

/**
 * Rate a task
 */
const rateTask = async (taskId, userId, data) => {
  const task = await TaskRepository.findById(taskId, userId);

  if (!task) {
    throw new NotFoundError("Task");
  }

  const rating = await TaskRatingRepository.create({
    userId,
    taskId,
    rating: data.rating,
    note: data.note || null,
  });

  return responseEnvelope(rating);
};

/**
 * Background: generate embedding for a task (fire-and-forget)
 */
const indexTaskForRAG = async (userId, task) => {
  try {
    await VectorSearchService.indexTask(userId, task);
  } catch (err) {
    console.error("[TaskService] RAG indexing failed:", err.message);
    // Silently fail — task is already saved
  }
};

export const TaskService = {
  create,
  list,
  findById,
  update,
  delete: deleteTask,
  breakdownTask,
  getStuckHelper,
  rateTask,
};
