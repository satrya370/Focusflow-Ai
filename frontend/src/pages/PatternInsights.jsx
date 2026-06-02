import React, { useState, useEffect } from "react";
import {
  PageWrapper,
  Card,
  LoadingSpinner,
  EmptyState,
  Select,
  Alert,
} from "../components/ui/index.jsx";
import { PatternSummary } from "../features/insights/components/PatternSummary.jsx";
import { SubtaskPatternCard } from "../features/insights/components/SubtaskPatternCard.jsx";
import { fetchAllPatterns } from "../api/patterns.js";
import { BarChart3, AlertCircle } from "lucide-react";

/**
 * PatternInsights page — displays behavior patterns and avoidance detection
 */
export default function PatternInsights() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [windowDays, setWindowDays] = useState(7);
  const [patternData, setPatternData] = useState(null);

  useEffect(() => {
    fetchPatterns();
  }, [windowDays]);

  const fetchPatterns = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchAllPatterns(windowDays);
      setPatternData(data);
    } catch (err) {
      console.error("[PatternInsights] Error:", err);
      setError(err.message || "Gagal memuat data pola");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <PageWrapper title="Pola Perilaku" description="Analisis pola fokus dan produktivitas">
        <div className="flex items-center justify-center py-20">
          <LoadingSpinner size="lg" />
        </div>
      </PageWrapper>
    );
  }

  if (error) {
    return (
      <PageWrapper title="Pola Perilaku">
        <Alert variant="error" className="flex items-start gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Gagal memuat data pola</p>
            <p className="text-sm mt-1">{error}</p>
          </div>
        </Alert>
        <Card className="mt-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Pastikan backend API sedang berjalan dan endpoint pattern sudah tersedia.
          </p>
        </Card>
      </PageWrapper>
    );
  }

  const { subtaskSummary, avoidance, energy } = patternData || {};
  const hasData =
    subtaskSummary?.groups?.length > 0 ||
    avoidance?.patterns?.length > 0 ||
    energy?.peakHours?.length > 0;

  if (!hasData) {
    return (
      <PageWrapper
        title="Pola Perilaku"
        description="Analisis pola fokus dan produktivitas"
        actions={
          <Select
            value={windowDays}
            onChange={(e) => setWindowDays(Number(e.target.value))}
            options={[
              { value: 7, label: "7 Hari" },
              { value: 30, label: "30 Hari" },    ]}
          />
        }
      >
        <EmptyState
          icon={BarChart3}
          title="Belum ada pola terdeteksi"
          description="Pola perilaku akan muncul setelah kamu menyelesaikan beberapa subtask dan memberikan rating. Sistem akan menganalisis pola fokusmu secara otomatis."
          action={
            <Card className="text-left max-w-md">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                💡 <strong>Tips:</strong> Selesaikan minimal 10 subtask dengan rating untuk
                melihat pola pertama. Sistem akan mengelompokkan subtask berdasarkan
                kesamaan dan menampilkan insight tentang mana yang paling mudah dan mana
                yang sering tertunda.
              </p>
            </Card>
          }
        />
      </PageWrapper>
    );
  }

  // Extract best and worst groups
  const sortedGroups = [...(subtaskSummary?.groups || [])].sort(
    (a, b) => b.avgRating - a.avgRating
  );
  const bestGroup = sortedGroups[0] || null;
  const worstGroup = sortedGroups[sortedGroups.length - 1] || null;

  // Map energy data to peak hours format
  const peakHours = (energy?.peakHours || []).map((slot) => ({
    label: slot.hourRange,
    score: Math.round(slot.productivityScore),
  }));

  // Merge avoidance data into groups
  const groupsWithAvoidance = (subtaskSummary?.groups || []).map((group) => {
    const avoidanceData = (avoidance?.patterns || []).find(
      (a) => a.groupLabel === group.groupLabel
    );
    return {
      ...group,
      hasAvoidance: avoidanceData ? avoidanceData.avoidanceCount > 0 : false,
      avoidanceCount: avoidanceData?.avoidanceCount || 0,
    };
  });

  // Determine tier for each group
  const groupsWithTier = groupsWithAvoidance.map((group, idx) => {
    if (group.groupLabel === bestGroup?.groupLabel) return { ...group, tier: "best" };
    if (group.groupLabel === worstGroup?.groupLabel) return { ...group, tier: "worst" };
    if (group.trend === "up") return { ...group, tier: "improving" };
    if (group.trend === "down") return { ...group, tier: "declining" };
    return { ...group, tier: "neutral" };
  });

  return (
    <PageWrapper
      title="Pola Perilaku"
      description="Analisis pola fokus dan produktivitas berdasarkan data historis"
      actions={
        <Select
          value={windowDays}
          onChange={(e) => setWindowDays(Number(e.target.value))}
          options={[
            { value: 7, label: "7 Hari" },
            { value: 30, label: "30 Hari" },
          ]}
        />
      }
    >
      {/* Pattern Summary */}
      <PatternSummary
        bestGroup={bestGroup}
        worstGroup={worstGroup}
        peakHours={peakHours}
        windowDays={windowDays}
      />

      {/* Avoidance Highlights */}
      {avoidance?.patterns?.some((p) => p.avoidanceCount > 0) && (
        <Card className="border-l-4 border-l-orange-500">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-orange-600 dark:text-orange-400 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                ⚠️ Pola Penghindaran Terdeteksi
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                Beberapa jenis subtask sering tertunda atau dilewati. Ini bisa jadi tanda
                task friction — pertimbangkan untuk memecah subtask ini menjadi langkah
                yang lebih kecil.           </p>
              <ul className="space-y-1">
                {avoidance.patterns
                  .filter((p) => p.avoidanceCount > 0)
                  .map((p, i) => (
                    <li
                      key={i}
                      className="text-sm text-orange-700 dark:text-orange-300 flex items-center gap-2"
                    >
                      <span className="font-medium">"{p.groupLabel}"</span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        — {p.avoidanceCount}× dihindari
                      </span>
                    </li>
                  ))}           </ul>
            </div>
          </div>
        </Card>
      )}

      {/* All Pattern Cards */}
      {groupsWithTier.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
            Semua Pola Subtask
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {groupsWithTier.map((group, idx) => (
              <SubtaskPatternCard
                key={idx}
                groupLabel={group.groupLabel}
                avgRating={group.avgRating}
                avgDelayMinutes={group.avgDelayMinutes}
                completionRate={group.completionRate}
                totalCount={group.totalCount}
                trend={group.trend}
                tier={group.tier}
                hasAvoidance={group.hasAvoidance}
                avoidanceCount={group.avoidanceCount}
                exampleTitles={group.exampleTitles || []}
              />
            ))}
          </div>
        </div>
      )}

      {/* Info Card */}
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-800 border-0">
        <div className="flex items-start gap-3">
          <BarChart3 className="w-6 h-6 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
          <div>
            <h3 className="font-medium text-gray-900 dark:text-white">
              Bagaimana Pola Dianalisis?
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Sistem mengelompokkan subtask berdasarkan kesamaan semantik (menggunakan AI
              embeddings), lalu menghitung rata-rata rating, delay, dan completion rate
              untuk setiap grup. Pola penghindaran terdeteksi ketika subtask sering
              tertunda lebih dari 2× waktu yang direncanakan atau dilewati berulang kali.
            </p>
          </div>
        </div>
      </Card>
    </PageWrapper>
  );
}
