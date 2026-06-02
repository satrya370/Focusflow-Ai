import { PrismaClient } from "@prisma/client";
import { config } from "../config/index.js";

const prisma = new PrismaClient({
  log:
    config.env === "development"
      ? ["query", "error", "warn"]
      : ["error"],
});

prisma.$connect().then(() => {
  console.log("[DB] PostgreSQL connected");
}).catch((err) => {
  console.error("[DB] Connection failed:", err);
});

export default prisma;