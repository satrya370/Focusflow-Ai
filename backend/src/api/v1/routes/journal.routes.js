import { Router } from "express";
import { asyncHandler, validate } from "../../../core/helpers.js";
import { JournalController } from "../controllers/journal.controller.js";
import { createJournalSchema, updateJournalSchema } from "../validators/journal.validators.js";

const router = Router();

/**
 * @swagger
 * /journals:
 *   get:
 *     summary: List journals
 *     tags: [Journals]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: mood
 *         schema:
 *           type: string
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           default: 0
 *     responses:
 *       200:
 *         description: List of journals
 */
router.get("/", asyncHandler(JournalController.list));

/**
 * @swagger
 * /journals:
 *   post:
 *     summary: Create a journal entry
 *     tags: [Journals]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - content
 *             properties:
 *               content:
 *                 type: string
 *               mood:
 *                 type: string
 *                 enum: [positive, neutral, mixed, negative, anxious, tired, energetic]
 *               stress:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 10
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Journal created
 */
router.post("/", validate(createJournalSchema), asyncHandler(JournalController.create));

/**
 * @swagger
 * /journals/{journalId}:
 *   get:
 *     summary: Get a journal entry
 *     tags: [Journals]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: journalId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Journal details
 */
router.get("/:journalId", asyncHandler(JournalController.getOne));

/**
 * @swagger
 * /journals/{journalId}:
 *   patch:
 *     summary: Update a journal entry
 *     tags: [Journals]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: journalId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               content:
 *                 type: string
 *               mood:
 *                 type: string
 *               stress:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Journal updated
 */
router.patch("/:journalId", validate(updateJournalSchema), asyncHandler(JournalController.update));

/**
 * @swagger
 * /journals/{journalId}:
 *   delete:
 *     summary: Delete a journal entry
 *     tags: [Journals]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: journalId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Journal deleted
 */
router.delete("/:journalId", asyncHandler(JournalController.remove));

export default router;
