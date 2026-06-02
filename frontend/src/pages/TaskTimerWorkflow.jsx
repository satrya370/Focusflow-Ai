import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { PageWrapper, Card, Button, LoadingSpinner } from "../components/ui/index.jsx";
import { formatTimerDisplay } from "../lib/utils.js";
import { useTimerStore } from "../lib/store.js";
import { useTimerEngine } from "../features/timer/hooks/useTimerEngine.js";
import { useTimerSound } from "../features/timer/hooks/useTimerSound.js";
import { useBrowserNotification } from "../features/timer/hooks/useBrowserNotification.js";
import { SubtaskTimerList } from "../features/tasks/components/SubtaskTimerList.jsx";
import { SubtaskBreakPrompt } from "../features/tasks/components/SubtaskBreakPrompt.jsx";
import { SubtaskRatingModal } from "../features/tasks/components/SubtaskRatingModal.jsx";
import { Play, Pause, Square, ArrowLeft, Plus } from "lucide-react";
import {
  getWorkflowStatus,
  startTaskTimerWorkflow,
  completeWorkflowSession,
  startNextSubtask,
  skipSubtask,
} from "../api/taskTimer.js";
import api from "../lib/api.js";
import {
  startTimerSession,
  markTimerAlarmElapsed,
  completeTimerSession,
  cancelTimerSession,
} from "../api/timer.js";
import { rateSubtask } from "../api/subtasks.js";

const DEFAULT_BREAK_MINUTES = 5;

export default function TaskTimerWorkflow() {
  const { taskId } = useParams();
  const navigate = useNavigate();

  const [task, setTask] = useState(null);
  const [subtasks, setSubtasks] = useState([]);
  const [currentSubtask, setCurrentSubtask] = useState(null);
  const [progress, setProgress] = useState({ total: 0, completed: 0, skipped: 0, percentage: 0 });
  const [showBreakPrompt, setShowBreakPrompt] = useState(false);
  const [nextSubtask, setNextSubtask] = useState(null);
  const [completedInfo, setCompletedInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [isBreak, setIsBreak] = useState(false);
  const [timerConfig, setTimerConfig] = useState(null);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [currentBreakMinutes, setCurrentBreakMinutes] = useState(0);
  const [responseDelaySeconds, setResponseDelaySeconds] = useState(0);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [pendingSubtaskForRating, setPendingSubtaskForRating] = useState(null);
  const [showAddSubtask, setShowAddSubtask] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [creatingSubtask, setCreatingSubtask] = useState(false);

  const { playSound } = useTimerSound();
  const { sendNotification } = useBrowserNotification();

  const showMessage = (message, type = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const {
    isRunning,
    isPaused,
    remainingSeconds,
    totalSeconds,
    sessionId,
    alarmFiredAt,
    isExpired,
    timerSource,
    startTimer,
    pauseTimer,
    resumeTimer,
    stopTimer,
    getProgress,
    getElapsedMinutes,
    getDelayMinutes,
  } = useTimerStore();

  // Only manage timer if this workflow owns it
  const ownsTimer = timerSource === "workflow";
  const displayTimer = ownsTimer && totalSeconds > 0;

  useTimerEngine({
    onComplete: handleTimerElapsed,
  });

  useEffect(() => {
    loadWorkflowStatus();
  }, [taskId]);

  // Redirect if task is deleted
  useEffect(() => {
    if (!task && !loading) {
      showMessage("Task sudah dihapus", "error");
      navigate("/tasks");
    }
  }, [task, loading, navigate]);

  useEffect(() => {
    if (!awaitingConfirmation) return;
    const intervalId = setInterval(() => {
      setResponseDelaySeconds((seconds) => seconds + 1);
    }, 1000);
    return () => clearInterval(intervalId);
  }, [awaitingConfirmation]);

  async function loadWorkflowStatus() {
    try {
      const res = await getWorkflowStatus(taskId);
      if (res?.data) {
        setTask(res.data.task);
        setSubtasks(res.data.task?.subtasks || []);
        setCurrentSubtask(res.data.currentSubtask);
        setProgress(res.data.progress);
      }
    } catch (error) {
      console.error("[Workflow] Failed to load:", error);
      showMessage("Gagal memuat workflow", "error");
    } finally {
      setLoading(false);
    }
  }

  const handleCreateSubtask = async (e) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim()) return;
    try {
      setCreatingSubtask(true);
      await api.post(`/tasks/${taskId}/subtasks`, { title: newSubtaskTitle.trim() });
      setNewSubtaskTitle("");
      setShowAddSubtask(false);
      await loadWorkflowStatus();
    } catch (err) {
      console.error("[Workflow] Failed to create subtask:", err);
      showMessage("Gagal membuat sub-tugas", "error");
    } finally {
      setCreatingSubtask(false);
    }
  };

  function startWorkTimer({ session, subtask, progress: newProgress, timerConfig: config }) {
    startTimer({
      minutes: session.plannedMinutes,
      sessionId: session.id,
      taskId,
      subtaskId: subtask.id,
      templateId: session.templateId || null,
      sessionType: "work",
      source: "workflow",
    });
    setCurrentSubtask(subtask);
    setProgress(newProgress);
    setTimerConfig(config || null);
    setIsBreak(false);
  }

  async function handleStartWorkflow() {
    setLoading(true);
    try {
      const res = await startTaskTimerWorkflow(taskId);
      if (res?.data?.hasActiveSession) {
        showMessage("Masih ada sesi timer aktif. Selesaikan dulu sebelum mulai workflow.", "info");
        return;
      }
      if (res?.data?.allComplete) {
        showMessage("Semua subtask sudah selesai!", "info");
        await loadWorkflowStatus();
        return;
      }
      startWorkTimer(res.data);
      showMessage(`Timer dimulai: ${res.data.subtask.title}`, "success");
    } catch (error) {
      console.error("[Workflow] Failed to start:", error);
      showMessage("Gagal memulai workflow", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleTimerElapsed() {
    const shouldSound = timerConfig?.soundEnabled ?? true;
    const shouldNotify = timerConfig?.notificationEnabled ?? true;
    if (shouldSound) playSound(isBreak ? "warning" : "complete");
    if (shouldNotify) {
      sendNotification(isBreak ? "Break selesai" : "Interval fokus selesai", {
        body: "Tekan selesai untuk mencatat sesi dan lanjutkan workflow.",
        tag: "task-timer-alarm",
      });
    }

    if (sessionId && !sessionId.startsWith("break-")) {
      await markTimerAlarmElapsed(sessionId, { alarmFiredAt: new Date().toISOString() });
    }

    setAwaitingConfirmation(true);
    setResponseDelaySeconds(0);
    showMessage("Timer berbunyi. Waktu respons mulai dicatat.", "info");
  }

  // Wrapper to handle work complete after rating
  const handleWorkComplete = async () => {
    let actualMinutes;
    let res;
    try {
      actualMinutes = getElapsedMinutes();
      res = await completeWorkflowSession(sessionId, { actualMinutes });
} catch (error) {
      // Close modal regardless — don't leave user stuck
      setShowRatingModal(false);
      setPendingSubtaskForRating(null);
      setAwaitingConfirmation(false);
      setResponseDelaySeconds(0);
      stopTimer(); // Reset timer state so user can try again
      const msg = error?.response?.data?.error || error?.message || "Gagal menyelesaikan sesi";
      showMessage(msg, "error");
    }

    if (!res?.data) return;

    try {
      const { allSubtasksComplete, nextSubtask: next, progress: newProgress, timerConfig: config } = res.data;
      setProgress(newProgress);
      setTimerConfig(config || null);
      await loadWorkflowStatus();

      if (allSubtasksComplete) {
        stopTimer();
        setIsBreak(false);
        showMessage("Semua subtask selesai!", "success");
        return;
      }

      const breakMins = config?.shortBreakMinutes ?? 0;
      setCurrentBreakMinutes(breakMins);

      if (breakMins === 0) {
        setAwaitingConfirmation(false);
        setResponseDelaySeconds(0);
        setNextSubtask(next);
        handleStartNext();
        return;
      }

      setCompletedInfo({
        actualMinutes,
        plannedMinutes: currentSubtask?.plannedMinutes || config?.plannedMinutes || 25,
      });
      setAwaitingConfirmation(false);
      setResponseDelaySeconds(0);
      setNextSubtask(next);
      setShowBreakPrompt(true);
      stopTimer();
    } catch (innerError) {
      console.error("[Workflow] Failed after session complete:", innerError);
      const msg = innerError?.response?.data?.error || innerError?.message || "Gagal memuat status";
      showMessage(msg, "error");
    }
  };

  const handleRatingSubmit = async (rating) => {
    // Submit rating
    if (pendingSubtaskForRating?.id) {
      try {
        await rateSubtask(pendingSubtaskForRating.id, rating, taskId);
      } catch (error) {
        // Rating is non-critical — log and continue
        console.error("[Workflow] Rating failed:", error);
      }
    }

    // Always complete the session regardless of rating result
    await handleWorkComplete();
  };

  async function handleStartBreak() {
    const breakMinutes = currentBreakMinutes || DEFAULT_BREAK_MINUTES;
    setShowBreakPrompt(false);
    setAwaitingConfirmation(false);
    setResponseDelaySeconds(0);
    setIsBreak(true);

    try {
      const res = await startTimerSession({
        templateId: timerConfig?.templateId || undefined,
        taskId,
        plannedMinutes: breakMinutes,
        sessionType: "short_break",
      });
      const breakSession = res?.data?.hasActiveSession ? null : res?.data;

      startTimer({
        minutes: breakSession?.plannedMinutes || breakMinutes,
        sessionId: breakSession?.id || `break-${Date.now()}`,
        taskId,
        templateId: breakSession?.templateId || timerConfig?.templateId || null,
        sessionType: "short_break",
        source: "workflow",
      });
      showMessage(`Istirahat dimulai — ${breakMinutes} menit`, "info");
    } catch (error) {
      startTimer({
        minutes: breakMinutes,
        sessionId: `break-${Date.now()}`,
        taskId,
        templateId: timerConfig?.templateId || null,
        sessionType: "short_break",
        source: "workflow",
      });
      showMessage(`Istirahat dimulai — ${breakMinutes} menit`, "info");
    }
  }

  async function handleBreakComplete() {
    if (sessionId && !sessionId.startsWith("break-")) {
      await completeTimerSession(sessionId, { actualMinutes: getElapsedMinutes() });
    }
    setAwaitingConfirmation(false);
    setResponseDelaySeconds(0);
    stopTimer();
    setShowBreakPrompt(true);
  }

  async function handleStartNext() {
    setShowBreakPrompt(false);
    setLoading(true);
    try {
      const res = await startNextSubtask(taskId);
      if (res?.data?.hasActiveSession) {
        showMessage("Masih ada sesi timer aktif. Selesaikan dulu sebelum lanjut.", "info");
        return;
      }
      if (res?.data?.allComplete) {
        showMessage("Semua subtask sudah selesai!", "info");
        await loadWorkflowStatus();
        return;
      }
      startWorkTimer(res.data);
      showMessage(`Lanjut ke: ${res.data.subtask.title}`, "success");
    } catch (error) {
      console.error("[Workflow] Failed to start next:", error);
      showMessage("Gagal memulai subtask berikutnya", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleSkip(subtaskId) {
    if (!window.confirm("Yakin ingin skip subtask ini?")) return;
    stopTimer();
    try {
      const res = await skipSubtask(taskId, subtaskId);
      if (res?.data?.hasActiveSession) {
        showMessage("Masih ada sesi timer aktif. Selesaikan dulu sebelum lanjut.", "info");
        return;
      }
      if (res?.data?.allComplete) {
        showMessage("Semua subtask sudah selesai!", "info");
        await loadWorkflowStatus();
        return;
      }
      startWorkTimer(res.data);
      showMessage(`Subtask di-skip, lanjut ke: ${res.data.subtask.title}`, "info");
    } catch (error) {
      console.error("[Workflow] Failed to skip:", error);
      showMessage("Gagal skip subtask", "error");
    }
  }

  async function handleFinish() {
    setShowBreakPrompt(false);
    if (isBreak && sessionId && !sessionId.startsWith("break-")) {
      await cancelTimerSession(sessionId, { actualMinutes: getElapsedMinutes() });
    }
    setAwaitingConfirmation(false);
    setResponseDelaySeconds(0);
    stopTimer();
    setIsBreak(false);
    loadWorkflowStatus();
    showMessage("Workflow selesai", "info");
  }

  const timerProgress = getProgress();
  const allComplete = progress.total > 0 && progress.completed === progress.total;
  const isActive = displayTimer;
  const isNegative = ownsTimer && remainingSeconds < 0;
  const delayMinutes = getDelayMinutes();

  // Color coding: green (normal) → orange (1-15min over) → red (15+ min over)
  const getTimerColor = () => {
    if (!ownsTimer) return "text-gray-400";
    if (isExpired) return "text-red-600";
    if (delayMinutes > 15) return "text-red-500";
    if (delayMinutes > 5) return "text-orange-500";
    if (isNegative) return "text-orange-500";
    return isBreak ? "text-green-500" : "text-blue-600";
  };

  const getStatusLabel = () => {
    if (!ownsTimer) return "Timer tidak aktif";
    if (isExpired) return "Sesi Kadaluarsa";
    if (awaitingConfirmation) return `Respons ${formatTimerDisplay(responseDelaySeconds)}`;
    if (isBreak) return "Istirahat";
    if (isNegative) return `Lewat ${formatTimerDisplay(Math.abs(remainingSeconds))}`;
    return currentSubtask?.title || "Fokus";
  };

  if (!task && !loading) {
    return (
      <PageWrapper>
        <LoadingSpinner size="lg" />
      </PageWrapper>
    );
  }

  return (
    <PageWrapper
      title={task?.title || "Task Timer Workflow"}
      description={isBreak ? "Waktu istirahat" : `${progress.completed}/${progress.total} subtask selesai`}
      actions={
          <Button variant="ghost" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4 mr-1" />
            Kembali
          </Button>
      }
    >
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-white text-sm ${
            toast.type === "error" ? "bg-red-600" : toast.type === "success" ? "bg-green-600" : "bg-blue-600"
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card className="text-center">
            {!displayTimer && !allComplete ? (
              <div className="py-12 space-y-6">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  {progress.completed > 0 ? "Lanjutkan Workflow" : "Siap Mulai?"}
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                  {progress.completed > 0
                    ? `${progress.completed} dari ${progress.total} subtask selesai. Lanjutkan ke subtask berikutnya.`
                    : "Klik tombol di bawah untuk memulai timer subtask pertama"}
                </p>
                <Button onClick={handleStartWorkflow} loading={loading} size="lg" disabled={allComplete}>
                  <Play className="w-5 h-5 mr-2" />
                  {allComplete ? "Semua Selesai" : "Mulai Workflow"}
                </Button>
              </div>
            ) : allComplete ? (
              <div className="py-12 space-y-4">
                <div className="text-5xl">{"\uD83C\uDF89"}</div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Semua Subtask Selesai!
                </h2>
                <p className="text-gray-500">
                  {progress.completed}/{progress.total} subtask berhasil diselesaikan
                </p>
                <Link to={`/tasks/${taskId}`}>
                  <Button variant="outline">Kembali ke Task</Button>
                </Link>
              </div>
            ) : (
              <div className="flex flex-col items-center py-8 space-y-8">
                <div className="relative w-64 h-64 mx-auto">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="128" cy="128" r="120" stroke="currentColor" strokeWidth="8" fill="none" className="text-gray-200 dark:text-gray-700" />
                    <circle
                      cx="128" cy="128" r="120" stroke="currentColor" strokeWidth="8" fill="none" strokeLinecap="round"
                      className={getTimerColor()}
                      style={{ strokeDasharray: `${2 * Math.PI * 120}`, strokeDashoffset: `${2 * Math.PI * 120 * (1 - timerProgress / 100)}` }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className={`text-5xl font-bold font-mono ${isExpired ? "text-red-600" : isNegative ? "text-orange-500" : "text-gray-900 dark:text-white"}`}>
                      {isExpired ? "EXPIRED" : formatTimerDisplay(remainingSeconds)}
                    </span>
                    <span className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                      {getStatusLabel()}
                    </span>
                  </div>
                </div>

                <div className="flex justify-center gap-3">
                  {isRunning ? (
                    <Button variant="secondary" onClick={pauseTimer} size="lg">
                      <Pause className="w-5 h-5 mr-2" />Jeda
                    </Button>
                  ) : (
                    <Button variant="primary" onClick={resumeTimer} size="lg" disabled={isExpired}>
                      <Play className="w-5 h-5 mr-2" />Lanjutkan
                    </Button>
                  )}
                  {!isBreak && (
                    <Button
                      variant="success"
                      onClick={async () => {
                        setPendingSubtaskForRating(currentSubtask);
                        setShowRatingModal(true);
                      }}
                      size="lg"
                    >
                      <Square className="w-5 h-5 mr-2" />
                      {awaitingConfirmation ? "Konfirmasi Selesai" : "Selesai"}
                    </Button>
                  )}
                  <Button variant="ghost" onClick={handleFinish} size="lg">Batal</Button>
                </div>
              </div>
            )}
          </Card>
        </div>

        <div>
          <Card title="Sub-tugas">
            {showAddSubtask && (
              <form onSubmit={handleCreateSubtask} className="flex gap-2 mb-3">
                <input
                  type="text"
                  placeholder="Judul sub-tugas baru..."
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
                <Button type="submit" variant="primary" size="sm" loading={creatingSubtask}>
                  Simpan
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => { setShowAddSubtask(false); setNewSubtaskTitle(""); }}>
                  Batal
                </Button>
              </form>
            )}
            {!showAddSubtask && (
              <button
                onClick={() => setShowAddSubtask(true)}
                className="w-full mb-3 flex items-center justify-center gap-1.5 py-1.5 text-sm text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Sub-tugas
              </button>
            )}
            <SubtaskTimerList
              subtasks={subtasks}
              currentSubtaskId={currentSubtask?.id}
              onSkip={handleSkip}
            />
          </Card>
        </div>
      </div>

      <SubtaskBreakPrompt
        isOpen={showBreakPrompt}
        onClose={() => setShowBreakPrompt(false)}
        completedSubtask={currentSubtask}
        nextSubtask={nextSubtask}
        actualMinutes={completedInfo?.actualMinutes || getElapsedMinutes()}
        plannedMinutes={completedInfo?.plannedMinutes}
        breakMinutes={currentBreakMinutes}
        onStartBreak={handleStartBreak}
        onStartNext={handleStartNext}
        onFinish={handleFinish}
      />

      <SubtaskRatingModal
        isOpen={showRatingModal}
        onClose={() => {
          setShowRatingModal(false);
          setPendingSubtaskForRating(null);
        }}
        subtask={pendingSubtaskForRating}
        onRate={handleRatingSubmit}
      />
    </PageWrapper>
  );
}
