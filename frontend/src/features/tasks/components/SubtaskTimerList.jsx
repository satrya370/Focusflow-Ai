import React from "react";
import { Clock, CheckCircle, Circle, Play, SkipForward } from "lucide-react";
import { Badge, ProgressBar, Button } from "../../../components/ui";

const STATUS_ICONS = {
  completed: <CheckCircle className="w-4 h-4 text-green-600" />,
  in_progress: <Play className="w-4 h-4 text-blue-600" />,
  pending: <Circle className="w-4 h-4 text-gray-400" />,
  skipped: <SkipForward className="w-4 h-4 text-gray-300" />,
};

const STATUS_LABELS = {
  completed: "Selesai",
  in_progress: "Sedang Dikerjakan",
  pending: "Menunggu",
  skipped: "Dilewati",
};

const STATUS_BADGE = {
  completed: "green",
  in_progress: "blue",
  pending: "gray",
  skipped: "gray",
};

export function SubtaskTimerList({ subtasks, currentSubtaskId, onSkip }) {
  const completed = subtasks.filter((s) => s.status === "completed").length;
  const total = subtasks.length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          Subtask ({completed}/{total})
        </h3>
      </div>

      <ProgressBar
        value={completed}
        max={total}
        className="w-full"
        variant="blue"
        showPercent
      />

      <div className="space-y-2 pt-2">
        {subtasks.map((subtask, index) => (
          <div
            key={subtask.id}
            className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
              subtask.id === currentSubtaskId
                ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-sm"
                : "border-gray-200 dark:border-gray-700"
            }`}
          >
            <div className="flex-shrink-0">
              {STATUS_ICONS[subtask.status] || STATUS_ICONS.pending}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-400">
                  #{index + 1}
                </span>
                <span
                  className={`text-sm font-medium truncate ${
                    subtask.status === "completed"
                      ? "text-gray-400 line-through"
                      : "text-gray-900 dark:text-white"
                  }`}
                >
                  {subtask.title}
                </span>
              </div>

              <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                <Clock className="w-3 h-3" />
                <span>
                  {subtask.plannedMinutes || subtask.estimatedMinutes || 25} menit
                  {subtask.actualMinutes != null && (
                    <span className="ml-1 text-gray-400">
                      (aktual: {subtask.actualMinutes} menit)
                    </span>
                  )}
                </span>
              </div>
            </div>

            <Badge
              variant={STATUS_BADGE[subtask.status] || "gray"}
              className="text-xs flex-shrink-0"
            >
              {STATUS_LABELS[subtask.status] || subtask.status}
            </Badge>

            {subtask.id === currentSubtaskId && onSkip && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSkip(subtask.id)}
                className="flex-shrink-0 text-xs"
              >
                <SkipForward className="w-3 h-3 mr-1" />
                Skip
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
