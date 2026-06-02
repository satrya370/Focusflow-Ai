import React from "react";
import { Play, Pause, Square, SkipForward, CheckCircle } from "lucide-react";
import { Button } from "../../../components/ui";

/**
 * Timer control buttons
 * @param {boolean} isRunning - Timer running state
 * @param {boolean} isPaused - Timer paused state
 * @param {function} onStart - Start handler
 * @param {function} onPause - Pause handler
 * @param {function} onResume - Resume handler
 * @param {function} onStop - Stop handler
 * @param {function} onComplete - Complete handler
 * @param {function} onSkip - Skip to break handler
 */
export function TimerControls({
  isRunning,
  isPaused,
  onStart,
  onPause,
  onResume,
  onStop,
  onComplete,
  onSkip,
  disabled = false,
}) {
  // Keyboard shortcuts
  React.useEffect(() => {
    const handleKeyPress = (e) => {
      if (disabled) return;

      // Space = pause/resume
      if (e.code === "Space" && !e.target.matches("input, textarea")) {
        e.preventDefault();
        if (isRunning && !isPaused) {
          onPause?.();
        } else if (isPaused) {
          onResume?.();
        }
      }

      // Enter = complete
      if (e.code === "Enter" && !e.target.matches("input, textarea")) {
        e.preventDefault();
        if (isRunning || isPaused) {
          onComplete?.();
        }
      }

      // Escape = stop
      if (e.code === "Escape") {
        e.preventDefault();
        if (isRunning || isPaused) {
          onStop?.();
        }
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [isRunning, isPaused, onPause, onResume, onComplete, onStop, disabled]);

  if (!isRunning && !isPaused) {
    return (
      <div className="flex items-center justify-center gap-3">
        <Button
          onClick={onStart}
          disabled={disabled}
          size="lg"
          className="min-w-[140px]"
        >
          <Play className="w-5 h-5 mr-2" />
          Mulai Timer
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-3">
      {/* Pause/Resume */}
      {isPaused ? (
        <Button
          onClick={onResume}
          disabled={disabled}
          variant="primary"
          size="lg"
        >
          <Play className="w-5 h-5 mr-2" />
          Lanjutkan
        </Button>
      ) : (
        <Button
          onClick={onPause}
          disabled={disabled}
          variant="secondary"
          size="lg"
        >
          <Pause className="w-5 h-5 mr-2" />
          Jeda
        </Button>
      )}

      {/* Complete */}
      <Button
        onClick={onComplete}
        disabled={disabled}
        variant="success"
        size="lg"
      >
        <CheckCircle className="w-5 h-5 mr-2" />
        Selesai
      </Button>

      {/* Stop */}
      <Button
        onClick={onStop}
        disabled={disabled}
        variant="danger"
        size="lg"
      >
        <Square className="w-5 h-5 mr-2" />
        Batal
      </Button>

      {/* Skip to break */}
      {onSkip && (
        <Button
          onClick={onSkip}
          disabled={disabled}
          variant="ghost"
          size="lg"
        >
          <SkipForward className="w-5 h-5 mr-2" />
          Skip
        </Button>
      )}
    </div>
  );
}
