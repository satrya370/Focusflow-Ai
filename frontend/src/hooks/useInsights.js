import { useState, useEffect, useCallback } from "react";
import { fetchInsights, triggerDailyInsight } from "../api/insights.js";

export function useInsights({ limit = 10 } = {}) {
  const [insights, setInsights] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchInsights({ limit });

      // Normalize: daily[] and weekly[] are separate arrays — flatten with type tag
      const dailyItems = (data.daily || []).map((item) => ({ ...item, type: "daily" }));
      const weeklyItems = (data.weekly || []).map((item) => ({ ...item, type: "weekly" }));
      const all = [...dailyItems, ...weeklyItems].sort(
        (a, b) => new Date(b.generatedAt || b.date) - new Date(a.generatedAt || a.date)
      );
      setInsights(all);
    } catch (err) {
      setError(err.message || "Gagal memuat wawasan");
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    load();
  }, [load]);

  const regenerate = useCallback(async () => {
    try {
      setLoading(true);
      await triggerDailyInsight();
      await load();
    } catch (err) {
      setError(err.message || "Gagal membuat wawasan");
      setLoading(false);
    }
  }, [load]);

  return { insights, loading, error, reload: load, regenerate };
}
