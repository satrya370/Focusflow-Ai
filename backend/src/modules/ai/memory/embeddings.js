import crypto from "crypto";
import axios from "axios";
import { config } from "../../../config/index.js";

/**
 * Generate an embedding vector for the given text using KoboILM's OpenAI-compatible API.
 * @param {string} text - The text to embed
 * @returns {Promise<{ embedding: number[], model: string, dimension: number }>}
 */
export async function generateEmbedding(text) {
  const { koboillmBaseUrl, koboillmApiKey, model, dimensions } = config.embeddings;

  const response = await axios.post(
    `${koboillmBaseUrl}/embeddings`,
    { model, input: text },
    {
      headers: {
        Authorization: `Bearer ${koboillmApiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 30000,
    }
  );

  const embedding = response.data.data[0].embedding;
  return { embedding, model, dimension: dimensions };
}

/**
 * L2-normalize a vector: each element divided by sqrt(sum of squares).
 * Returns the vector unchanged if its magnitude is zero.
 * @param {number[]} vector
 * @returns {number[]}
 */
export function normalizeL2(vector) {
  const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  if (magnitude === 0) return vector;
  return vector.map((v) => v / magnitude);
}

/**
 * Compute SHA-256 hash of normalized text (lowercase, trim, collapse spaces).
 * @param {string} text
 * @returns {string}
 */
export function computeHash(text) {
  const normalized = text.toLowerCase().trim().replace(/\s+/g, " ");
  return crypto.createHash("sha256").update(normalized).digest("hex");
}
