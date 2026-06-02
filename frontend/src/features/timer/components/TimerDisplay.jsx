import React from "react";

/**
 * Timer display - shows countdown time and status
 * @param {number} seconds - Remaining seconds
 * @param {string} status - Timer status label
 * @param {number} progress - Progress percentage (0-100)
 */
export function TimerDisplay({ seconds, status, progress = 0 }) {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;

  const formattedTime = `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="font-mono text-6xl font-bold text-gray-900 dark:text-white tabular-nums">
        {formattedTime}
      </div>
      {status && (
        <div className="text-sm font-medium text-gray-500 dark:text-gray-400">
          {status}
        </div>
      )}
      {progress > 0 && (
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <div className="w-24 h-1 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span>{Math.round(progress)}%</span>
        </div>
      )}
    </div>
  );
}
