import { TimerSessionRepository } from "../repositories/timerSession.repository.js";
import { TimerTemplateRepository } from "../repositories/timerTemplate.repository.js";
import { SubtaskPerformanceRepository } from "../repositories/subtaskPerformance.repository.js";
import { NotFoundError } from "../core/errors.js";
import { responseEnvelope } from "../core/helpers.js";
import {
  POMODORO_DEFAULTS,
  TIMER_SESSION_STATUS,
  TIMER_SESSION_TYPE,
} from "../core/constants.js";
import { detectOverfocus, getOverfocusReasons } from "../core/overfocus.js";
import { BehaviorTrackingService } from "./behaviorTracking.service.js";

const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60 * 1000);

/**
 * Timer Service — Business logic for timer sessions
 */
export const TimerService = {
  /**
   * Start a new timer session
   */
  start: async (userId, data = {}) => {
    // Check for existing active session
    const activeSession = await TimerSessionRepository.findActive(userId, { taskId: null });
    if (activeSession) {
      return responseEnvelope({
        hasActiveSession: true,
        session: activeSession,
      });
    }

    let plannedMinutes = data.plannedMinutes;

    // If template provided, use its work minutes
    if (data.templateId) {
      const template = await TimerTemplateRepository.findById(data.templateId, userId);
      if (template) {
        if (data.sessionType === TIMER_SESSION_TYPE.SHORT_BREAK) {
          plannedMinutes = template.shortBreakMinutes;
        } else if (data.sessionType === TIMER_SESSION_TYPE.LONG_BREAK) {
          plannedMinutes = template.longBreakMinutes;
        } else {
          plannedMinutes = template.workMinutes;
        }
      }
    }

    const finalPlannedMinutes = plannedMinutes || POMODORO_DEFAULTS.WORK;
    const bufferMinutes = data.sessionType === TIMER_SESSION_TYPE.SHORT_BREAK
      || data.sessionType === TIMER_SESSION_TYPE.LONG_BREAK
      ? POMODORO_DEFAULTS.BREAK_BUFFER
      : POMODORO_DEFAULTS.BUFFER;
    const startedAt = new Date();

    const session = await TimerSessionRepository.create(userId, {
      templateId: data.templateId || null,
      timerPlanId: data.timerPlanId || null,
      taskId: data.taskId || null,
      subtaskId: data.subtaskId || null,
      cycleIndex: data.cycleIndex || null,
      scheduledStartAt: startedAt,
      startedAt,
      expectedEndAt: minutesFromNow(finalPlannedMinutes),
      bufferUntil: minutesFromNow(finalPlannedMinutes + bufferMinutes),
      plannedMinutes: finalPlannedMinutes,
      sessionType: data.sessionType || TIMER_SESSION_TYPE.WORK,
      status: TIMER_SESSION_STATUS.ACTIVE,
      soundEnabled: data.soundEnabled ?? true,
      notificationEnabled: data.notificationEnabled ?? true,
    });

    return responseEnvelope(session);
  },

  /**
   * Get current active session
   * If taskId is provided, returns active session for that task specifically
   * Otherwise returns ANY active session for the user
   */
  getActive: async (userId, taskId = null) => {
    const extraWhere = taskId ? { taskId } : {};
    const session = await TimerSessionRepository.findActive(userId, extraWhere);

    if (!session) {
      return responseEnvelope({ hasActiveSession: false, session: null });
    }

    return responseEnvelope({
      hasActiveSession: true,
      session,
    });
  },

  /**
   * Get a single session by ID
   */
  findById: async (sessionId, userId) => {
    const session = await TimerSessionRepository.findById(sessionId, userId);

    if (!session) {
      throw new NotFoundError("TimerSession");
    }

    return responseEnvelope(session);
  },

  /**
   * List sessions with filters
   */
  list: async (userId, filters = {}, pagination = {}) => {
    const { skip, take } = pagination;
    const [sessions, total] = await Promise.all([
      TimerSessionRepository.findAll(userId, filters, { skip, take }),
      TimerSessionRepository.countByStatus(userId, filters),
    ]);

    return responseEnvelope(sessions, {
      meta: { total, filters },
    });
  },

  /**
   * Complete a session
   */
  complete: async (sessionId, userId, data) => {
    const session = await TimerSessionRepository.findById(sessionId, userId);
    if (!session) throw new NotFoundError("TimerSession");

    // Compute behavior tracking delays
    // completionDelay: compute from alarmFiredAt now (before completion happens in repo)
    const completionDelay = session.alarmFiredAt
      ? Math.max(0, Math.ceil((Date.now() - new Date(session.alarmFiredAt).getTime()) / 60000))
      : 0;

    const delays = { ...BehaviorTrackingService.computeDelays(session), completionDelay };
    const { startDelay, breakOverrun } = delays;

    // Detect overfocus using delay-based detection
    const overfocusResult = BehaviorTrackingService.detectOverfocus(delays, {
      ...session,
      wasExpired: session.wasExpired || false,
    });

    // Categorize session
    const category = BehaviorTrackingService.categorizeSession(
      { ...session, actualMinutes: data.actualMinutes },
      delays
    );

    const isOverfocus = overfocusResult.isOverfocus;

    const completed = await TimerSessionRepository.complete(sessionId, userId, {
      actualMinutes: data.actualMinutes,
      rating: data.rating,
      note: data.note,
      isOverfocus,
      overfocusReasons: isOverfocus ? overfocusResult.signals : [],
      completionDelayMinutes: completionDelay ?? 0,
      startDelayMinutes: startDelay,
      breakOverrunMinutes: breakOverrun,
    });

    if (!completed) throw new NotFoundError("TimerSession");

    // Store performance log if this session is linked to a subtask
    if (completed.subtaskId) {
      try {
        await SubtaskPerformanceRepository.create({
          userId,
          timerSessionId: completed.id,
          subtaskId: completed.subtaskId,
          taskId: completed.taskId,
          completionDelayMinutes: completionDelay ?? 0,
          startDelayMinutes: startDelay,
          wasExpired: false,
          breakOverrunMinutes: breakOverrun,
          skippedBreak: false,
          sessionType: completed.sessionType,
          sessionStatus: completed.status,
          actualMinutes: completed.actualMinutes,
          bufferExceeded: completed.bufferExceeded,
          isOverfocus: completed.isOverfocus,
          rating: data.rating,
          ratedAt: data.rating ? new Date() : null,
        });
      } catch (err) {
        console.error("Failed to create SubtaskPerformanceLog:", err);
        // Don't fail the completion if logging fails
      }
    }

    return responseEnvelope(completed);
  },

  /**
   * Cancel a session
   */
  cancel: async (sessionId, userId, data = {}) => {
    const session = await TimerSessionRepository.cancel(sessionId, userId, {
      actualMinutes: data.actualMinutes,
      note: data.note,
    });

    if (!session) {
      throw new NotFoundError("TimerSession");
    }

    return responseEnvelope(session);
  },

  /**
   * Update session (partial update)
   */
  update: async (sessionId, userId, data) => {
    const session = await TimerSessionRepository.update(sessionId, userId, data);

    if (!session) {
      throw new NotFoundError("TimerSession");
    }

    return responseEnvelope(session);
  },

  markAlarmElapsed: async (sessionId, userId, data = {}) => {
    const session = await TimerSessionRepository.markAlarmElapsed(sessionId, userId, data);

    if (!session) {
      throw new NotFoundError("TimerSession");
    }

    return responseEnvelope(session);
  },

  /**
   * Delete a session
   */
  delete: async (sessionId, userId) => {
    const session = await TimerSessionRepository.findById(sessionId, userId);

    if (!session) {
      throw new NotFoundError("TimerSession");
    }

    await TimerSessionRepository.delete(sessionId, userId);
    return { success: true };
  },

  /**
   * Get session statistics
   */
  getStats: async (userId, filters = {}) => {
    const [stats, overfocusCount] = await Promise.all([
      TimerSessionRepository.getStats(userId, filters),
      TimerSessionRepository.countOverfocus(userId, filters),
    ]);

    return responseEnvelope({
      totalSessions: stats._count.id || 0,
      totalMinutes: stats._sum.actualMinutes || 0,
      avgMinutes: stats._avg.actualMinutes || 0,
      avgRating: stats._avg.rating || 0,
      overfocusCount,
    });
  },

  /**
   * Mark expired sessions (background job / manual trigger)
   * Finds sessions past their expectedEndAt that were never completed
   * and creates performance log entries for subtask-linked sessions.
   */
  markExpiredSessions: async () => {
    const expired = await TimerSessionRepository.markExpiredSessions();

    for (const session of expired) {
      if (session.subtaskId) {
        try {
          await SubtaskPerformanceRepository.create({
            userId: session.userId,
            timerSessionId: session.id,
            subtaskId: session.subtaskId,
            taskId: session.taskId,
            completionDelayMinutes: 0, // never completed, no delays
            startDelayMinutes: null,
            wasExpired: true,
            expiredAt: session.expiredAt || new Date(),
            skippedBreak: false,
            sessionType: session.sessionType,
            sessionStatus: "expired",
            actualMinutes: null,
            bufferExceeded: session.bufferExceeded,
            isOverfocus: false,
            rating: null,
            ratedAt: null,
          });
        } catch (err) {
          console.error("Failed to create SubtaskPerformanceLog for expired session:", err);
        }
      }
    }

    return responseEnvelope({ count: expired.length, sessions: expired });
  },

  /**
   * Mark a single session as expired
   */
  markExpired: async (sessionId, userId) => {
    const session = await TimerSessionRepository.markExpired(sessionId, userId);
    if (!session) throw new NotFoundError("TimerSession");
    return responseEnvelope(session);
  },
};

