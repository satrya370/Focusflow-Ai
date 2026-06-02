/**
 * @swagger
 * tags:
 *   - name: ReflexiveQuestions
 *     description: AI-generated reflective questions for personal productivity insight
 */

/**
 * @swagger
 * /reflexive-questions/pending:
 *   get:
 *     summary: Get pending (unanswered) reflexive questions
 *     tags: [ReflexiveQuestions]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Pending questions retrieved successfully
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
 *                     $ref: '#/components/schemas/GeneratedQuestion'
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /reflexive-questions/generate:
 *   post:
 *     summary: Manually trigger reflexive question generation
 *     tags: [ReflexiveQuestions]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       201:
 *         description: Questions generated successfully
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
 *                     $ref: '#/components/schemas/GeneratedQuestion'
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /reflexive-questions/answer:
 *   post:
 *     summary: Submit an answer to a reflexive question
 *     tags: [ReflexiveQuestions]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - questionId
 *               - answer
 *             properties:
 *               questionId:
 *                 type: string
 *                 format: uuid
 *                 description: ID of the question to answer
 *               answer:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 1000
 *     responses:
 *       200:
 *         description: Question answered successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/GeneratedQuestion'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Question not found
 *       409:
 *         description: Question already answered
 */

import { Router } from "express";
import { reflexiveQuestionController } from "../controllers/reflexiveQuestion.controller.js";
import { validate } from "../../../core/helpers.js";
import { asyncHandler } from "../../../core/helpers.js";
import {
  getPendingQuestionsSchema,
  generateQuestionsSchema,
  answerQuestionSchema,
} from "../validators/reflexiveQuestion.validators.js";

const router = Router();

router.get("/pending", validate(getPendingQuestionsSchema), asyncHandler(reflexiveQuestionController.getPendingQuestions));
router.post("/generate", validate(generateQuestionsSchema), asyncHandler(reflexiveQuestionController.generateQuestions));
router.post("/answer", validate(answerQuestionSchema), asyncHandler(reflexiveQuestionController.answerQuestion));

export default router;