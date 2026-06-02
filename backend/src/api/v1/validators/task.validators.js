import { z } from "zod";
import { TASK_STATUS } from "../../../core/constants.js";

const taskStatusValues = Object.values(TASK_STATUS);

export const createTaskSchema = z.object({
  title: z.string().min(1, "Title is required").max(300, "Title max 300 characters"),
  description: z.string().max(2000, "Description max 2000 characters").optional(),
  plannedMinutes: z.number().int().min(1).max(1440).optional(),
  category: z.string().max(50).optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(taskStatusValues).optional(),
  plannedMinutes: z.number().int().min(1).max(1440).optional(),
  category: z.string().max(50).optional(),
});

export const breakdownTaskSchema = z.object({}).optional();

export const stuckHelperSchema = z.object({
  subtaskTitle: z.string().max(200).optional(),
  stuckDurationMinutes: z.number().int().min(0).optional(),
}).optional();

export const rateTaskSchema = z.object({
  rating: z.number().int().min(1).max(10, "Rating must be between 1 and 10"),
  note: z.string().max(500).optional(),
});
