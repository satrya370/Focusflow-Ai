import { Router } from "express";
import { asyncHandler } from "../../core/helpers.js";
import { requireAuth } from "../../middleware/auth.js";
import taskRoutes from "./routes/task.routes.js";
import timerRoutes from "./routes/timer.routes.js";
import timerTemplateRoutes from "./routes/timerTemplate.routes.js";
import taskTimerRoutes from "./routes/taskTimer.routes.js";
import timerPlanRoutes from "./routes/timerPlan.routes.js";
import journalRoutes from "./routes/journal.routes.js";
import subtaskPatternRoutes from "./routes/subtaskPattern.routes.js";
import insightRoutes from "./routes/insight.routes.js";
import reflexiveQuestionRoutes from "./routes/reflexiveQuestion.routes.js";

const router = Router();

// ─── Health Check ────────────────────────────────────────────────────────────

/**
 * @swagger
 * /health:
 *   get:
 *     summary: API health check
 *     tags: [Health]
 *     security: []
 *     responses:
 *       200:
 *         description: API is healthy
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthResponse'
 */
router.get("/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    version: "1.0.0",
  });
});

// ─── Mount Feature Routes ─────────────────────────────────────────────────────

// Apply auth middleware to all feature routes
router.use(requireAuth);

// Mount feature routes
router.use("/tasks", taskRoutes);
router.use("/timer", timerRoutes);
router.use("/timer-templates", timerTemplateRoutes);
router.use("/timer-plans", timerPlanRoutes);
router.use("/task-timer", taskTimerRoutes);
router.use("/journals", journalRoutes);
router.use("/patterns", subtaskPatternRoutes);
router.use("/insights", insightRoutes);
router.use("/reflexive-questions", reflexiveQuestionRoutes);

export default router;