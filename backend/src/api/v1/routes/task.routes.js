import { Router } from "express";
import { asyncHandler, validate } from "../../../core/helpers.js";
import { TaskController } from "../controllers/task.controller.js";
import { SubtaskController } from "../controllers/subtask.controller.js";
import {
  createTaskSchema,
  updateTaskSchema,
  breakdownTaskSchema,
  stuckHelperSchema,
  rateTaskSchema,
} from "../validators/task.validators.js";
import {
  createSubtaskSchema,
  updateSubtaskSchema,
  reorderSubtasksSchema,
  rateSubtaskSchema,
} from "../validators/subtask.validators.js";

const router = Router();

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
 *             $ref: '#/components/schemas/CreateTask'
 *     responses:
 *       201:
 *         description: Task created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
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
router.post("/", validate(createTaskSchema), asyncHandler(TaskController.create));

/**
 * @swagger
 * /tasks:
 *   get:
 *     summary: List all tasks
 *     tags: [Tasks]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, in_progress, done, skipped, failed, stuck]
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: List of tasks
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Task'
 *                 meta:
 *                   $ref: '#/components/schemas/PaginationMeta'
 *       401:
 *         description: Unauthorized
 */
router.get("/", asyncHandler(TaskController.list));

/**
 * @swagger
 * /tasks/{taskId}:
 *   get:
 *     summary: Get a single task
 *     tags: [Tasks]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Task details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Task'
 *       404:
 *         description: Task not found
 */
router.get("/:taskId", asyncHandler(TaskController.getOne));

/**
 * @swagger
 * /tasks/{taskId}:
 *   patch:
 *     summary: Update a task
 *     tags: [Tasks]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateTask'
 *     responses:
 *       200:
 *         description: Task updated
 *       400:
 *         description: Validation error
 *       404:
 *         description: Task not found
 */
router.patch("/:taskId", validate(updateTaskSchema), asyncHandler(TaskController.update));

/**
 * @swagger
 * /tasks/{taskId}:
 *   delete:
 *     summary: Delete a task (soft delete)
 *     tags: [Tasks]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       204:
 *         description: Task deleted
 *       404:
 *         description: Task not found
 */
router.delete("/:taskId", asyncHandler(TaskController.delete));

/**
 * @swagger
 * /tasks/{taskId}/breakdown:
 *   post:
 *     summary: Break a task into subtasks using AI
 *     tags: [Tasks]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: AI-generated subtasks and tiny step
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TaskBreakdown'
 *       404:
 *         description: Task not found
 *       502:
 *         description: AI error
 */
router.post("/:taskId/breakdown", asyncHandler(TaskController.breakdown));

/**
 * @swagger
 * /tasks/{taskId}/stuck:
 *   post:
 *     summary: Get AI-powered options when stuck on a task
 *     tags: [Tasks]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               subtaskTitle:
 *                 type: string
 *               stuckDurationMinutes:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Stuck helper options
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/StuckHelper'
 *       404:
 *         description: Task not found
 *       502:
 *         description: AI error
 */
router.post("/:taskId/stuck", validate(stuckHelperSchema), asyncHandler(TaskController.stuck));

/**
 * @swagger
 * /tasks/{taskId}/rating:
 *   post:
 *     summary: Rate a task
 *     tags: [Tasks]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - rating
 *             properties:
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 10
 *               note:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       201:
 *         description: Rating created
 *       400:
 *         description: Validation error
 *       404:
 *         description: Task not found
 */
router.post("/:taskId/rating", validate(rateTaskSchema), asyncHandler(TaskController.rate));

// ─── Subtasks (nested under task) ────────────────────────────────────────────

router.post("/:taskId/subtasks", validate(createSubtaskSchema), asyncHandler(SubtaskController.create));

router.get("/:taskId/subtasks", asyncHandler(SubtaskController.list));

router.put(
  "/:taskId/subtasks/reorder",
  validate(reorderSubtasksSchema),
  asyncHandler(SubtaskController.reorder)
);

router.get("/:taskId/subtasks/:subtaskId", asyncHandler(SubtaskController.getOne));

router.patch(
  "/:taskId/subtasks/:subtaskId",
  validate(updateSubtaskSchema),
  asyncHandler(SubtaskController.update)
);

router.delete("/:taskId/subtasks/:subtaskId", asyncHandler(SubtaskController.delete));

/**
 * @swagger
 * /tasks/{taskId}/subtasks/{subtaskId}/rate:
 *   post:
 *     summary: Rate a subtask after completion
 *     tags: [Subtasks]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: subtaskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - rating
 *             properties:
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *                 description: Satisfaction rating (1=hard, 5=easy)
 *               ratedAfterDelayMinutes:
 *                 type: integer
 *                 minimum: 0
 *     responses:
 *       200:
 *         description: Subtask rated successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Subtask not found
 */
router.post(
  "/:taskId/subtasks/:subtaskId/rate",
  validate(rateSubtaskSchema),
  asyncHandler(SubtaskController.rate)
);

export default router;
