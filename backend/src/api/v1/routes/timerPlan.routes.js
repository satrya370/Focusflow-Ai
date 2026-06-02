import { Router } from "express";
import { asyncHandler, validate } from "../../../core/helpers.js";
import { TimerPlanController } from "../controllers/timerPlan.controller.js";
import { timerPlanSchema } from "../validators/timer.validators.js";

const router = Router();

/**
 * @swagger
 * /timer-plans/tasks/{taskId}:
 *   get:
 *     summary: Get timer plan for a task
 *     tags: [Timer Plans]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Timer plan for task
 */
router.get("/tasks/:taskId", asyncHandler(TimerPlanController.getTaskPlan));

/**
 * @swagger
 * /timer-plans/tasks/{taskId}:
 *   put:
 *     summary: Set timer plan for a task
 *     tags: [Timer Plans]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Timer plan saved
 */
router.put(
  "/tasks/:taskId",
  validate(timerPlanSchema),
  asyncHandler(TimerPlanController.setTaskPlan)
);

/**
 * @swagger
 * /timer-plans/tasks/{taskId}/subtasks/{subtaskId}:
 *   get:
 *     summary: Get timer plan for a subtask
 *     tags: [Timer Plans]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Timer plan for subtask
 */
router.get(
  "/tasks/:taskId/subtasks/:subtaskId",
  asyncHandler(TimerPlanController.getSubtaskPlan)
);

/**
 * @swagger
 * /timer-plans/tasks/{taskId}/subtasks/{subtaskId}:
 *   put:
 *     summary: Set timer plan for a subtask
 *     tags: [Timer Plans]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Timer plan saved
 */
router.put(
  "/tasks/:taskId/subtasks/:subtaskId",
  validate(timerPlanSchema),
  asyncHandler(TimerPlanController.setSubtaskPlan)
);

export default router;
