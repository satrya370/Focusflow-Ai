/**
 * SimilarSubtaskGrouper — Group subtask performance logs by position or cluster label.
 *
 * Provides:
 *  - groupByCluster()     → group by pre-computed cluster label (embedding + AI)
 *  - groupByPosition()   → group by position field
 *  - groupByBM25()       → group by BM25 keyword similarity (no embeddings required)
 *  - groupBySimilarity() → group by hybrid BM25 + vector search
 *
 * Cluster labels are computed externally by SubtaskClusterClassifier and attached
 * as `.clusterLabel` on each log object before grouping.
 */

import { search as bm25Search } from "../modules/ai/memory/bm25.js";
import { hybridSearch } from "../modules/ai/memory/vectorStore.js";

// ─── Cluster-based Grouping ──────────────────────────────────────────────────

/**
 * Group subtask objects by their `clusterLabel` property.
 * Items without a clusterLabel land in the "other" group.
 *
 * @param {Array<{ clusterLabel?: string, [key: string]: any }>} items
 * @returns {Record<string, Array>}
 */
export function groupByCluster(items) {
  if (!Array.isArray(items) || items.length === 0) return {};

  const groups = {};
  for (const item of items) {
    const key = item.clusterLabel || "other";
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  }
  return groups;
}

// ─── Position-based Grouping ─────────────────────────────────────────────────

/**
 * Group subtask objects by their `position` field.
 *
 * @param {Array<{ position: number, [key: string]: any }>} items
 * @returns {Record<string, Array>}  keys are "position-0", "position-1", …
 */
export function groupByPosition(items) {
  if (!Array.isArray(items) || items.length === 0) return {};

  const groups = {};
  for (const item of items) {
    const pos = item.position ?? 0;
    const key = `position-${pos}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  }
  return groups;
}

// ─── BM25 Similarity-based Grouping ──────────────────────────────────────────

/**
 * Group subtasks purely by BM25 keyword similarity (no embeddings required).
 *
 * @param {Array<{ title: string, description?: string, [key: string]: any }>} items
 * @returns {Array<Array>}  array of groups, each group is an array of items
 */
export function groupByBM25(items) {
  if (!Array.isArray(items) || items.length < 2) {
    return items ? [items] : [];
  }

  const corpus = items.map((s) =>
    [s.title, s.description || ""].filter(Boolean).join(" ")
  );
  const results = bm25Search("", corpus);
  const assigned = new Set();
  const groups = [];

  const sorted = [...results].sort((a, b) => b.score - a.score);

  for (const { index } of sorted) {
    if (assigned.has(index)) continue;
    assigned.add(index);

    const group = [items[index]];
    const queryText = items[index].title;

    const others = bm25Search(queryText, corpus);
    for (const { index: idx } of others) {
      if (assigned.has(idx) || others.find((r) => r.index === idx)?.score === 0) continue;
      assigned.add(idx);
      group.push(items[idx]);
    }

    groups.push(group);
  }

  for (let i = 0; i < items.length; i++) {
    if (!assigned.has(i)) groups.push([items[i]]);
  }

  return groups;
}

// ─── Hybrid Similarity Grouping ──────────────────────────────────────────────

/**
 * Group subtasks using hybridSearch pipeline (BM25 + L2-normalised embeddings).
 * Falls back to BM25-only if embeddings are not available.
 *
 * @param {string} userId
 * @param {number[]} queryEmbedding — L2-normalised query vector
 * @param {Array<{ id?: string, subtaskId?: string, title: string, description?: string, normalisedEmbedding?: number[], [key: string]: any }>} items
 * @param {{ topK?: number, similarityThreshold?: number }} [options]
 * @returns {Array<Array>}  array of groups
 */
export function groupBySimilarity(userId, queryEmbedding, items, options = {}) {
  const { topK = 5, similarityThreshold = 0.3 } = options;

  if (!Array.isArray(items) || items.length < 2) {
    return items ? [items] : [];
  }

  const hasEmbeddings = items.some((s) => Array.isArray(s.normalisedEmbedding));
  if (!hasEmbeddings) {
    return groupByBM25(items);
  }

  const userTaskEmbeddings = items.map((s) => ({
    taskId: s.id || s.subtaskId || String(Math.random()),
    title: s.title,
    description: s.description || "",
    normalisedEmbedding: s.normalisedEmbedding || null,
  }));

  const assigned = new Set();
  const groups = [];

  for (let i = 0; i < items.length; i++) {
    if (assigned.has(i)) continue;

    const result = hybridSearch(userId, queryEmbedding, userTaskEmbeddings, items[i].title, {
      topK,
    });

    const aboveThreshold = result.filter((r) => r.score >= similarityThreshold);
    const groupIndices = [
      i,
      ...aboveThreshold.map((r) =>
        userTaskEmbeddings.findIndex((t) => t.taskId === r.taskId)
      ),
    ];

    const uniqueIndices = [...new Set(groupIndices)].filter((idx) => idx >= 0);
    for (const idx of uniqueIndices) assigned.add(idx);

    groups.push(uniqueIndices.map((idx) => items[idx]));
  }

  for (let i = 0; i < items.length; i++) {
    if (!assigned.has(i)) groups.push([items[i]]);
  }

  return groups;
}

// ─── Public Service ──────────────────────────────────────────────────────────

export const SimilarSubtaskGrouper = {
  groupByCluster,
  groupByPosition,
  groupByBM25,
  groupBySimilarity,
};
