import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { PageWrapper, Card, Badge, LoadingSpinner, Alert } from "../components/ui/index.jsx";
import { formatDate, timeAgo, smartDateLabel } from "../lib/utils.js";
import api from "../lib/api.js";
import { CheckSquare, Timer, BookOpen, Lightbulb, TrendingUp } from "lucide-react";
import { useReflexiveQuestions } from "../hooks/useReflexiveQuestions.js";
import ReflexiveQuestionCard from "../features/insights/components/ReflexiveQuestionCard.jsx";

/**
 * Dashboard page — Today's overview
 */
export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [recentTasks, setRecentTasks] = useState([]);
  const [error, setError] = useState(null);
  const { questions } = useReflexiveQuestions();

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      // Fetch health first to verify connection
      const healthRes = await api.get("/health");
      console.log("[Dashboard] API connected:", healthRes.data);

      // TODO: Fetch actual dashboard data when endpoints are ready
      // const [tasksRes, sessionsRes, journalsRes] = await Promise.all([
      //   api.get("/tasks?limit=5"),
      //   api.get("/focus-sessions?limit=5"),
      //   api.get("/journals?limit=3"),
      // ]);
      // setRecentTasks(tasksRes.data.data);
      // setStats(computeStats(tasksRes.data, sessionsRes.data, journalsRes.data));

      setStats({
        tasksToday: 3,
        focusMinutesToday: 72,
        journalsThisWeek: 2,
        activeTasks: 1,
      });
    } catch (err) {
      setError("Tidak dapat terhubung ke server. Pastikan backend sedang berjalan.");
      console.error("[Dashboard] Error:", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <PageWrapper>
        <div className="flex items-center justify-center py-20">
          <LoadingSpinner size="lg" />
        </div>
      </PageWrapper>
    );
  }

  if (error) {
    return (
      <PageWrapper title="Dashboard">
        <Alert variant="error">{error}</Alert>
        <Card className="mt-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Pastikan server backend sedang berjalan di port 3000.
          </p>
        </Card>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper
      title="Dashboard"
      description={`Halo! Ini ringkasan aktivitasmu hari ini.`}
    >
      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
              <CheckSquare className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats?.tasksToday || 0}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Tugas Hari Ini
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
              <Timer className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats?.focusMinutesToday || 0}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Menit Fokus
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
              <BookOpen className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats?.journalsThisWeek || 0}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Jurnal Minggu Ini
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 dark:bg-orange-900/30 rounded-lg">
              <TrendingUp className="w-5 h-5 text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats?.activeTasks || 0}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Tugas Aktif
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Reflexive Question */}
      {questions.length > 0 && (
        <ReflexiveQuestionCard question={questions[0]} />
      )}

      {/* Quick Actions */}
      <Card title="Aksi Cepat">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Link
            to="/tasks"
            className="flex flex-col items-center gap-2 p-4 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          >
            <CheckSquare className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Lihat Tugas
            </span>
          </Link>
          <Link
            to="/focus"
            className="flex flex-col items-center gap-2 p-4 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          >
            <Timer className="w-6 h-6 text-green-600 dark:text-green-400" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Mulai Fokus
            </span>
          </Link>
          <Link
            to="/journal"
            className="flex flex-col items-center gap-2 p-4 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          >
            <BookOpen className="w-6 h-6 text-purple-600 dark:text-purple-400" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Tulis Jurnal
            </span>
          </Link>
          <Link
            to="/insights"
            className="flex flex-col items-center gap-2 p-4 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          >
            <Lightbulb className="w-6 h-6 text-orange-600 dark:text-orange-400" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Lihat Wawasan
            </span>
          </Link>
        </div>
      </Card>

      {/* Today's Tasks */}
      <Card
        title="Tugas Hari Ini"
        actions={
          <Link to="/tasks" className="text-sm text-blue-600 hover:underline cursor-pointer">
            Lihat Semua
          </Link>
        }
      >
        <p className="text-gray-500 dark:text-gray-400 text-sm">
          Belum ada tugas hari ini.{" "}
          <Link to="/tasks" className="text-blue-600 hover:underline cursor-pointer">
            Buat tugas baru
          </Link>
        </p>
      </Card>

      {/* Recent Activity */}
      <Card title="Aktivitas Terakhir">
        <div className="space-y-3">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Aktivitas akan muncul di sini setelah kamu mulai menggunakan FocusFlow AI.
          </p>
        </div>
      </Card>
    </PageWrapper>
  );
}