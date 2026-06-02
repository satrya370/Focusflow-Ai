import { config } from "../config/index.js";

// Wrap async route handlers to catch errors
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Validate request body against a Zod schema
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({
      error: "Validation failed",
      code: "VALIDATION_ERROR",
      details: result.error.flatten(),
    });
  }
  req.validated = result.data;
  next();
};

// Simple logger
export const logger = {
  info: (msg, ...args) => console.log(`[INFO] ${msg}`, ...args),
  error: (msg, ...args) => console.error(`[ERROR] ${msg}`, ...args),
  warn: (msg, ...args) => console.warn(`[WARN] ${msg}`, ...args),
  debug: (msg, ...args) => {
    if (config.env === "development") {
      console.log(`[DEBUG] ${msg}`, ...args);
    }
  },
};

// Format API response envelope
export const responseEnvelope = (data, meta = {}) => ({
  success: true,
  data,
  ...meta,
});

// Parse boolean env vars
export const parseBool = (val) => {
  if (!val) return false;
  return ["true", "1", "yes"].includes(val.toLowerCase());
};