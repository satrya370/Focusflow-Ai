import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PageWrapper, Card, Button, Badge, LoadingSpinner, EmptyState } from "../components/ui/index.jsx";
import { getStatusLabel } from "../lib/utils.js";
import { useTimerStore } from "../lib/store.js";
import { deleteTask as apiDeleteTask } from "../api/tasks.js";
import api from "../lib/api.js";
import { Plus, Search, CheckSquare, Trash2, X } from "lucide-react";

const STATUS_COLORS = {
  pending: "gray",
  in_progress: "blue",
  done: "green",
  skipped: "yellow",
  failed: "red",
  stuck: "orange",
};

/**
 * Tasks page — List and create tasks
 */
export default function Tasks() {
  const navigate = useNavigate();
  const { taskId: activeSessionTaskId, stopTimer } = useTimerStore();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [creating, setCreating] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");

  // Bulk delete state
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Load tasks on mount and when page regains focus
  useEffect(() => {
    fetchTasks();

    const handleVisibility = () => {
      if (!document.hidden) {
        fetchTasks();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const fetchTasks = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get("/tasks");
      setTasks(res.data.data || []);
    } catch (err) {
      setError("Gagal memuat tugas");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    try {
      setCreating(true);
      setError(null);
      const res = await api.post("/tasks", { title: newTaskTitle.trim() });
      setTasks([res.data.data, ...tasks]);
      setNewTaskTitle("");
      setShowForm(false);
    } catch (err) {
      console.error("[Tasks] Failed to create task:", err);
      const errorMsg = err.response?.data?.error || err.message || "Gagal membuat tugas";
      setError(errorMsg);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteTask = async (taskId, e) => {
    e.preventDefault();
    e.stopPropagation();
    const confirmMsg = activeSessionTaskId === taskId
      ? "Task ini memiliki timer aktif. Timer akan dihentikan. Yakin ingin menghapus?"
      : "Yakin ingin menghapus tugas ini?";
    if (!window.confirm(confirmMsg)) return;

    try {
      await apiDeleteTask(taskId);
      if (activeSessionTaskId === taskId) {
        stopTimer();
      }
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
      if (activeSessionTaskId === taskId) {
        alert("Timer dihentikan karena task dihapus");
      }
    } catch (err) {
      console.error("[Tasks] Failed to delete task:", err);
      setError("Gagal menghapus tugas");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Yakin ingin menghapus ${selectedIds.size} tugas?`)) return;

    setDeleting(true);
    try {
      const idsToDelete = Array.from(selectedIds);
      await Promise.all(idsToDelete.map((id) => apiDeleteTask(id)));
      if (activeSessionTaskId && selectedIds.has(activeSessionTaskId)) {
        stopTimer();
      }
      setTasks((prev) => prev.filter((t) => !selectedIds.has(t.id)));
      setSelectedIds(new Set());
      setSelectAll(false);
    } catch (err) {
      console.error("[Tasks] Failed to bulk delete:", err);
      setError("Gagal menghapus tugas");
    } finally {
      setDeleting(false);
    }
  };

  const toggleSelect = (taskId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectAll) {
      setSelectedIds(new Set());
      setSelectAll(false);
    } else {
      setSelectedIds(new Set(filteredTasks.map((t) => t.id)));
      setSelectAll(true);
    }
  };

  const filteredTasks = tasks.filter((task) => {
    const matchesSearch = task.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = !filterStatus || task.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <PageWrapper title="Tugas" description="Kelola semua tugasmu">
        <div className="flex items-center justify-center py-20">
          <LoadingSpinner size="lg" />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper
      title="Tugas"
      description={`${tasks.length} tugas`}
      actions={
        <Button onClick={() => setShowForm(!showForm)}>
          <Plus className="w-4 h-4 mr-1" />
          Tugas Baru
        </Button>
      }
    >
      {error && (
        <Card>
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </Card>
      )}

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <Card className="flex items-center justify-between bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
          <span className="text-sm font-medium text-red-700 dark:text-red-300">
            {selectedIds.size} dipilih
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={toggleSelectAll}>
              {selectAll ? "Batal Pilih Semua" : "Pilih Semua"}
            </Button>
            <Button variant="danger" size="sm" onClick={handleBulkDelete} loading={deleting}>
              <Trash2 className="w-4 h-4 mr-1" />
              Hapus {selectedIds.size}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => { setSelectedIds(new Set()); setSelectAll(false); }}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* Search and Filter */}
      <Card padding={false} className="p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Cari tugas..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Semua Status</option>
            <option value="pending">Menunggu</option>
            <option value="in_progress">Sedang Dikerjakan</option>
            <option value="done">Selesai</option>
            <option value="skipped">Dilompati</option>
            <option value="failed">Gagal</option>
            <option value="stuck">Buntu</option>
          </select>
        </div>

        {/* Quick Add Form */}
        {showForm && (
          <form onSubmit={handleCreateTask} className="flex gap-2">
            <input
              type="text"
              placeholder="Judul tugas baru..."
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            <Button type="submit" loading={creating}>
              Simpan
            </Button>
            <Button variant="ghost" onClick={() => setShowForm(false)}>
              Batal
            </Button>
          </form>
        )}
      </Card>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="Belum ada tugas"
          description="Buat tugas pertamamu untuk memulai."
          action={
            <Button onClick={() => setShowForm(true)}>
              <Plus className="w-4 h-4 mr-1" />
              Buat Tugas
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => (
            <div
              key={task.id}
              className="relative"
            >
              {/* Checkbox for bulk select */}
              <div
                className={`absolute left-3 top-1/2 -translate-y-1/2 z-10 cursor-pointer ${
                  task.id === activeSessionTaskId ? "opacity-50" : ""
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleSelect(task.id);
                }}
              >
                <div
                  className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                    selectedIds.has(task.id)
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "border-gray-300 dark:border-gray-600 hover:border-blue-400"
                  }`}
                >
                  {selectedIds.has(task.id) && (
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.707-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
              </div>

              <Link to={`/tasks/${task.id}`}>
                <Card
                  hover
                  className={`cursor-pointer transition-shadow hover:shadow-md ${
                    selectedIds.has(task.id) ? "ring-2 ring-blue-400" : ""
                  }`}
                  padding={false}
                >
                  <div className="p-4 pl-12 flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-gray-900 dark:text-white truncate">
                        {task.title}
                      </h3>
                      <div className="flex items-center gap-3 mt-1 text-sm text-gray-500 dark:text-gray-400">
                        <Badge variant={STATUS_COLORS[task.status] || "gray"}>
                          {getStatusLabel(task.status)}
                        </Badge>
                        {task.plannedMinutes && (
                          <span>{task.plannedMinutes} menit</span>
                        )}
                        {task.subtasks?.length > 0 && (
                          <span>{task.subtasks.length} sub-tugas</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {task.status === "done" && (
                        <div className="text-green-500">
                          <CheckSquare className="w-5 h-5" />
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              </Link>

              {/* Delete button - positioned at top right of card */}
              <button
                onClick={(e) => handleDeleteTask(task.id, e)}
                className="absolute top-2 right-2 p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors"
                title="Hapus tugas"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </PageWrapper>
  );
}