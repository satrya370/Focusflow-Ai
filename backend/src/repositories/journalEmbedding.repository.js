import prisma from "../db/index.js";

export const JournalEmbeddingRepository = {
  findByHash(userId, inputHash) {
    return prisma.journalEmbedding.findFirst({
      where: { userId, inputHash },
    });
  },

  findByJournalId(journalId) {
    return prisma.journalEmbedding.findUnique({
      where: { journalId },
    });
  },

  findAllByUserId(userId) {
    return prisma.journalEmbedding.findMany({
      where: { userId },
      select: { journalId: true, inputText: true, normalizedEmbedding: true },
    });
  },

  upsertEmbedding(userId, journalId, data) {
    return prisma.journalEmbedding.upsert({
      where: { journalId },
      create: {
        userId,
        journalId,
        inputHash: data.inputHash,
        inputText: data.inputText,
        embedding: data.embedding,
        normalizedEmbedding: data.normalizedEmbedding,
        dimension: data.dimension,
        modelName: data.modelName,
      },
      update: {
        inputHash: data.inputHash,
        inputText: data.inputText,
        embedding: data.embedding,
        normalizedEmbedding: data.normalizedEmbedding,
        dimension: data.dimension,
        modelName: data.modelName,
      },
    });
  },
};
