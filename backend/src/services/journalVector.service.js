/**
 * JournalVectorService — Embed journal content + find similar past journals (RAG).
 *
 * Provides:
 *  - indexJournal(userId, journal)  → embed + store (fire-and-forget, non-blocking)
 *  - findSimilarJournals(userId, content, topK) → { journals, method }
 */

import { generateEmbedding, normalizeL2, computeHash } from "../modules/ai/memory/embeddings.js";
import { score, computeTermFrequencies, tokenize } from "../modules/ai/memory/bm25.js";
import { JournalEmbeddingRepository } from "../repositories/journalEmbedding.repository.js";
import { JournalRepository } from "../repositories/journal.repository.js";
import { logger } from "../core/helpers.js";

const RAG_TOP_K = 5;
const RAG_RETENTION_DAYS = 60;
const BM25_CANDIDATE_LIMIT = 30;

function cosine(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

function normalizeScores(items, field = "score") {
  if (!items.length) return;
  const vals = items.map((i) => i[field]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min;
  if (range === 0) {
    for (const item of items) item[field] = 0.5;
    return;
  }
  for (const item of items) item[field] = (item[field] - min) / range;
}

// ─── Index (embed + store) ─────────────────────────────────────────────────

export async function indexJournal(userId, journal) {
  try {
    const inputText = journal.content || "";
    if (!inputText.trim()) return;

    const hash = computeHash(inputText);
    const cached = await JournalEmbeddingRepository.findByHash(userId, hash);
    if (cached) return;

    const result = await generateEmbedding(inputText);
    if (!result) return;

    const normalized = normalizeL2(result.embedding);

    await JournalEmbeddingRepository.upsertEmbedding(userId, journal.id, {
      inputHash: hash,
      inputText,
      embedding: result.embedding,
      normalizedEmbedding: normalized,
      dimension: result.dimension,
      modelName: result.model,
    });

    logger.info(`[JournalVector] Indexed journal ${journal.id}`);
  } catch (err) {
    logger.error(`[JournalVector] Index failed for journal ${journal.id}: ${err.message}`);
  }
}

// ─── RAG Search (BM25 + cosine similarity) ──────────────────────────────────

export async function findSimilarJournals(userId, content, topK = RAG_TOP_K) {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - RAG_RETENTION_DAYS);

    const allJournals = await JournalRepository.findByDateRange(
      userId,
      cutoffDate,
      new Date()
    );

    if (!allJournals || allJournals.length <= 1) {
      return { journals: [], method: "none" };
    }

    const embeddings = await JournalEmbeddingRepository.findAllByUserId(userId);
    const embedMap = new Map();
    for (const e of embeddings) {
      embedMap.set(e.journalId, e);
    }

    // BM25 candidate retrieval
    const corpus = allJournals.map((j) => j.content || "");
    const stats = computeTermFrequencies(corpus);

    const bm25Results = [];
    for (let i = 0; i < corpus.length; i++) {
      bm25Results.push({ index: i, score: score(content, i, stats) });
    }

    bm25Results.sort((a, b) => b.score - a.score);
    const topBm25 = bm25Results.slice(0, BM25_CANDIDATE_LIMIT);

    // Vector rerank
    const queryEmb = await generateEmbedding(content);
    if (!queryEmb) {
      // BM25-only fallback
      return {
        journals: topBm25.slice(0, topK).map((r) => allJournals[r.index]),
        method: "bm25_only",
      };
    }

    const queryVec = normalizeL2(queryEmb.embedding);

    const candidates = topBm25.map((bm) => {
      const journal = allJournals[bm.index];
      const emb = embedMap.get(journal.id);
      const vecScore = emb?.normalizedEmbedding
        ? cosine(queryVec, emb.normalizedEmbedding)
        : 0;
      return { journal, bm25Score: bm.score, vecScore };
    });

    normalizeScores(candidates, "bm25Score");
    normalizeScores(candidates, "vecScore");

    for (const c of candidates) {
      c.hybridScore = 0.4 * c.bm25Score + 0.6 * c.vecScore;
    }

    candidates.sort((a, b) => b.hybridScore - a.hybridScore);

    return {
      journals: candidates.slice(0, topK).map((c) => c.journal),
      method: "hybrid",
    };
  } catch (err) {
    logger.error(`[JournalVector] RAG search failed: ${err.message}`);
    return { journals: [], method: "none" };
  }
}

export const JournalVectorService = {
  indexJournal,
  findSimilarJournals,
};
