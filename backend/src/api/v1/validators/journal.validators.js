import { z } from "zod";
import { JOURNAL_MOOD } from "../../../core/constants.js";

const moodValues = Object.values(JOURNAL_MOOD);

export const createJournalSchema = z.object({
  content: z.string().min(1).max(5000),
  mood: z.enum(moodValues).nullable().optional(),
  stress: z.number().int().min(1).max(10).nullable().optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
});

export const updateJournalSchema = z.object({
  content: z.string().min(1).max(5000).optional(),
  mood: z.enum(moodValues).nullable().optional(),
  stress: z.number().int().min(1).max(10).nullable().optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
});
