import dotenv from "dotenv";

dotenv.config();

export const config = {
  env: process.env.NODE_ENV || "development",
  port: parseInt(process.env.PORT || "3000", 10),

  // Database
  databaseUrl: process.env.DATABASE_URL,

  // CORS
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",

  // JWT
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  },

  // Telegram
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
    webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET,
    backendUrl: process.env.BACKEND_URL,
  },

  // AI
  ai: {
    provider: process.env.AI_PROVIDER || "anthropic",
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    openaiApiKey: process.env.OPENAI_API_KEY,
    openrouterApiKey: process.env.OPENROUTER_API_KEY,
    adacodeApiKey: process.env.ADACODE_API_KEY,
    adacodeBaseUrl: process.env.ADACODE_BASE_URL || "https://api.adacode.ai/v1",
  },

  // Embeddings
  embeddings: {
    provider: process.env.EMBEDDINGS_PROVIDER || "koboillm",
    koboillmApiKey: process.env.KOBOILLM_API_KEY,
    koboillmBaseUrl: process.env.KOBOILLM_BASE_URL || "https://api.koboillm.com/v1",
    model: process.env.EMBEDDINGS_MODEL || "text-embedding-3-small",
    dimensions: parseInt(process.env.EMBEDDINGS_DIMENSIONS || "1536", 10),
  },

  // Swagger
  swagger: {
    user: process.env.SWAGGER_USER,
    password: process.env.SWAGGER_PASSWORD,
  },
};