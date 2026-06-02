import { Router } from "express";
import { asyncHandler, validate } from "../../../core/helpers.js";
import { TimerController } from "../controllers/timer.controller.js";
import {
  startTimerSessionSchema,
  completeTimerSessionSchema,
  cancelTimerSessionSchema,
  updateTimerSessionSchema,
  alarmElapsedSchema,
} from "../validators/timer.validators.js";

const router = Router();

/**
 * @swagger
 * /timer/sessions:
 *   post:
 *     summary: Start a new timer session
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/StartTimerSession'
 *     responses:
 *       201:
 *         description: Session started
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TimerSession'
 *       401:
 *         description: Unauthorized
 */
router.post("/sessions", validate(startTimerSessionSchema), asyncHandler(TimerController.start));

/**
 * @swagger
 * /timer/sessions/active:
 *   get:
 *     summary: Get current active timer session
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Active session info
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
 *                     hasActiveSession:
 *                       type: boolean
 *                     session:
 *                       $ref: '#/components/schemas/TimerSession'
 *       401:
 *         description: Unauthorized
 */
router.get("/sessions/active", asyncHandler(TimerController.getActive));

/**
 * @swagger
 * /timer/sessions:
 *   get:
 *     summary: List timer sessions
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, completed, cancelled]
 *       - in: query
 *         name: taskId
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: templateId
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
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
 *         description: List of sessions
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
 *                     $ref: '#/components/schemas/TimerSession'
 *       401:
 *         description: Unauthorized
 */
router.get("/sessions", asyncHandler(TimerController.list));

/**
 * @swagger
 * /timer/sessions/{sessionId}:
 *   get:
 *     summary: Get a single timer session
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Session details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TimerSession'
 *       404:
 *         description: Session not found
 *       401:
 *         description: Unauthorized
 */
router.get("/sessions/:sessionId", asyncHandler(TimerController.getOne));

/**
 * @swagger
 * /timer/sessions/{sessionId}/complete:
 *   post:
 *     summary: Complete a timer session
 *     tags: [Timer Sessions]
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
 *             $ref: '#/components/schemas/CompleteTimerSession'
 *     responses:
 *       200:
 *         description: Session completed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TimerSession'
 *       400:
 *         description: Validation error
 *       404:
 *         description: Session not found
 *       401:
 *         description: Unauthorized
 */
router.post(
  "/sessions/:sessionId/complete",
  validate(completeTimerSessionSchema),
  asyncHandler(TimerController.complete)
);

/**
 * @swagger
 * /timer/sessions/{sessionId}/alarm-elapsed:
 *   post:
 *     summary: Mark timer alarm as elapsed and start buffer tracking
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Session marked as alarm elapsed
 */
router.post(
  "/sessions/:sessionId/alarm-elapsed",
  validate(alarmElapsedSchema),
  asyncHandler(TimerController.markAlarmElapsed)
);

/**
 * @swagger
 * /timer/sessions/{sessionId}/cancel:
 *   post:
 *     summary: Cancel a timer session
 *     tags: [Timer Sessions]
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
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CancelTimerSession'
 *     responses:
 *       200:
 *         description: Session cancelled
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TimerSession'
 *       404:
 *         description: Session not found
 *       401:
 *         description: Unauthorized
 */
router.post("/sessions/:sessionId/cancel", validate(cancelTimerSessionSchema), asyncHandler(TimerController.cancel));

/**
 * @swagger
 * /timer/sessions/{sessionId}:
 *   patch:
 *     summary: Update a timer session
 *     tags: [Timer Sessions]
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
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateTimerSession'
 *     responses:
 *       200:
 *         description: Session updated
 *       400:
 *         description: Validation error
 *       404:
 *         description: Session not found
 *       401:
 *         description: Unauthorized
 */
router.patch("/sessions/:sessionId", validate(updateTimerSessionSchema), asyncHandler(TimerController.update));

/**
 * @swagger
 * /timer/sessions/{sessionId}:
 *   delete:
 *     summary: Delete a timer session
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       204:
 *         description: Session deleted
 *       404:
 *         description: Session not found
 *       401:
 *         description: Unauthorized
 */
router.delete("/sessions/:sessionId", asyncHandler(TimerController.delete));

// ─── Analytics Endpoints ───────────────────────────────────────────────────────

/**
 * @swagger
 * /timer/stats:
 *   get:
 *     summary: Get overall timer statistics
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Timer statistics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TimerStats'
 *       401:
 *         description: Unauthorized
 */
router.get("/stats", asyncHandler(TimerController.getStats));

/**
 * @swagger
 * /timer/stats/daily:
 *   get:
 *     summary: Get daily timer statistics
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Date for stats (defaults to today)
 *     responses:
 *       200:
 *         description: Daily stats
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TimerDailyStats'
 *       401:
 *         description: Unauthorized
 */
router.get("/stats/daily", asyncHandler(TimerController.getDailyStats));

/**
 * @swagger
 * /timer/stats/weekly:
 *   get:
 *     summary: Get weekly timer statistics
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: weekStart
 *         schema:
 *           type: string
 *           format: date
 *         description: Start of week (defaults to current week)
 *     responses:
 *       200:
 *         description: Weekly stats
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TimerWeeklyStats'
 *       401:
 *         description: Unauthorized
 */
router.get("/stats/weekly", asyncHandler(TimerController.getWeeklyStats));

/**
 * @swagger
 * /timer/stats/monthly:
 *   get:
 *     summary: Get monthly timer statistics
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: year
 *         schema:
 *           type: integer
 *       - in: query
 *         name: month
 *         schema:
 *           type: integer
 *         description: Month number (1-12)
 *     responses:
 *       200:
 *         description: Monthly stats
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TimerMonthlyStats'
 *       401:
 *         description: Unauthorized
 */
router.get("/stats/monthly", asyncHandler(TimerController.getMonthlyStats));

/**
 * @swagger
 * /timer/stats/quality:
 *   get:
 *     summary: Get focus quality score
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: days
 *         schema:
 *           type: integer
 *           default: 7
 *         description: Number of days to analyze
 *     responses:
 *       200:
 *         description: Focus quality score
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/FocusQuality'
 *       401:
 *         description: Unauthorized
 */
router.get("/stats/quality", asyncHandler(TimerController.getFocusQuality));

// ─── Session Expiration Endpoints ─────────────────────────────────────────────

/**
 * @swagger
 * /timer/sessions/{sessionId}/expire:
 *   post:
 *     summary: Mark a single timer session as expired (system timeout)
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Session marked as expired
 *       404:
 *         description: Session not found or already completed
 */
router.post("/sessions/:sessionId/expire", asyncHandler(TimerController.expireSession));

/**
 * @swagger
 * /timer/expired:
 *   post:
 *     summary: Mark all timed-out sessions as expired (background job trigger)
 *     tags: [Timer Sessions]
 *     security:
 *       - ApiKeyAuth: []
 *     description: >
 *       Internal/admin endpoint. Marks all sessions whose expectedEndAt has passed
 *       without being completed as expired. Creates SubtaskPerformanceLog entries.
 *     responses:
 *       200:
 *         description: Expired sessions count and details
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
 *                     count:
 *                       type: integer
 *                     sessions:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/TimerSession'
 */
router.post("/expired", asyncHandler(TimerController.expireAll));

export default router;