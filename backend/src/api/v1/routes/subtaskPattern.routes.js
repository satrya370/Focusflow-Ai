import { Router } from "express";
import { asyncHandler, validate } from "../../../core/helpers.js";
import { SubtaskPatternController } from "../controllers/subtaskPattern.controller.js";
import {
  getPatternsSummarySchema,
  getAvoidancePatternsSchema,
  getEnergyPatternsSchema,
  getWorstGroupsSchema,
  getBestGroupsSchema,
} from "../validators/subtaskPattern.validators.js";

const router = Router();

/**
 * @swagger
 * /patterns/summary:
 *   get:
 *     summary: Get all pattern analysis summary
 *     tags: [Patterns]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: windowDays
 *         schema:
 *           type: integer
 *           default: 30
 *         description: Number of days to look back
 *       - in: query
 *         name: groupBy
 *         schema:
 *           type: string
 *           enum: [cluster, position, similarity]
 *           default: cluster
 *         description: How to group subtasks for pattern analysis
 *     responses:
 *       200:
 *         description: All pattern analysis results
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 groupedPatterns:
 *                   type: object
 *                 avoidance:
 *                   type: object
 *                 energy:
 *                   type: object
 *                 summary:
 *                   type: object
 *       401:
 *         description: Unauthorized
 */
router.get(
  "/summary",
  validate(getPatternsSummarySchema),
  asyncHandler(SubtaskPatternController.getPatternsSummary)
);

/**
 * @swagger
 * /patterns/avoidance:
 *   get:
 *     summary: Get avoidance patterns
 *     tags: [Patterns]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: windowDays
 *         schema:
 *           type: integer
 *           default: 30
 *         description: Number of days to look back
 *     responses:
 *       200:
 *         description: Avoidance pattern analysis
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 hasAvoidance:
 *                   type: boolean
 *                 position:
 *                   type: object
 *                 cluster:
 *                   type: object
 *                 escalation:
 *                   type: object
 *       401:
 *         description: Unauthorized
 */
router.get(
  "/avoidance",
  validate(getAvoidancePatternsSchema),
  asyncHandler(SubtaskPatternController.getAvoidancePatterns)
);

/**
 * @swagger
 * /patterns/energy:
 *   get:
 *     summary: Get energy and focus patterns by time of day
 *     tags: [Patterns]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: windowDays
 *         schema:
 *           type: integer
 *           default: 30
 *         description: Number of days to look back
 *     responses:
 *       200:
 *         description: Energy profile by time of day
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 peakHours:
 *                   type: array
 *                   items:
 *                     type: integer
 *                 troughHours:
 *                   type: array
 *                   items:
 *                     type: integer
 *                 consistency:
 *                   type: string
 *                 hourlyStats:
 *                   type: array
 *       401:
 *         description: Unauthorized
 */
router.get(
  "/energy",
  validate(getEnergyPatternsSchema),
  asyncHandler(SubtaskPatternController.getEnergyPatterns)
);

/**
 * @swagger
 * /patterns/worst-groups:
 *   get:
 *     summary: Get worst performing subtask groups
 *     tags: [Patterns]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: windowDays
 *         schema:
 *           type: integer
 *           default: 30
 *         description: Number of days to look back
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 3
 *         description: Number of groups to return
 *     responses:
 *       200:
 *         description: Worst performing groups by score
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   groupKey:
 *                     type: string
 *                   stats:
 *                     type: object
 *       401:
 *         description: Unauthorized
 */
router.get(
  "/worst-groups",
  validate(getWorstGroupsSchema),
  asyncHandler(SubtaskPatternController.getWorstGroups)
);

/**
 * @swagger
 * /patterns/best-groups:
 *   get:
 *     summary: Get best performing subtask groups
 *     tags: [Patterns]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: windowDays
 *         schema:
 *           type: integer
 *           default: 3
 *         description: Number of days to look back
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 3
 *         description: Number of groups to return
 *     responses:
 *       200:
 *         description: Best performing groups by score
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   groupKey:
 *                     type: string
 *                   stats:
 *                     type: object
 *       401:
 *         description: Unauthorized
 */
router.get(
  "/best-groups",
  validate(getBestGroupsSchema),
  asyncHandler(SubtaskPatternController.getBestGroups)
);

/**
 * @swagger
 * /patterns/disparity:
 *   get:
 *     summary: Get performance disparity between short vs long subtasks
 *     tags: [Patterns]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: windowDays
 *         schema:
 *           type: integer
 *           default: 30
 *         description: Number of days to look back
 *     responses:
 *       200:
 *         description: Performance disparity analysis
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 hasDisparity:
 *                   type: boolean
 *                 shortSubtasks:
 *                   type: object
 *                 longSubtasks:
 *                   type: object
 *                 disparityScore:
 *                   type: number
 *       401:
 *         description: Unauthorized
 */
router.get("/disparity", asyncHandler(SubtaskPatternController.getDisparity));

/**
 * @swagger
 * /patterns/burnout:
 *   get:
 *     summary: Get burnout risk signals
 *     tags: [Patterns]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: windowDays
 *         schema:
 *           type: integer
 *           default: 7
 *         description: Number of days to look back
 *     responses:
 *       200:
 *         description: Burnout risk analysis
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 riskLevel:
 *                   type: string
 *                   enum: [low, moderate, high]
 *                 signals:
 *                   type: array
 *                   items:
 *                     type: object
 *       401:
 *         description: Unauthorized
 */
router.get("/burnout", asyncHandler(SubtaskPatternController.getBurnoutSignals));

/**
 * @swagger
 * /patterns/bottlenecks:
 *   get:
 *     summary: Get positional bottleneck subtasks
 *     tags: [Patterns]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: windowDays
 *         schema:
 *           type: integer
 *           default: 30
 *         description: Number of days to look back
 *     responses:
 *       200:
 *         description: Positional bottleneck analysis
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 bottlenecks:
 *                   type: array
 *                   items:
 *                     type: object
 *       401:
 *         description: Unauthorized
 */
router.get("/bottlenecks", asyncHandler(SubtaskPatternController.getBottlenecks));

/**
 * @swagger
 * /patterns/mood-correlation:
 *   get:
 *     summary: Get mood-performance correlation
 *     tags: [Patterns]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: windowDays
 *         schema:
 *           type: integer
 *           default: 30
 *         description: Number of days to look back
 *     responses:
 *       200:
 *         description: Mood-performance correlation analysis
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 correlation:
 *                   type: number
 *                 moodBreakdown:
 *                   type: object
 *                 performanceBreakdown:
 *                   type: object
 *       401:
 *         description: Unauthorized
 */
router.get("/mood-correlation", asyncHandler(SubtaskPatternController.getMoodCorrelation));

export default router;