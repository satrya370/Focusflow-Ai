import React from "react";
import { Modal, Button } from "../../../components/ui";
import { Coffee, SkipForward } from "lucide-react";

/**
 * Break prompt modal - shown when timer completes
 * @param {boolean} isOpen - Modal open state
 * @param {function} onClose - Close handler
 * @param {number} actualMinutes - Actual time spent
 * @param {number} plannedMinutes - Planned time
 * @param {number} breakMinutes - Break duration
 * @param {function} onStartBreak - Start break handler
 * @param {function} onSkipBreak - Skip break handler
 */
export function BreakPrompt({
  isOpen,
  onClose,
  actualMinutes,
  plannedMinutes,
  breakMinutes = 5,
  onStartBreak,
  onSkipBreak,
}) {
  const difference = actualMinutes - plannedMinutes;
  const isOvertime = difference > 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="🎉 Sesi Selesai!"
      size="md"
    >
      <div className="space-y-4">
        {/* Stats */}
        <div className="text-center space-y-2">
          <p className="text-lg text-gray-700 dark:text-gray-300">
            Kamu fokus selama{" "}
            <span className="font-bold text-blue-600 dark:text-blue-400">
              {actualMinutes} menit
            </span>
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Rencana: {plannedMinutes} menit
            {isOvertime && (
              <span className="text-amber-600 dark:text-amber-400 ml-1">
                (+{difference} menit)
              </span>
            )}
          </p>
        </div>

        {/* Break timer preview */}
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-lg p-6 text-center border border-green-200 dark:border-green-800">
          <Coffee className="w-12 h-12 text-green-600 dark:text-green-400 mx-auto mb-3" />
          <div className="text-4xl font-bold text-green-700 dark:text-green-300 font-mono">
            {breakMinutes}:00
          </div>
          <p className="text-sm text-green-600 dark:text-green-400 mt-2">
            Waktu istirahat
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <Button
            onClick={onSkipBreak}
            variant="ghost"
            className="flex-1"
          >
            <SkipForward className="w-4 h-4 mr-2" />
         Lewati Istirahat
          </Button>
          <Button
            onClick={onStartBreak}
            variant="success"
            className="flex-1"
          >
            <Coffee className="w-4 h-4 mr-2" />
            Mulai Istirahat {breakMinutes}m
          </Button>
        </div>

        <p className="text-xs text-center text-gray-500 dark:text-gray-400">
          Istirahat membantu menjaga fokus dan produktivitas
        </p>
      </div>
    </Modal>
  );
}
