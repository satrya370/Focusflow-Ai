import { SubtaskTemplateRepository } from "../repositories/subtaskTemplate.repository.js";
import { generateEmbedding, normalizeL2 } from "../modules/ai/memory/embeddings.js";
import { logger } from "../core/helpers.js";

/**
 * Learn subtask patterns from a completed task.
 * Extracts each subtask title, generates an embedding, and upserts to SubtaskTemplate.
 * Called after a task is marked done.
 */
const learnFromCompletedTask = async (userId, taskId) => {
  const { SubtaskRepository } = await import("../repositories/subtask.repository.js");
  const subtasks = await SubtaskRepository.findByTaskId(taskId);
  if (!subtasks || subtasks.length === 0) return;

  for (const subtask of subtasks) {
    if (!subtask.title) continue;
    try {
      const existing = await SubtaskTemplateRepository.findByUserAndCategory(
        userId, subtask.category || null
      );
      const matched = existing.find(
        (t) => t.patternText.toLowerCase() === subtask.title.toLowerCase()
      );

      if (matched) {
        await SubtaskTemplateRepository.updateSuccessRate(matched.id, true);
      } else {
        const result = await generateEmbedding(subtask.title);
        if (!result) continue;

        const normalized = normalizeL2(result.embedding);
        await SubtaskTemplateRepository.create(userId, {
          category: subtask.category || null,
          patternText: subtask.title,
          embedding: result.embedding,
          normalizedEmbedding: normalized,
          dimension: result.dimension,
          estimatedMinutes: subtask.estimatedMinutes || 5,
          successCount: 1,
          failureCount: 0,
          successRate: 1.0,
        });
      }
      logger.info(`[SubtaskTemplateService] Learned pattern: "${subtask.title}"`);
    } catch (err) {
      logger.error(`[SubtaskTemplateService] Failed to learn pattern: ${err.message}`);
    }
  }
};

/**
 * Get subtask templates relevant for a given category.
 * Used as AI breakdown context.
 */
const getTemplatesForCategory = async (userId, category) => {
  return SubtaskTemplateRepository.findByUserAndCategory(userId, category || null);
};

export const SubtaskTemplateService = {
  learnFromCompletedTask,
  getTemplatesForCategory,
};