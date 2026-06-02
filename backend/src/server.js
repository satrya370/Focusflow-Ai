import app from "./app.js";
import { config } from "./config/index.js";
import { logger } from "./core/helpers.js";
import prisma from "./db/index.js";
import { startScheduler } from "./modules/scheduler/index.js";

const PORT = config.port;

async function startServer() {
  try {
    // Verify database connection
    await prisma.$connect();
    const dbUrl = new URL(config.databaseUrl);
    logger.info(`Database connected at: ${dbUrl.hostname}:${dbUrl.port}/${dbUrl.pathname.split('/').filter(Boolean).pop() || 'database'}`);

    // Start background scheduler jobs
    startScheduler();

    // Start HTTP server
    const server = app.listen(PORT, () => {
      logger.info(`FocusFlow AI API running on port ${PORT}`);
      logger.info(`Environment: ${config.env}`);
      logger.info(`Swagger docs: http://localhost:${PORT}/api-docs`);
      logger.info(`Health check: http://localhost:${PORT}/api/v1/health`);
    });

    // Graceful shutdown
    const shutdown = async (signal) => {
      logger.info(`${signal} received, shutting down gracefully...`);
      server.close(async () => {
        await prisma.$disconnect();
        logger.info("Server closed");
        process.exit(0);
      });
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));

  } catch (err) {
    logger.error("Failed to start server:", err);
    process.exit(1);
  }
}

startServer();