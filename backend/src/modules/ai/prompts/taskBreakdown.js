import { z } from "zod";

/**
 * Zod schema for AI task breakdown output
 * Matches docs/02_AI_AND_DETERMINISTIC_LOGIC_SDD.md section B.2
 */
export const taskBreakdownOutputSchema = z.object({
  subtasks: z.array(
    z.object({
      title: z.string().min(1).max(200),
      estimatedMinutes: z.number().int().min(1).max(180).optional(),
    })
  ),
  tinyStep: z.object({
    title: z.string().min(1).max(150),
    description: z.string().max(300),
    estimatedMinutes: z.number().int().min(1).max(5),
  }),
});

/**
 * Build the task breakdown prompt
 * @param {Object} task - { title, description? }
 * @returns {string} prompt
 */
export const buildTaskBreakdownPrompt = (task) => {
  const desc = task.description ? `\nDescription: ${task.description}` : "";
  const similarTasks = task.similarTasks;

  let similarContext = "";
  if (similarTasks && similarTasks.length > 0) {
    similarContext = `\n\nHere are similar tasks this user has worked on before (use as inspiration):`;
    similarTasks.forEach((t, i) => {
      similarContext += `\n${i + 1}. "${t.title}"`;
      if (t.subtasks && t.subtasks.length > 0) {
        similarContext += ` → subtasks: ${t.subtasks
          .map((s) => s.title)
          .join(", ")}`;
      }
    });
  }

  return `Break down the following task into concrete, actionable subtasks and suggest a "tiny step" (a 2-minute or less first action).

Task: ${task.title}${desc}${similarContext}

Rules:
- Output must be valid JSON only. No markdown, no explanation.
- Subtasks must be concrete and actionable (not "work on it").
- Subtasks must be ordered sequentially.
- The tiny step must be achievable in 2 minutes or less.
- Do not include the original task as a subtask.
- Do not use clinical or diagnostic language.
- Keep descriptions calm and supportive.

Expected JSON format:
{
  "subtasks": [
    { "title": "string", "estimatedMinutes": number }
  ],
  "tinyStep": {
    "title": "string",
    "description": "string",
    "estimatedMinutes": number
  }
}`;
};
