import { Router } from "express";
import { asyncHandler, validate } from "../../../core/helpers.js";
import { TaskTimerController } from "../controllers/taskTimer.controller.js";
import {
  startWorkflowSchema,
  completeWorkflowSchema,
  skipSubtaskSchema,
} from "../validators/taskTimer.validators.js";

const router = Router();

/**
 * @swagger
 * /task-timer/{taskId}/start:
 *   post:
 *     summary: Start timer workflow for a task
 *     description: Starts a timer session for the first incomplete subtask in the task
 *     tags: [Task Timer]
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
 *         description: Timer started or all subtasks already complete
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     session:
 *                       $ref: '#/components/schemas/TimerSession'
 *                     subtask:
 *                       $ref: '#/components/schemas/Subtask'
 *                     progress:
 *                       type: object
 *                     allComplete:
 *                       type: boolean
 *       404:
 *         description: Task not found
 */
router.post("/:taskId/start", validate(startWorkflowSchema), asyncHandler(TaskTimerController.startWorkflow));

/**
 * @swagger
 * /task-timer/sessions/{sessionId}/complete:
 *   post:
 *     summary: Complete a workflow timer session and progress to next subtask
 *     description: Completes the timer session, updates subtask with actual time, returns next subtask info
 *     tags: [Task Timer]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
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
 *               - actualMinutes
 *             properties:
 *               actualMinutes:
 *                 type: integer
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 10
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Session completed with progression info
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     completed:
 *                       type: boolean
 *                     allSubtasksComplete:
 *                       type: boolean
 *                     nextSubtask:
 *                       $ref: '#/components/schemas/Subtask'
 *                     progress:
 *                       type: object
 *                     shouldAutoProgress:
 *                       type: boolean
 *       404:
 *         description: Session not found
 */
router.post(
  "/sessions/:sessionId/complete",
  validate(completeWorkflowSchema),
  asyncHandler(TaskTimerController.completeAndProgress)
);

/**
 * @swagger
 * /task-timer/{taskId}/next:
 *   post:
 *     summary: Start the next subtask after a break
 *     description: Starts the timer for the next incomplete subtask
 *     tags: [Task Timer]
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
 *         description: Next subtask timer started
 *       404:
 *         description: Task not found
 */
router.post("/:taskId/next", validate(startWorkflowSchema), asyncHandler(TaskTimerController.startNext));

/**
 * @swagger
 * /task-timer/{taskId}/skip/{subtaskId}:
 *   post:
 *     summary: Skip the current subtask and move to the next
 *     description: Marks a subtask as skipped and starts the next incomplete subtask
 *     tags: [Task Timer]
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
 *     responses:
 *       200:
 *         description: Subtask skipped, next subtask started
 *       404:
 *         description: Task or subtask not found
 */
router.post("/:taskId/skip/:subtaskId", validate(skipSubtaskSchema), asyncHandler(TaskTimerController.skipSubtask));

/**
 * @swagger
 * /task-timer/{taskId}/status:
 *   get:
 *     summary: Get the current workflow status for a task
 *     description: Returns task details, subtask progress, and current active subtask
 *     tags: [Task Timer]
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
 *         description: Workflow status
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     task:
 *                       $ref: '#/components/schemas/Task'
 *                     progress:
 *                       type: object
 *                     currentSubtask:
 *                       $ref: '#/components/schemas/Subtask'
 *                     isActive:
 *                       type: boolean
 *       404:
 *         description: Task not found
 */
router.get("/:taskId/status", asyncHandler(TaskTimerController.getStatus));

export default router;
