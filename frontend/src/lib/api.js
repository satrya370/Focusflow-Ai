import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1";

/**
 * Axios instance for FocusFlow AI API
 * Handles authentication and base configuration
 */
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * Get API key from Zustand store (persisted in localStorage["focusflow-app"])
 * This must match the storage used by Settings.jsx
 */
const getApiKeyFromStore = () => {
  try {
    const stored = localStorage.getItem("focusflow-app");
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed?.state?.apiKey) return parsed.state.apiKey;
    }
  } catch (err) {
    console.error("[API] Failed to read API key from store:", err);
  }
  return import.meta.env.VITE_API_KEY || null;
};

// Request interceptor — add API key auth
api.interceptors.request.use(
  (config) => {
    const apiKey = getApiKeyFromStore();
    if (apiKey) {
      config.headers["X-API-Key"] = apiKey;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor — normalize errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      // Server responded with error status
      const { status, data } = error.response;
      const message = data?.error || "An error occurred";
      const code = data?.code || "UNKNOWN_ERROR";

      console.error(`[API Error] ${status}: ${message} (${code})`);
      return Promise.reject(new Error(message));
    } else if (error.request) {
      // No response received
      console.error("[API Error] No response from server");
      return Promise.reject(new Error("Cannot connect to server"));
    } else {
      // Request setup error
      console.error("[API Error]", error.message);
      return Promise.reject(error);
    }
  }
);

export default api;