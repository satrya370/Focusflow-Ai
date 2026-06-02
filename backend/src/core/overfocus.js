import { OVERFOCUS_THRESHOLDS } from "./constants.js";

/**
 * Detect overfocus based on completion delay (minutes after alarm fired).
 *
 * Rules:
 *   - completionDelay >= 10 min              → overfocus (hyperfocus)
 *   - session expired & delay >= 30 min      → overfocus (expired overfocus)
 *   - Otherwise                              → not overfocus
 *
 * @param {number|null|undefined} completionDelayMinutes - delay in minutes after alarm
 * @param {boolean} [wasExpired=false] - whether the session auto-expired
 * @returns {{ isOverfocus: boolean, completionDelayMinutes: number|null }}
 */
export const detectOverfocus = (completionDelayMinutes, wasExpired = false) => {
  if (completionDelayMinutes == null) return { isOverfocus: false, completionDelayMinutes: null };

  if (wasExpired && completionDelayMinutes >= OVERFOCUS_THRESHOLDS.EXPIRED_OVERFOCUS_MINUTES) {
    return { isOverfocus: true, completionDelayMinutes };
  }

  if (completionDelayMinutes >= OVERFOCUS_THRESHOLDS.HYPERFOCUS_DELAY_MINUTES) {
    return { isOverfocus: true, completionDelayMinutes };
  }

  return { isOverfocus: false, completionDelayMinutes };
};

/**
 * Get overfocus signal labels for analytics.
 * @param {number|null} completionDelayMinutes
 * @param {boolean} [wasExpired=false]
 * @returns {string[]}
 */
export const getOverfocusReasons = (completionDelayMinutes, wasExpired = false) => {
  const reasons = [];
  if (completionDelayMinutes == null) return reasons;

  if (completionDelayMinutes >= OVERFOCUS_THRESHOLDS.HYPERFOCUS_DELAY_MINUTES) {
    reasons.push("COMPLETION_DELAY");
  }

  if (wasExpired && completionDelayMinutes >= OVERFOCUS_THRESHOLDS.EXPIRED_OVERFOCUS_MINUTES) {
    reasons.push("EXPIRED_OVERFOCUS");
  }

  return reasons;
};
