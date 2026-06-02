import api from "../lib/api";

export const getTaskTimerPlan = async (taskId) => {
  const response = await api.get(`/timer-plans/tasks/${taskId}`);
  return response.data;
};

export const saveTaskTimerPlan = async (taskId, data) => {
  const response = await api.put(`/timer-plans/tasks/${taskId}`, data);
  return response.data;
};

export const getSubtaskTimerPlan = async (taskId, subtaskId) => {
  const response = await api.get(`/timer-plans/tasks/${taskId}/subtasks/${subtaskId}`);
  return response.data;
};

export const saveSubtaskTimerPlan = async (taskId, subtaskId, data) => {
  const response = await api.put(`/timer-plans/tasks/${taskId}/subtasks/${subtaskId}`, data);
  return response.data;
};
