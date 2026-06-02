import { z } from "zod";

export const startWorkflowSchema = z.object({}).optional();

export const completeWorkflowSchema = z.object({
  actualMinutes: z.number().int().min(0).max(1440),
  rating: z.number().int().min(1).max(10).optional(),
  note: z.string().max(500).optional(),
});

export const skipSubtaskSchema = z.object({}).optional();
