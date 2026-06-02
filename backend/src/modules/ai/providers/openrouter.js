import axios from "axios";
import { config } from "../../../config/index.js";

/**
 * OpenRouter Provider
 * Base URL: https://openrouter.ai/api/v1
 * Compatible with many AI models from different providers
 */
export const getOpenRouterProvider = () => {
  const apiKey = config.ai.openrouterApiKey;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }

  const client = axios.create({
    baseURL: "https://openrouter.ai/api/v1",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://focusflow.ai",
      "X-Title": "FocusFlow AI",
    },
    timeout: 60000,
  });

  return {
    name: "openrouter",

    async chat(model, messages, options = {}) {
      const response = await client.post("/chat/completions", {
        model: model || "deepseek/deepseek-v4-flash",
        messages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.max_tokens || 2048,
      });
      return response.data;
    },

    parseContent(data) {
      return data?.choices?.[0]?.message?.content ?? null;
    },

    async listModels() {
      const response = await client.get("/models");
      return response.data;
    },
  };
};