import api from "../lib/api";

/**
 * Timer Template API
 */

// Get all templates
export const getTimerTemplates = async (params = {}) => {
  const response = await api.get("/timer-templates", { params });
  return response.data;
};

// Get default template
export const getDefaultTemplate = async () => {
  const response = await api.get("/timer-templates/default");
  return response.data;
};

// Get single template
export const getTimerTemplate = async (templateId) => {
  const response = await api.get(`/timer-templates/${templateId}`);
  return response.data;
};

// Create template
export const createTimerTemplate = async (data) => {
  const response = await api.post("/timer-templates", data);
  return response.data;
};

// Update template
export const updateTimerTemplate = async (templateId, data) => {
  const response = await api.patch(`/timer-templates/${templateId}`, data);
  return response.data;
};

// Delete template
export const deleteTimerTemplate = async (templateId) => {
  const response = await api.delete(`/timer-templates/${templateId}`);
  return response.data;
};

/**
 * Built-in template presets
 */
export const BUILTIN_TEMPLATES = {
  pomodoro: {
    name: "Pomodoro",
    type: "pomodoro",
    workMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    longBreakInterval: 4,
    description: "25m kerja · 5m istirahat · 15m istirahat panjang",
  },
  "52-17": {
    name: "52/17",
    type: "custom",
    workMinutes: 52,
    shortBreakMinutes: 17,
    longBreakMinutes: 17,
    longBreakInterval: 1,
    description: "52m kerja · 17m istirahat",
  },
  ultradian: {
    name: "Ultradian 90",
    type: "custom",
    workMinutes: 90,
    shortBreakMinutes: 20,
    longBreakMinutes: 30,
    longBreakInterval: 2,
    description: "90m kerja · 20m istirahat",
  },
  quick: {
    name: "Quick 15",
    type: "custom",
    workMinutes: 15,
    shortBreakMinutes: 3,
    longBreakMinutes: 10,
    longBreakInterval: 3,
    description: "15m kerja · 3m istirahat",
  },
};
