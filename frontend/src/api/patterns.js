import api from "../lib/api";

/**
 * Fetch subtask pattern summary
 * @param {Object} params - Query parameters
 * @param {number} params.windowDays - Number of days to analyze (default: 7)
 * @returns {Promise<Object>} Pattern summary data
 */
export const fetchSubtaskPatternSummary = async (params = {}) => {
  const response = await api.get("/patterns/summary", { params });
  return response.data;
};

/**
 * Fetch avoidance patterns
 * @param {Object} params - Query parameters
 * @param {number} params.windowDays - Number of days to analyze (default: 7)
 * @returns {Promise<Object>} Avoidance pattern data
 */
export const fetchAvoidancePatterns = async (params = {}) => {
  const response = await api.get("/patterns/avoidance", { params });
  return response.data;
};

/**
 * Fetch energy patterns (peak hours)
 * @param {Object} params - Query parameters
 * @param {number} params.windowDays - Number of days to analyze (default: 7)
 * @returns {Promise<Object>} Energy pattern data
 */
export const fetchEnergyPatterns = async (params = {}) => {
  const response = await api.get("/patterns/energy", { params });
  return response.data;
};

/**
 * Fetch disparity (short vs long subtask performance gap)
 * @param {number} windowDays - Number of days to analyze (default: 30)
 * @returns {Promise<Object>} Disparity data
 */
export const fetchDisparity = async (windowDays = 30) => {
  const response = await api.get("/patterns/disparity", { params: { windowDays } });
  return response.data;
};

/**
 * Fetch burnout risk signals
 * @param {number} windowDays - Number of days to analyze (default: 7)
 * @returns {Promise<Object>} Burnout risk data
 */
export const fetchBurnoutSignals = async (windowDays = 7) => {
  const response = await api.get("/patterns/burnout", { params: { windowDays } });
  return response.data;
};

/**
 * Fetch bottleneck detection (positional bottlenecks)
 * @param {number} windowDays - Number of days to analyze (default: 30)
 * @returns {Promise<Object>} Bottleneck data
 */
export const fetchBottlenecks = async (windowDays = 30) => {
  const response = await api.get("/patterns/bottlenecks", { params: { windowDays } });
  return response.data;
};

/**
 * Fetch mood-performance correlation
 * @param {number} windowDays - Number of days to analyze (default: 30)
 * @returns {Promise<Object>} Mood correlation data
 */
export const fetchMoodCorrelation = async (windowDays = 30) => {
  const response = await api.get("/patterns/mood-correlation", { params: { windowDays } });
  return response.data;
};

/**
 * Fetch all pattern data at once
 * @param {number} windowDays - Number of days to analyze (default: 7)
 * @returns {Promise<Object>} Combined pattern data
 */
export const fetchAllPatterns = async (windowDays = 7) => {
  const [subtaskSummary, avoidance, energy, disparity, burnout, bottlenecks, moodCorr] = await Promise.all([
    fetchSubtaskPatternSummary({ windowDays }),
    fetchAvoidancePatterns({ windowDays }),
    fetchEnergyPatterns({ windowDays }),
    fetchDisparity(windowDays),
    fetchBurnoutSignals(windowDays),
    fetchBottlenecks(windowDays),
    fetchMoodCorrelation(windowDays),
  ]);

  return {
    subtaskSummary: subtaskSummary.data,
    avoidance: avoidance.data,
    energy: energy.data,
    disparity: disparity.data,
    burnout: burnout.data,
    bottlenecks: bottlenecks.data,
    moodCorrelation: moodCorr.data,
  };
};
