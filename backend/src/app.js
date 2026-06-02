import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import basicAuth from "basic-auth";
import { errorHandler } from "./core/errors.js";
import { specs } from "./docs/swagger.js";
import { config } from "./config/index.js";
import v1Router from "./api/v1/index.js";

const app = express();

// ─── Middleware ─────────────────────────────────────────────────────────────

// Security headers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
      },
    },
  })
);

// CORS
app.use(
  cors({
    origin: config.corsOrigin,
    credentials: true,
  })
);

// Request logging
app.use(morgan("short"));

// JSON body parser
app.use(express.json({ limit: "1mb" }));

// ─── Swagger UI ─────────────────────────────────────────────────────────────

// Protect Swagger in production with basic auth
if (config.env === "production") {
  app.use("/api-docs", (req, res, next) => {
    const user = basicAuth(req);
    if (
      !user ||
      user.name !== config.swagger.user ||
      user.pass !== config.swagger.password
    ) {
      res.set("WWW-Authenticate", "Basic realm=Swagger");
      return res.status(401).send("Authentication required");
    }
    next();
  });
}

app.get("/swagger.json", (req, res, next) => {
  if (config.env === "production") {
    const user = basicAuth(req);
    if (!user || user.name !== config.swagger.user || user.pass !== config.swagger.password) {
      res.set("WWW-Authenticate", "Basic realm=Swagger");
      return res.status(401).send("Authentication required");
    }
  }
  res.setHeader("Content-Type", "application/json");
  res.send(specs);
});

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(specs));

// ─── API Routes ─────────────────────────────────────────────────────────────

app.use("/api/v1", v1Router);

// ─── Root ──────────────────────────────────────────────────────────────────

app.get("/", (req, res) => {
  res.json({
    name: "FocusFlow AI",
    version: "1.0.0",
    docs: "/api-docs",
    health: "/api/v1/health",
  });
});

// ─── Error Handler (always last) ───────────────────────────────────────────

app.use(errorHandler);

export default app;