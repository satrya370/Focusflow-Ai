import { config } from "../config/index.js";
import { logger } from "./helpers.js";

// Custom error classes for FocusFlow AI

export class AppError extends Error {
  constructor(message, statusCode = 500, code = "INTERNAL_ERROR") {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = "Resource") {
    super(`${resource} not found`, 404, "NOT_FOUND");
  }
}

export class ValidationError extends AppError {
  constructor(message) {
    super(message, 400, "VALIDATION_ERROR");
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden") {
    super(message, 403, "FORBIDDEN");
  }
}

export class AIError extends AppError {
  constructor(message = "AI service error") {
    super(message, 502, "AI_ERROR");
  }
}

export class DatabaseError extends AppError {
  constructor(message = "Database error") {
    super(message, 500, "DATABASE_ERROR");
  }
}

// Global error handler middleware
export const errorHandler = (err, req, res, next) => {
  // Log error
  if (err.isOperational) {
    logger.error(`[Error] ${err.code}: ${err.message}`);
  } else {
    logger.error("[Unhandled Error]:", err);
  }

  // Handle known errors
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
  }

  // Handle Zod validation errors
  if (err.name === "ZodError") {
    return res.status(400).json({
      error: "Validation failed",
      code: "VALIDATION_ERROR",
      details: config.env === "production" ? undefined : err.flatten(),
    });
  }

  // Handle Prisma errors
  if (err.code && err.code.startsWith("P")) {
    logger.error("[Prisma Error]:", err.code, err.message);
    return res.status(500).json({
      error: "Database error",
      code: "DATABASE_ERROR",
    });
  }

  // Unknown error
  return res.status(500).json({
    error: "Internal server error",
    code: "INTERNAL_ERROR",
  });
};