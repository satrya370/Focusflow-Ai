import React from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { PageWrapper, Card, Button, Badge, LoadingSpinner } from "../components/ui/index.jsx";
import { getStatusLabel } from "../lib/utils.js";
import { useTimerStore } from "../lib/store.js";
import api from "../lib/api.js";
import { TimerPlanEditor } from "../features/timer/components/TimerPlanEditor.jsx";
import { getTaskTimerPlan, saveTaskTimerPlan, getSubtaskTimerPlan, saveSubtaskTimerPlan } from "../api/timerPlan.js";
import { deleteTask } from "../api/tasks.js";
import { ArrowLeft, CheckSquare, Clock, Plus, Settings, Timer, Trash2 } from "lucide-react";

const STATUS_COLORS = {
  pending: "gray",
  in_progress: "blue",
  done: "green",
  skipped: "yellow",
  failed: "red",
  stuck: "orange",
};

/**
 * TaskDetail page — View and manage a single task
 */
export default function TaskDetail() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [task, setTask] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = React.useState("");
  const [creatingSubtask, setCreatingSubtask] = React.useState(false);
  const [breakingDown, setBreakingDown] = React.useState(false);
  const [timerPlanModal, setTimerPlanModal] = React.useState(null);
  const [activeTimerPlan, setActiveTimerPlan] = React.useState(null);
  const [selectedSubtaskIds, setSelectedSubtaskIds] = React.useState(new Set());
  const [deletingSubtask, setDeletingSubtask] = React.useState(false);

  // Read active session from Zustand store (not API)
  const { taskId: activeTaskId, stopTimer } = useTimerStore();
  const hasActiveSession = activeTaskId === taskId;

  const loadTask = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get(`/tasks/${taskId}`);
      setTask(res.data.data);
    } catch (err) {
      setError("Gagal memuat tugas");
      setTask(null);
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  React.useEffect(() => {
    loadTask();
  }, [loadTask]);

  const handleCreateSubtask = async (event) => {
    event.preventDefault();
    if (!newSubtaskTitle.trim()) return;

    try {
      setCreatingSubtask(true);
      await api.post(`/tasks/${taskId}/subtasks`, { title: newSubtaskTitle.trim() });
      setNewSubtaskTitle("");
      await loadTask();
    } catch (err) {
      setError("Gagal membuat sub-tugas");
    } finally {
      setCreatingSubtask(false);
    }
  };

  const handleBreakdown = async () => {
    try {
      setBreakingDown(true);
      setError(null);
      await api.post(`/tasks/${taskId}/breakdown`);
      await loadTask();
    } catch (err) {
      setError("Gagal memecah tugas dengan AI");
    } finally {
      setBreakingDown(false);
    }
  };

  const handleDeleteSubtask = async (subtaskId) => {
    if (!window.confirm("Yakin ingin menghapus sub-tugas ini?")) return;
    setDeletingSubtask(true);
    try {
      await api.delete(`/tasks/${taskId}/subtasks/${subtaskId}`);
      setSelectedSubtaskIds((prev) => {
        const next = new Set(prev);
        next.delete(subtaskId);
        return next;
      });
      await loadTask();
    } catch (err) {
      setError("Gagal menghapus sub-tugas");
    } finally {
      setDeletingSubtask(false);
    }
  };

  const handleBulkDeleteSubtasks = async () => {
    if (selectedSubtaskIds.size === 0) return;
    if (!window.confirm(`Yakin ingin menghapus ${selectedSubtaskIds.size} sub-tugas?`)) return;
    setDeletingSubtask(true);
    try {
      await Promise.all(
        Array.from(selectedSubtaskIds).map((id) =>
          api.delete(`/tasks/${taskId}/subtasks/${id}`)
        )
      );
      setSelectedSubtaskIds(new Set());
      await loadTask();
    } catch (err) {
      setError("Gagal menghapus sub-tugas");
    } finally {
      setDeletingSubtask(false);
    }
  };

  const toggleSubtaskSelect = (subtaskId) => {
    setSelectedSubtaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(subtaskId)) {
        next.delete(subtaskId);
      } else {
        next.add(subtaskId);
      }
      return next;
    });
  };

  const handleDeleteTask = async () => {
    const confirmMsg = activeTaskId === taskId
      ? "Task ini memiliki timer aktif. Timer akan dihentikan. Yakin ingin menghapus? Semua sub-tugas juga akan dihapus."
      : "Yakin ingin menghapus tugas ini? Semua sub-tugas juga akan dihapus.";
    if (!window.confirm(confirmMsg)) return;
    try {
      const hadActiveTimer = activeTaskId === taskId;
      await deleteTask(taskId);
      if (hadActiveTimer) {
        stopTimer();
      }
      navigate("/tasks");
      if (hadActiveTimer) {
        alert("Timer dihentikan karena task dihapus");
      }
    } catch (err) {
      setError("Gagal menghapus tugas");
    }
  };

  const openTaskTimerPlan = async () => {
    const res = await getTaskTimerPlan(taskId);
    setActiveTimerPlan(res.data);
    setTimerPlanModal({ type: "task" });
  };

  const openSubtaskTimerPlan = async (subtask) => {
    const res = await getSubtaskTimerPlan(taskId, subtask.id);
    setActiveTimerPlan(res.data);
    setTimerPlanModal({ type: "subtask", subtask });
  };

  const handleSaveTimerPlan = async (payload) => {
    if (timerPlanModal?.type === "subtask") {
      await saveSubtaskTimerPlan(taskId, timerPlanModal.subtask.id, payload);
    } else {
      await saveTaskTimerPlan(taskId, payload);
    }
    await loadTask();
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

  if (!task) {
    return (
      <PageWrapper title="Tugas">
        <Card>
          <p className="text-gray-500">Tugas tidak ditemukan.</p>
          <Link to="/tasks">
            <Button variant="ghost" className="mt-2">
              <ArrowLeft className="w-4 h-4 mr-1" />
              Kembali ke Daftar
            </Button>
          </Link>
        </Card>
      </PageWrapper>
    );
  }

  const completedSubtasks = task.subtasks?.filter((s) => s.status === "completed").length || 0;
  const totalSubtasks = task.subtasks?.length || 0;

  return (
    <PageWrapper
      title={task.title}
      description={task.description}
      actions={
        <div className="flex items-center gap-2">
          {hasActiveSession ? (
            <Link to={`/tasks/${task.id}/workflow`}>
              <Button variant="primary">
                <Timer className="w-4 h-4 mr-1" />
                Lanjutkan Workflow
              </Button>
            </Link>
          ) : totalSubtasks > 0 ? (
            <Link to={`/tasks/${task.id}/workflow`}>
              <Button variant="primary">
                <Timer className="w-4 h-4 mr-1" />
                Mulai Workflow
              </Button>
            </Link>
          ) : null}
          <Button variant="outline" onClick={openTaskTimerPlan}>
            <Settings className="w-4 h-4 mr-1" />
            Timer
          </Button>
          <button
            onClick={handleDeleteTask}
            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
            title="Hapus tugas"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <Button variant="ghost" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4 mr-1" />
            Kembali
          </Button>
        </div>
      }
    >
      {error && (
        <Card>
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </Card>
      )}

      {/* Bulk delete bar for subtasks */}
      {selectedSubtaskIds.size > 0 && (
        <Card className="flex items-center justify-between bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
          <span className="text-sm font-medium text-red-700 dark:text-red-300">
            {selectedSubtaskIds.size} sub-tugas dipilih
          </span>
          <div className="flex items-center gap-2">
            <Button variant="danger" size="sm" onClick={handleBulkDeleteSubtasks} loading={deletingSubtask}>
              <Trash2 className="w-4 h-4 mr-1" />
              Hapus {selectedSubtaskIds.size}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelectedSubtaskIds(new Set())}>
              Batal
            </Button>
          </div>
        </Card>
      )}

      {/* Task Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
            Status
          </h3>
          <Badge variant={STATUS_COLORS[task.status] || "gray"} className="text-base">
            {getStatusLabel(task.status)}
          </Badge>
          {hasActiveSession && (
            <p className="text-xs text-blue-600 mt-1 font-medium">Sesi timer aktif</p>
          )}
        </Card>
        <Card>
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
            Estimasi Waktu
          </h3>
          <div className="flex items-center gap-2 text-gray-900 dark:text-white">
            <Clock className="w-5 h-5 text-gray-400" />
            <span>{task.plannedMinutes || 0} menit</span>
          </div>
        </Card>
        <Card>
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
            Progres Sub-tugas
          </h3>
          <div className="flex items-center gap-2 text-gray-900 dark:text-white">
            <CheckSquare className="w-5 h-5 text-gray-400" />
            <span>{completedSubtasks} / {totalSubtasks} selesai</span>
          </div>
        </Card>
      </div>

      {/* Subtasks */}
      <Card title="Sub-tugas">
        {totalSubtasks === 0 ? (
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Belum ada sub-tugas. Klik "Pecah dengan AI" untuk membuat sub-tugas otomatis.
          </p>
        ) : (
          <div className="space-y-2">
            {task.subtasks.map((subtask) => (
              <div
                key={subtask.id}
                className={`flex items-center gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50 ${
                  selectedSubtaskIds.has(subtask.id) ? "ring-2 ring-blue-400" : ""
                }`}
              >
                {/* Checkbox for bulk select */}
                <div
                  className="cursor-pointer"
                  onClick={() => toggleSubtaskSelect(subtask.id)}
                >
                  <div
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                      selectedSubtaskIds.has(subtask.id)
                        ? "bg-blue-600 border-blue-600 text-white"
                        : "border-gray-300 dark:border-gray-600 hover:border-blue-400"
                    }`}
                  >
                    {selectedSubtaskIds.has(subtask.id) && (
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.707-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                </div>

                <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                  subtask.status === "completed"
                    ? "bg-green-500 border-green-500 text-white"
                    : "border-gray-300 dark:border-gray-600"
                }`}>
                  {subtask.status === "completed" && (
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.707-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
                <span className={`flex-1 ${
                  subtask.status === "completed"
                    ? "text-gray-400 line-through"
                    : "text-gray-900 dark:text-gray-100"
                }`}>
                  {subtask.title}
                </span>
                <div className="flex items-center gap-1 ml-auto mr-2">
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    placeholder="menit"
                    value={subtask.estimatedMinutes || ""}
                    onChange={async (e) => {
                      const val = e.target.value ? Math.max(1, Math.min(1440, Number(e.target.value))) : null;
                      try {
                        await api.patch(`/tasks/${taskId}/subtasks/${subtask.id}`, { estimatedMinutes: val });
                        setTask(prev => prev ? {
                          ...prev,
                          subtasks: prev.subtasks?.map(st =>
                            st.id === subtask.id ? { ...st, estimatedMinutes: val } : st
                          )
                        } : null);
                      } catch (err) {
                        console.error("Failed to update subtask minutes:", err);
                      }
                    }}
                    className="w-16 px-2 py-1 text-sm border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-xs text-gray-400 dark:text-gray-500">menit</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => openSubtaskTimerPlan(subtask)}>
                  <Settings className="w-4 h-4" />
                </Button>
                <button
                  onClick={() => handleDeleteSubtask(subtask.id)}
                  className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors"
                  title="Hapus sub-tugas"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <Badge variant={STATUS_COLORS[subtask.status] || "gray"}>
                  {getStatusLabel(subtask.status)}
                </Badge>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleCreateSubtask} className="flex gap-2 mt-4">
          <input
            type="text"
            placeholder="Tambah sub-tugas..."
            value={newSubtaskTitle}
            onChange={(event) => setNewSubtaskTitle(event.target.value)}
            className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <Button type="submit" variant="outline" loading={creatingSubtask}>
            <Plus className="w-4 h-4 mr-1" />
            Tambah
          </Button>
        </form>

        <div className="flex gap-2 mt-4">
          <Button variant="primary" onClick={handleBreakdown} loading={breakingDown}>
            Pecah dengan AI
          </Button>
          {totalSubtasks > 0 && !hasActiveSession && (
            <Link to={`/tasks/${task.id}/workflow`}>
              <Button variant="primary">
                <Timer className="w-4 h-4 mr-1" />
                Mulai Workflow Timer
              </Button>
            </Link>
          )}
          <Button variant="outline" disabled>
            Minta Bantuan
          </Button>
        </div>
      </Card>

      <TimerPlanEditor
        isOpen={!!timerPlanModal}
        onClose={() => setTimerPlanModal(null)}
        title={timerPlanModal?.type === "subtask" ? `Timer: ${timerPlanModal.subtask.title}` : "Timer Task"}
        initialPlan={activeTimerPlan}
        onSave={handleSaveTimerPlan}
      />

      {/* Activity Timeline */}
      <Card title="Aktivitas">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Riwayat aktivitas akan muncul di sini.
        </p>
      </Card>
    </PageWrapper>
  );
}