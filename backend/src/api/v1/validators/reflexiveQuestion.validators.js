import { z } from "zod";

/**
 * Validator for GET /reflexive-questions/pending
 */
export const getPendingQuestionsSchema = z.object({});

/**
 * Validator for POST /reflexive-questions/generate
 */
export const generateQuestionsSchema = z.object({});

/**
 * Validator for POST /reflexive-questions/answer
 */
export const answerQuestionSchema = z.object({
  questionId: z.string().uuid(),
  answer: z.string().min(1).max(1000),
});