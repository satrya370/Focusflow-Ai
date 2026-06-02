/**
 * SubtaskClusterClassifier — Embed subtask titles → cluster by cosine similarity → AI label.
 *
 * Pipeline:
 *   1. Hash each unique title (SHA-256, dedup)
 *   2. Check SubtaskKeywordTag cache → return cached labels instantly
 *   3. Embed uncached titles via koboillm (batch of 20)
 *   4. Greedy threshold clustering (cosine >= 0.75 → same cluster)
 *   5. AI labels each cluster via generateJSON
 *   6. Persist title→label mapping to SubtaskKeywordTag cache
 *
 * State is strictly single-assignment: each title gets exactly one label, no duplicates,
 * no stale overwrites. The cache is the source of truth after first classification.
 */

import crypto from "crypto";
import prisma from "../db/index.js";
import { generateJSON } from "../modules/ai/index.js";
import { generateEmbedding, normalizeL2 } from "../modules/ai/memory/embeddings.js";
import {
  buildClusterLabelPrompt,
  clusterLabelOutputSchema,
} from "../modules/ai/prompts/clusterLabel.js";
import { logger } from "../core/helpers.js";

const THRESHOLD = 0.75;
const BATCH_SIZE = 20;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const hashTitle = (title) =>
  crypto.createHash("sha256").update(title.toLowerCase().trim()).digest("hex").slice(0, 64);

function cosine(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

function recomputeCentroid(cluster) {
  const dim = cluster.centroid.length;
  const sum = new Array(dim).fill(0);
  for (const emb of cluster.embeddings) {
    for (let i = 0; i < dim; i++) sum[i] += emb[i];
  }
  for (let i = 0; i < dim; i++) sum[i] /= cluster.embeddings.length;
  cluster.centroid = normalizeL2(sum);
}

function dedup(titles) {
  return [...new Set(titles.filter((t) => t && typeof t === "string"))];
}

// ─── Embed batching ──────────────────────────────────────────────────────────

async function embedBatch(titles) {
  const results = [];
  for (const title of titles) {
    try {
      const { embedding } = await generateEmbedding(title);
      results.push({
        hash: hashTitle(title),
        title,
        embedding: normalizeL2(embedding),
      });
    } catch (err) {
      logger.error(`[ClusterClassifier] Embed failed for "${title}": ${err.message}`);
      results.push({ hash: hashTitle(title), title, embedding: null });
    }
  }
  return results;
}

// ─── Clustering ──────────────────────────────────────────────────────────────

function clusterItems(embedded) {
  const clusters = [];

  for (const item of embedded) {
    if (!item.embedding) continue;

    let best = null;
    let bestSim = 0;

    for (const c of clusters) {
      const sim = cosine(item.embedding, c.centroid);
      if (sim > bestSim) {
        bestSim = sim;
        best = c;
      }
    }

    if (best && bestSim >= THRESHOLD) {
      best.titles.push({ hash: item.hash, title: item.title });
      best.embeddings.push(item.embedding);
      recomputeCentroid(best);
    } else {
      clusters.push({
        id: clusters.length,
        centroid: item.embedding,
        titles: [{ hash: item.hash, title: item.title }],
        embeddings: [item.embedding],
      });
    }
  }

  return clusters;
}

// ─── AI Labeling ─────────────────────────────────────────────────────────────

async function labelClusters(clusters) {
  const result = {};

  if (clusters.length === 0) return result;

  try {
    const prompt = buildClusterLabelPrompt(
      clusters.map((c) => ({ id: c.id, titles: c.titles.map((t) => t.title) }))
    );
    const aiResult = await generateJSON(prompt, clusterLabelOutputSchema, {
      temperature: 0.3,
      max_tokens: 1024,
    });

    if (aiResult && aiResult.clusters) {
      const labelMap = new Map(aiResult.clusters.map((c) => [c.clusterId, c.label]));
      for (const cluster of clusters) {
        const label = labelMap.get(cluster.id) || firstWord(cluster);
        for (const { title } of cluster.titles) {
          result[title] = label;
        }
      }
      return result;
    }
  } catch (err) {
    logger.error(`[ClusterClassifier] AI labeling failed: ${err.message}`);
  }

  // Fallback: first word of first title
  for (const cluster of clusters) {
    const label = firstWord(cluster);
    for (const { title } of cluster.titles) {
      result[title] = label;
    }
  }

  return result;
}

function firstWord(cluster) {
  const t = cluster.titles[0]?.title || "other";
  const w = t.split(/\s+/);
  return w.length > 2 ? w.slice(0, 2).join(" ").toLowerCase() : t.toLowerCase().slice(0, 30);
}

// ─── Main classify ───────────────────────────────────────────────────────────

/**
 * Classify subtask titles into cluster labels.
 *
 * @param {string[]} titles — raw subtask titles (duplicates auto-deduplicated)
 * @returns {Promise<Record<string, string>>} title → clusterLabel
 */
export async function classify(titles) {
  if (!titles || titles.length === 0) return {};

  const unique = dedup(titles);
  const hashToTitle = new Map();
  for (const title of unique) {
    hashToTitle.set(hashTitle(title), title);
  }

  // Step 1: Cache hit
  const cached = await prisma.subtaskKeywordTag.findMany({
    where: { titleHash: { in: [...hashToTitle.keys()] } },
    select: { title: true, keyword: true },
  });

  const result = {};
  for (const row of cached) {
    result[row.title] = row.keyword;
  }

  const uncachedTitles = unique.filter((t) => !(t in result));
  if (uncachedTitles.length === 0) return result;

  // Step 2: Batch embed
  logger.info(`[ClusterClassifier] Embedding ${uncachedTitles.length} uncached titles`);

  const embedded = [];
  for (let i = 0; i < uncachedTitles.length; i += BATCH_SIZE) {
    const batchResults = await embedBatch(uncachedTitles.slice(i, i + BATCH_SIZE));
    embedded.push(...batchResults);
  }

  const embeddable = embedded.filter((e) => e.embedding !== null);
  const failed = embedded.filter((e) => e.embedding === null);

  // Step 3: Cluster
  const clusters = clusterItems(embeddable);

  // Step 4: AI label
  const aiLabels = await labelClusters(clusters);
  for (const [title, label] of Object.entries(aiLabels)) {
    result[title] = label;
  }

  // Step 5: Fallback for failed embeds
  for (const item of failed) {
    result[item.title] = "other";
  }

  // Paranoia: any title still not classified
  for (const title of uncachedTitles) {
    if (!result[title]) result[title] = "other";
  }

  // Step 6: Persist cache
  try {
    const newEntries = uncachedTitles
      .filter((t) => result[t])
      .map((title) => ({
        titleHash: hashTitle(title),
        title,
        keyword: result[title],
      }));

    if (newEntries.length > 0) {
      await Promise.all(
        newEntries.map((entry) =>
          prisma.subtaskKeywordTag.upsert({
            where: { titleHash: entry.titleHash },
            create: entry,
            update: { keyword: entry.keyword, classifiedAt: new Date() },
          })
        )
      );
    }
  } catch (err) {
    logger.error(`[ClusterClassifier] Cache persist failed: ${err.message}`);
  }

  return result;
}

/**
 * Classify a single title.
 * @param {string} title
 * @returns {Promise<string>}
 */
export async function classifyOne(title) {
  if (!title) return "other";
  const map = await classify([title]);
  return map[title] || "other";
}

export const SubtaskClusterClassifier = {
  classify,
  classifyOne,
};
