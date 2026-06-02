import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { PageWrapper, Card, Button, Badge } from "../components/ui/index.jsx";
import { formatTimerDisplay } from "../lib/utils.js";
import { useTimerStore } from "../lib/store.js";
import { useTimerEngine } from "../features/timer/hooks/useTimerEngine.js";
import { Play, Pause, Square, Clock, Coffee } from "lucide-react";
import {
  startTimerSession,
  getActiveSession,
  completeTimerSession,
  cancelTimerSession,
  updateTimerSession,
  markTimerAlarmElapsed,
} from "../api/timer.js";

const POMODORO_PRESETS = [
  { label: "15 menit", minutes: 15 },
  { label: "25 menit", minutes: 25 },
  { label: "45 menit", minutes: 45 },
  { label: "60 menit", minutes: 60 },
];

export default function FocusTimer() {
  const [searchParams] = useSearchParams();
  const [selectedMinutes, setSelectedMinutes] = useState(25);
  const [sessionHistory, setSessionHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const {
    isRunning,
    isPaused,
    remainingSeconds,
    totalSeconds,
    sessionId,
    timerSource,
    startTimer,
    pauseTimer,
    resumeTimer,
    stopTimer,
    getProgress,
    getElapsedMinutes,
    soundEnabled,
    notificationEnabled,
  } = useTimerStore();

  // Only manage timer if this page owns it
  const ownsTimer = timerSource === "focus";
  const displayTimer = ownsTimer && totalSeconds > 0;

  const { isComplete } = useTimerEngine({
    onComplete: handleAlarmFired,
  });

  // Session recovery on mount — only resume if focus page owns the timer
  useEffect(() => {
    async function recoverSession() {
      try {
        const response = await getActiveSession();
        // Only recover if this session belongs to the focus page
        if (response?.data?.hasActiveSession && response.data.session?.sessionType !== "work") {
          return; // Skip non-work sessions
        }
        if (response?.data?.hasActiveSession && response.data.session?.timerSource === "workflow") {
          return; // Skip sessions from workflow page
        }
        if (response?.data?.hasActiveSession) {
          const session = response.data.session;
          const elapsed = Math.floor(
            (Date.now() - new Date(session.startedAt).getTime()) / 60000
          );
          const remaining = Math.max(0, session.plannedMinutes - elapsed);

          const shouldResume = window.confirm(
            `Anda memiliki sesi aktif (${session.plannedMinutes} menit). Lanjutkan?`
          );

          if (shouldResume) {
            if (remaining > 0) {
              startTimer({
                minutes: remaining,
                sessionId: session.id,
                taskId: session.taskId,
                subtaskId: session.subtaskId,
                templateId: session.templateId,
                sessionType: session.sessionType,
                source: "focus",
              });
              showToast("Sesi dilanjutkan", "success");
            } else {
              await completeTimerSession(session.id, {
                actualMinutes: session.plannedMinutes,
              });
              showToast("Sesi sebelumnya sudah selesai", "info");
            }
          } else {
            await cancelTimerSession(session.id, {
              note: "user_declined_resume",
            });
          }
        }
      } catch (error) {
        console.error("[FocusTimer] Failed to recover session:", error);
      }
    }

    recoverSession();
  }, []);

  // Browser close handler (Bug #2)
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isRunning && sessionId) {
        e.preventDefault();
        e.returnValue = "Timer sedang berjalan. Yakin ingin keluar?";
      }
    };

    const handleVisibilityChange = async () => {
      if (document.hidden && isRunning && sessionId) {
        try {
          const elapsed = getElapsedMinutes();
          await updateTimerSession(sessionId, {
            actualMinutes: elapsed,
            note: "Browser hidden mid-session",
          });
        } catch (error) {
          console.error("[FocusTimer] Failed to save progress:", error);
        }
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isRunning, sessionId, getElapsedMinutes]);

  // Bug #1: Fixed state sync — backend first, then state
  const handleStartSession = async () => {
    setLoading(true);
    try {
      const response = await startTimerSession({
        plannedMinutes: selectedMinutes,
        taskId: searchParams.get("taskId") || undefined,
        subtaskId: searchParams.get("subtaskId") || undefined,
        sessionType: "work",
      });

      if (response?.data?.id) {
        startTimer({
          minutes: selectedMinutes,
          sessionId: response.data.id,
          taskId: searchParams.get("taskId") || null,
          subtaskId: searchParams.get("subtaskId") || null,
          templateId: response.data.templateId || null,
          sessionType: "work",
          source: "focus",
        });
        showToast("Timer dimulai!", "success");
      } else if (response?.data?.hasActiveSession) {
        showToast("Sesi aktif sudah ada. Selesaikan dulu.", "info");
      } else {
        throw new Error("Invalid response from server");
      }
    } catch (error) {
      const errorMsg =
        error.response?.data?.error || error.message || "Gagal memulai timer";
      showToast(errorMsg, "error");
      stopTimer();
    } finally {
      setLoading(false);
    }
  };

  // Called when timer hits 0: mark alarm elapsed on backend, timer keeps going negative
  async function handleAlarmFired() {
    try {
      if (sessionId) {
        await markTimerAlarmElapsed(sessionId, {
          alarmFiredAt: new Date().toISOString(),
        });
      }
      if (soundEnabled) {
        try {
          const audio = new Audio("/sounds/complete.mp3");
          audio.play().catch(() => {});
        } catch (e) {}
      }
    } catch (error) {
      console.error("[FocusTimer] Failed to mark alarm elapsed:", error);
    }
  }

  // Called when user clicks "Selesai": complete the session with actual delay
  async function handleCompleteStop() {
    try {
      const actualMinutes = getElapsedMinutes();

      if (sessionId) {
        const response = await completeTimerSession(sessionId, {
          actualMinutes,
        });
        const completedSession = response?.data?.data;

        setSessionHistory((prev) => [
          {
            id: sessionId,
            plannedMinutes: plannedMinutes,
            actualMinutes,
            status: "completed",
            startedAt: new Date().toISOString(),
            isOverfocus: completedSession?.isOverfocus || false,
          },
          ...prev,
        ]);
      }

      if (notificationEnabled && "Notification" in window) {
        try {
          new Notification("Sesi Selesai!", {
            body: `Kamu fokus selama ${getElapsedMinutes()} menit. Istirahat sebentar?`,
            tag: "timer-complete",
          });
        } catch (e) {}
      }

      stopTimer();
      showToast("Sesi selesai!", "success");
    } catch (error) {
      console.error("[FocusTimer] Failed to complete session:", error);
      showToast("Gagal menyelesaikan sesi, timer tetap dihentikan", "error");
      stopTimer();
    }
  }

  const handleCancelSession = async () => {
    try {
      const actualMinutes = getElapsedMinutes();

      if (sessionId) {
        await cancelTimerSession(sessionId, { actualMinutes });
      }

      setSessionHistory((prev) => [
        {
          id: sessionId,
          plannedMinutes: selectedMinutes,
          actualMinutes,
          status: "cancelled",
          startedAt: new Date().toISOString(),
        },
        ...prev,
      ]);

      stopTimer();
      showToast("Timer dibatalkan", "info");
    } catch (error) {
      console.error("[FocusTimer] Failed to cancel session:", error);
      stopTimer();
    }
  };

  const progress = getProgress();

  return (
    <PageWrapper
      title="Timer Fokus"
      description="Tetap fokus dan produktif dengan teknik Pomodoro."
    >
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-white text-sm ${
            toast.type === "error"
              ? "bg-red-600"
              : toast.type === "success"
              ? "bg-green-600"
              : "bg-blue-600"
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card className="text-center">
            <div className="relative py-12">
              <div className="relative w-64 h-64 mx-auto">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="128"
                    cy="128"
                    r="120"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    className="text-gray-200 dark:text-gray-700"
                  />
                  <circle
                    cx="128"
                    cy="128"
                    r="120"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    strokeLinecap="round"
                    className="text-blue-600 transition-all duration-1000"
                    style={{
                      strokeDasharray: `${2 * Math.PI * 120}`,
                      strokeDashoffset: displayTimer ? `${2 * Math.PI * 120 * (1 - progress / 100)}` : 0,
                    }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-5xl font-bold text-gray-900 dark:text-white font-mono">
                    {formatTimerDisplay(displayTimer ? remainingSeconds : selectedMinutes * 60)}
                  </span>
                  <span className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                    {isRunning
                      ? "Sedang Berjalan"
                      : isPaused
                      ? "Dijeda"
                      : "Siap Memulai"}
                  </span>
                </div>
              </div>
            </div>

            {!displayTimer && (
              <div className="flex justify-center gap-2 mb-6">
                {POMODORO_PRESETS.map((preset) => (
                  <button
                    key={preset.minutes}
                    onClick={() => setSelectedMinutes(preset.minutes)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      selectedMinutes === preset.minutes
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex justify-center gap-3">
              {!displayTimer ? (
                <Button onClick={handleStartSession} loading={loading} size="lg">
                  <Play className="w-5 h-5 mr-2" />
                  Mulai Fokus
                </Button>
              ) : (
                <>
                  {isRunning ? (
                    <Button variant="secondary" onClick={pauseTimer} size="lg">
                      <Pause className="w-5 h-5 mr-2" />
                      Jeda
                    </Button>
                  ) : (
                    <Button variant="primary" onClick={resumeTimer} size="lg">
                      <Play className="w-5 h-5 mr-2" />
                      Lanjutkan
                    </Button>
                  )}
                  <Button variant="success" onClick={handleCompleteStop} size="lg">
                    <Square className="w-5 h-5 mr-2" />
                    Selesai
                  </Button>
                  <Button variant="ghost" onClick={handleCancelSession} size="lg">
                    Batal
                  </Button>
                </>
              )}
            </div>
          </Card>
        </div>

        <div>
          <Card title="Riwayat Sesi">
            {sessionHistory.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Belum ada sesi fokus.
              </p>
            ) : (
              <div className="space-y-3">
                {sessionHistory.slice(0, 5).map((session) => (
                  <div
                    key={session.id}
                    className="p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {session.status === "completed" ? (
                          <Clock className="w-4 h-4 text-green-500" />
                        ) : (
                          <Coffee className="w-4 h-4 text-gray-400" />
                        )}
                        <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                          {session.actualMinutes || session.plannedMinutes} menit
                        </span>
                      </div>
                      <Badge
                        variant={
                          session.status === "completed"
                            ? session.isOverfocus
                              ? "orange"
                              : "green"
                            : "gray"
                        }
                      >
                        {session.status === "completed"
                          ? session.isOverfocus
                            ? "Overfocus"
                            : "Selesai"
                          : "Dibatalkan"}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Direncanakan: {session.plannedMinutes} menit
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Tips Fokus">
            <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
              <li className="flex items-start gap-2">
                <span className="text-blue-500">•</span>
                Kerja fokus selama timer berjalan, tanpa multitasking
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-500">•</span>
                Istirahat 5 menit setelah setiap sesi
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-500">•</span>
                Jika overfocus terdeteksi, pertimbangkan waktu yang lebih pendek
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </PageWrapper>
  );
}
