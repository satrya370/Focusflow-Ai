/**
 * Tokenize: lowercase, split on non-word characters, filter empties.
 * @param {string} text
 * @returns {string[]}
 */
export function tokenize(text) {
  return text.toLowerCase().split(/\W+/).filter(Boolean);
}

/**
 * Compute per-document term frequencies and corpus-level document counts.
 * @param {string[]} corpus
 * @returns {{ termFreqs: Map<number,Map<string,number>>, docCounts: Map<string,number>, avgDocLength: number, docCount: number }}
 */
export function computeTermFrequencies(corpus) {
  const termFreqs = new Map();
  const docCounts = new Map();
  let totalLength = 0;

  for (let i = 0; i < corpus.length; i++) {
    const tokens = tokenize(corpus[i]);
    totalLength += tokens.length;
    const freq = new Map();
    for (const t of tokens) freq.set(t, (freq.get(t) || 0) + 1);
    for (const t of freq.keys()) docCounts.set(t, (docCounts.get(t) || 0) + 1);
    termFreqs.set(i, freq);
  }

  return {
    termFreqs,
    docCounts,
    avgDocLength: corpus.length ? totalLength / corpus.length : 0,
    docCount: corpus.length,
  };
}

const K1 = 1.5;
const B = 0.75;

/**
 * BM25 score for a single document against a query.
 * @param {string} query
 * @param {number} docIndex
 * @param {{ termFreqs, docCounts, avgDocLength, docCount }} corpus
 * @returns {number}
 */
export function score(query, docIndex, corpus) {
  const { termFreqs, docCounts, avgDocLength, docCount } = corpus;
  const tf = termFreqs.get(docIndex);
  if (!tf) return 0;

  const docLen = [...tf.values()].reduce((a, b) => a + b, 0);

  return tokenize(query).reduce((total, term) => {
    const df = docCounts.get(term) || 0;
    if (df === 0) return total;
    const idf = Math.log((docCount - df + 0.5) / (df + 0.5) + 1);
    const termFreq = tf.get(term) || 0;
    const numerator = termFreq * (K1 + 1);
    const denominator = termFreq + K1 * (1 - B + B * (docLen / avgDocLength));
    return total + idf * (numerator / denominator);
  }, 0);
}

/**
 * Search a corpus with BM25, returns results sorted by score descending.
 * @param {string} query
 * @param {string[]} corpus
 * @returns {{ index: number, score: number }[]}
 */
export function search(query, corpus) {
  if (!corpus.length) return [];
  const stats = computeTermFrequencies(corpus);
  return corpus
    .map((_, i) => ({ index: i, score: score(query, i, stats) }))
    .sort((a, b) => b.score - a.score);
}
