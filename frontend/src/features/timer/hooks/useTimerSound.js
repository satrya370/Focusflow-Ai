import { useCallback, useRef } from "react";

/**
 * Timer sound hook - plays notification sounds
 */
export function useTimerSound() {
  const audioRef = useRef(null);

  const playSound = useCallback((soundType = "complete") => {
    try {
      // Create audio element if not exists
      if (!audioRef.current) {
        audioRef.current = new Audio();
      }

      // Set sound file based on type
      const soundFiles = {
        complete: "/sounds/timer-complete.mp3",
        tick: "/sounds/timer-tick.mp3",
        warning: "/sounds/timer-warning.mp3",
      };

      audioRef.current.src = soundFiles[soundType] || soundFiles.complete;
      audioRef.current.play().catch((error) => {
        console.warn("Failed to play sound:", error);
      });
    } catch (error) {
      console.warn("Audio not supported:", error);
    }
  }, []);

  const stopSound = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, []);

  return { playSound, stopSound };
}
