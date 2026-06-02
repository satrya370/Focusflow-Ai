import { generateJSON } from "../modules/ai/index.js";
import { buildJournalReviewPrompt, journalReviewOutputSchema } from "../modules/ai/prompts/journalReview.js";
import { detectActiveLenses } from "../modules/ai/prompts/journalFrameworks.js";
import { SubtaskPatternService } from "./subtaskPattern.service.js";
import { JournalVectorService } from "./journalVector.service.js";
import { logger } from "../core/helpers.js";

const synthesizeJournalInsight = async (userId, journalEntry) => {
  try {
    const [similarResult, taskPatterns] = await Promise.all([
      JournalVectorService.findSimilarJournals(userId, journalEntry.content || "", 5),
      SubtaskPatternService.getPatterns(userId, 7).catch(() => null),
    ]);

    const frameworks = detectActiveLenses(journalEntry.content || "");

    const taskContext = taskPatterns
      ? {
          completionRate: taskPatterns.summary?.hasPatterns ? 0.5 : null,
          tasksCompleted: taskPatterns.summary?.totalSessions || 0,
          sessionsDone: taskPatterns.summary?.totalSessions || 0,
          peakHours: taskPatterns.energy?.peakHours || [],
        }
      : null;

    const prompt = buildJournalReviewPrompt({
      journal: {
        mood: journalEntry.mood,
        stress: journalEntry.stress,
        blockerType: journalEntry.blockerType || (journalEntry.blockerLogs?.[0]?.type ?? null),
        content: journalEntry.content,
      },
      similarJournals: similarResult.journals.filter(
        (j) => j.id !== journalEntry.id
      ),
      frameworks,
      taskContext,
    });

    const result = await generateJSON(prompt, journalReviewOutputSchema, {
      temperature: 0.5,
      max_tokens: 512,
    });

    if (!result) {
      logger.warn(`[InsightSynthesis] AI returned null for journal ${journalEntry.id}`);
      return {
        moodTag: "calm",
        reflectionPoint: "Reflection recorded",
        actionableTip: "Keep journaling to track patterns",
        blockerIfAny: null,
        frameworkApplied: null,
      };
    }

    logger.info(`[InsightSynthesis] Journal insight synthesized for ${userId}`);
    return result;
  } catch (error) {
    logger.error(`[InsightSynthesis] Journal insight failed: ${error.message}`);
    return {
      moodTag: "calm",
      reflectionPoint: "Reflection recorded",
      actionableTip: "Keep journaling to track patterns",
      blockerIfAny: null,
      frameworkApplied: null,
    };
  }
};

export const InsightSynthesisService = {
  synthesizeJournalInsight,
};
