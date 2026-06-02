import { generateEmbedding, normalizeL2, computeHash } from "../modules/ai/memory/embeddings.js";
import { hybridSearch } from "../modules/ai/memory/vectorStore.js";
import { TaskEmbeddingRepository } from "../repositories/taskEmbedding.repository.js";
import { TaskRepository } from "../repositories/task.repository.js";
import { logger } from "../core/helpers.js";

const RAG_RETENTION_DAYS = 30;

/**
 * Find tasks relevant to a query using hybrid BM25 + vector search.
 * Only considers tasks within the last 30 days to keep suggestions fresh.
 * @param {string} userId
 * @param {string} queryText
 * @param {number} topK
 * @returns {Promise<{ tasks: Array, method: string }>}
 */
const findRelevantTasks = async (userId, queryText, topK = 3) => {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - RAG_RETENTION_DAYS);

  // Get recent user tasks (last 30 days)
  const allTasks = await TaskRepository.findAll(userId, {}, {});
  const recentTasks = allTasks.filter(
    (t) => new Date(t.createdAt) >= cutoffDate
  );

  if (!recentTasks || recentTasks.length === 0) {
    return { tasks: [], method: "none" };
  }

  try {
    // Get all embeddings, filter to recent task IDs only
    const embeddings = await TaskEmbeddingRepository.findAllByUserId(userId);
    const recentTaskIds = new Set(recentTasks.map((t) => t.id));
    const recentEmbeddings = embeddings.filter((e) =>
      recentTaskIds.has(e.taskId)
    );

    const embeddingMap = new Map();
    for (const e of recentEmbeddings) {
      embeddingMap.set(e.taskId, e);
    }

    // Build corpus for hybridSearch: merge tasks with their embeddings
    const corpus = recentTasks.map((task) => ({
      taskId: task.id,
      title: task.title,
      description: task.description || "",
      normalizedEmbedding: embeddingMap.get(task.id)?.normalizedEmbedding || null,
    }));

    const queryEmbedding = await generateEmbedding(queryText);
    const normalizedQuery = normalizeL2(queryEmbedding.embedding);

    const results = hybridSearch(userId, normalizedQuery, corpus, queryText, { topK });

    const taskMap = new Map(recentTasks.map((t) => [t.id, t]));
    const tasks = results
      .filter((r) => taskMap.has(r.taskId))
      .map((r) => taskMap.get(r.taskId));

    return {
      tasks,
      method: "hybrid",
    };
  } catch (err) {
    logger.error("[VectorSearch] findRelevantTasks failed:", err.message);
    return { tasks: [], method: "none" };
  }
};

/**
 * Index a task for RAG — non-blocking, silently fails on error
 * @param {string} userId
 * @param {Object} task - { id, title, description? }
 */
const indexTask = async (userId, task) => {
  try {
    const inputText = (`${task.title} ${task.description || ""}`).trim();
    const hash = computeHash(inputText);

    const cached = await TaskEmbeddingRepository.findByHash(userId, hash);
    if (cached) {
      return;
    }

    const result = await generateEmbedding(inputText);
    if (!result) return;

    const normalized = normalizeL2(result.embedding);

    await TaskEmbeddingRepository.upsertEmbedding(userId, task.id, {
      inputHash: hash,
      inputText,
      embedding: result.embedding,
      normalizedEmbedding: normalized,
      dimension: result.dimension,
      modelName: result.model,
    });

    logger.info(`[VectorSearch] Indexed task ${task.id}`);
  } catch (err) {
    logger.error(`[VectorSearch] Index failed for task ${task.id}:`, err.message);
  }
};

export const VectorSearchService = {
  findRelevantTasks,
  indexTask,
};
