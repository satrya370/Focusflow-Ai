import React from "react";
import { Modal, Button } from "../../../components/ui";
import { CheckCircle, Coffee, ArrowRight } from "lucide-react";

export function SubtaskBreakPrompt({
  isOpen,
  onClose,
  completedSubtask,
  nextSubtask,
  actualMinutes,
  plannedMinutes,
  onStartBreak,
  onStartNext,
  onFinish,
  breakMinutes = 5,
}) {
  const isOverTime = plannedMinutes && actualMinutes > plannedMinutes;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Sub-tugas Selesai!" size="sm">
      <div className="space-y-4 text-center">
        <div className="flex justify-center">
          <div className="p-3 rounded-full bg-green-100 dark:bg-green-900/30">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
        </div>

        {completedSubtask && (
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {completedSubtask.title}
            </p>
            <p className="text-lg font-semibold text-gray-900 dark:text-white mt-1">
              {actualMinutes} menit
              {isOverTime && (
                <span className="text-orange-500 text-sm ml-1">
                  (+{actualMinutes - plannedMinutes} menit dari rencana)
                </span>
              )}
            </p>
          </div>
        )}

        {nextSubtask ? (
          <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">
              Selanjutnya:
            </p>
            <p className="text-sm font-medium text-gray-900 dark:text-white flex items-center justify-center gap-1">
              <ArrowRight className="w-4 h-4 text-blue-500" />
              {nextSubtask.title}
            </p>
            {nextSubtask.plannedMinutes && (
              <p className="text-xs text-gray-400 mt-1">
                {nextSubtask.plannedMinutes} menit
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Semua subtask selesai!
          </p>
        )}

        <div className="flex flex-col gap-2 pt-2">
          {nextSubtask && breakMinutes > 0 && (
            <>
              <Button variant="primary" onClick={onStartNext} size="md">
                <ArrowRight className="w-4 h-4 mr-2" />
                Lanjut ke Sub-tugas Berikutnya
              </Button>

              <Button variant="outline" onClick={onStartBreak} size="md">
                <Coffee className="w-4 h-4 mr-2" />
                Istirahat Dulu ({breakMinutes} menit)
              </Button>
            </>
          )}

          {nextSubtask && breakMinutes === 0 && (
            <>
              <Button variant="primary" onClick={onStartNext} size="md">
                <ArrowRight className="w-4 h-4 mr-2" />
                Lanjut ke Sub-tugas Berikutnya
              </Button>
              <p className="text-xs text-gray-400 dark:text-gray-500">
                Istirahat dinonaktifkan untuk sub-tugas ini
              </p>
            </>
          )}

          {!nextSubtask && (
            <Button variant="success" onClick={onFinish} size="md">
              Selesai — Semua Sub-tugas Selesai!
            </Button>
          )}

          <Button variant="ghost" onClick={onFinish} size="sm">
            Kembali ke Task
          </Button>
        </div>
      </div>
    </Modal>
  );
}