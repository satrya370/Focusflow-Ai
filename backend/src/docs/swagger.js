import swaggerJsdoc from "swagger-jsdoc";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "FocusFlow AI API",
      version: "1.0.0",
      description:
        "AI-powered focus and productivity assistant. Helps users start tasks, break large tasks into manageable pieces, track focus sessions, journal their progress, and receive AI-powered personal productivity insights.",
      contact: {
        name: "FocusFlow AI",
      },
    },
    servers: [
      {
        url: "/api/v1",
        description: "API v1",
      },
    ],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
          description: "User API key for authentication",
        },
      },
      schemas: {
        Error: {
          type: "object",
          properties: {
            error: { type: "string", example: "Resource not found" },
            code: { type: "string", example: "NOT_FOUND" },
            details: { type: "object" },
          },
        },
        HealthResponse: {
          type: "object",
          properties: {
            status: { type: "string", example: "ok" },
            timestamp: { type: "string", format: "date-time" },
            version: { type: "string", example: "1.0.0" },
          },
        },
        PaginationMeta: {
          type: "object",
          properties: {
            page: { type: "integer", example: 1 },
            limit: { type: "integer", example: 20 },
            total: { type: "integer", example: 50 },
            totalPages: { type: "integer", example: 3 },
          },
        },
        Task: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            userId: { type: "string", format: "uuid" },
            title: { type: "string", example: "Prepare AI competition pitch" },
            description: { type: "string", example: "Create slides and practice" },
            status: {
              type: "string",
              enum: ["pending", "in_progress", "done", "skipped", "failed", "stuck"],
              example: "pending",
            },
            category: { type: "string", example: "planning" },
            plannedMinutes: { type: "integer", example: 120 },
            deletedAt: { type: "string", format: "date-time", nullable: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
            subtasks: {
              type: "array",
              items: { type: "object" },
            },
          },
        },
        Subtask: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            taskId: { type: "string", format: "uuid" },
            title: { type: "string", example: "Open the pitch document" },
            status: {
              type: "string",
              enum: ["pending", "in_progress", "done", "skipped", "failed", "stuck"],
              example: "pending",
            },
            estimatedMinutes: { type: "integer", example: 5, nullable: true },
            position: { type: "integer", example: 0 },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        CreateTask: {
          type: "object",
          required: ["title"],
          properties: {
            title: { type: "string", maxLength: 300, example: "Prepare AI competition pitch" },
            description: { type: "string", maxLength: 2000, example: "Create slides and practice" },
            plannedMinutes: { type: "integer", minimum: 1, maximum: 1440, example: 120 },
            category: { type: "string", example: "planning" },
          },
        },
        UpdateTask: {
          type: "object",
          properties: {
            title: { type: "string", maxLength: 300 },
            description: { type: "string", maxLength: 2000 },
            status: {
              type: "string",
              enum: ["pending", "in_progress", "done", "skipped", "failed", "stuck"],
            },
            plannedMinutes: { type: "integer", minimum: 1, maximum: 1440 },
            category: { type: "string" },
          },
        },
        TaskBreakdown: {
          type: "object",
          properties: {
            task: {
              type: "object",
              properties: {
                id: { type: "string", format: "uuid" },
                title: { type: "string" },
              },
            },
            subtasks: { type: "array", items: { type: "object" } },
            tinyStep: {
              type: "object",
              properties: {
                title: { type: "string" },
                description: { type: "string" },
                estimatedMinutes: { type: "integer" },
              },
            },
          },
        },
        StuckHelper: {
          type: "object",
          properties: {
            options: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  type: {
                    type: "string",
                    enum: ["tiny_step", "break", "reframe", "skip", "ask_help"],
                  },
                  title: { type: "string" },
                  description: { type: "string" },
                  estimatedMinutes: { type: "integer" },
                },
              },
            },
            encouragingNote: { type: "string" },
          },
        },
        TaskRating: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            userId: { type: "string", format: "uuid" },
            taskId: { type: "string", format: "uuid" },
            subtaskId: { type: "string", format: "uuid", nullable: true },
            rating: { type: "integer", minimum: 1, maximum: 10 },
            note: { type: "string", maxLength: 500, nullable: true },
            createdAt: { type: "string", format: "date-time" },
          },
        },
      },
    },
    security: [{ ApiKeyAuth: [] }],
  },
  apis: [
    path.join(__dirname, "../api/v1/routes/task.routes.js"),
    path.join(__dirname, "../api/v1/routes/timer.routes.js"),
    path.join(__dirname, "../api/v1/routes/timerTemplate.routes.js"),
    path.join(__dirname, "../api/v1/routes/timerPlan.routes.js"),
    path.join(__dirname, "../api/v1/routes/taskTimer.routes.js"),
  ],
};

export const specs = swaggerJsdoc(options);