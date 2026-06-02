import api from "../lib/api";

/**
 * Delete a task (soft delete)
 * @param {string} taskId
 */
export const deleteTask = async (taskId) => {
  const response = await api.delete(`/tasks/${taskId}`);
  return response.data;
};

/**
 * Delete multiple tasks
 * @param {string[]} taskIds
 */
export const deleteTasks = async (taskIds) => {
  const response = await api.delete("/tasks", { data: { ids: taskIds } });
  return response.data;
};