import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Global app state store
 * Uses localStorage persistence for API key and settings
 */
export const useAppStore = create(
  persist(
    (set, get) => ({
      // ─── Auth / User ─────────────────────────────────────────────────────
      apiKey: import.meta.env.VITE_API_KEY || null,
      user: null, // { id, name, email, timezone }

      // ─── Telegram ───────────────────────────────────────────────────────
      telegramConnected: false,
      telegramChatId: null,

      // ─── UI State ───────────────────────────────────────────────────────
      sidebarOpen: true,
      currentTaskId: null, // For tracking which task is active

      // ─── Actions ────────────────────────────────────────────────────────

      setApiKey: (key) => set({ apiKey: key }),

      setUser: (user) => set({ user }),

      logout: () =>
        set({
          apiKey: null,
          user: null,
          telegramConnected: false,
          telegramChatId: null,
        }),

      setTelegramConnected: (connected, chatId = null) =>
        set({
          telegramConnected: connected,
          telegramChatId: chatId,
        }),

      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

      setCurrentTaskId: (taskId) => set({ currentTaskId: taskId }),

      // ─── Computed helpers ─────────────────────────────────────────────────

      isAuthenticated: () => !!get().apiKey,
    }),
    {
      name: "focusflow-app",
      // Only persist apiKey and settings, not user data
      partialize: (state) => ({
        apiKey: state.apiKey,
        user: state.user,
        telegramConnected: state.telegramConnected,
        telegramChatId: state.telegramChatId,
      }),
    }
  )
);

/**
 * Timer state store (non-persisted)
 */
export const useTimerStore = create(
  persist((set, get) => ({
  // Timer state
  isRunning: false,
  isPaused: false,
  totalSeconds: 0,
  remainingSeconds: 0,
  sessionId: null,
  taskId: null,
  subtaskId: null,
  templateId: null,
  startedAt: null,
  pausedAt: null,
  plannedMinutes: 0,
  sessionType: "work", // "work" | "short_break" | "long_break"

  // Source tracking: which page owns this timer
  // "focus" = FocusTimer page, "workflow" = TaskTimerWorkflow page, null = unowned
  timerSource: null,

  // Negative/expired timer state
  alarmFiredAt: null,  // Timestamp when timer first hit 0:00
  isExpired: false,    // True when -30:00 reached

  // Notification settings
  soundEnabled: true,
  notificationEnabled: true,

  // Actions
  startTimer: ({
    minutes,
    sessionId,
    taskId = null,
    subtaskId = null,
    templateId = null,
    sessionType = "work",
    source = null,
  }) =>
    set({
      isRunning: true,
      isPaused: false,
      totalSeconds: minutes * 60,
      remainingSeconds: minutes * 60,
      sessionId,
      taskId,
      subtaskId,
      templateId,
      startedAt: new Date(),
      pausedAt: null,
      plannedMinutes: minutes,
      sessionType,
      timerSource: source,
      alarmFiredAt: null,
      isExpired: false,
    }),

  tick: () =>
    set((state) => ({
      remainingSeconds: state.remainingSeconds - 1,
    })),

  setRemainingSeconds: (seconds) => set({ remainingSeconds: seconds }),

  setAlarmFired: (fired, timestamp = null) =>
    set({
      alarmFiredAt: fired ? (timestamp || new Date().toISOString()) : null,
    }),

  setExpired: (expired) => set({ isExpired: expired }),

  pauseTimer: () =>
    set({
      isRunning: false,
      isPaused: true,
      pausedAt: new Date(),
    }),

  resumeTimer: () =>
    set({
      isRunning: true,
      isPaused: false,
      pausedAt: null,
    }),

  stopTimer: () =>
    set({
      isRunning: false,
      isPaused: false,
      totalSeconds: 0,
      remainingSeconds: 0,
      sessionId: null,
      taskId: null,
      subtaskId: null,
      templateId: null,
      startedAt: null,
      pausedAt: null,
      plannedMinutes: 0,
      sessionType: "work",
      timerSource: null,
      alarmFiredAt: null,
      isExpired: false,
    }),

  // Clear timer but preserve state — used when page unmounts to avoid
  // stopping a timer that belongs to another page
  clearTimer: () =>
    set({
      isRunning: false,
      isPaused: false,
      totalSeconds: 0,
      remainingSeconds: 0,
      sessionId: null,
      taskId: null,
      subtaskId: null,
      templateId: null,
      startedAt: null,
      pausedAt: null,
      plannedMinutes: 0,
      sessionType: "work",
      timerSource: null,
      alarmFiredAt: null,
      isExpired: false,
    }),

  setSoundEnabled: (enabled) => set({ soundEnabled: enabled }),
  setNotificationEnabled: (enabled) => set({ notificationEnabled: enabled }),

  // Computed
  getProgress: () => {
    const { totalSeconds, remainingSeconds } = get();
    if (totalSeconds === 0) return 0;
    return ((totalSeconds - remainingSeconds) / totalSeconds) * 100;
  },

  getElapsedMinutes: () => {
    const { totalSeconds, remainingSeconds, startedAt, isRunning } = get();
    if (isRunning && startedAt) {
      const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 60000);
      return Math.max(0, Math.ceil(elapsed));
    }
    return Math.ceil((totalSeconds - remainingSeconds) / 60);
  },

  // Get delay in minutes (positive when timer is overdue)
  getDelayMinutes: () => {
    const { remainingSeconds, totalSeconds } = get();
    const elapsed = totalSeconds - remainingSeconds;
    return Math.max(0, Math.ceil(elapsed / 60));
  },
}),
{
  name: "focusflow-timer",
  partialize: (state) => ({
    isRunning: state.isRunning,
    isPaused: state.isPaused,
    totalSeconds: state.totalSeconds,
    remainingSeconds: state.remainingSeconds,
    sessionId: state.sessionId,
    taskId: state.taskId,
    subtaskId: state.subtaskId,
    startedAt: state.startedAt,
    plannedMinutes: state.plannedMinutes,
    sessionType: state.sessionType,
    timerSource: state.timerSource,
  }),
}
));

/**
 * Timer template store (persisted)
 */
export const useTimerTemplateStore = create(
  persist(
    (set, get) => ({
      activeTemplateId: null,
      customTemplates: [],

      setActiveTemplate: (templateId) => set({ activeTemplateId: templateId }),

      addCustomTemplate: (template) =>
        set((state) => ({
          customTemplates: [
            ...state.customTemplates,
            { ...template, id: Date.now().toString() },
          ],
        })),

      updateCustomTemplate: (id, updates) =>
        set((state) => ({
          customTemplates: state.customTemplates.map((t) =>
            t.id === id ? { ...t, ...updates } : t
          ),
        })),

      deleteCustomTemplate: (id) =>
        set((state) => ({
          customTemplates: state.customTemplates.filter((t) => t.id !== id),
        })),

      getActiveTemplate: () => {
        const { activeTemplateId, customTemplates } = get();
        return customTemplates.find((t) => t.id === activeTemplateId);
      },
    }),
    {
      name: "focusflow-timer-templates",
      partialize: (state) => ({
        activeTemplateId: state.activeTemplateId,
        customTemplates: state.customTemplates,
      }),
    }
  )
);