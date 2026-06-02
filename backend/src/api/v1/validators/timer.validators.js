import { z } from "zod";

// ─── Timer Template Schemas ────────────────────────────────────────────────────

export const createTimerTemplateSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name max 100 characters"),
  type: z.enum(["pomodoro", "custom"]).optional().default("pomodoro"),
  workMinutes: z.number().int().min(1).max(1440).optional().default(25),
  shortBreakMinutes: z.number().int().min(1).max(60).optional().default(5),
  longBreakMinutes: z.number().int().min(1).max(60).optional().default(15),
  longBreakInterval: z.number().int().min(1).max(10).optional().default(4),
  autoStartBreak: z.boolean().optional().default(false),
  autoStartWork: z.boolean().optional().default(false),
  isDefault: z.boolean().optional().default(false),
});

export const updateTimerTemplateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  workMinutes: z.number().int().min(1).max(1440).optional(),
  shortBreakMinutes: z.number().int().min(1).max(60).optional(),
  longBreakMinutes: z.number().int().min(1).max(60).optional(),
  longBreakInterval: z.number().int().min(1).max(10).optional(),
  autoStartBreak: z.boolean().optional(),
  autoStartWork: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

// ─── Timer Session Schemas ─────────────────────────────────────────────────────

export const startTimerSessionSchema = z.object({
  templateId: z.string().uuid("Invalid template ID").optional(),
  taskId: z.string().uuid("Invalid task ID").optional(),
  subtaskId: z.string().uuid("Invalid subtask ID").optional(),
  plannedMinutes: z.number().int().min(1).max(1440).optional(),
  timerPlanId: z.string().uuid("Invalid timer plan ID").optional(),
  cycleIndex: z.number().int().min(1).max(50).optional(),
  soundEnabled: z.boolean().optional(),
  notificationEnabled: z.boolean().optional(),
  sessionType: z.enum(["work", "short_break", "long_break"]).optional().default("work"),
});

export const updateTimerSessionSchema = z.object({
  actualMinutes: z.number().int().min(0).max(1440).optional(),
  rating: z.number().int().min(1).max(10).optional(),
  note: z.string().max(500).optional(),
  status: z.enum(["active", "completed", "cancelled"]).optional(),
});

export const completeTimerSessionSchema = z.object({
  actualMinutes: z.number().int().min(0).max(1440),
  rating: z.number().int().min(1).max(10).optional(),
  note: z.string().max(500).optional(),
  isOverfocus: z.boolean().optional(),
  overfocusReasons: z.array(z.string()).optional(),
});

export const cancelTimerSessionSchema = z.object({
  actualMinutes: z.number().int().min(0).max(1440).optional(),
  note: z.string().max(500).optional(),
});

export const timerPlanSchema = z.object({
  templateId: z.string().uuid("Invalid template ID").optional().nullable(),
  totalPlannedMinutes: z.number().int().min(1).max(1440).optional().nullable(),
  workMinutes: z.number().int().min(1).max(1440).optional(),
  shortBreakMinutes: z.number().int().min(1).max(60).optional(),
  longBreakMinutes: z.number().int().min(1).max(60).optional(),
  longBreakInterval: z.number().int().min(1).max(20).optional(),
  cyclesPlanned: z.number().int().min(1).max(50).optional(),
  autoStartBreak: z.boolean().optional(),
  autoStartWork: z.boolean().optional(),
  soundEnabled: z.boolean().optional(),
  notificationEnabled: z.boolean().optional(),
  isManualOverride: z.boolean().optional(),
});

export const alarmElapsedSchema = z.object({
  alarmFiredAt: z.coerce.date().optional(),
});
