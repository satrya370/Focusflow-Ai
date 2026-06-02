import api from "../lib/api";

export const startTaskTimerWorkflow = async (taskId) => {
  const response = await api.post(`/task-timer/${taskId}/start`);
  return response.data;
};

export const completeWorkflowSession = async (sessionId, data) => {
  const response = await api.post(`/task-timer/sessions/${sessionId}/complete`, data);
  return response.data;
};

export const startNextSubtask = async (taskId) => {
  const response = await api.post(`/task-timer/${taskId}/next`);
  return response.data;
};

export const skipSubtask = async (taskId, subtaskId) => {
  const response = await api.post(`/task-timer/${taskId}/skip/${subtaskId}`);
  return response.data;
};

export const getWorkflowStatus = async (taskId) => {
  const response = await api.get(`/task-timer/${taskId}/status`);
  return response.data;
};
