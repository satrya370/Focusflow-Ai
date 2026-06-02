import { useEffect, useRef } from "react";
import { useTimerStore } from "../../../lib/store.js";

const MAX_NEGATIVE_SECONDS = 30 * 60; // -30:00 max

/**
 * Timer engine hook — timestamp-based for accuracy (no drift)
 * Supports negative countdown after alarm fires
 */
export function useTimerEngine({ onComplete, onTick } = {}) {
  const intervalRef = useRef(null);
  const startTimeRef = useRef(null);
  const baseRemainingRef = useRef(null);
  const alarmFiredRef = useRef(false);

  const {
    isRunning,
    remainingSeconds,
    totalSeconds,
    startedAt,
    tick,
    stopTimer,
    setRemainingSeconds,
    setAlarmFired,
    setExpired,
    alarmFiredAt,
  } = useTimerStore();

  const prevRemaining = useRef(remainingSeconds);

  useEffect(() => {
    if (isRunning && startedAt && totalSeconds > 0) {
      const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
      const newRemaining = totalSeconds - elapsed;
      setRemainingSeconds(newRemaining);
      startTimeRef.current = Date.now();
      baseRemainingRef.current = newRemaining;

      // Check if alarm already fired
      if (newRemaining <= 0 && !alarmFiredAt) {
        alarmFiredRef.current = false;
      } else if (alarmFiredAt) {
        alarmFiredRef.current = true;
      }
    }
  }, []);

  useEffect(() => {
    if (isRunning && !startTimeRef.current) {
      startTimeRef.current = Date.now();
      baseRemainingRef.current = remainingSeconds;
    } else if (!isRunning) {
      startTimeRef.current = null;
      baseRemainingRef.current = null;
    }
  }, [isRunning, remainingSeconds]);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        const baseRemaining = baseRemainingRef.current ?? totalSeconds;
        const newRemaining = baseRemaining - elapsed;

        // Allow negative countdown up to -30:00
        const clampedRemaining = Math.max(-MAX_NEGATIVE_SECONDS, newRemaining);
        setRemainingSeconds(clampedRemaining);

        // Check if expired (-30:00 reached)
        if (clampedRemaining <= -MAX_NEGATIVE_SECONDS) {
          setExpired(true);
        }

        if (onTick) onTick();
      }, 100);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      startTimeRef.current = null;
      baseRemainingRef.current = null;
    };
  }, [isRunning, totalSeconds, onTick, setRemainingSeconds, setExpired]);

  useEffect(() => {
    if (prevRemaining.current > 0 && remainingSeconds <= 0 && !alarmFiredRef.current) {
      alarmFiredRef.current = true;
      setAlarmFired(true);
      if (onComplete) {
        onComplete();
      }
    }
    prevRemaining.current = remainingSeconds;
  }, [remainingSeconds, onComplete, setAlarmFired]);

  return {
    isComplete: remainingSeconds === 0 && prevRemaining.current > 0,
  };
}
