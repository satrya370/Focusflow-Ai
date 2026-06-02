import { Router } from "express";
import { asyncHandler, validate } from "../../../core/helpers.js";
import { TimerTemplateController } from "../controllers/timerTemplate.controller.js";
import {
  createTimerTemplateSchema,
  updateTimerTemplateSchema,
} from "../validators/timer.validators.js";

const router = Router();

/**
 * @swagger
 * /timer-templates:
 *   post:
 *     summary: Create a new timer template
 *     tags: [Timer Templates]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateTimerTemplate'
 *     responses:
 *       201:
 *         description: Template created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TimerTemplate'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post("/", validate(createTimerTemplateSchema), asyncHandler(TimerTemplateController.create));

/**
 * @swagger
 * /timer-templates:
 *   get:
 *     summary: List all timer templates
 *     tags: [Timer Templates]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Filter by active status
 *     responses:
 *       200:
 *         description: List of templates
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
 *                     $ref: '#/components/schemas/TimerTemplate'
 *       401:
 *         description: Unauthorized
 */
router.get("/", asyncHandler(TimerTemplateController.list));

/**
 * @swagger
 * /timer-templates/default:
 *   get:
 *     summary: Get default timer template
 *     tags: [Timer Templates]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Default template
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TimerTemplate'
 *       401:
 *         description: Unauthorized
 */
router.get("/default", asyncHandler(TimerTemplateController.getDefault));

/**
 * @swagger
 * /timer-templates/{templateId}:
 *   get:
 *     summary: Get a single timer template
 *     tags: [Timer Templates]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: templateId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Template details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TimerTemplate'
 *       404:
 *         description: Template not found
 *       401:
 *         description: Unauthorized
 */
router.get("/:templateId", asyncHandler(TimerTemplateController.getOne));

/**
 * @swagger
 * /timer-templates/{templateId}:
 *   patch:
 *     summary: Update a timer template
 *     tags: [Timer Templates]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: templateId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateTimerTemplate'
 *     responses:
 *       200:
 *         description: Template updated
 *       400:
 *         description: Validation error
 *       404:
 *         description: Template not found
 *       401:
 *         description: Unauthorized
 */
router.patch("/:templateId", validate(updateTimerTemplateSchema), asyncHandler(TimerTemplateController.update));

/**
 * @swagger
 * /timer-templates/{templateId}:
 *   delete:
 *     summary: Delete a timer template
 *     tags: [Timer Templates]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: templateId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       204:
 *         description: Template deleted
 *       404:
 *         description: Template not found
 *       401:
 *         description: Unauthorized
 */
router.delete("/:templateId", asyncHandler(TimerTemplateController.delete));

export default router;