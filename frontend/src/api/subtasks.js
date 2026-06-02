import api from "../lib/api";

/**
 * Rate a subtask's difficulty after completion
 * @param {string} subtaskId
 * @param {number} rating - 1-5
 * @param {string} taskId - Parent task ID (optional, will be included in URL)
 */
export const rateSubtask = async (subtaskId, rating, taskId = null) => {
  // Use nested route if taskId is available, otherwise use direct subtask route
  const url = taskId
    ? `/tasks/${taskId}/subtasks/${subtaskId}/rate`
    : `/subtasks/${subtaskId}/rate`;
  const response = await api.post(url, { rating });
  return response.data;
};