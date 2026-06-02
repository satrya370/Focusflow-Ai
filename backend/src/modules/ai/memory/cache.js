/** Module-scoped L1 in-memory cache with TTL-based expiration */
export const L1_CACHE = new Map();

/**
 * Get a value from L1 cache if it exists and hasn't expired.
 * @param {string} key
 * @returns {*|null}
 */
export function getL1(key) {
  const entry = L1_CACHE.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    L1_CACHE.delete(key);
    return null;
  }
  return entry.data;
}

/**
 * Set a value in L1 cache with optional TTL.
 * @param {string} key
 * @param {*} data
 * @param {number} [ttlMs=300000] - Time-to-live in milliseconds (default 5 minutes)
 */
export function setL1(key, data, ttlMs = 300000) {
  L1_CACHE.set(key, { data, expiresAt: Date.now() + ttlMs });
}

/** Clear all entries from the L1 cache */
export function clearL1() {
  L1_CACHE.clear();
}
