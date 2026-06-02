import prisma from "../db/index.js";

/**
 * TaskEmbedding Repository — Prisma queries for TaskEmbedding model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const TaskEmbeddingRepository = {
  /**
   * Create a new TaskEmbedding record
   * @param {Object} data - { userId, taskId, inputHash, inputText, embedding, normalizedEmbedding, dimension, modelName }
   * @returns {Promise<Object>}
   */
  create(data) {
    return prisma.taskEmbedding.create({ data });
  },

  /**
   * Find a TaskEmbedding by task ID
   * @param {string} taskId
   * @returns {Promise<Object|null>}
   */
  findByTaskId(taskId) {
    return prisma.taskEmbedding.findUnique({
      where: { taskId },
    });
  },

  /**
   * Find a TaskEmbedding by userId and inputHash (cache check)
   * @param {string} userId
   * @param {string} inputHash
   * @returns {Promise<Object|null>}
   */
  findByHash(userId, inputHash) {
    return prisma.taskEmbedding.findFirst({
      where: { userId, inputHash },
    });
  },

  /**
   * Find all embeddings for a user
   * @param {string} userId
   * @returns {Promise<Array>}
   */
  findAllByUserId(userId) {
    return prisma.taskEmbedding.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  },

  /**
   * Update the precomputed similar tasks for an embedding
   * @param {string} taskId
   * @param {string[]} similarTaskIds
   * @param {Object|null} scores
   * @returns {Promise<Object>}
   */
  updateSimilarTasks(taskId, similarTaskIds, scores) {
    return prisma.taskEmbedding.update({
      where: { taskId },
      data: {
        similarTaskIds,
        similarityScores: scores ?? undefined,
      },
    });
  },

  /**
   * Upsert (create or update) a TaskEmbedding
   * @param {string} userId
   * @param {string} taskId
   * @param {Object} data - fields to upsert
   * @returns {Promise<Object>}
   */
  upsertEmbedding(userId, taskId, data) {
    return prisma.taskEmbedding.upsert({
      where: { taskId },
      create: { userId, taskId, ...data },
      update: data,
    });
  },

  /**
   * Delete a TaskEmbedding by task ID
   * @param {string} taskId
   * @returns {Promise<Object>}
   */
  delete(taskId) {
    return prisma.taskEmbedding.deleteMany({
      where: { taskId },
    });
  },
};
