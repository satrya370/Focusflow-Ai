import React from "react";
import { Link } from "react-router-dom";
import { PageWrapper, Card, Badge, LoadingSpinner, EmptyState, Button } from "../components/ui/index.jsx";
import { smartDateLabel } from "../lib/utils.js";
import { useInsights } from "../hooks/useInsights.js";
import DailyInsightCard from "../features/insights/components/DailyInsightCard.jsx";
import WeeklyInsightCard from "../features/insights/components/WeeklyInsightCard.jsx";
import { Lightbulb, TrendingUp, Calendar } from "lucide-react";

/**
 * Insights page — View AI-generated insights
 */
export default function Insights() {
  const { insights, loading, error, reload, regenerate } = useInsights({ limit: 10 });

  if (loading) {
    return (
      <PageWrapper title="Wawasan" description="AI-powered productivity insights">
        <div className="flex items-center justify-center py-20">
          <LoadingSpinner size="lg" />
        </div>
      </PageWrapper>
    );
  }

  if (error) {
    return (
      <PageWrapper title="Wawasan" description="AI-powered productivity insights">
        <Card className="border-l-4 border-l-red-500">
          <p className="text-red-600 dark:text-red-400">{error}</p>
          <Button variant="secondary" onClick={reload} className="mt-3">
            Coba Lagi
          </Button>
        </Card>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper
      title="Wawasan"
      description="AI-powered insight tentang produktivitasmu"
    >
      {insights.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="Belum ada wawasan"
          description="Wawasan akan muncul setelah kamu menggunakan FocusFlow AI selama beberapa hari. AI akan menganalisis pola fokusmu dan memberikan saran personal."
          action={
            <div className="flex flex-col gap-4 max-w-md">
              <Card className="text-left">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Wawasan dihasilkan setiap malam pukul 21:00 secara otomatis. Kamu juga bisa mendapatkan weekly summary setiap hari Senin.
                </p>
              </Card>
              <Button variant="primary" onClick={regenerate}>
                Buat Wawasan Sekarang
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Daily Insights */}
          {insights.filter((i) => i.type === "daily").length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                <Lightbulb className="w-5 h-5 text-yellow-500" />
                Wawasan Harian
              </h2>
              {insights
                .filter((i) => i.type === "daily")
                .map((insight) => (
                  <DailyInsightCard key={insight.id} insight={insight} />
                ))}
            </div>
          )}

          {/* Weekly Insights */}
          {insights.filter((i) => i.type === "weekly").length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-purple-500" />
                Ringkasan Mingguan
              </h2>
              {insights
                .filter((i) => i.type === "weekly")
                .map((insight) => (
                  <WeeklyInsightCard key={insight.id} insight={insight} />
                ))}
            </div>
          )}
        </div>
      )}

      {/* Coming Soon Notice */}
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-800 border-0">
        <div className="flex items-start gap-3">
          <Calendar className="w-6 h-6 text-blue-600 dark:text-blue-400 mt-0.5" />
          <div>
            <h3 className="font-medium text-gray-900 dark:text-white">
              Bagaimana Wawasan Dihasilkan?
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Setiap malam pukul 21:00, sistem akan menganalisis semua aktivitasmu — tugas yang diselesaikan, sesi fokus yang selesai, entri jurnal, dan pattern yang teridentifikasi — untuk menghasilkan insight personal yang actionable.{ " " }
              <Link to="/insights/patterns" className="text-blue-600 hover:underline dark:text-blue-400">
                Lihat Pola Perilaku →
              </Link>
            </p>
          </div>
        </div>
      </Card>
    </PageWrapper>
  );
}