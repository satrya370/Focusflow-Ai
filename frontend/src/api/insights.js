import api from "../lib/api.js";

/**
 * Fetch recent insights (daily + weekly merged)
 */
export async function fetchInsights({ limit = 10 } = {}) {
  const res = await api.get(`/insights?limit=${limit}`);
  return res.data.data;
}

/**
 * Manually trigger daily insight generation
 */
export async function triggerDailyInsight() {
  const res = await api.post("/insights/daily");
  return res.data.data;
}

/**
 * Get AI review for a journal entry
 */
export async function fetchJournalInsight(journalId) {
  const res = await api.get(`/insights/journal/${journalId}`);
  return res.data.data;
}