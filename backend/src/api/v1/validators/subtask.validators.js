import { z } from "zod";

export const createSubtaskSchema = z.object({
  title: z.string().min(1, "Title is required").max(200, "Max 200 characters"),
  estimatedMinutes: z.coerce.number().int().min(1).max(120).optional().nullable(),
  position: z.number().int().min(0).optional(),
});

export const updateSubtaskSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  status: z
    .enum(["pending", "in_progress", "completed", "skipped"])
    .optional(),
  estimatedMinutes: z.coerce.number().int().min(1).max(120).optional().nullable(),
  position: z.number().int().min(0).optional(),
});

export const reorderSubtasksSchema = z.object({
  orderedIds: z.array(z.string().uuid("Invalid subtask ID")).min(1),
});

export const rateSubtaskSchema = z.object({
  rating: z.number().int().min(1).max(5, "Rating must be between 1 and 5"),
  ratedAfterDelayMinutes: z.number().int().min(0).optional().nullable(),
});