/**
 * @swagger
 * tags:
 *   name: Insights
 *   description: AI-powered productivity insights
 */

/**
 * @swagger
 * /insights:
 *   get:
 *     summary: Get recent insights for the authenticated user
 *     tags: [Insights]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 7
 *         description: Number of daily insights to return
 *     responses:
 *       200:
 *         description: Recent insights retrieved successfully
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
 *                     daily:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/DailyInsight'
 *                     weekly:
 *                       type: array
 *                       items:
 *                         type: object
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /insights/daily:
 *   post:
 *     summary: Manually trigger daily insight synthesis
 *     tags: [Insights]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       201:
 *         description: Daily insight generated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/DailyInsight'
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /insights/journal/{journalId}:
 *   get:
 *     summary: Get AI review for a specific journal entry
 *     tags: [Insights]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: journalId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Journal entry ID
 *     responses:
 *       200:
 *         description: Journal insight retrieved successfully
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
 *                     moodTag:
 *                       type: string
 *                     reflectionPoint:
 *                       type: string
 *                     actionableTip:
 *                       type: string
 *                     blockerIfAny:
 *                       type: string
 *                       nullable: true
 *       404:
 *         description: Journal entry not found
 *       401:
 *         description: Unauthorized
 */

import { Router } from "express";
import { insightController } from "../controllers/insight.controller.js";
import { validate } from "../../../core/helpers.js";
import { asyncHandler } from "../../../core/helpers.js";
import {
  getInsightsSchema,
  triggerDailyInsightSchema,
  getJournalInsightSchema,
} from "../validators/insight.validators.js";

const router = Router();

router.get("/", validate(getInsightsSchema), asyncHandler(insightController.getInsights));
router.post("/daily", validate(triggerDailyInsightSchema), asyncHandler(insightController.triggerDailyInsight));
router.get("/journal/:journalId", validate(getJournalInsightSchema), asyncHandler(insightController.getJournalInsight));

export default router;
