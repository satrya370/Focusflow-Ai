import { z } from "zod";

/**
 * Validator for GET /insights
 */
export const getInsightsSchema = z.object({
  query: z.object({
    limit: z.string().optional(),
  }).optional(),
});

/**
 * Validator for POST /insights/daily
 */
export const triggerDailyInsightSchema = z.object({});

/**
 * Validator for GET /insights/journal/:journalId
 */
export const getJournalInsightSchema = z.object({
  params: z.object({
    journalId: z.string().uuid(),
  }),
});
