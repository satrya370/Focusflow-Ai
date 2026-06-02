import { Router } from "express";
import { asyncHandler, validate } from "../../../core/helpers.js";
import { SubtaskController } from "../controllers/subtask.controller.js";
import {
  createSubtaskSchema,
  updateSubtaskSchema,
  reorderSubtasksSchema,
  rateSubtaskSchema,
} from "../validators/subtask.validators.js";

const router = Router({ mergeParams: true });

/**
 * @swagger
 * /tasks/{taskId}/subtasks:
 *   post:
 *     summary: Create a subtask under a task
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
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 200
 *               estimatedMinutes:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 1440
 *               position:
 *                 type: integer
 *                 minimum: 0
 *     responses:
 *       201:
 *         description: Subtask created
 *       400:
 *         description: Validation error
 *       404:
 *         description: Task not found
 */
router.post("/", validate(createSubtaskSchema), asyncHandler(SubtaskController.create));

/**
 * @swagger
 * /tasks/{taskId}/subtasks:
 *   get:
 *     summary: List all subtasks for a task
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
 *     responses:
 *       200:
 *         description: List of subtasks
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
 *                     $ref: '#/components/schemas/Subtask'
 *       404:
 *         description: Task not found
 */
router.get("/", asyncHandler(SubtaskController.list));

/**
 * @swagger
 * /tasks/{taskId}/subtasks/reorder:
 *   put:
 *     summary: Reorder subtasks within a task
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
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - orderedIds
 *             properties:
 *               orderedIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: uuid
 *     responses:
 *       200:
 *         description: Subtasks reordered
 *       404:
 *         description: Task not found
 */
router.put("/reorder", validate(reorderSubtasksSchema), asyncHandler(SubtaskController.reorder));

/**
 * @swagger
 * /tasks/{taskId}/subtasks/{subtaskId}:
 *   get:
 *     summary: Get a single subtask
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
 *     responses:
 *       200:
 *         description: Subtask details
 *       404:
 *         description: Subtask not found
 */
router.get("/:subtaskId", asyncHandler(SubtaskController.getOne));

/**
 * @swagger
 * /tasks/{taskId}/subtasks/{subtaskId}:
 *   patch:
 *     summary: Update a subtask
 *     tags: [Subtasks]
 *     security:
 * *       - ApiKeyAuth: []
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
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 200
 *               status:
 *                 type: string
 *                 enum: [pending, in_progress, done, skipped, failed, stuck]
 *               estimatedMinutes:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 1440
 *               position:
 *                 type: integer
 *                 minimum: 0
 *     responses:
 *       200:
 *         description: Subtask updated
 *       404:
 *         description: Subtask not found
 */
router.patch("/:subtaskId", validate(updateSubtaskSchema), asyncHandler(SubtaskController.update));

/**
 * @swagger
 * /tasks/{taskId}/subtasks/{subtaskId}:
 *   delete:
 *     summary: Delete a subtask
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
 *     responses:
 *       204:
 *         description: Subtask deleted
 *       404:
 *         description: Subtask not found
 */
router.delete("/:subtaskId", asyncHandler(SubtaskController.delete));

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
 *                 description: Satisfaction rating (1-5)
 *               ratedAfterDelayMinutes:
 *                 type: integer
 *                 minimum: 0
 *                 description: Optional delay minutes at rating time
 *     responses:
 *       200:
 *         description: Subtask rated successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Subtask not found
 */
router.post("/:subtaskId/rate", validate(rateSubtaskSchema), asyncHandler(SubtaskController.rate));

export default router;