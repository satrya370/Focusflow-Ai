import { score, computeTermFrequencies, tokenize } from "./bm25.js";

/**
 * Cosine similarity via dot product. Assumes both vectors are L2-normalized.
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number}
 */
function cosineSim(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
  }
  return dot;
}

/**
 * Min-max normalize an array of scores in place.
 * @param {Array<{ score: number }>} items
 * @param {string} [field="score"]
 * @returns {number} The range (max - min), or 0 if no range
 */
function normalizeScores(items, field = "score") {
  if (!items.length) return 0;
  const vals = items.map((i) => i[field]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min;
  if (range === 0) {
    // All equal: set to 1 so they don't disappear, or 0.5 as neutral
    for (const item of items) item[field] = 0.5;
  } else {
    for (const item of items) item[field] = (item[field] - min) / range;
  }
  return range;
}

/**
 * Hybrid retrieval: BM25 keyword search + vector cosine similarity.
 *
 * @param {string} _userId - The user's ID (reserved for future scoping)
 * @param {number[]} queryEmbedding - L2-normalized query embedding vector
 * @param {Array<{ taskId: string, title: string, description: string, normalizedEmbedding: number[] }>} userTaskEmbeddings
 * @param {string} queryText - The raw query text for BM25
 * @param {{ topK?: number }} [options] - Retrieval options
 * @returns {Array<{ taskId: string, score: number, bm25Score: number, vectorScore: number, method: 'hybrid'|'bm25_only' }>}
 */
export function hybridSearch(
  _userId,
  queryEmbedding,
  userTaskEmbeddings,
  queryText,
  options = {}
) {
  const { topK = 3 } = options;
  if (!userTaskEmbeddings.length) return [];

  // Build BM25 corpus from titles + descriptions
  const corpus = userTaskEmbeddings.map(
    (t) => `${t.title} ${t.description}`
  );
  const stats = computeTermFrequencies(corpus);

  // BM25 scoring for all candidates
  const bm25Results = [];
  for (let i = 0; i < corpus.length; i++) {
    bm25Results.push({
      index: i,
      score: score(queryText, i, stats),
    });
  }

  // Sort by BM25, take top 20 for vector reranking
  bm25Results.sort((a, b) => b.score - a.score);
  const topBm25 = bm25Results.slice(0, 20);

  // Compute vector cosine similarity on top BM25 candidates
  const candidates = topBm25.map((bm) => {
    const task = userTaskEmbeddings[bm.index];
    const vecScore = task.normalizedEmbedding
      ? cosineSim(queryEmbedding, task.normalizedEmbedding)
      : 0;
    return { ...bm, vecScore, task };
  });

  const bm25Scores = candidates.map((c) => ({ score: c.score }));
  const vecScores = candidates.map((c) => ({ score: c.vecScore }));
  normalizeScores(bm25Scores);
  normalizeScores(vecScores);

  // Apply normalized scores back
  for (let i = 0; i < candidates.length; i++) {
    candidates[i].bm25Norm = bm25Scores[i].score;
    candidates[i].vecNorm = vecScores[i].score;
  }

  // Hybrid score: 0.4 BM25 + 0.6 vector
  for (const c of candidates) {
    c.hybridScore = 0.4 * c.bm25Norm + 0.6 * c.vecNorm;
  }

  // Sort by hybrid score, return top K
  candidates.sort((a, b) => b.hybridScore - a.hybridScore);

  return candidates.slice(0, topK).map((c) => ({
    taskId: c.task.taskId,
    score: parseFloat(c.hybridScore.toFixed(4)),
    bm25Score: parseFloat(c.bm25Norm.toFixed(4)),
    vectorScore: parseFloat(c.vecNorm.toFixed(4)),
    method: c.task.normalizedEmbedding ? "hybrid" : "bm25_only",
  }));
}
