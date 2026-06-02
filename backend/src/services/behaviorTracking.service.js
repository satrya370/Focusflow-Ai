/**
 * BehaviorTrackingService — Computes focus behavior signals from timer sessions
 *
 * Provides:
 * - computeDelays()       → completionDelay, startDelay, breakOverrun, isExtendedBreak
 * - detectEscalation()    → checks if delays are worsening across intervals
 * - detectOverfocus()     → differentiates hyperfocus vs procrastination
 * - categorizeSession()   → labels session as on_time / slight_delay / hyperfocus / etc.
 * - countExtendedBreaks() → counts extended breaks in a time window
 */

import { detectOverfocus as coreDetectOverfocus } from "../core/overfocus.js";
import {
  OVERFOCUS_THRESHOLDS,
  TIMER_SESSION_STATUS,
  TIMER_SESSION_TYPE,
} from "../core/constants.js";
import prisma from "../db/index.js";

const EXTENDED_BREAK_MINUTES = 10;

// ─── Delay Computation ─────────────────────────────────────────────────────────

/**
 * Compute timing delays for a timer session.
 *
 * @param {Object} session - TimerSession object
 * @returns {{ completionDelay: number|null, startDelay: number|null, breakOverrun: number|null, isExtendedBreak: boolean }}
 */
export const computeDelays = (session) => {
  const completionDelay = computeCompletionDelay(session);
  const startDelay = computeStartDelay(session);
  const breakOverrun = computeBreakOverrun(session);
  const isExtendedBreak = breakOverrun !== null && breakOverrun >= EXTENDED_BREAK_MINUTES;

  return { completionDelay, startDelay, breakOverrun, isExtendedBreak };
};

/**
 * Completion delay = how late the user clicked "done" after timer ended (minutes)
 * Positive = late, negative = early, null = timer still running or no alarm
 */
const computeCompletionDelay = (session) => {
  if (!session.expectedEndAt || !session.completedAt) return null;
  // Only meaningful if alarm fired (timer reached 0)
  if (!session.alarmFiredAt) return null;

  const overrunMs = session.completedAt - session.expectedEndAt;
  if (overrunMs <= 0) return 0; // On time or early

  return Math.ceil(overrunMs / 60000);
};

/**
 * Start delay = how late the session started vs scheduledStartAt (minutes)
 * Positive = started late, 0 = on time, null = no schedule
 */
const computeStartDelay = (session) => {
  if (!session.scheduledStartAt || !session.startedAt) return null;

  const delayMs = session.startedAt - session.scheduledStartAt;
  if (delayMs <= 0) return 0;

  return Math.ceil(delayMs / 60000);
};

/**
 * Break overrun = extra minutes taken during break (for break sessions)
 */
const computeBreakOverrun = (session) => {
  if (!session.expectedEndAt || !session.completedAt) return null;
  if (session.sessionType !== "short_break" && session.sessionType !== "long_break") return null;

  const overrunMs = session.completedAt - session.expectedEndAt;
  if (overrunMs <= 0) return 0;

  return Math.ceil(overrunMs / 60000);
};

// ─── Escalation Detection ──────────────────────────────────────────────────────

/**
 * Detect if delays are escalating across sessions for the same task.
 * Uses a simple trend: compare last N sessions' completion delays.
 *
 * @param {Array} recentSessions - Array of recent TimerSession objects (ordered desc)
 * @param {Object} options - { window: number of sessions to check, threshold: min delta }
 * @returns {{ isEscalating: boolean, trend: string|null, deltaMinutes: number }}
 */
export const detectEscalation = (recentSessions = [], options = {}) => {
  const { window: windowSize = 4, threshold = 5 } = options;

  if (recentSessions.length < 2) {
    return { isEscalating: false, trend: null, deltaMinutes: 0 };
  }

  const delays = recentSessions
    .slice(0, windowSize)
    .map((s) => {
      const { completionDelay } = computeDelays(s);
      return completionDelay ?? 0;
    })
    .reverse(); // oldest first

  // Simple linear trend: compare first half avg vs second half avg
  const mid = Math.floor(delays.length / 2);
  const firstHalf = delays.slice(0, mid);
  const secondHalf = delays.slice(mid);

  const avgFirst = firstHalf.length > 0
    ? firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length
    : 0;
  const avgSecond = secondHalf.length > 0
    ? secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length
    : 0;

  const delta = avgSecond - avgFirst;
  const isEscalating = delta >= threshold;

  let trend = null;
  if (isEscalating) {
    trend = delta > 15 ? "significant_worsening" : "gradual_worsening";
  } else if (delta <= -threshold) {
    trend = delta < -15 ? "significant_improving" : "gradual_improving";
  }

  return { isEscalating, trend, deltaMinutes: Math.round(delta) };
};

// ─── Overfocus Detection ────────────────────────────────────────────────────────

/**
 * Differentiate hyperfocus vs simple procrastination.
 *
 * Hyperfocus signals: long session (>planned), positive engagement
 * Procrastination signals: gaps/delays before starting, short bursts
 *
 * @param {Object} delays - { completionDelay, startDelay, breakOverrun }
 * @param {Object} session - TimerSession object (with plannedMinutes, actualMinutes)
 * @returns {{ isOverfocus: boolean, type: string|null, signals: string[] }}
 */
export const detectOverfocus = (delays, session) => {
  const { completionDelay = 0, startDelay = 0, isExtendedBreak = false } = delays;
  const { wasExpired = false, sessionType } = session;

  const signals = [];

  // Primary: overfocus based on completion delay after alarm fires
  const overfocusResult = coreDetectOverfocus(completionDelay, wasExpired);

  if (overfocusResult.isOverfocus) {
    signals.push("COMPLETION_DELAY");
  }

  if (wasExpired && completionDelay >= OVERFOCUS_THRESHOLDS.EXPIRED_OVERFOCUS_MINUTES) {
    signals.push("EXPIRED_OVERFOCUS");
  }

  // Secondary: high completion delay but started on time → absorbed (hyperfocus)
  if (completionDelay >= OVERFOCUS_THRESHOLDS.HYPERFOCUS_DELAY_MINUTES
    && (startDelay === null || startDelay <= 5)) {
    signals.push("ABSORBED_TIME");
  }

  // No start delay + high completion → truly engaged beyond plan
  if ((startDelay === null || startDelay <= 3)
    && completionDelay >= OVERFOCUS_THRESHOLDS.HYPERFOCUS_DELAY_MINUTES) {
    signals.push("ENGAGED_BEYOND_PLAN");
  }

  // Procrastination: started late
  if (startDelay >= 15) {
    signals.push("START_DELAY");
  }

  // Extended break signal: break overrun >= 10 min
  if (isExtendedBreak) {
    signals.push("EXTENDED_BREAK");
  }

  const isHyperfocus = overfocusResult.isOverfocus;
  const isProcrastination = startDelay >= 15 || (startDelay >= 10 && completionDelay > 0) || isExtendedBreak;

  if (isProcrastination && !isHyperfocus) {
    return {
      isOverfocus: false,
      type: "procrastination",
      signals: [...signals, "PROCRASTINATION"],
    };
  }

  return {
    isOverfocus: isHyperfocus,
    type: isHyperfocus ? "hyperfocus" : null,
    signals,
  };
};

// ─── Session Categorization ─────────────────────────────────────────────────────

/**
 * Final label for a completed timer session.
 *
 * @param {Object} session - TimerSession object
 * @param {Object} delays - { completionDelay, startDelay, breakOverrun }
 * @returns {string} category: "on_time" | "slight_delay" | "hyperfocus" | "procrastination" | "expired"
 */
export const categorizeSession = (session, delays = {}) => {
  const { completionDelay = 0, startDelay = 0, breakOverrun = 0, isExtendedBreak = false } = delays;

  // Expired: buffer ran out and user never clicked done
  if (session.status === TIMER_SESSION_STATUS.EXPIRED) {
    if (completionDelay >= OVERFOCUS_THRESHOLDS.EXPIRED_OVERFOCUS_MINUTES) {
      return "hyperfocus";
    }
    return "expired";
  }

  // Hyperfocus: completion delay >= 10 min after alarm
  const { isOverfocus } = detectOverfocus(delays, session);
  if (isOverfocus) {
    return "hyperfocus";
  }

  // Break procrastination: break overrun >= 15 min
  if (breakOverrun !== null && breakOverrun >= 15) {
    return "procrastination";
  }

  // Procrastination: started late, no deep engagement
  if (startDelay >= 15 && completionDelay < OVERFOCUS_THRESHOLDS.HYPERFOCUS_DELAY_MINUTES) {
    return "procrastination";
  }

  // Slight delay: on time but took a few extra minutes
  if (completionDelay > 0 && completionDelay < OVERFOCUS_THRESHOLDS.HYPERFOCUS_DELAY_MINUTES) {
    return "slight_delay";
  }

  // On time
  return "on_time";
};

// ─── Extended Break Counting ────────────────────────────────────────────────────

/**
 * Count extended breaks (overrun >= 10 min) for a user in a time window.
 *
 * @param {string} userId
 * @param {{ startDate?: Date, endDate?: Date }} [options]
 * @returns {Promise<{ totalBreaks: number, extendedBreaks: number, ratio: number, avgOverrun: number }>}
 */
export const countExtendedBreaks = async (userId, options = {}) => {
  const { startDate, endDate } = options;

  const where = {
    userId,
    sessionType: { in: [TIMER_SESSION_TYPE.SHORT_BREAK, TIMER_SESSION_TYPE.LONG_BREAK] },
    status: "completed",
    ...(startDate && endDate ? { startedAt: { gte: startDate, lte: endDate } } : {}),
  };

  const sessions = await prisma.timerSession.findMany({
    where,
    select: { breakOverrunMinutes: true },
  });

  const totalBreaks = sessions.length;
  if (totalBreaks === 0) {
    return { totalBreaks: 0, extendedBreaks: 0, ratio: 0, avgOverrun: 0 };
  }

  const extendedBreaks = sessions.filter((s) => (s.breakOverrunMinutes || 0) >= EXTENDED_BREAK_MINUTES).length;
  const overruns = sessions.map((s) => s.breakOverrunMinutes || 0).filter((v) => v > 0);
  const avgOverrun = overruns.length > 0
    ? overruns.reduce((sum, v) => sum + v, 0) / overruns.length
    : 0;

  return {
    totalBreaks,
    extendedBreaks,
    ratio: parseFloat((extendedBreaks / totalBreaks).toFixed(3)),
    avgOverrun: parseFloat(avgOverrun.toFixed(2)),
  };
};

// ─── Public Service ────────────────────────────────────────────────────────────

export const BehaviorTrackingService = {
  computeDelays,
  detectEscalation,
  detectOverfocus,
  categorizeSession,
  countExtendedBreaks,
};