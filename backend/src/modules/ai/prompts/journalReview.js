/**
 * Build a journal review prompt with RAG context and psychological frameworks.
 *
 * @param {Object} params
 * @param {Object} params.journal — { mood, stress, blockerType, content }
 * @param {Array}  params.similarJournals — past journals for RAG context
 * @param {Array}  params.frameworks — active psychological lenses
 * @param {Object|null} params.taskContext — recent task performance
 * @returns {string} prompt
 */
export function buildJournalReviewPrompt({
  journal,
  similarJournals,
  frameworks,
  taskContext,
}) {
  const frameworkBlock =
    frameworks && frameworks.length > 0
      ? `USE THESE REFLECTION FRAMEWORKS AS YOUR ANALYSIS LENS:\n${frameworks
          .map((f) => `## ${f.name}\n${f.lens}`)
          .join("\n\n")}`
      : "";

  const ragBlock =
    similarJournals && similarJournals.length > 0
      ? `RECENT SIMILAR JOURNAL ENTRIES (for pattern context):\n${similarJournals
          .map(
            (j, i) =>
              `[${i + 1}] ${new Date(j.createdAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })} — Mood: ${j.mood || "unknown"}, Stress: ${j.stress ?? "–"}\n"${(j.content || "").slice(0, 200)}"`
          )
          .join("\n\n")}`
      : "";

  const taskBlock = taskContext
    ? `RECENT TASK PERFORMANCE:\n- Completion rate: ${Math.round((taskContext.completionRate || 0) * 100)}%\n- Tasks completed: ${taskContext.tasksCompleted || 0}\n- Focus sessions: ${taskContext.sessionsDone || 0}\n- Best focus hours: ${(taskContext.peakHours || []).join(", ") || "unknown"}`
    : "";

  return `You are a calm, non-clinical productivity coach. Analyze this journal entry using evidence-based reflection frameworks and personal history context.

${frameworkBlock}

${ragBlock}

${taskBlock}

TODAY'S JOURNAL ENTRY:
- Mood: ${journal.mood || "not specified"}
- Stress level: ${journal.stress ?? "not specified"}
- Blocker: ${journal.blockerType || "none"}
- Content: ${journal.content || "(no text)"}

Analyze and return JSON:
{
  "moodTag": "string (one word: focused|energetic|calm|motivated|anxious|frustrated|tired|overwhelmed)",
  "reflectionPoint": "string (1 sentence, connect journal content to a specific framework if active)",
  "actionableTip": "string (1 concrete action, max 20 words, grounded in the activated framework)",
  "blockerIfAny": "string|null (main blocker identified, or null)",
  "frameworkApplied": "string|null (name of the framework that best explains this journal, or null)"
}

Rules:
- Never use clinical terms: ADHD, depression, anxiety, disorder, symptom, diagnosis
- Connect the journal to specific frameworks when they apply
- Use past journal patterns (RAG context) to identify recurring themes
- actionableTip must be a concrete, small step
- Return ONLY JSON, no markdown, no explanation`;
}

export const journalReviewOutputSchema = {
  type: "object",
  properties: {
    moodTag: { type: "string" },
    reflectionPoint: { type: "string" },
    actionableTip: { type: "string" },
    blockerIfAny: { type: ["string", "null"] },
    frameworkApplied: { type: ["string", "null"] },
  },
  required: ["moodTag", "reflectionPoint", "actionableTip"],
  additionalProperties: false,
};
