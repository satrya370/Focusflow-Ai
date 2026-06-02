import axios from "axios";
import { config } from "../../../config/index.js";

/**
 * OpenAI Provider
 */
export const getOpenAIProvider = () => {
  const apiKey = config.ai.openaiApiKey;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set");
  }

  const client = axios.create({
    baseURL: "https://api.openai.com/v1",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    timeout: 60000,
  });

  return {
    name: "openai",

    async chat(model, messages, options = {}) {
      const response = await client.post("/chat/completions", {
        model: model || "gpt-4o-mini",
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