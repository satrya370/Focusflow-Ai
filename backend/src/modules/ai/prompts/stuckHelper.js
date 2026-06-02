import { z } from "zod";

/**
 * Zod schema for AI stuck helper output
 * Matches docs/02_AI_AND_DETERMINISTIC_LOGIC_SDD.md section B.4
 */
export const stuckHelperOutputSchema = z.object({
  options: z.array(
    z.object({
      type: z.enum(["tiny_step", "break", "reframe", "skip", "ask_help"]),
      title: z.string().min(1).max(100),
      description: z.string().max(300),
      estimatedMinutes: z.number().int().min(1).max(30),
    })
  ).length(3, "Must provide exactly 3 options"),
  encouragingNote: z.string().max(200),
});

/**
 * Build the stuck helper prompt
 * @param {string} taskTitle
 * @param {string|null} subtaskTitle
 * @param {number|null} stuckDurationMinutes
 * @param {Array} similarTasks
 * @returns {string} prompt
 */
export const buildStuckHelperPrompt = (
  taskTitle,
  subtaskTitle = null,
  stuckDurationMinutes = null,
  similarTasks = []
) => {
  let context = `Task: ${taskTitle}`;
  if (subtaskTitle) context += `\nSubtask: ${subtaskTitle}`;
  if (stuckDurationMinutes !== null)
    context += `\nStuck for: ${stuckDurationMinutes} minutes`;

  let similarContext = "";
  if (similarTasks && similarTasks.length > 0) {
    similarContext = `\n\nHere are similar tasks this user has worked on before (use as inspiration for suggestions):`;
    similarTasks.forEach((t, i) => {
      similarContext += `\n${i + 1}. "${t.title}"`;
      if (t.subtasks && t.subtasks.length > 0) {
        similarContext += ` → subtasks: ${t.subtasks
          .map((s) => s.title)
          .join(", ")}`;
      }
    });
  }

  return `The user is stuck on a task. Provide 3 gentle, practical options to help them move forward.

${context}${similarContext}

Rules:
- Output must be valid JSON only. No markdown, no explanation.
- Always provide exactly 3 options.
- Options must be practical and low-barrier.
- At least one option should be a "tiny_step" (under 5 minutes).
- Include an encouraging note that is not condescending.
- Never suggest the user "push through" if they're tired.
- Never imply the user is failing.
- Do not use words like "failure", "giving up", "lazy", "unmotivated".

Expected JSON format:
{
  "options": [
    {
      "type": "tiny_step|break|reframe|skip|ask_help",
      "title": "string",
      "description": "string",
      "estimatedMinutes": number
    }
  ],
  "encouragingNote": "string"
}`;
};
