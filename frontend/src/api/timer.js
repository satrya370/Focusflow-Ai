import api from "../lib/api";

/**
 * Timer Session API
 */

// Start new timer session
export const startTimerSession = async (data) => {
  const response = await api.post("/timer/sessions", data);
  return response.data;
};

// Get active session
export const getActiveSession = async () => {
  const response = await api.get("/timer/sessions/active");
  return response.data;
};

// Get all sessions with filters
export const getTimerSessions = async (params = {}) => {
  const response = await api.get("/timer/sessions", { params });
  return response.data;
};

// Get single session
export const getTimerSession = async (sessionId) => {
  const response = await api.get(`/timer/sessions/${sessionId}`);
  return response.data;
};

// Mark alarm elapsed
export const markTimerAlarmElapsed = async (sessionId, data = {}) => {
  const response = await api.post(`/timer/sessions/${sessionId}/alarm-elapsed`, data);
  return response.data;
};

// Complete session
export const completeTimerSession = async (sessionId, data) => {
  const response = await api.post(`/timer/sessions/${sessionId}/complete`, data);
  return response.data;
};

// Cancel session
export const cancelTimerSession = async (sessionId, data) => {
  const response = await api.post(`/timer/sessions/${sessionId}/cancel`, data);
  return response.data;
};

// Update session
export const updateTimerSession = async (sessionId, data) => {
  const response = await api.patch(`/timer/sessions/${sessionId}`, data);
  return response.data;
};

// Delete session
export const deleteTimerSession = async (sessionId) => {
  const response = await api.delete(`/timer/sessions/${sessionId}`);
  return response.data;
};

/**
 * Timer Statistics API
 */

// Get overall stats
export const getTimerStats = async () => {
  const response = await api.get("/timer/stats");
  return response.data;
};

// Get daily stats
export const getDailyStats = async (params = {}) => {
  const response = await api.get("/timer/stats/daily", { params });
  return response.data;
};

// Get weekly stats
export const getWeeklyStats = async (params = {}) => {
  const response = await api.get("/timer/stats/weekly", { params });
  return response.data;
};

// Get monthly stats
export const getMonthlyStats = async (params = {}) => {
  const response = await api.get("/timer/stats/monthly", { params });
  return response.data;
};

// Get focus quality score
export const getFocusQuality = async (params = {}) => {
  const response = await api.get("/timer/stats/quality", { params });
  return response.data;
};
